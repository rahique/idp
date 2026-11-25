import "server-only";
import { cert, getApp, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { getDatabase, type Database } from "firebase-admin/database";
import { isAdminConfigured, serverEnv } from "@/config/server-env";
import { AppError } from "@/core/errors/app-error";

const ADMIN_APP_NAME = "admin";

function getAdminApp(): App {
  if (!isAdminConfigured()) {
    throw new AppError("NOT_CONFIGURED", "Firebase Admin is not configured. See .env.example.");
  }
  if (getApps().some((app) => app.name === ADMIN_APP_NAME)) return getApp(ADMIN_APP_NAME);

  const serviceAccount = JSON.parse(
    Buffer.from(serverEnv.FIREBASE_SERVICE_ACCOUNT_BASE64!, "base64").toString("utf8"),
  );
  return initializeApp(
    { credential: cert(serviceAccount), databaseURL: serverEnv.FIREBASE_DATABASE_URL },
    ADMIN_APP_NAME,
  );
}

export function getAdminAuth(): Auth {
  return getAuth(getAdminApp());
}

export function getAdminDatabase(): Database {
  return getDatabase(getAdminApp());
}
