import { applicationDefault, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const currentDirectory = path.dirname(fileURLToPath(import.meta.url));
const firebaseConfig = JSON.parse(
  fs.readFileSync(path.resolve(currentDirectory, '../firebase-applet-config.json'), 'utf8'),
) as { projectId?: string; firestoreDatabaseId?: string; storageBucket?: string };

function requireConfigValue(value: string | undefined, name: string): string {
  if (!value) {
    throw new Error(`Firebase ${name} is required by the server.`);
  }
  return value;
}

const projectId = requireConfigValue(firebaseConfig.projectId, 'project ID');
const firestoreDatabaseId = requireConfigValue(firebaseConfig.firestoreDatabaseId, 'Firestore database ID');
const storageBucketName = firebaseConfig.storageBucket?.trim() || undefined;

function getAdminApp() {
  const existing = getApps().find((app) => app.name === 'pathcraft-server');
  if (existing) return existing;
  return initializeApp(
    {
      credential: applicationDefault(),
      projectId,
      ...(storageBucketName ? { storageBucket: storageBucketName } : {}),
    },
    'pathcraft-server',
  );
}

export function getFirebaseAdminAuth() {
  return getAuth(getAdminApp());
}

export function getFirebaseAdminFirestore() {
  return getFirestore(getAdminApp(), firestoreDatabaseId);
}

export function getFirebaseAdminStorageBucket() {
  if (!storageBucketName) throw new Error('Firebase Storage bucket is not configured.');
  return getStorage(getAdminApp()).bucket(storageBucketName);
}

export function getFirebaseAdminStorageBucketName(): string | undefined {
  return storageBucketName;
}
