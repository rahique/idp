import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { getDatabase, type Database } from "firebase/database";
import { clientEnv } from "@/config/env";

/**
 * Browser Firebase SDK. These values are public by design: access is
 * controlled by Firebase Auth and the Realtime Database security rules
 * (`database.rules.json`), not by hiding the config.
 */
function getFirebaseApp(): FirebaseApp {
  if (getApps().length > 0) return getApp();
  return initializeApp({
    apiKey: clientEnv.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: clientEnv.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    databaseURL: clientEnv.NEXT_PUBLIC_FIREBASE_DATABASE_URL,
    projectId: clientEnv.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    appId: clientEnv.NEXT_PUBLIC_FIREBASE_APP_ID,
  });
}

export function getClientAuth(): Auth {
  return getAuth(getFirebaseApp());
}

export function getClientDatabase(): Database {
  return getDatabase(getFirebaseApp());
}
