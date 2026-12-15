import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { BOOTSTRAPPED_ADMIN_EMAIL, db, storage } from '../firebase/config';
import { handleFirestoreError, OperationType } from '../firebase/errorHandling';
import { generateSafeId, sanitizeString, SCHEMA_LIMITS } from '../firebase/schemaConstants';
import { TOPIC_CONTENT_VERSION } from '../constants/studyContent';
import {
  buildStarterSubtopicContent,
  buildStarterTopicContent,
  getPrebuiltTopicResources,
  PREBUILT_ROADMAP_TEMPLATES,
} from '../data/prebuiltRoadmaps';
import {
  buildStandardLearningPlan,
  standardizeRoadmapTemplate,
} from '../utils/roadmapCurriculum';
import type {
  Assessment,
  AssessmentAttempt,
  CatalogTopic,
  ChatMessage,
  Conversation,
  LearningProgress,
  LearningResource,
  PrebuiltResourceItem,
  ReportStatus,
  ResourceReport,
  Roadmap,
  RoadmapTemplate,
  Subtopic,
  Topic,
  TopicContent,
  UserProfile,
} from '../types/models';

type CurriculumMigrationWrite = {
  type: 'set' | 'update';
  ref: ReturnType<typeof doc>;
  data: Record<string, unknown>;
};

