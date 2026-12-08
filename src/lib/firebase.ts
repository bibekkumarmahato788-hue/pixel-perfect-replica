import { initializeApp, getApps } from 'firebase/app';
import { getAuth, onAuthStateChanged } from 'firebase/auth';
const config = {apiKey: import.meta.env['VITE_FIREBASE_API_KEY'], authDomain: import.meta.env['VITE_FIREBASE_AUTH_DOMAIN'], projectId: import.meta.env['VITE_FIREBASE_PROJECT_ID'], storageBucket: import.meta.env['VITE_FIREBASE_STORAGE_BUCKET'], appId: import.meta.env['VITE_FIREBASE_APP_ID']};
export const firebaseConfigured = Boolean(config.apiKey && config.authDomain && config.projectId && config.appId);
export function citizenAuth() {
  if (!firebaseConfigured) throw new Error('Sign-in is not available yet. The project owner needs to connect Firebase.');
  return getAuth(getApps()[0] ?? initializeApp(config));
}
export async function getCitizen() {
  if (!firebaseConfigured) return null;
  const auth = citizenAuth();
  await auth.authStateReady();
  return auth.currentUser;
}
export {onAuthStateChanged};
