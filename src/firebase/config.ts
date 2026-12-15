import { initializeApp } from 'firebase/app';
import firebaseConfig from '../../firebase-applet-config.json';
import { BOOTSTRAPPED_ADMIN_EMAIL } from '../constants/admin';

export const firebaseEmulatorsEnabled =
  import.meta.env.DEV && import.meta.env.VITE_USE_FIREBASE_EMULATORS === 'true';

export const appConfig = {
  ...firebaseConfig,
  ...(firebaseEmulatorsEnabled
    ? {
        projectId: 'demo-pathcraft',
        authDomain: 'demo-pathcraft.firebaseapp.com',
        storageBucket: 'demo-pathcraft.appspot.com',
      }
    : {}),
  ...(typeof window !== 'undefined' &&
  !firebaseEmulatorsEnabled &&
  window.location.hostname === 'pathcraft-learning.vercel.app'
    ? { authDomain: window.location.hostname }
    : {}),
};
export const app = initializeApp(appConfig);

export { BOOTSTRAPPED_ADMIN_EMAIL };
