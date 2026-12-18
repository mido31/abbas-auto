import { initializeApp, type FirebaseOptions } from 'firebase/app';
import {
  initializeAppCheck,
  ReCaptchaV3Provider,
  type AppCheck,
} from 'firebase/app-check';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import appletConfig from '../firebase-applet-config.json';

function readViteEnv(key: string): string {
  const env = import.meta.env as Record<string, unknown>;
  const val = env[key];
  return typeof val === 'string' ? val.trim() : '';
}

function validOrEmpty(val: string, pattern: RegExp): string {
  return pattern.test(val) ? val : '';
}

const rawEnvApiKey = readViteEnv('VITE_FIREBASE_API_KEY');
const rawEnvAuthDomain = readViteEnv('VITE_FIREBASE_AUTH_DOMAIN');
const rawEnvProjectId = readViteEnv('VITE_FIREBASE_PROJECT_ID');
const rawEnvStorageBucket = readViteEnv('VITE_FIREBASE_STORAGE_BUCKET');
const rawEnvMessagingSenderId = readViteEnv('VITE_FIREBASE_MESSAGING_SENDER_ID');
const rawEnvAppId = readViteEnv('VITE_FIREBASE_APP_ID');
const rawEnvDatabaseId = readViteEnv('VITE_FIREBASE_DATABASE_ID');
const rawEnvRecaptchaSiteKey = readViteEnv('VITE_FIREBASE_RECAPTCHA_SITE_KEY');

const envApiKey = validOrEmpty(rawEnvApiKey, /^AIza[0-9A-Za-z_-]{20,}$/);
const envAuthDomain = validOrEmpty(rawEnvAuthDomain, /^[a-z0-9.-]+\.[a-z]{2,}$/i);
const envProjectId = validOrEmpty(rawEnvProjectId, /^[a-z][a-z0-9-]{4,}$/);
const envStorageBucket = validOrEmpty(rawEnvStorageBucket, /^[a-z0-9._-]+\.[a-z]{2,}$/i);
const envMessagingSenderId = validOrEmpty(rawEnvMessagingSenderId, /^\d{6,}$/);
const envAppId = validOrEmpty(rawEnvAppId, /^\d+:\d+:(web|ios|android):[a-zA-Z0-9]+$/);
const envDatabaseId =
  rawEnvDatabaseId === '(default)' || /^[a-z][a-z0-9-]{3,}$/.test(rawEnvDatabaseId)
    ? rawEnvDatabaseId
    : '';
const envRecaptchaSiteKey = validOrEmpty(rawEnvRecaptchaSiteKey, /^6L[0-9A-Za-z_-]{30,}$/);

// Only use VITE_FIREBASE_* overrides as a complete coherent set; otherwise fall back cleanly to firebase-applet-config.json
const hasCompleteValidEnvConfig = Boolean(
  envApiKey && envAuthDomain && envProjectId && envAppId
);

const firebaseConfig: FirebaseOptions = hasCompleteValidEnvConfig
  ? {
      apiKey: envApiKey,
      authDomain: envAuthDomain,
      projectId: envProjectId,
      storageBucket: envStorageBucket || appletConfig.storageBucket || '',
      messagingSenderId: envMessagingSenderId || appletConfig.messagingSenderId || '',
      appId: envAppId,
    }
  : {
      apiKey: appletConfig.apiKey || '',
      authDomain: appletConfig.authDomain || '',
      projectId: appletConfig.projectId || '',
      storageBucket: appletConfig.storageBucket || '',
      messagingSenderId: appletConfig.messagingSenderId || '',
      appId: appletConfig.appId || '',
    };

const databaseId = hasCompleteValidEnvConfig
  ? envDatabaseId || appletConfig.firestoreDatabaseId || ''
  : appletConfig.firestoreDatabaseId || '';
const recaptchaSiteKey = envRecaptchaSiteKey || appletConfig.recaptchaSiteKey || '';

const missingRequiredKeys = (
  [
    ['VITE_FIREBASE_API_KEY', firebaseConfig.apiKey],
    ['VITE_FIREBASE_AUTH_DOMAIN', firebaseConfig.authDomain],
    ['VITE_FIREBASE_PROJECT_ID', firebaseConfig.projectId],
    ['VITE_FIREBASE_APP_ID', firebaseConfig.appId],
  ] as const
)
  .filter(([, value]) => !value)
  .map(([key]) => key);

if (missingRequiredKeys.length > 0) {
  console.error(
    `[ABBAS AUTO] Missing required Firebase configuration: ${missingRequiredKeys.join(', ')}. Configure them in your .env file or hosting environment.`
  );
} else if (import.meta.env.DEV && !hasCompleteValidEnvConfig) {
  console.warn(
    '[ABBAS AUTO] Using firebase-applet-config.json in dev because VITE_FIREBASE_* env vars are unset or non-Firebase placeholders.'
  );
}

export const app = initializeApp(firebaseConfig);

// Initialize App Check immediately after initializeApp() and before Firestore/Auth calls.
if (import.meta.env.DEV === true && typeof window !== 'undefined') {
  (
    self as unknown as { FIREBASE_APPCHECK_DEBUG_TOKEN?: boolean }
  ).FIREBASE_APPCHECK_DEBUG_TOKEN = true;
}

export let appCheck: AppCheck | null = null;

if (typeof window !== 'undefined') {
  if (recaptchaSiteKey) {
    appCheck = initializeAppCheck(app, {
      provider: new ReCaptchaV3Provider(recaptchaSiteKey),
      isTokenAutoRefreshEnabled: true,
    });
  } else if (import.meta.env.DEV) {
    console.warn(
      '[ABBAS AUTO] VITE_FIREBASE_RECAPTCHA_SITE_KEY is empty — Firebase App Check is disabled in dev.'
    );
  }
}

export const db =
  databaseId && databaseId !== '(default)'
    ? getFirestore(app, databaseId)
    : getFirestore(app);

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: Array<{
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }>;
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData.map((provider) => ({
          providerId: provider.providerId,
          displayName: provider.displayName,
          email: provider.email,
          photoUrl: provider.photoURL,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();
