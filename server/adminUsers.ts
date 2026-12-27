import { createHash, randomUUID } from 'node:crypto';
import { FieldPath, FieldValue, type Firestore, type QueryDocumentSnapshot } from 'firebase-admin/firestore';
import { BOOTSTRAPPED_ADMIN_EMAIL } from '../src/constants/admin';
import { hasAdminAccess } from '../src/utils/adminAuthorization';

type Account = {
  uid: string;
  email?: string;
  emailVerified: boolean;
  disabled: boolean;
  displayName?: string;
  photoURL?: string;
  metadata?: { creationTime: string };
};

export interface AccountAuth {
  getUser(uid: string): Promise<Account>;
  listUsers(limit: number, token?: string): Promise<{ users: Account[]; pageToken?: string }>;
  updateUser(uid: string, changes: { disabled: boolean }): Promise<unknown>;
  deleteUser(uid: string): Promise<void>;
}

export type AccountStorageCleanup = (uid: string) => Promise<void>;

interface AccountStorageFile {
  delete(options: { ignoreNotFound: boolean }): Promise<unknown>;
}

interface AccountStorageBucket {
  getFiles(options: { prefix: string }): Promise<[AccountStorageFile[], ...unknown[]]>;
}

function errorCode(error: unknown): number | string {
  if (typeof error !== 'object' || error === null || !('code' in error)) return 'unknown';
  const code = error.code;
  return typeof code === 'number' || typeof code === 'string' ? code : 'unknown';
}

function isMissingStorageBucket(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const details = error as { code?: unknown; statusCode?: unknown; errors?: unknown };
  if (details.code === 404 || details.code === '404' || details.statusCode === 404) return true;
  return Array.isArray(details.errors) && details.errors.some(
    detail => typeof detail === 'object' && detail !== null &&
      'reason' in detail && detail.reason === 'notFound',
  );
}

export function createAccountStorageCleanup(
  getBucketName: () => string | undefined,
  getBucket: () => AccountStorageBucket,
): AccountStorageCleanup {
  return async uid => {
    if (!getBucketName()?.trim()) {
      console.warn(JSON.stringify({
        event: 'account_storage_cleanup_skipped',
        reason: 'bucket_not_configured',
      }));
      return;
    }

    let files: AccountStorageFile[];
    try {
      [files] = await getBucket().getFiles({ prefix: `syllabi/${uid}/` });
    } catch (error) {
      if (isMissingStorageBucket(error)) {
        console.warn(JSON.stringify({
          event: 'account_storage_cleanup_skipped',
          reason: 'bucket_not_found',
        }));
        return;
      }
      console.error(JSON.stringify({
        event: 'account_storage_cleanup_failed',
        operation: 'list_user_prefix',
        errorCode: errorCode(error),
      }));
      throw error;
    }

    for (let index = 0; index < files.length; index += 100) {
      try {
        await Promise.all(
          files.slice(index, index + 100).map(file => file.delete({ ignoreNotFound: true })),
        );
      } catch (error) {
        console.error(JSON.stringify({
          event: 'account_storage_cleanup_failed',
          operation: 'delete_user_files',
          errorCode: errorCode(error),
        }));
        throw error;
      }
    }
  };
}

export class AccountError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

const primary = (account: Account) => account.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;
const missing = (error: unknown) => (error as { code?: string })?.code === 'auth/user-not-found';

