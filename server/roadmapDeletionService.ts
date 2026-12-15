import {
  FieldPath,
  FieldValue,
  type Firestore,
  type Query,
  type QueryDocumentSnapshot,
} from 'firebase-admin/firestore';
import { BOOTSTRAPPED_ADMIN_EMAIL } from '../src/constants/admin';

const QUERY_PAGE_SIZE = 400;
const TOPIC_QUERY_SIZE = 30;

export interface RoadmapDeletionRequester {
  uid: string;
  email: string;
  emailVerified: boolean;
}

interface RoadmapRecord extends Record<string, unknown> {
  userId: string;
}

export class RoadmapDeletionError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(message);
    this.name = 'RoadmapDeletionError';
  }
}

function isValidDocumentId(value: string): boolean {
  return /^[a-zA-Z0-9_-]{1,128}$/.test(value);
}

function assertOwnedSyllabusPath(storagePath: string, ownerId: string): string {
  const expectedPrefix = `syllabi/${ownerId}/`;
  const fileName = storagePath.startsWith(expectedPrefix)
    ? storagePath.slice(expectedPrefix.length)
    : '';
  if (!/^[a-zA-Z0-9._-]{1,200}$/.test(fileName)) {
    throw new RoadmapDeletionError(
      'The roadmap has an invalid syllabus storage path. Cleanup must be reviewed before retrying.',
      409,
      'INVALID_SYLLABUS_PATH',
    );
  }
  return storagePath;
}

export class RoadmapDeletionService {
  constructor(
    private readonly db: Firestore,
    private readonly deleteStorageObject: (storagePath: string) => Promise<void>,
    private readonly storageBucketName?: string,
  ) {}