export async function checkIsAdmin(uid: string, email: string | null, emailVerified: boolean): Promise<boolean> {
  if (emailVerified && email === BOOTSTRAPPED_ADMIN_EMAIL) {
    return true;
  }
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function upsertUserProfile(params: {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
}): Promise<UserProfile> {
  const userRef = doc(db, 'users', params.uid);
  try {
    const existing = await getDoc(userRef);
    const cleanName = sanitizeString(params.displayName || params.email.split('@')[0] || 'Learner', SCHEMA_LIMITS.MAX_DISPLAY_NAME);
    const cleanEmail = sanitizeString(params.email, SCHEMA_LIMITS.MAX_EMAIL);
    const cleanPhoto = params.photoURL ? sanitizeString(params.photoURL, SCHEMA_LIMITS.MAX_URL) : undefined;

    if (!existing.exists()) {
      const payload: Record<string, unknown> = {
        uid: params.uid,
        displayName: cleanName,
        email: cleanEmail,
        preferredLanguage: 'English',
        learningGoal: '',
        bio: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (cleanPhoto) payload.photoURL = cleanPhoto;
      await setDoc(userRef, payload);
      return {
        uid: params.uid,
        displayName: cleanName,
        email: cleanEmail,
        photoURL: cleanPhoto,
        preferredLanguage: 'English',
        learningGoal: '',
        bio: '',
      };
    } else {
      const data = existing.data() as UserProfile;
      return data;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${params.uid}`);
  }
}

export async function updateUserProfileFields(
  uid: string,
  updates: Partial<Pick<UserProfile, 'displayName' | 'preferredLanguage' | 'learningGoal' | 'bio' | 'photoURL'>>
): Promise<void> {
  const userRef = doc(db, 'users', uid);
  try {
    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (updates.displayName !== undefined) {
      payload.displayName = sanitizeString(updates.displayName, SCHEMA_LIMITS.MAX_DISPLAY_NAME) || 'Learner';
    }
    if (updates.preferredLanguage !== undefined) {
      payload.preferredLanguage = sanitizeString(updates.preferredLanguage, 60);
    }
    if (updates.learningGoal !== undefined) {
      payload.learningGoal = sanitizeString(updates.learningGoal, 300);
    }
    if (updates.bio !== undefined) {
      payload.bio = sanitizeString(updates.bio, SCHEMA_LIMITS.MAX_BIO);
    }
    if (updates.photoURL !== undefined) {
      payload.photoURL = sanitizeString(updates.photoURL, SCHEMA_LIMITS.MAX_URL);
    }
    await updateDoc(userRef, payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function uploadSyllabusFile(uid: string, file: File): Promise<string | null> {
  try {
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 100);
    const storageRef = ref(storage, `syllabi/${uid}/${Date.now()}_${safeName}`);
    await uploadBytes(storageRef, file);
    return await getDownloadURL(storageRef);
  } catch (err) {
    console.warn('Firebase Storage upload skipped or unavailable:', err);
    return null;
  }
}

export async function refreshLearningProgress(userId: string, lastActivityTitle?: string): Promise<void> {
  try {
    const [roadmapsSnap, attemptsSnap] = await Promise.all([
      getDocs(query(collection(db, 'roadmaps'), where('userId', '==', userId))),
      getDocs(query(collection(db, 'assessmentAttempts'), where('userId', '==', userId))),
    ]);

    let totalTopics = 0;
    let completedTopics = 0;
    roadmapsSnap.forEach((d) => {
      const r = d.data() as Roadmap;
      totalTopics += r.totalTopics || 0;
      completedTopics += r.completedTopics || 0;
    });

    let scoreSum = 0;
    attemptsSnap.forEach((d) => {
      const a = d.data() as AssessmentAttempt;
      scoreSum += a.score || 0;
    });
    const totalAttempts = attemptsSnap.size;
    const averageScore = totalAttempts > 0 ? Math.round(scoreSum / totalAttempts) : 0;

    const progressRef = doc(db, 'learningProgress', userId);
    const existing = await getDoc(progressRef);
    const payload: Record<string, unknown> = {
      id: userId,
      userId,
      totalRoadmaps: roadmapsSnap.size,
      totalTopics,
      completedTopics,
      totalAttempts,
      averageScore,
      updatedAt: serverTimestamp(),
    };
    if (lastActivityTitle) {
      payload.lastActivityTitle = sanitizeString(lastActivityTitle, 200);
    }

    if (!existing.exists()) {
      await setDoc(progressRef, payload);
    } else {
      await updateDoc(progressRef, {
        totalRoadmaps: roadmapsSnap.size,
        totalTopics,
        completedTopics,
        totalAttempts,
        averageScore,
        ...(lastActivityTitle ? { lastActivityTitle: sanitizeString(lastActivityTitle, 200) } : {}),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    console.warn('Unable to refresh learningProgress summary:', err);
  }
}

export async function createRoadmapWithTopics(params: {
  userId: string;
  title: string;
  mode: 'skill' | 'academic';
  subjectOrSkill: string;
  skillLevel: 'Beginner' | 'Intermediate' | 'Advanced' | 'Academic';
  learningGoal?: string;
  preferredLanguage?: string;
  syllabusFileName?: string;
  syllabusStorageUrl?: string;
  stagesOrUnits: Array<{
    id: string;
    title: string;
    description?: string;
    order: number;
    topics: Array<{
      id: string;
      title: string;
      description?: string;
      subtopics: string[];
      prerequisiteTitles?: string[];
      isPrerequisiteBridge: boolean;
      learningObjectives: string[];
      practicalTasks?: string[];
      suggestedProjects?: string[];
      initialContent?: TopicContent;
      subtopicInitialContents?: TopicContent[];
      initialResources?: PrebuiltResourceItem[];
    }>;
  }>;
}): Promise<string> {
  const roadmapId = generateSafeId('rm');
  const subjectOrSkill = sanitizeString(params.subjectOrSkill, SCHEMA_LIMITS.MAX_TITLE);
  const flatTopics: Array<{
    id: string;
    stageOrUnitId: string;
    stageOrUnitTitle: string;
    orderIndex: number;
    title: string;
    description: string;
    subtopics: string[];
    prerequisiteTitles: string[];
    isPrerequisiteBridge: boolean;
    learningObjectives: string[];
    practicalTasks: string[];
    suggestedProjects: string[];
    initialContent?: TopicContent;
    subtopicInitialContents?: TopicContent[];
    initialResources?: PrebuiltResourceItem[];
  }> = [];

  let orderCounter = 0;
  for (const stage of params.stagesOrUnits.slice(0, SCHEMA_LIMITS.MAX_STAGES)) {
    for (const t of stage.topics) {
      if (flatTopics.length >= SCHEMA_LIMITS.MAX_TOPICS_PER_ROADMAP) break;
      const topicTitle = sanitizeString(t.title, SCHEMA_LIMITS.MAX_TOPIC_TITLE) || 'Untitled Topic';
      const curriculum = buildStandardLearningPlan({
        mode: params.mode,
        subjectOrSkill,
        stageTitle: stage.title,
        topic: t,
      });
      const normalizedSubtopics = (t.subtopics || [])
        .slice(0, SCHEMA_LIMITS.MAX_SUBTOPICS)
        .map((s) => sanitizeString(s, 180))
        .filter(Boolean);
      const effectiveSubtopics =
        curriculum.subtopics.length > 0
          ? curriculum.subtopics
              .slice(0, SCHEMA_LIMITS.MAX_SUBTOPICS)
              .map((s) => sanitizeString(s, 180))
              .filter(Boolean)
          : normalizedSubtopics.length > 0
            ? normalizedSubtopics
            : [topicTitle];

      flatTopics.push({
        id: generateSafeId('top'),
        stageOrUnitId: stage.id,
        stageOrUnitTitle: sanitizeString(stage.title, SCHEMA_LIMITS.MAX_TITLE) || 'Learning Stage',
        orderIndex: orderCounter++,
        title: topicTitle,
        description: sanitizeString(t.description || '', SCHEMA_LIMITS.MAX_DESCRIPTION),
        subtopics: effectiveSubtopics,
        prerequisiteTitles: (t.prerequisiteTitles || []).slice(0, SCHEMA_LIMITS.MAX_PREREQUISITES).map((s) => sanitizeString(s, 180)).filter(Boolean),
        isPrerequisiteBridge: Boolean(t.isPrerequisiteBridge),
        learningObjectives: curriculum.learningObjectives.slice(0, SCHEMA_LIMITS.MAX_OBJECTIVES).map((s) => sanitizeString(s, 220)).filter(Boolean),
        practicalTasks: curriculum.practicalTasks.slice(0, 10).map((s) => sanitizeString(s, 250)).filter(Boolean),
        suggestedProjects: curriculum.suggestedProjects.slice(0, 10).map((s) => sanitizeString(s, 250)).filter(Boolean),
        initialContent: t.initialContent,
        subtopicInitialContents: t.subtopicInitialContents,
        initialResources: t.initialResources,
      });
    }
  }

  if (flatTopics.length === 0) {
    throw new Error('A roadmap must contain at least one topic.');
  }

  // Resolve prerequisite IDs cleanly: match by title to earlier topics, or fall back to immediate previous topic for linear progression
  const titleToId = new Map<string, string>();
  flatTopics.forEach((t) => titleToId.set(t.title.toLowerCase(), t.id));

  const roadmapPayload: Record<string, unknown> = {
    id: roadmapId,
    userId: params.userId,
    title: sanitizeString(params.title, SCHEMA_LIMITS.MAX_TITLE),
    mode: params.mode,
    subjectOrSkill: sanitizeString(params.subjectOrSkill, SCHEMA_LIMITS.MAX_TITLE),
    skillLevel: params.skillLevel,
    totalTopics: flatTopics.length,
    completedTopics: 0,
    progressPercent: 0,
    stagesOrUnits: params.stagesOrUnits.slice(0, SCHEMA_LIMITS.MAX_STAGES).map((s) => ({
      id: s.id,
      title: sanitizeString(s.title, SCHEMA_LIMITS.MAX_TITLE) || 'Learning Stage',
      description: sanitizeString(
        s.description || `Study ${s.title} in the context of ${subjectOrSkill}, building from concepts into applied practice.`,
        300,
      ),
      order: s.order,
    })),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (params.learningGoal) roadmapPayload.learningGoal = sanitizeString(params.learningGoal, SCHEMA_LIMITS.MAX_GOAL);
  if (params.preferredLanguage) roadmapPayload.preferredLanguage = sanitizeString(params.preferredLanguage, 60);
  if (params.syllabusFileName) roadmapPayload.syllabusFileName = sanitizeString(params.syllabusFileName, 200);
  if (params.syllabusStorageUrl) roadmapPayload.syllabusStorageUrl = sanitizeString(params.syllabusStorageUrl, 1500);

  try {
    // 1. Write parent roadmap first so topic create rule's exists() + get() Master Gate succeeds
    await setDoc(doc(db, 'roadmaps', roadmapId), roadmapPayload);

    // 2. Write parent topics first so /subtopics Master Gate (exists on /topics/{topicId}) passes
    const topicWrites: Array<{ ref: ReturnType<typeof doc>; data: Record<string, unknown> }> = [];
    const childWritesByTopic: Array<Array<{ ref: ReturnType<typeof doc>; data: Record<string, unknown> }>> = [];

    flatTopics.forEach((t, idx) => {
      const resolvedPrereqs: string[] = [];
      for (const pTitle of t.prerequisiteTitles) {
        const matchedId = titleToId.get(pTitle.toLowerCase());
        if (matchedId && matchedId !== t.id) {
          resolvedPrereqs.push(matchedId);
        }
      }
      if (resolvedPrereqs.length === 0 && idx > 0) {
        resolvedPrereqs.push(flatTopics[idx - 1].id);
      }

      const topicDoc: Record<string, unknown> = {
        id: t.id,
        userId: params.userId,
        roadmapId,
        stageOrUnitId: t.stageOrUnitId,
        stageOrUnitTitle: t.stageOrUnitTitle,
        orderIndex: t.orderIndex,
        title: t.title,
        description: t.description,
        subtopics: t.subtopics,
        prerequisites: resolvedPrereqs.slice(0, 3),
        prerequisiteTitles: t.prerequisiteTitles.slice(0, 3),
        isPrerequisiteBridge: t.isPrerequisiteBridge,
        learningObjectives: t.learningObjectives,
        practicalTasks: t.practicalTasks,
        suggestedProjects: t.suggestedProjects,
        status: idx === 0 ? 'unlocked' : 'locked',
        passingScore: 70,
        bestScore: 0,
        attemptsCount: 0,
        contentCached: Boolean(t.initialContent),
        ...(t.initialContent
          ? { content: { ...t.initialContent, contentVersion: TOPIC_CONTENT_VERSION } }
          : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      topicWrites.push({ ref: doc(db, 'topics', t.id), data: topicDoc });

      const topicChildWrites: Array<{ ref: ReturnType<typeof doc>; data: Record<string, unknown> }> = [];

      // Create normalized Subtopic documents linked by topicId & roadmapId with stable IDs
      t.subtopics.forEach((subTitle, subIdx) => {
        const subId = `${t.id}_sub_${subIdx}`.slice(0, SCHEMA_LIMITS.MAX_ID_LENGTH);
        const subContent = t.subtopicInitialContents?.[subIdx];
        topicChildWrites.push({
          ref: doc(db, 'subtopics', subId),
          data: {
            id: subId,
            userId: params.userId,
            roadmapId,
            topicId: t.id,
            orderIndex: subIdx,
            title: sanitizeString(subTitle, SCHEMA_LIMITS.MAX_TOPIC_TITLE),
            status: subIdx === 0 ? 'current' : 'pending',
            contentCached: Boolean(subContent),
            ...(subContent
              ? { content: { ...subContent, contentVersion: TOPIC_CONTENT_VERSION } }
              : {}),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        });
      });

      if (t.initialResources && t.initialResources.length > 0) {
        for (const r of t.initialResources.slice(0, 4)) {
          const resId = generateSafeId('res');
          topicChildWrites.push({
            ref: doc(db, 'learningResources', resId),
            data: {
              id: resId,
              userId: params.userId,
              roadmapId,
              topicId: t.id,
              title: sanitizeString(r.title, 200),
              resourceType: r.resourceType,
              platform: sanitizeString(r.platform, 100),
              url: sanitizeString(r.url, 1000),
              relevantTopic: sanitizeString(r.relevantTopic || t.title, 200),
              description: sanitizeString(r.description, 600),
              verificationStatus: r.verificationStatus,
              isCatalogItem: false,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
          });
        }
      }

      childWritesByTopic.push(topicChildWrites);
    });

    for (let i = 0; i < topicWrites.length; i += 350) {
      const batch = writeBatch(db);
      for (const item of topicWrites.slice(i, i + 350)) {
        batch.set(item.ref, item.data);
      }
      await batch.commit();
    }

    // Subtopic rules read parent topics; cap each batch at eight topics to stay within Firestore's 20-call rule limit.
    for (let i = 0; i < childWritesByTopic.length; i += 8) {
      const batch = writeBatch(db);
      for (const topicWritesForChildren of childWritesByTopic.slice(i, i + 8)) {
        for (const item of topicWritesForChildren) {
          batch.set(item.ref, item.data);
        }
      }
      await batch.commit();
    }

    await refreshLearningProgress(params.userId, `Created roadmap: ${params.title}`);
    return roadmapId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `roadmaps/${roadmapId}`);
  }
}

function getTimestampMillis(val: unknown): number {
  if (!val) return 0;
  if (typeof val === 'object' && val !== null && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  if (val instanceof Date) return val.getTime();
  return 0;
}

export async function getUserRoadmaps(userId: string): Promise<Roadmap[]> {
  try {
    const q = query(collection(db, 'roadmaps'), where('userId', '==', userId));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as Roadmap)
      .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'roadmaps');
  }
}

export async function standardizeExistingUserRoadmaps(userId: string): Promise<{
  roadmapsUpdated: number;
  topicsUpdated: number;
  subtopicsAdded: number;
}> {
  const [roadmapSnapshot, topicSnapshot, subtopicSnapshot] = await Promise.all([
    getDocs(query(collection(db, 'roadmaps'), where('userId', '==', userId))),
    getDocs(query(collection(db, 'topics'), where('userId', '==', userId))),
    getDocs(query(collection(db, 'subtopics'), where('userId', '==', userId))),
  ]);
  const roadmaps = roadmapSnapshot.docs.map((snapshot) => snapshot.data() as Roadmap);
  const topics = topicSnapshot.docs.map((snapshot) => snapshot.data() as Topic);
  const subtopics = subtopicSnapshot.docs.map((snapshot) => snapshot.data() as Subtopic);
  const subtopicsByTopic = new Map<string, Subtopic[]>();
  for (const subtopic of subtopics) {
    const topicSubtopics = subtopicsByTopic.get(subtopic.topicId) || [];
    topicSubtopics.push(subtopic);
    subtopicsByTopic.set(subtopic.topicId, topicSubtopics);
  }

  const writes: CurriculumMigrationWrite[][] = [];
  let roadmapsUpdated = 0;
  let topicsUpdated = 0;
  let subtopicsAdded = 0;

  for (const roadmap of roadmaps) {
    const subjectMatches = PREBUILT_ROADMAP_TEMPLATES.filter(
      (template) =>
        template.mode === roadmap.mode &&
        template.subjectOrSkill.toLowerCase() === roadmap.subjectOrSkill.toLowerCase(),
    );
    const template =
      PREBUILT_ROADMAP_TEMPLATES.find(
        (candidate) => candidate.mode === roadmap.mode && candidate.title === roadmap.title,
      ) || (subjectMatches.length === 1 ? subjectMatches[0] : undefined);
    const templateTopics = new Map(
      (template?.stagesOrUnits.flatMap((stage) => stage.topics) || []).map((topic) => [
        topic.title.toLowerCase(),
        topic,
      ]),
    );
    const roadmapTopics = topics.filter((topic) => topic.roadmapId === roadmap.id);
    const changedStatuses = new Map<string, Topic['status']>();

    for (const topic of roadmapTopics) {
      const sourceTopic = templateTopics.get(topic.title.toLowerCase()) || topic;
      const plan = buildStandardLearningPlan({
        mode: roadmap.mode,
        subjectOrSkill: roadmap.subjectOrSkill,
        stageTitle: topic.stageOrUnitTitle,
        topic: sourceTopic,
      });
      const mergeText = (existing: string[] | undefined, additions: string[], max: number, length: number) => {
        const merged = [...(existing || [])];
        const seen = new Set(merged.map((value) => value.toLowerCase()));
        for (const value of additions) {
          if (!seen.has(value.toLowerCase())) {
            merged.push(value);
            seen.add(value.toLowerCase());
          }
        }
        return merged
          .slice(0, max)
          .map((value) => sanitizeString(value, length))
          .filter(Boolean);
      };

      const existingSubtopics = (topic.subtopics || [])
        .filter((title) => title.trim())
        .slice(0, SCHEMA_LIMITS.MAX_SUBTOPICS);
      const existingSubtopicTitles = new Set(existingSubtopics.map((title) => title.toLowerCase()));
      const recommendedSubtopics = plan.subtopics
        .filter((title) => !existingSubtopicTitles.has(title.toLowerCase()))
        .slice(0, Math.max(0, SCHEMA_LIMITS.MAX_SUBTOPICS - existingSubtopics.length));
      const nextSubtopics = [...existingSubtopics, ...recommendedSubtopics]
        .map((title) => sanitizeString(title, 180))
        .filter(Boolean);
      const nextObjectives = mergeText(
        topic.learningObjectives,
        plan.learningObjectives,
        SCHEMA_LIMITS.MAX_OBJECTIVES,
        220,
      );
      const nextTasks = mergeText(topic.practicalTasks, plan.practicalTasks, 10, 250);
      const nextProjects = mergeText(topic.suggestedProjects, plan.suggestedProjects, 10, 250);
      const topicSubtopics = subtopicsByTopic.get(topic.id) || [];
      const subtopicByOrder = new Map(topicSubtopics.map((subtopic) => [subtopic.orderIndex, subtopic]));
      const hasCurrentSubtopic = topicSubtopics.some((subtopic) => subtopic.status === 'current');
      const isCompletedWithNewCurriculum =
        topic.status === 'completed' && recommendedSubtopics.length > 0;
      let currentAssigned = hasCurrentSubtopic;
      let nextSubtopicToStudyAssigned = false;
      const topicWrites: CurriculumMigrationWrite[] = [];

      nextSubtopics.forEach((title, orderIndex) => {
        if (subtopicByOrder.has(orderIndex)) return;
        const isNewCurriculumSubtopic = orderIndex >= existingSubtopics.length;
        let status: Subtopic['status'] = 'pending';
        if (topic.status === 'completed' && !isNewCurriculumSubtopic) {
          status = 'completed';
        } else if (
          (topic.status === 'unlocked' || isCompletedWithNewCurriculum) &&
          !currentAssigned &&
          (!nextSubtopicToStudyAssigned || isNewCurriculumSubtopic)
        ) {
          status = 'current';
          currentAssigned = true;
          nextSubtopicToStudyAssigned = true;
        }
        const id = generateSafeId('sub');
        topicWrites.push({
          type: 'set',
          ref: doc(db, 'subtopics', id),
          data: {
            id,
            userId,
            roadmapId: roadmap.id,
            topicId: topic.id,
            orderIndex,
            title,
            status,
            contentCached: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        });
        subtopicsAdded++;
      });

      const nextStatus = isCompletedWithNewCurriculum ? 'unlocked' : topic.status;
      const topicNeedsUpdate =
        JSON.stringify(existingSubtopics) !== JSON.stringify(nextSubtopics) ||
        JSON.stringify(topic.learningObjectives || []) !== JSON.stringify(nextObjectives) ||
        JSON.stringify(topic.practicalTasks || []) !== JSON.stringify(nextTasks) ||
        JSON.stringify(topic.suggestedProjects || []) !== JSON.stringify(nextProjects) ||
        nextStatus !== topic.status;
      if (topicNeedsUpdate) {
        topicWrites.push({
          type: 'update',
          ref: doc(db, 'topics', topic.id),
          data: {
            subtopics: nextSubtopics,
            learningObjectives: nextObjectives,
            practicalTasks: nextTasks,
            suggestedProjects: nextProjects,
            ...(nextStatus !== topic.status ? { status: nextStatus } : {}),
            updatedAt: serverTimestamp(),
          },
        });
        topicsUpdated++;
      }

      if (nextStatus !== topic.status) changedStatuses.set(topic.id, nextStatus);
      if (topicWrites.length > 0) writes.push(topicWrites);
    }

    const completedTopics = roadmapTopics.filter(
      (topic) => (changedStatuses.get(topic.id) || topic.status) === 'completed',
    ).length;
    const totalTopics = roadmapTopics.length || roadmap.totalTopics;
    const progressPercent =
      totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;
    const stagesOrUnits = (roadmap.stagesOrUnits || []).map((stage) => ({
      ...stage,
      description:
        stage.description?.trim() ||
        `Study ${stage.title} in the context of ${roadmap.subjectOrSkill}, building from concepts into applied practice.`,
    }));
    const roadmapNeedsUpdate =
      roadmap.totalTopics !== totalTopics ||
      roadmap.completedTopics !== completedTopics ||
      roadmap.progressPercent !== progressPercent ||
      JSON.stringify(roadmap.stagesOrUnits || []) !== JSON.stringify(stagesOrUnits);
    if (roadmapNeedsUpdate) {
      writes.push([{
        type: 'update',
        ref: doc(db, 'roadmaps', roadmap.id),
        data: {
          totalTopics,
          completedTopics,
          progressPercent,
          stagesOrUnits,
          updatedAt: serverTimestamp(),
        },
      }]);
      roadmapsUpdated++;
    }
  }

  let batch = writeBatch(db);
  let batchSize = 0;
  let groupsInBatch = 0;
  const maxGroupsPerBatch = 4;
  for (const group of writes) {
    if (batchSize + group.length > 450 || groupsInBatch >= maxGroupsPerBatch) {
      await batch.commit();
      batch = writeBatch(db);
      batchSize = 0;
      groupsInBatch = 0;
    }
    for (const write of group) {
      if (write.type === 'set') batch.set(write.ref, write.data);
      else batch.update(write.ref, write.data);
    }
    batchSize += group.length;
    groupsInBatch++;
  }
  if (batchSize > 0) await batch.commit();

  return { roadmapsUpdated, topicsUpdated, subtopicsAdded };
}

export async function getRoadmapWithTopics(roadmapId: string): Promise<{ roadmap: Roadmap | null; topics: Topic[] }> {
  try {
    const rmSnap = await getDoc(doc(db, 'roadmaps', roadmapId));
    if (!rmSnap.exists()) {
      return { roadmap: null, topics: [] };
    }
    const roadmap = rmSnap.data() as Roadmap;
    const topicsSnap = await getDocs(
      query(collection(db, 'topics'), where('userId', '==', roadmap.userId))
    );
    const topics = topicsSnap.docs
      .map((d) => d.data() as Topic)
      .filter((t) => t.roadmapId === roadmapId)
      .sort((a, b) => a.orderIndex - b.orderIndex);
    return { roadmap, topics };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `roadmaps/${roadmapId}`);
  }
}

export async function getTopicById(topicId: string): Promise<Topic | null> {
  try {
    const snap = await getDoc(doc(db, 'topics', topicId));
    return snap.exists() ? (snap.data() as Topic) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `topics/${topicId}`);
  }
}

export async function saveTopicContent(topicId: string, content: TopicContent): Promise<void> {
  try {
    await updateDoc(doc(db, 'topics', topicId), {
      content: { ...content, contentVersion: TOPIC_CONTENT_VERSION },
      contentCached: true,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `topics/${topicId}`);
  }
}

export async function getRoadmapSubtopics(userId: string, roadmapId: string): Promise<Subtopic[]> {
  return (await getAllUserSubtopics(userId))
    .filter((subtopic) => subtopic.roadmapId === roadmapId)
    .sort((a, b) => a.orderIndex - b.orderIndex);
}

export async function ensureTopicSubtopics(params: {
  userId: string;
  topic: Topic;
}): Promise<Subtopic[]> {
  const { userId, topic } = params;
  try {
    const snap = await getDocs(query(collection(db, 'subtopics'), where('userId', '==', userId)));
    const existing = snap.docs
      .map((d) => d.data() as Subtopic)
      .filter((s) => s.topicId === topic.id)
      .sort((a, b) => a.orderIndex - b.orderIndex);

    if (existing.length > 0) {
      // Ensure unlocked topics always have a clear 'current' subtopic if any are still pending
      if (topic.status !== 'completed') {
        const hasCurrent = existing.some((s) => s.status === 'current');
        const firstPending = existing.find((s) => s.status === 'pending');
        if (!hasCurrent && firstPending) {
          await updateDoc(doc(db, 'subtopics', firstPending.id), {
            status: 'current',
            updatedAt: serverTimestamp(),
          });
          return existing.map((s) => (s.id === firstPending.id ? { ...s, status: 'current' } : s));
        }
      }
      return existing;
    }

    // Backfill / lazy migrate legacy topics into stable /subtopics/{topicId}_sub_{idx} records
    const titles =
      topic.subtopics && topic.subtopics.length > 0
        ? topic.subtopics.slice(0, SCHEMA_LIMITS.MAX_SUBTOPICS)
        : [topic.title];
    const batch = writeBatch(db);
    const created: Subtopic[] = [];

    titles.forEach((rawTitle, idx) => {
      const subId = `${topic.id}_sub_${idx}`.slice(0, SCHEMA_LIMITS.MAX_ID_LENGTH);
      const status: Subtopic['status'] =
        topic.status === 'completed' ? 'completed' : idx === 0 ? 'current' : 'pending';
      const payload = {
        id: subId,
        userId,
        roadmapId: topic.roadmapId,
        topicId: topic.id,
        orderIndex: idx,
        title: sanitizeString(rawTitle, SCHEMA_LIMITS.MAX_TOPIC_TITLE) || topic.title,
        status,
        contentCached: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      batch.set(doc(db, 'subtopics', subId), payload);
      created.push({
        id: subId,
        userId,
        roadmapId: topic.roadmapId,
        topicId: topic.id,
        orderIndex: idx,
        title: payload.title,
        status,
        contentCached: false,
      });
    });

    await batch.commit();
    return created;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `subtopics/${topic.id}`);
  }
}

export async function saveSubtopicContent(subtopicId: string, content: TopicContent): Promise<void> {
  try {
    await updateDoc(doc(db, 'subtopics', subtopicId), {
      content: { ...content, contentVersion: TOPIC_CONTENT_VERSION },
      contentCached: true,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `subtopics/${subtopicId}`);
  }
}

export async function setActiveSubtopic(subtopicId: string, allSubtopics: Subtopic[]): Promise<Subtopic[]> {
  const target = allSubtopics.find((s) => s.id === subtopicId);
  if (!target || target.status !== 'pending') {
    return allSubtopics;
  }
  try {
    const batch = writeBatch(db);
    const updated = allSubtopics.map((s) => {
      if (s.id === subtopicId) {
        batch.update(doc(db, 'subtopics', s.id), {
          status: 'current',
          updatedAt: serverTimestamp(),
        });
        return { ...s, status: 'current' as const };
      }
      if (s.status === 'current') {
        batch.update(doc(db, 'subtopics', s.id), {
          status: 'pending',
          updatedAt: serverTimestamp(),
        });
        return { ...s, status: 'pending' as const };
      }
      return s;
    });
    await batch.commit();
    return updated;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `subtopics/${subtopicId}`);
  }
}

export async function markSubtopicCompleted(
  subtopicId: string,
  allSubtopics: Subtopic[]
): Promise<{ updated: Subtopic[]; nextSubtopic: Subtopic | null; allCompleted: boolean }> {
  const sorted = [...allSubtopics].sort((a, b) => a.orderIndex - b.orderIndex);
  const targetIdx = sorted.findIndex((s) => s.id === subtopicId);
  if (targetIdx === -1) {
    return { updated: sorted, nextSubtopic: null, allCompleted: sorted.every((s) => s.status === 'completed') };
  }

  // Find the next uncompleted subtopic (prefer sequentially after target, then any earlier incomplete)
  const afterNext = sorted.slice(targetIdx + 1).find((s) => s.status !== 'completed') || null;
  const anyNext = afterNext || sorted.find((s) => s.id !== subtopicId && s.status !== 'completed') || null;

  try {
    const batch = writeBatch(db);
    const updated = sorted.map((s) => {
      if (s.id === subtopicId) {
        if (s.status !== 'completed') {
          batch.update(doc(db, 'subtopics', s.id), {
            status: 'completed',
            updatedAt: serverTimestamp(),
          });
        }
        return { ...s, status: 'completed' as const };
      }
      if (anyNext && s.id === anyNext.id) {
        if (s.status !== 'current') {
          batch.update(doc(db, 'subtopics', s.id), {
            status: 'current',
            updatedAt: serverTimestamp(),
          });
        }
        return { ...s, status: 'current' as const };
      }
      if (s.status === 'current') {
        batch.update(doc(db, 'subtopics', s.id), {
          status: 'pending',
          updatedAt: serverTimestamp(),
        });
        return { ...s, status: 'pending' as const };
      }
      return s;
    });

    await batch.commit();
    const allCompleted = updated.every((s) => s.status === 'completed');
    return {
      updated,
      nextSubtopic: anyNext ? updated.find((s) => s.id === anyNext.id) || null : null,
      allCompleted,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `subtopics/${subtopicId}`);
  }
}

export async function getTopicResources(userId: string, topicId: string): Promise<LearningResource[]> {
  try {
    const q = query(collection(db, 'learningResources'), where('userId', '==', userId));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as LearningResource)
      .filter((r) => r.topicId === topicId);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'learningResources');
  }
}

export async function saveTopicResources(params: {
  userId: string;
  roadmapId: string;
  topicId: string;
  subtopicId?: string;
  resources: Array<{
    title: string;
    resourceType: 'youtube' | 'documentation' | 'article' | 'tutorial' | 'reference';
    platform: string;
    url: string;
    relevantTopic: string;
    description: string;
    verificationStatus: 'verified' | 'ai_suggested' | 'unable_to_verify';
  }>;
}): Promise<LearningResource[]> {
  try {
    const batch = writeBatch(db);
    const saved: LearningResource[] = [];
    for (const r of params.resources) {
      const id = generateSafeId('res');
      const payload: Record<string, unknown> = {
        id,
        userId: params.userId,
        roadmapId: params.roadmapId,
        topicId: params.topicId,
        ...(params.subtopicId ? { subtopicId: params.subtopicId } : {}),
        title: sanitizeString(r.title, 200),
        resourceType: r.resourceType,
        platform: sanitizeString(r.platform, 100),
        url: sanitizeString(r.url, 1000),
        relevantTopic: sanitizeString(r.relevantTopic, 200),
        description: sanitizeString(r.description, 600),
        verificationStatus: r.verificationStatus,
        isCatalogItem: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      batch.set(doc(db, 'learningResources', id), payload);
      saved.push(payload as unknown as LearningResource);
    }
    await batch.commit();
    return saved;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'learningResources');
  }
}

export async function saveGeneratedAssessment(assessment: Omit<Assessment, 'createdAt'>): Promise<void> {
  try {
    await setDoc(doc(db, 'assessments', assessment.id), {
      ...assessment,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `assessments/${assessment.id}`);
  }
}

export async function getTopicAttempts(userId: string, topicId: string): Promise<AssessmentAttempt[]> {
  try {
    const q = query(collection(db, 'assessmentAttempts'), where('userId', '==', userId));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as AssessmentAttempt)
      .filter((a) => a.topicId === topicId)
      .sort((a, b) => b.attemptNumber - a.attemptNumber);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'assessmentAttempts');
  }
}

export async function getUserAttempts(userId: string): Promise<AssessmentAttempt[]> {
  try {
    const q = query(collection(db, 'assessmentAttempts'), where('userId', '==', userId));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as AssessmentAttempt)
      .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'assessmentAttempts');
  }
}

export async function recordAssessmentOutcome(params: {
  userId: string;
  roadmap: Roadmap;
  topic: Topic;
  allTopics: Topic[];
  assessmentId: string;
  score: number;
  passed: boolean;
  weakConcepts: string[];
  resultsSummary: AssessmentAttempt['resultsSummary'];
}): Promise<{ attemptId: string; unlockedTopicTitles: string[] }> {
  const attemptId = generateSafeId('att');
  const nextAttemptNumber = (params.topic.attemptsCount || 0) + 1;
  const newBestScore = Math.max(params.topic.bestScore || 0, params.score);
  const unlockedTopicTitles: string[] = [];

  try {
    const batch = writeBatch(db);

    // 1. Create immutable attempt record
    batch.set(doc(db, 'assessmentAttempts', attemptId), {
      id: attemptId,
      userId: params.userId,
      roadmapId: params.roadmap.id,
      topicId: params.topic.id,
      assessmentId: params.assessmentId,
      score: params.score,
      passed: params.passed,
      attemptNumber: nextAttemptNumber,
      weakConcepts: params.weakConcepts.slice(0, 10),
      resultsSummary: params.resultsSummary.slice(0, 15),
      createdAt: serverTimestamp(),
    });

    const topicRef = doc(db, 'topics', params.topic.id);

    if (params.passed && params.topic.status !== 'completed') {
      // 2. Mark topic completed (verified by getAfter on assessmentAttempts/{attemptId})
      batch.update(topicRef, {
        status: 'completed',
        attemptsCount: nextAttemptNumber,
        bestScore: newBestScore,
        passedAttemptId: attemptId,
        updatedAt: serverTimestamp(),
      });

      // 3. Unlock eligible locked topics whose prerequisites are now all completed
      const completedSet = new Set(
        params.allTopics.filter((t) => t.status === 'completed').map((t) => t.id)
      );
      completedSet.add(params.topic.id);

      for (const candidate of params.allTopics) {
        if (candidate.status === 'locked') {
          const prereqs = candidate.prerequisites || [];
          const allPrereqsMet = prereqs.every((pid) => completedSet.has(pid));
          if (allPrereqsMet) {
            batch.update(doc(db, 'topics', candidate.id), {
              status: 'unlocked',
              updatedAt: serverTimestamp(),
            });
            unlockedTopicTitles.push(candidate.title);
          }
        }
      }
    } else {
      // Failed attempt or already completed review attempt: NEVER unlock or mark completed
      batch.update(topicRef, {
        attemptsCount: nextAttemptNumber,
        bestScore: newBestScore,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();

    // 4. Update parent roadmap progress metrics if newly completed
    if (params.passed && params.topic.status !== 'completed') {
      const completedCount = params.allTopics.filter((t) => t.status === 'completed' || t.id === params.topic.id).length;
      const total = Math.max(params.roadmap.totalTopics || params.allTopics.length, 1);
      const progressPercent = Math.min(100, Math.round((completedCount / total) * 100));
      await updateDoc(doc(db, 'roadmaps', params.roadmap.id), {
        completedTopics: completedCount,
        progressPercent,
        updatedAt: serverTimestamp(),
      });
    }

    await refreshLearningProgress(
      params.userId,
      params.passed
        ? `Passed ${params.topic.title} (${params.score}%)`
        : `Practiced ${params.topic.title} (${params.score}%)`
    );

    return { attemptId, unlockedTopicTitles };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `topics/${params.topic.id}`);
  }
}

export async function deleteRoadmapCascade(roadmapId: string, userId: string): Promise<void> {
  try {
    const [topicsSnap, subtopicsSnap] = await Promise.all([
      getDocs(query(collection(db, 'topics'), where('userId', '==', userId))),
      getDocs(query(collection(db, 'subtopics'), where('userId', '==', userId))),
    ]);
    const refsToDelete: ReturnType<typeof doc>[] = [];
    topicsSnap.forEach((d) => {
      if ((d.data() as Topic).roadmapId === roadmapId) {
        refsToDelete.push(d.ref);
      }
    });
    subtopicsSnap.forEach((d) => {
      if ((d.data() as Subtopic).roadmapId === roadmapId) {
        refsToDelete.push(d.ref);
      }
    });
    refsToDelete.push(doc(db, 'roadmaps', roadmapId));

    for (let i = 0; i < refsToDelete.length; i += 350) {
      const batch = writeBatch(db);
      for (const r of refsToDelete.slice(i, i + 350)) {
        batch.delete(r);
      }
      await batch.commit();
    }
    await refreshLearningProgress(userId);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `roadmaps/${roadmapId}`);
  }
}

export async function getAllUserTopics(userId: string): Promise<Topic[]> {
  try {
    const q = query(collection(db, 'topics'), where('userId', '==', userId));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Topic);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'topics');
  }
}

export async function getAllUserSubtopics(userId: string): Promise<Subtopic[]> {
  try {
    const q = query(collection(db, 'subtopics'), where('userId', '==', userId));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Subtopic);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'subtopics');
  }
}

export async function getOrCreateConversation(params: {
  userId: string;
  roadmapId: string;
  topicId: string;
  topicTitle: string;
}): Promise<Conversation> {
  const convId = `conv_${params.userId}_${params.topicId}`.slice(0, 120).replace(/[^a-zA-Z0-9_-]/g, '_');
  const convRef = doc(db, 'conversations', convId);
  try {
    const snap = await getDoc(convRef);
    if (snap.exists()) {
      return snap.data() as Conversation;
    }
    const payload = {
      id: convId,
      userId: params.userId,
      roadmapId: params.roadmapId,
      topicId: params.topicId,
      topicTitle: sanitizeString(params.topicTitle, 200),
      messages: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(convRef, payload);
    return { ...payload, messages: [] };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `conversations/${convId}`);
  }
}

export async function createConversation(params: {
  userId: string;
  roadmapId: string;
  topicId: string;
  topicTitle: string;
}): Promise<Conversation> {
  const conversationId = generateSafeId('conv');
  const createdAt = new Date();
  const payload = {
    id: conversationId,
    userId: params.userId,
    roadmapId: params.roadmapId,
    topicId: params.topicId,
    topicTitle: sanitizeString(params.topicTitle, 200),
    messages: [],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'conversations', conversationId), payload);
    return {
      ...payload,
      createdAt,
      updatedAt: createdAt,
      messages: [],
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `conversations/${conversationId}`);
  }
}

export async function getUserConversations(userId: string): Promise<Conversation[]> {
  try {
    const conversationsQuery = query(
      collection(db, 'conversations'),
      where('userId', '==', userId)
    );
    const snapshot = await getDocs(conversationsQuery);
    return snapshot.docs.map((conversationDoc) => ({
      ...conversationDoc.data(),
      id: conversationDoc.id,
    } as Conversation));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'conversations');
  }
}

export async function updateConversationMessages(conversationId: string, messages: ChatMessage[]): Promise<void> {
  try {
    await updateDoc(doc(db, 'conversations', conversationId), {
      messages: messages.slice(-50),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `conversations/${conversationId}`);
  }
}

export async function submitResourceReport(params: {
  userId: string;
  reporterEmail: string;
  resourceId?: string;
  resourceTitle: string;
  resourceUrl?: string;
  topicId?: string;
  roadmapId?: string;
  reason: string;
  details?: string;
}): Promise<void> {
  const id = generateSafeId('rep');
  try {
    const payload: Record<string, unknown> = {
      id,
      userId: params.userId,
      reporterEmail: sanitizeString(params.reporterEmail, 254),
      resourceTitle: sanitizeString(params.resourceTitle, 200),
      reason: sanitizeString(params.reason, 120),
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (params.resourceId) payload.resourceId = params.resourceId;
    if (params.resourceUrl) payload.resourceUrl = sanitizeString(params.resourceUrl, 1000);
    if (params.topicId) payload.topicId = params.topicId;
    if (params.roadmapId) payload.roadmapId = params.roadmapId;
    if (params.details) payload.details = sanitizeString(params.details, 1000);
    await setDoc(doc(db, 'reports', id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `reports/${id}`);
  }
}

// --- Admin Operations ---

export async function adminGetAllUsers(): Promise<UserProfile[]> {
  try {
    const snap = await getDocs(collection(db, 'users'));
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }
}

export async function adminGetStats(): Promise<{
  totalUsers: number;
  totalRoadmaps: number;
  totalAttempts: number;
  openReports: number;
  catalogResources: number;
  catalogTopics: number;
  roadmapTemplates: number;
  skillTemplates: number;
  academicTemplates: number;
}> {
  try {
    const [users, roadmaps, attempts, reports, resources, catTopics, templates] = await Promise.all([
      getDocs(collection(db, 'users')),
      getDocs(collection(db, 'roadmaps')),
      getDocs(collection(db, 'assessmentAttempts')),
      getDocs(collection(db, 'reports')),
      getDocs(query(collection(db, 'learningResources'), where('isCatalogItem', '==', true))),
      getDocs(collection(db, 'catalogTopics')),
      getDocs(collection(db, 'roadmapTemplates')),
    ]);
    const openReports = reports.docs.filter((d) => (d.data() as ResourceReport).status === 'open').length;
    const templatesById = new Map<string, RoadmapTemplate>(
      PREBUILT_ROADMAP_TEMPLATES.map((template) => [template.id, template])
    );
    templates.docs.forEach((snapshot) => {
      const template = snapshot.data() as RoadmapTemplate;
      if (template?.id) templatesById.set(template.id, template);
    });
    const allTemplates = Array.from(templatesById.values());
    return {
      totalUsers: users.size,
      totalRoadmaps: roadmaps.size,
      totalAttempts: attempts.size,
      openReports,
      catalogResources: resources.size,
      catalogTopics: catTopics.size,
      roadmapTemplates: allTemplates.length,
      skillTemplates: allTemplates.filter((template) => template.mode === 'skill').length,
      academicTemplates: allTemplates.filter((template) => template.mode === 'academic').length,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'adminStats');
  }
}

export async function adminGetAdmins(): Promise<Array<{ uid: string; email: string }>> {
  try {
    const snap = await getDocs(collection(db, 'admins'));
    return snap.docs.map((d) => d.data() as { uid: string; email: string });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'admins');
  }
}

export async function adminSetUserAdminStatus(params: {
  targetUid: string;
  targetEmail: string;
  grantedByUid: string;
  makeAdmin: boolean;
}): Promise<void> {
  try {
    if (params.makeAdmin) {
      await setDoc(doc(db, 'admins', params.targetUid), {
        uid: params.targetUid,
        email: params.targetEmail,
        grantedAt: serverTimestamp(),
        grantedBy: params.grantedByUid,
      });
    } else {
      await deleteDoc(doc(db, 'admins', params.targetUid));
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `admins/${params.targetUid}`);
  }
}

export async function getCatalogResources(): Promise<LearningResource[]> {
  try {
    const q = query(collection(db, 'learningResources'), where('isCatalogItem', '==', true));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as LearningResource);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'learningResources');
  }
}

export async function adminSaveCatalogResource(params: {
  id?: string;
  userId: string;
  title: string;
  resourceType: 'youtube' | 'documentation' | 'article' | 'tutorial' | 'reference';
  platform: string;
  url: string;
  relevantTopic: string;
  description: string;
  verificationStatus: 'verified' | 'ai_suggested' | 'unable_to_verify';
}): Promise<void> {
  const id = params.id || generateSafeId('catres');
  try {
    const refDoc = doc(db, 'learningResources', id);
    const exists = params.id ? (await getDoc(refDoc)).exists() : false;
    if (exists) {
      await updateDoc(refDoc, {
        title: sanitizeString(params.title, 200),
        resourceType: params.resourceType,
        platform: sanitizeString(params.platform, 100),
        url: sanitizeString(params.url, 1000),
        relevantTopic: sanitizeString(params.relevantTopic, 200),
        description: sanitizeString(params.description, 600),
        verificationStatus: params.verificationStatus,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(refDoc, {
        id,
        userId: params.userId,
        title: sanitizeString(params.title, 200),
        resourceType: params.resourceType,
        platform: sanitizeString(params.platform, 100),
        url: sanitizeString(params.url, 1000),
        relevantTopic: sanitizeString(params.relevantTopic, 200),
        description: sanitizeString(params.description, 600),
        verificationStatus: params.verificationStatus,
        isCatalogItem: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `learningResources/${id}`);
  }
}

export async function adminDeleteCatalogResource(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'learningResources', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `learningResources/${id}`);
  }
}

export async function getCatalogTopics(): Promise<CatalogTopic[]> {
  try {
    const snap = await getDocs(collection(db, 'catalogTopics'));
    return snap.docs.map((d) => d.data() as CatalogTopic);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'catalogTopics');
  }
}

export async function adminSaveCatalogTopic(params: {
  id?: string;
  title: string;
  category: string;
  skillLevel: 'Beginner' | 'Intermediate' | 'Advanced';
  prerequisites: string[];
  description: string;
}): Promise<void> {
  const id = params.id || generateSafeId('cattop');
  try {
    const refDoc = doc(db, 'catalogTopics', id);
    const exists = params.id ? (await getDoc(refDoc)).exists() : false;
    if (exists) {
      await updateDoc(refDoc, {
        title: sanitizeString(params.title, 200),
        category: sanitizeString(params.category, 120),
        skillLevel: params.skillLevel,
        prerequisites: params.prerequisites.slice(0, 15),
        description: sanitizeString(params.description, 1000),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(refDoc, {
        id,
        title: sanitizeString(params.title, 200),
        category: sanitizeString(params.category, 120),
        skillLevel: params.skillLevel,
        prerequisites: params.prerequisites.slice(0, 15),
        description: sanitizeString(params.description, 1000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `catalogTopics/${id}`);
  }
}

export async function adminDeleteCatalogTopic(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'catalogTopics', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `catalogTopics/${id}`);
  }
}

export async function adminGetAllReports(): Promise<ResourceReport[]> {
  try {
    const snap = await getDocs(collection(db, 'reports'));
    return snap.docs
      .map((d) => d.data() as ResourceReport)
      .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'reports');
  }
}

export async function adminUpdateReportStatus(
  reportId: string,
  status: ReportStatus,
  adminNotes: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'reports', reportId), {
      status,
      adminNotes: sanitizeString(adminNotes, 1000),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `reports/${reportId}`);
  }
}

// --- Pre-Stored Roadmap Templates Library ---

function buildTemplateDocPayload(tpl: Omit<RoadmapTemplate, 'createdAt' | 'updatedAt'>, isUpdate = false): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    id: tpl.id,
    title: sanitizeString(tpl.title, SCHEMA_LIMITS.MAX_TITLE),
    mode: tpl.mode,
    subjectOrSkill: sanitizeString(tpl.subjectOrSkill, SCHEMA_LIMITS.MAX_TITLE),
    skillLevel: tpl.skillLevel,
    category: sanitizeString(tpl.category, 100),
    description: sanitizeString(tpl.description, 500),
    topicsCount: Math.max(1, Math.min(100, Math.floor(tpl.topicsCount))),
    stagesOrUnits: tpl.stagesOrUnits.slice(0, SCHEMA_LIMITS.MAX_STAGES),
    updatedAt: serverTimestamp(),
  };
  if (!isUpdate) {
    payload.createdAt = serverTimestamp();
  }
  if (tpl.learningGoal) payload.learningGoal = sanitizeString(tpl.learningGoal, SCHEMA_LIMITS.MAX_GOAL);
  if (tpl.preferredLanguage) payload.preferredLanguage = sanitizeString(tpl.preferredLanguage, 60);
  if (typeof tpl.estimatedHours === 'number' && tpl.estimatedHours >= 1) {
    payload.estimatedHours = Math.min(1000, Math.floor(tpl.estimatedHours));
  }
  return payload;
}

function getTemplateCurriculumSignature(stages: RoadmapTemplate['stagesOrUnits']): string {
  return JSON.stringify(
    stages.map((stage) => [
      stage.id,
      stage.title,
      stage.description || '',
      stage.order,
      stage.topics.map((topic) => [
        topic.id,
        topic.title,
        topic.description,
        topic.subtopics,
        topic.prerequisiteTitles || [],
        Boolean(topic.isPrerequisiteBridge),
        topic.learningObjectives,
        topic.practicalTasks || [],
        topic.suggestedProjects || [],
      ]),
    ]),
  );
}

export async function syncPrebuiltTemplatesToFirestore(
  isAdminUser: boolean,
  forceUpdate = false
): Promise<{ synced: number; total: number }> {
  if (!isAdminUser) {
    return { synced: 0, total: PREBUILT_ROADMAP_TEMPLATES.length };
  }
  try {
    const existingSnap = await getDocs(collection(db, 'roadmapTemplates'));
    const existingById = new Map<string, RoadmapTemplate>();
    existingSnap.docs.forEach((d) => {
      existingById.set(d.id, d.data() as RoadmapTemplate);
    });

    const toCreate: RoadmapTemplate[] = [];
    const toUpdate: RoadmapTemplate[] = [];

    for (const tpl of PREBUILT_ROADMAP_TEMPLATES) {
      const existing = existingById.get(tpl.id);
      if (!existing) {
        toCreate.push(tpl);
      } else if (
        forceUpdate ||
        existing.topicsCount !== tpl.topicsCount ||
        (existing.stagesOrUnits?.length || 0) !== tpl.stagesOrUnits.length ||
        existing.title !== tpl.title ||
        existing.description !== tpl.description ||
        existing.learningGoal !== tpl.learningGoal ||
        getTemplateCurriculumSignature(existing.stagesOrUnits || []) !==
          getTemplateCurriculumSignature(tpl.stagesOrUnits)
      ) {
        toUpdate.push(tpl);
      }
    }

    const CHUNK_SIZE = 10;
    const ops: Array<{ type: 'create' | 'update'; tpl: RoadmapTemplate }> = [
      ...toCreate.map((tpl) => ({ type: 'create' as const, tpl })),
      ...toUpdate.map((tpl) => ({ type: 'update' as const, tpl })),
    ];

    for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
      const chunk = ops.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const op of chunk) {
        const refDoc = doc(db, 'roadmapTemplates', op.tpl.id);
        if (op.type === 'create') {
          batch.set(refDoc, buildTemplateDocPayload(op.tpl, false));
        } else {
          batch.update(refDoc, buildTemplateDocPayload(op.tpl, true));
        }
      }
      await batch.commit();
    }

    return { synced: ops.length, total: PREBUILT_ROADMAP_TEMPLATES.length };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'roadmapTemplates');
  }
}

export async function getRoadmapTemplates(requireFirestore = false): Promise<RoadmapTemplate[]> {
  const byId = new Map<string, RoadmapTemplate>();
  for (const tpl of PREBUILT_ROADMAP_TEMPLATES) {
    byId.set(tpl.id, tpl);
  }
  try {
    const snap = await getDocs(collection(db, 'roadmapTemplates'));
    snap.docs.forEach((d) => {
      const data = d.data() as RoadmapTemplate;
      if (data && data.id) {
        byId.set(data.id, data);
      }
    });
  } catch (err) {
    if (requireFirestore) {
      handleFirestoreError(err, OperationType.LIST, 'roadmapTemplates');
    }
    console.warn('Using bundled prebuilt roadmap library fallback:', err);
  }
  return Array.from(byId.values(), standardizeRoadmapTemplate);
}

export async function cloneTemplateToUserRoadmap(userId: string, template: RoadmapTemplate): Promise<string> {
  // Flatten topics first so each topic can reference the next topic title in its study notes
  const orderedTopics: Array<{ stageIdx: number; topicIdx: number; title: string }> = [];
  template.stagesOrUnits.forEach((stage, sIdx) => {
    stage.topics.forEach((t, tIdx) => {
      orderedTopics.push({ stageIdx: sIdx, topicIdx: tIdx, title: t.title });
    });
  });

  const flatTitleIndex = new Map<string, string>();
  orderedTopics.forEach((entry, idx) => {
    const next = orderedTopics[idx + 1];
    if (next) {
      flatTitleIndex.set(`${entry.stageIdx}:${entry.topicIdx}`, next.title);
    }
  });

  const stagesOrUnits = template.stagesOrUnits.map((stage, sIdx) => ({
    id: generateSafeId(`stg${sIdx}`),
    title: stage.title,
    description:
      stage.description ||
      `Study ${stage.title} in the context of ${template.subjectOrSkill}, building from concepts into applied practice.`,
    order: stage.order ?? sIdx,
    topics: stage.topics.map((t, tIdx) => {
      const nextTitle = flatTitleIndex.get(`${sIdx}:${tIdx}`);
      const curriculum = buildStandardLearningPlan({
        mode: template.mode,
        subjectOrSkill: template.subjectOrSkill,
        stageTitle: stage.title,
        topic: t,
      });
      const normalizedTopic = { ...t, ...curriculum };
      const subList = curriculum.subtopics;
      return {
        id: generateSafeId('top'),
        title: t.title,
        description: t.description,
        subtopics: subList,
        prerequisiteTitles: t.prerequisiteTitles || [],
        isPrerequisiteBridge: Boolean(t.isPrerequisiteBridge),
        learningObjectives: curriculum.learningObjectives,
        practicalTasks: curriculum.practicalTasks,
        suggestedProjects: curriculum.suggestedProjects,
        initialContent: buildStarterTopicContent(template, stage, normalizedTopic, nextTitle),
        subtopicInitialContents: subList.map((subTitle, subIdx) =>
          buildStarterSubtopicContent({
            subjectOrSkill: template.subjectOrSkill,
            category: template.category,
            learningGoal: template.learningGoal,
            parentTopicTitle: t.title,
            subtopicTitle: subTitle,
            nextSubtopicTitle: subList[subIdx + 1] || nextTitle,
            practicalTask: curriculum.practicalTasks[0],
            suggestedProject: curriculum.suggestedProjects[0],
          })
        ),
        initialResources: getPrebuiltTopicResources(template, t),
      };
    }),
  }));

  return createRoadmapWithTopics({
    userId,
    title: template.title,
    mode: template.mode,
    subjectOrSkill: template.subjectOrSkill,
    skillLevel: template.skillLevel,
    learningGoal: template.learningGoal || template.description,
    preferredLanguage: template.preferredLanguage || 'English',
    stagesOrUnits,
  });
}

export async function adminSaveRoadmapTemplate(
  template: Omit<RoadmapTemplate, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<string> {
  const id = template.id || generateSafeId('tpl');
  try {
    const refDoc = doc(db, 'roadmapTemplates', id);
    const existing = template.id ? await getDoc(refDoc) : null;
    if (existing && existing.exists()) {
      await updateDoc(refDoc, buildTemplateDocPayload({ ...template, id }, true));
    } else {
      await setDoc(refDoc, buildTemplateDocPayload({ ...template, id }, false));
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `roadmapTemplates/${id}`);
  }
}

export async function adminDeleteRoadmapTemplate(templateId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'roadmapTemplates', templateId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `roadmapTemplates/${templateId}`);
  }
}

