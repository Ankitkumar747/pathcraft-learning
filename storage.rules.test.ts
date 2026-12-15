import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { after, afterEach, before, test } from 'node:test';
import { deleteApp as deleteAdminApp, initializeApp as initializeAdminApp } from 'firebase-admin/app';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';
import {
  connectAuthEmulator,
  getAuth,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import { deleteApp, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  connectStorageEmulator,
  deleteObject,
  getBytes,
  getStorage,
  ref,
  uploadBytes,
  type FirebaseStorage,
} from 'firebase/storage';

if (!(process.env.GCLOUD_PROJECT || '').startsWith('demo-')) {
  throw new Error('Storage Rules tests must run against a demo-project emulator.');
}

const projectId = process.env.GCLOUD_PROJECT!;
const adminApp = initializeAdminApp({ projectId }, `storage-rules-admin-${process.pid}`);
const adminAuth = getAdminAuth(adminApp);
const appName = `storage-rules-client-${process.pid}`;
let clientApp: FirebaseApp;
let clientAuth: ReturnType<typeof getAuth>;
let storage: FirebaseStorage;
let userIds: string[] = [];
let testPaths: string[] = [];

before(async () => {
  clientApp = initializeApp(
    {
      apiKey: 'fake-api-key',
      authDomain: `${projectId}.firebaseapp.com`,
      projectId,
      storageBucket: `${projectId}.appspot.com`,
      appId: `1:${projectId}:web:storage-rules-test`,
    },
    appName,
  );
  clientAuth = getAuth(clientApp);
  connectAuthEmulator(clientAuth, 'http://127.0.0.1:9099', { disableWarnings: true });
  storage = getStorage(clientApp);
  connectStorageEmulator(storage, '127.0.0.1', 9199);
});

after(async () => {
  await deleteApp(clientApp);
  await deleteAdminApp(adminApp);
});

afterEach(async () => {
  if (clientAuth.currentUser) {
    for (const path of testPaths) {
      try {
        await deleteObject(ref(storage, path));
      } catch (error) {
        if (
          typeof error !== 'object' ||
          error === null ||
          !('code' in error) ||
          error.code !== 'storage/object-not-found'
        ) {
          throw error;
        }
      }
    }
    await signOut(clientAuth);
  }
  await Promise.all(userIds.map((uid) => adminAuth.deleteUser(uid)));
  userIds = [];
  testPaths = [];
});

async function signInAs(uid: string): Promise<void> {
  const email = `${uid}@example.test`;
  const password = randomBytes(32).toString('hex');
  await adminAuth.createUser({ uid, email, password, emailVerified: true });
  userIds.push(uid);
  await signInWithEmailAndPassword(clientAuth, email, password);
}

test('a learner can upload, read, overwrite, and delete their own roadmap PDF', async () => {
  const ownerId = `owner-${process.pid}`;
  const storagePath = `syllabi/${ownerId}/roadmap1.pdf`;
  testPaths.push(storagePath);
  await signInAs(ownerId);

  await uploadBytes(ref(storage, storagePath), new Uint8Array([37, 80, 68, 70]), {
    contentType: 'application/pdf',
  });
  assert.deepEqual(
    Array.from(new Uint8Array(await getBytes(ref(storage, storagePath)))),
    [37, 80, 68, 70],
  );
  await uploadBytes(ref(storage, storagePath), new Uint8Array([1, 2, 3]), {
    contentType: 'application/pdf',
  });
  await deleteObject(ref(storage, storagePath));
});

test('Storage Rules reject anonymous, cross-owner, wrong-path, wrong-type, and oversized writes', async () => {
  const ownerId = `owner-${process.pid}`;
  const otherId = `other-${process.pid}`;
  const ownPath = `syllabi/${ownerId}/roadmap1.pdf`;
  const crossOwnerPath = `syllabi/${otherId}/roadmap1.pdf`;
  testPaths.push(ownPath);
  await signInAs(ownerId);

  await assert.rejects(
    uploadBytes(ref(storage, crossOwnerPath), new Uint8Array([1]), {
      contentType: 'application/pdf',
    }),
  );
  await assert.rejects(
    uploadBytes(ref(storage, `private/${ownerId}/roadmap1.pdf`), new Uint8Array([1]), {
      contentType: 'application/pdf',
    }),
  );
  await assert.rejects(
    uploadBytes(ref(storage, ownPath), new Uint8Array([1]), {
      contentType: 'text/plain',
    }),
  );
  await assert.rejects(
    uploadBytes(ref(storage, ownPath), new Uint8Array(10 * 1024 * 1024 + 1), {
      contentType: 'application/pdf',
    }),
  );

  await signOut(clientAuth);
  await assert.rejects(
    uploadBytes(ref(storage, ownPath), new Uint8Array([1]), {
      contentType: 'application/pdf',
    }),
  );
});