  async deleteRoadmap(requester: RoadmapDeletionRequester, roadmapId: string): Promise<void> {
    if (!isValidDocumentId(roadmapId)) {
      throw new RoadmapDeletionError('A valid roadmap ID is required.', 400, 'INVALID_ROADMAP_ID');
    }

    const roadmapRef = this.db.collection('roadmaps').doc(roadmapId);
    const roadmap = await this.db.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(roadmapRef);
      if (!snapshot.exists) return null;

      const data = snapshot.data() as RoadmapRecord;
      const isOwner = data.userId === requester.uid;
      const isBootstrapAdmin =
        requester.emailVerified && requester.email === BOOTSTRAPPED_ADMIN_EMAIL;
      let isAdmin = isBootstrapAdmin;
      if (!isOwner && !isAdmin && requester.emailVerified) {
        const adminSnapshot = await transaction.get(
          this.db.collection('admins').doc(requester.uid),
        );
        isAdmin = adminSnapshot.exists;
      }
      if (!isOwner && !isAdmin) {
        throw new RoadmapDeletionError(
          'You do not have permission to delete this roadmap.',
          403,
          'ROADMAP_DELETE_FORBIDDEN',
        );
      }
      if (!isValidDocumentId(data.userId)) {
        throw new RoadmapDeletionError(
          'The roadmap owner data is invalid and cleanup cannot safely continue.',
          409,
          'INVALID_ROADMAP_OWNER',
        );
      }

      transaction.set(
        roadmapRef,
        {
          deletionStatus: 'deleting',
          deletionUpdatedAt: FieldValue.serverTimestamp(),
          deletionRequestedBy: requester.uid,
        },
        { merge: true },
      );
      return data;
    });

    if (!roadmap) return;

    try {
      await this.cleanupRoadmap(roadmapId, roadmap);
    } catch (error) {
      console.error(
        JSON.stringify({
          event: 'roadmap_deletion_cleanup_failed',
          errorName: error instanceof Error ? error.name : 'UnknownError',
        }),
      );
      try {
        await roadmapRef.set(
          {
            deletionStatus: 'cleanup_pending',
            deletionUpdatedAt: FieldValue.serverTimestamp(),
          },
          { merge: true },
        );
      } catch (statusError) {
        console.error(
          JSON.stringify({
            event: 'roadmap_deletion_status_update_failed',
            errorName: statusError instanceof Error ? statusError.name : 'UnknownError',
          }),
        );
      }
      throw new RoadmapDeletionError(
        'Roadmap cleanup is incomplete. Retry the deletion to finish removing its data.',
        503,
        'ROADMAP_DELETE_INCOMPLETE',
      );
    }
  }

  private async cleanupRoadmap(roadmapId: string, roadmap: RoadmapRecord): Promise<void> {
    const ownerId = roadmap.userId;
    const topicIds = await this.getOwnedTopicIds(roadmapId, ownerId);

    await this.deleteRoadmapAndTopicRecords(
      'assessmentSessions',
      roadmapId,
      ownerId,
      topicIds,
      (record) => record.roadmapId === undefined || record.roadmapId === roadmapId,
    );
    await this.deleteTopicRecords('activeAssessmentSessions', ownerId, topicIds);
    await this.deleteRoadmapAndTopicRecords(
      'assessmentAttempts',
      roadmapId,
      ownerId,
      topicIds,
      (record) => record.roadmapId === undefined || record.roadmapId === roadmapId,
    );
    await this.deleteRoadmapAndTopicRecords(
      'assessments',
      roadmapId,
      ownerId,
      topicIds,
      (record) => record.roadmapId === undefined || record.roadmapId === roadmapId,
    );
    await this.deleteRoadmapAndTopicRecords(
      'learningResources',
      roadmapId,
      ownerId,
      topicIds,
      (record) => record.isCatalogItem !== true,
    );
    await this.deleteMatchingQuery(
      this.db.collection('conversations').where('roadmapId', '==', roadmapId),
      (record) => record.userId === ownerId,
    );
    await this.deleteMatchingQuery(
      this.db.collection('subtopics').where('roadmapId', '==', roadmapId),
      (record) => record.userId === ownerId,
    );
    await this.deleteMatchingQuery(
      this.db.collection('topics').where('roadmapId', '==', roadmapId),
      (record) => record.userId === ownerId,
    );

    const storagePath = this.getSyllabusStoragePath(roadmap, ownerId);
    if (storagePath) await this.deleteStorageObject(storagePath);
    await this.recalculateLearningProgress(ownerId, roadmapId);
    await this.db.collection('roadmaps').doc(roadmapId).delete();
  }

  private getSyllabusStoragePath(roadmap: RoadmapRecord, ownerId: string): string | null {
    if (typeof roadmap.syllabusStoragePath === 'string') {
      return assertOwnedSyllabusPath(roadmap.syllabusStoragePath, ownerId);
    }
    if (typeof roadmap.syllabusStorageUrl !== 'string') return null;

    let url: URL;
    try {
      url = new URL(roadmap.syllabusStorageUrl);
    } catch {
      return null;
    }
    if (url.protocol !== 'https:' || url.hostname !== 'firebasestorage.googleapis.com') return null;

    const match = url.pathname.match(/^\/v0\/b\/([^/]+)\/o\/(.+)$/);
    if (!match || !this.storageBucketName || match[1] !== this.storageBucketName) return null;
    let storagePath: string;
    try {
      storagePath = decodeURIComponent(match[2]);
    } catch {
      throw new RoadmapDeletionError(
        'The legacy syllabus URL is malformed. Cleanup must be reviewed before retrying.',
        409,
        'INVALID_LEGACY_SYLLABUS_URL',
      );
    }
    if (!storagePath.startsWith(`syllabi/${ownerId}/`)) return null;
    return assertOwnedSyllabusPath(storagePath, ownerId);
  }

  private async getOwnedTopicIds(roadmapId: string, ownerId: string): Promise<string[]> {
    const topicIds: string[] = [];
    const baseQuery = this.db.collection('topics').where('roadmapId', '==', roadmapId);
    let cursor: QueryDocumentSnapshot | undefined;

    while (true) {
      let pageQuery = baseQuery.orderBy(FieldPath.documentId()).limit(QUERY_PAGE_SIZE);
      if (cursor) pageQuery = pageQuery.startAfter(cursor);
      const page = await pageQuery.get();
      if (page.empty) return topicIds;
      for (const document of page.docs) {
        if (document.data().userId === ownerId) topicIds.push(document.id);
      }
      cursor = page.docs[page.docs.length - 1];
    }
  }

  private async deleteRoadmapAndTopicRecords(
    collectionName: string,
    roadmapId: string,
    ownerId: string,
    topicIds: string[],
    additionalMatch: (record: Record<string, unknown>) => boolean,
  ): Promise<void> {
    const matches = (record: Record<string, unknown>) =>
      record.userId === ownerId && additionalMatch(record);
    await this.deleteMatchingQuery(
      this.db.collection(collectionName).where('roadmapId', '==', roadmapId),
      matches,
    );
    await this.deleteTopicRecords(collectionName, ownerId, topicIds, (record) =>
      matches(record) && (record.roadmapId === undefined || record.roadmapId === roadmapId),
    );
  }

  private async deleteTopicRecords(
    collectionName: string,
    ownerId: string,
    topicIds: string[],
    additionalMatch: (record: Record<string, unknown>) => boolean = () => true,
  ): Promise<void> {
    for (let index = 0; index < topicIds.length; index += TOPIC_QUERY_SIZE) {
      const topicBatch = topicIds.slice(index, index + TOPIC_QUERY_SIZE);
      await this.deleteMatchingQuery(
        this.db.collection(collectionName).where('topicId', 'in', topicBatch),
        (record) =>
          record.userId === ownerId &&
          topicBatch.includes(String(record.topicId)) &&
          additionalMatch(record),
      );
    }
  }

  private async deleteMatchingQuery(
    baseQuery: Query,
    matches: (record: Record<string, unknown>) => boolean,
  ): Promise<void> {
    let cursor: QueryDocumentSnapshot | undefined;
    while (true) {
      let pageQuery = baseQuery.orderBy(FieldPath.documentId()).limit(QUERY_PAGE_SIZE);
      if (cursor) pageQuery = pageQuery.startAfter(cursor);
      const page = await pageQuery.get();
      if (page.empty) return;

      const matchingDocs = page.docs.filter((document) =>
        matches(document.data() as Record<string, unknown>),
      );
      for (let index = 0; index < matchingDocs.length; index += QUERY_PAGE_SIZE) {
        const batch = this.db.batch();
        for (const document of matchingDocs.slice(index, index + QUERY_PAGE_SIZE)) {
          batch.delete(document.ref);
        }
        await batch.commit();
      }
      cursor = page.docs[page.docs.length - 1];
    }
  }

  private async recalculateLearningProgress(ownerId: string, deletingRoadmapId: string): Promise<void> {
    const [roadmaps, attempts] = await Promise.all([
      this.db.collection('roadmaps').where('userId', '==', ownerId).get(),
      this.db.collection('assessmentAttempts').where('userId', '==', ownerId).get(),
    ]);
    const activeRoadmaps = roadmaps.docs.filter(
      (document) =>
        document.id !== deletingRoadmapId &&
        !document.data().deletionStatus,
    );
    const totalTopics = activeRoadmaps.reduce(
      (total, document) => total + (Number(document.data().totalTopics) || 0),
      0,
    );
    const completedTopics = activeRoadmaps.reduce(
      (total, document) => total + (Number(document.data().completedTopics) || 0),
      0,
    );
    const totalAttempts = attempts.size;
    const scoreTotal = attempts.docs.reduce(
      (total, document) => total + (Number(document.data().score) || 0),
      0,
    );
    await this.db.collection('learningProgress').doc(ownerId).set(
      {
        id: ownerId,
        userId: ownerId,
        totalRoadmaps: activeRoadmaps.length,
        totalTopics,
        completedTopics,
        totalAttempts,
        averageScore: totalAttempts > 0 ? Math.round(scoreTotal / totalAttempts) : 0,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
  }
}
