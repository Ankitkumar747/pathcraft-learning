import { connectStorageEmulator, getStorage } from 'firebase/storage';
import { app, firebaseEmulatorsEnabled } from './config';

export const storage = getStorage(app);
if (firebaseEmulatorsEnabled) {
  connectStorageEmulator(storage, '127.0.0.1', 9199);
}
