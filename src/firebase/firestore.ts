import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { app, firebaseEmulatorsEnabled } from './config';

export const db = firebaseEmulatorsEnabled
  ? getFirestore(app)
  : getFirestore(app, firebaseConfig.firestoreDatabaseId);

if (firebaseEmulatorsEnabled) {
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
}
