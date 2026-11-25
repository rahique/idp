import "server-only";
import { z } from "zod";

/**
 * Server-only secrets. Importing this file from a Client Component fails the
 * build (`server-only`), so the service account can never reach the browser.
 */
const serverEnvSchema = z.object({
  /** Base64-encoded service account JSON from Firebase console → Project settings → Service accounts. */
  FIREBASE_SERVICE_ACCOUNT_BASE64: z.string().min(1).optional(),
  FIREBASE_DATABASE_URL: z.url().optional(),
});

export const serverEnv = serverEnvSchema.parse({
  FIREBASE_SERVICE_ACCOUNT_BASE64: process.env.FIREBASE_SERVICE_ACCOUNT_BASE64 || undefined,
  FIREBASE_DATABASE_URL: process.env.FIREBASE_DATABASE_URL || undefined,
});

export function isAdminConfigured(): boolean {
  return Boolean(serverEnv.FIREBASE_SERVICE_ACCOUNT_BASE64 && serverEnv.FIREBASE_DATABASE_URL);
}
