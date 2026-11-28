import { initializeApp, type FirebaseApp } from 'firebase/app';
import { initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, connectAuthEmulator, type Auth } from 'firebase/auth';
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager, connectFirestoreEmulator, type Firestore,
} from 'firebase/firestore';
import { firebaseConfig } from '../firebaseConfig';

export const useEmulator = import.meta.env.VITE_EMULATOR === '1';
export const configured = useEmulator || !!firebaseConfig;

let app: FirebaseApp | undefined, auth: Auth | undefined, db: Firestore | undefined;

if (configured) {
  app = initializeApp(useEmulator ? { apiKey: 'demo', projectId: 'demo-logbook', appId: 'demo' } : firebaseConfig!);
  // No popup/redirect resolver: email + password only, which works reliably in iOS home screen apps.
  auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });
  // Full offline copy in IndexedDB, shared between tabs. Reads and writes work with no signal and sync later.
  db = initializeFirestore(app, { ignoreUndefinedProperties: true, localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
  if (useEmulator) {
    const host = location.hostname;
    connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
    connectFirestoreEmulator(db, host, 8080);
  }
}

export { app, auth, db };
