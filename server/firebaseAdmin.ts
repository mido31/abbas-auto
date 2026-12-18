import fs from 'node:fs';
import path from 'node:path';
import { getApp, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';

interface AppletFirebaseConfig {
  projectId?: string;
  firestoreDatabaseId?: string;
}

function loadFallbackConfig(): AppletFirebaseConfig {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const raw = fs.readFileSync(configPath, 'utf-8');
      return JSON.parse(raw) as AppletFirebaseConfig;
    }
  } catch {
    // Ignore missing or unreadable local applet config
  }
  return {};
}

function validOrEmpty(val: string | undefined, pattern: RegExp): string {
  const trimmed = (val || '').trim();
  return pattern.test(trimmed) ? trimmed : '';
}

const fallback = loadFallbackConfig();
const hasValidViteEnvSet = Boolean(
  validOrEmpty(process.env.VITE_FIREBASE_API_KEY, /^AIza[0-9A-Za-z_-]{20,}$/) &&
    validOrEmpty(process.env.VITE_FIREBASE_PROJECT_ID, /^[a-z][a-z0-9-]{4,}$/) &&
    validOrEmpty(process.env.VITE_FIREBASE_APP_ID, /^\d+:\d+:(web|ios|android):[a-zA-Z0-9]+$/)
);

const envServerProjectId = validOrEmpty(process.env.FIREBASE_PROJECT_ID, /^[a-z][a-z0-9-]{4,}$/);
const envViteProjectId = hasValidViteEnvSet
  ? validOrEmpty(process.env.VITE_FIREBASE_PROJECT_ID, /^[a-z][a-z0-9-]{4,}$/)
  : '';

const resolvedProjectId =
  envServerProjectId || envViteProjectId || (fallback.projectId || '').trim();

const rawServerDbId = (process.env.FIREBASE_DATABASE_ID || '').trim();
const envServerDbId =
  rawServerDbId === '(default)' || /^[a-z][a-z0-9-]{3,}$/.test(rawServerDbId)
    ? rawServerDbId
    : '';
const rawViteDbId = hasValidViteEnvSet ? (process.env.VITE_FIREBASE_DATABASE_ID || '').trim() : '';
const envViteDbId =
  rawViteDbId === '(default)' || /^[a-z][a-z0-9-]{3,}$/.test(rawViteDbId) ? rawViteDbId : '';

const resolvedDatabaseId =
  envServerDbId || envViteDbId || (fallback.firestoreDatabaseId || '').trim();

function getAdminApp(): App {
  if (getApps().length > 0) {
    return getApp();
  }
  return resolvedProjectId
    ? initializeApp({ projectId: resolvedProjectId })
    : initializeApp();
}

export const adminApp: App = getAdminApp();
export const adminAuth: Auth = getAuth(adminApp);

export function getAdminDb(): Firestore {
  if (resolvedDatabaseId && resolvedDatabaseId !== '(default)') {
    return getFirestore(adminApp, resolvedDatabaseId);
  }
  return getFirestore(adminApp);
}
