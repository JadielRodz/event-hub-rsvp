import { initializeApp, type FirebaseApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, type Auth } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore, type Firestore } from 'firebase/firestore';
import { connectStorageEmulator, getStorage, type FirebaseStorage } from 'firebase/storage';

export interface FirebaseWebConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
}

/** Public web config only. Never put a service account or private key here. */
export function readFirebaseConfig(): FirebaseWebConfig | null {
  const fromEnv: FirebaseWebConfig = {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY ?? '',
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ?? '',
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID ?? '',
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ?? '',
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? '',
    appId: import.meta.env.VITE_FIREBASE_APP_ID ?? '',
  };
  const emulator = import.meta.env.VITE_USE_FIREBASE_EMULATOR === 'true';
  if (emulator) {
    return {
      apiKey: fromEnv.apiKey || 'demo-api-key',
      authDomain: fromEnv.authDomain || '127.0.0.1',
      projectId: fromEnv.projectId || 'demo-synathrozo',
      storageBucket: fromEnv.storageBucket || 'demo-synathrozo.appspot.com',
      messagingSenderId: fromEnv.messagingSenderId || '000000000000',
      appId: fromEnv.appId || '1:000000000000:web:demo',
    };
  }
  if (!fromEnv.apiKey || !fromEnv.projectId || !fromEnv.appId || !fromEnv.storageBucket)
    return null;
  return fromEnv;
}

export interface FirebaseServices {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
  storage: FirebaseStorage;
  config: FirebaseWebConfig;
}

let services: FirebaseServices | null = null;

export function getFirebase(): FirebaseServices {
  if (services) return services;
  const config = readFirebaseConfig();
  if (!config) {
    throw new Error(
      'Firebase web config is missing. Set the VITE_FIREBASE_* variables, or run with VITE_USE_MOCK_API=true.',
    );
  }
  const app = initializeApp(config);
  const auth = getAuth(app);
  const db = getFirestore(app);
  const storage = getStorage(app);
  if (import.meta.env.VITE_USE_FIREBASE_EMULATOR === 'true') {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
    connectStorageEmulator(storage, '127.0.0.1', 9199);
  }
  services = { app, auth, db, storage, config };
  return services;
}

export function emailFunctionUrl(): string {
  const override = import.meta.env.VITE_EMAIL_FUNCTION_URL;
  if (override) return override;
  const config = readFirebaseConfig();
  if (!config) return '';
  if (import.meta.env.VITE_USE_FIREBASE_EMULATOR === 'true') {
    return `http://127.0.0.1:5001/${config.projectId}/us-central1/sendInvitationEmail`;
  }
  return `https://us-central1-${config.projectId}.cloudfunctions.net/sendInvitationEmail`;
}