async function deletePrivateRecords(db: Firestore, uid: string) {
  const key = createHash('sha256').update(uid).digest('hex');
  const collections = [
    'roadmaps', 'topics', 'subtopics', 'assessments', 'assessmentSessions',
    'activeAssessmentSessions', 'assessmentAttempts', 'conversations', 'reports',
    'learningResources', 'generatedContentCache', 'studyPlanners', 'learningProgress', 'aiUsageDaily',
  ];
  for (const name of collections) {
    const cache = name === 'generatedContentCache';
    // Usage keys are date-prefixed. Read only user document IDs, never global counters.
    const usage = name === 'aiUsageDaily';
    const collection = db.collection(name);
    const query = usage
      ? collection.orderBy(FieldPath.documentId()).startAt('user_').endBefore('user~').select().limit(250)
      : collection.where(cache ? 'createdBy' : 'userId', '==', uid).limit(250);
    let cursor: QueryDocumentSnapshot | undefined;
    for (;;) {
      const page = await (cursor ? query.startAfter(cursor) : query).get();
      const batch = db.batch();
      let count = 0;
      for (const doc of page.docs) {
        if (usage && !doc.id.endsWith('_' + key)) continue;
        if (cache && doc.get('scope') !== 'private') continue;
        if (name === 'learningResources' && doc.get('isCatalogItem') === true) continue;
        // Abort and retry if ownership or sharing changed since the query.
        batch.delete(doc.ref, { lastUpdateTime: doc.updateTime });
        count++;
      }
      if (count) await batch.commit();
      if (page.size < 250) break;
      cursor = page.docs[page.size - 1];
    }
  }
  await db.doc('aiConcurrencyLeases/user_' + key).delete();
}

export class AdminUsers {
  constructor(
    private db: Firestore,
    private auth: AccountAuth,
    private deleteStorageFiles: AccountStorageCleanup,
  ) {}

  private async authorize(uid: string) {
    const actor = await this.auth.getUser(uid);
    const check = async (tx: FirebaseFirestore.Transaction) => {
      const [role, lock] = await tx.getAll(this.db.doc('admins/' + uid), this.db.doc('accountLocks/' + uid));
      if (actor.disabled || lock.exists || !hasAdminAccess(actor.email ?? null, actor.emailVerified, role.exists)) {
        throw new AccountError(403, 'Verified administrator access required.');
      }
    };
    await this.db.runTransaction(check);
    return check;
  }

  async list(actor: { uid: string; email: string; emailVerified: boolean }) {
    const accounts = new Map<string, Account>();
    let readOnly = false;
    try {
      await this.authorize(actor.uid);
      let token: string | undefined;
      do {
        const page = await this.auth.listUsers(1000, token);
        for (const account of page.users) accounts.set(account.uid, account);
        token = page.pageToken;
      } while (token);
    } catch (error) {
      if ((error as { code?: string })?.code !== 'auth/insufficient-permission') throw error;
      // Only expose Firestore profiles to verified admins when Auth lookup is unavailable.
      const [role, lock] = await this.db.getAll(
        this.db.doc('admins/' + actor.uid), this.db.doc('accountLocks/' + actor.uid),
      );
      if (lock.exists || !hasAdminAccess(actor.email, actor.emailVerified, role.exists)) {
        throw new AccountError(403, 'Verified administrator access required.');
      }
      accounts.clear();
      readOnly = true;
    }
    const [profiles, roles, locks] = await Promise.all(
      ['users', 'admins', 'accountLocks'].map(name => this.db.collection(name).get()),
    );
    const admins = new Set(roles.docs.map(doc => doc.id));
    const states = new Map(locks.docs.map(doc => [doc.id, doc.get('state')]));
    const records = new Map(profiles.docs.map(doc => [doc.id, doc.data()]));
    const ids = new Set([...records.keys(), ...accounts.keys()]);
    for (const [id, state] of states) if (state === 'deleting') ids.add(id);
    const users = Array.from(ids, id => {
      const account = accounts.get(id);
      const profile = records.get(id);
      const isPrimary = account ? primary(account) : readOnly && profile?.email === BOOTSTRAPPED_ADMIN_EMAIL;
      return {
        uid: id, email: account?.email || profile?.email || '',
        displayName: profile?.displayName || account?.displayName || id,
        photoURL: profile?.photoURL || account?.photoURL,
        createdAt: profile?.createdAt?.toMillis?.() ?? Date.parse(account?.metadata?.creationTime || ''),
        primary: isPrimary,
        admin: admins.has(id) || isPrimary,
        disabled: !!account?.disabled || states.has(id),
        deleting: states.get(id) === 'deleting',
        missing: !readOnly && !account,
        verified: !!account?.emailVerified,
      };
    });
    return { users, readOnly };
  }

