import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase/firestore';
import { handleFirestoreError, OperationType } from '../firebase/errorHandling';
import { SCHEMA_LIMITS, sanitizeString } from '../firebase/schemaConstants';
import { hasAdminAccess } from '../utils/adminAuthorization';
import type { UserProfile } from '../types/models';

export async function checkIsAdmin(
  uid: string,
  email: string | null,
  emailVerified: boolean,
): Promise<boolean> {
  if (!emailVerified) return false;
  if (hasAdminAccess(email, true, false)) return true;
  const snapshot = await getDoc(doc(db, 'admins', uid));
  return hasAdminAccess(email, true, snapshot.exists());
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
    const cleanName = sanitizeString(
      params.displayName || params.email.split('@')[0] || 'Learner',
      SCHEMA_LIMITS.MAX_DISPLAY_NAME,
    );
    const cleanEmail = sanitizeString(params.email, SCHEMA_LIMITS.MAX_EMAIL);
    const cleanPhoto = params.photoURL
      ? sanitizeString(params.photoURL, SCHEMA_LIMITS.MAX_URL)
      : undefined;

    if (existing.exists()) return existing.data() as UserProfile;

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
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${params.uid}`);
  }
}