  async change(actor: string, body: Record<string, unknown>) {
    const check = await this.authorize(actor);
    const { uid, action, confirmUid } = body;
    if (typeof uid !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(uid) ||
        typeof action !== 'string' || !['grant', 'revoke', 'disable', 'enable', 'delete'].includes(action)) {
      throw new AccountError(400, 'Invalid account action.');
    }
    if (uid === actor) throw new AccountError(403, 'You cannot change your own account here.');
    if (action === 'delete' && confirmUid !== uid) throw new AccountError(400, 'Confirm the account to delete.');
    const account = await this.auth.getUser(uid).catch(error => {
      if (missing(error)) return null;
      throw error;
    });
    if (account && primary(account)) throw new AccountError(403, 'The primary admin is protected.');
    const role = this.db.doc('admins/' + uid);
    const lock = this.db.doc('accountLocks/' + uid);
    const deleting = action === 'delete';
    const operation = randomUUID();
    const state = deleting ? 'deleting' : 'disabled';
    await this.db.runTransaction(async tx => {
      // Another active admin must remain. Reading the caller's role and lock
      // here serializes reciprocal removals, including concurrent disables.
      await check(tx);
      const current = await tx.get(lock);
      if (current.get('busyUntil') > Date.now()) throw new AccountError(409, 'Account update in progress. Retry later.');
      if (current.get('state') === 'deleted' || (!account && !(deleting && current.get('state') === 'deleting'))) {
        throw new AccountError(404, 'Account unavailable.');
      }
      if (current.get('state') === 'deleting' && !deleting) throw new AccountError(409, 'Retry deletion first.');
      if (action === 'grant') {
        if (!account?.emailVerified || !account.email || account.disabled || current.exists) {
          throw new AccountError(409, 'Only active, verified users can be granted access.');
        }
        tx.set(role, { uid, email: account.email, grantedAt: FieldValue.serverTimestamp(), grantedBy: actor });
      } else if (action === 'revoke') {
        tx.delete(role);
      } else {
        tx.set(lock, { state, operation, busyUntil: Date.now() + 300000 });
        if (deleting) tx.delete(role);
      }
    });
    if (action === 'grant' || action === 'revoke') return;
    let failureStage = 'auth_account_update';
    try {
      if (account) await this.auth.updateUser(uid, { disabled: action !== 'enable' });
      if (deleting) {
        failureStage = 'firestore_private_cleanup';
        await deletePrivateRecords(this.db, uid);
        failureStage = 'storage_private_cleanup';
        await this.deleteStorageFiles(uid);
        failureStage = 'auth_account_delete';
        if (account) await this.auth.deleteUser(uid).catch(error => { if (!missing(error)) throw error; });
      }
      failureStage = deleting ? 'deletion_finalization' : 'account_state_finalization';
      await this.db.runTransaction(async tx => {
        if ((await tx.get(lock)).get('operation') !== operation) throw new Error('Update superseded');
        if (deleting) {
          // Keep only the denial marker so old tokens cannot recreate private data.
          tx.delete(this.db.doc('users/' + uid));
          tx.set(lock, { state: 'deleted' });
        } else if (action === 'enable') {
          tx.delete(lock);
        } else {
          tx.set(lock, { state });
        }
      });
    } catch (error) {
      console.error(JSON.stringify({
        event: 'admin_account_action_failed',
        action,
        operation,
        stage: failureStage,
        errorCode: errorCode(error),
      }));
      try {
        await this.db.runTransaction(async tx => {
          if ((await tx.get(lock)).get('operation') === operation) tx.update(lock, { busyUntil: 0 });
        });
      } catch (unlockError) {
        console.error(JSON.stringify({
          event: 'admin_account_retry_unlock_failed',
          operation,
          errorCode: errorCode(unlockError),
        }));
      }
      throw new AccountError(503, deleting
        ? 'Deletion incomplete. Access remains blocked. Retry deletion to finish cleanup.'
        : 'Account update incomplete. Refresh and retry the action.');
    }
  }
}
