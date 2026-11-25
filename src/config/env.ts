import { z } from "zod";

/**
 * Public (browser-safe) configuration. Next.js only inlines NEXT_PUBLIC_*
 * variables that are referenced literally, so each one is listed by name.
 *
 * NEXT_PUBLIC_DATA_SOURCE picks where telemetry comes from:
 *   "mock"     → generated demo data, no Firebase needed (development only)
 *   "firebase" → the Realtime Database the ESP32 writes to
 */
const clientEnvSchema = z
  .object({
    NEXT_PUBLIC_DATA_SOURCE: z.enum(["mock", "firebase"]).default("mock"),
    NEXT_PUBLIC_FIREBASE_API_KEY: z.string().optional(),
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: z.string().optional(),
    NEXT_PUBLIC_FIREBASE_DATABASE_URL: z.string().optional(),
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: z.string().optional(),
    NEXT_PUBLIC_FIREBASE_APP_ID: z.string().optional(),
  })
  .refine(
    (env) =>
      env.NEXT_PUBLIC_DATA_SOURCE === "mock" ||
      Boolean(
        env.NEXT_PUBLIC_FIREBASE_API_KEY &&
          env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN &&
          env.NEXT_PUBLIC_FIREBASE_DATABASE_URL &&
          env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
      ),
    { message: "NEXT_PUBLIC_DATA_SOURCE=firebase requires the NEXT_PUBLIC_FIREBASE_* variables. See .env.example." },
  );

export const clientEnv = clientEnvSchema.parse({
  NEXT_PUBLIC_DATA_SOURCE: process.env.NEXT_PUBLIC_DATA_SOURCE || undefined,
  NEXT_PUBLIC_FIREBASE_API_KEY: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  NEXT_PUBLIC_FIREBASE_DATABASE_URL: process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL,
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  NEXT_PUBLIC_FIREBASE_APP_ID: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
});

export type DataSource = (typeof clientEnv)["NEXT_PUBLIC_DATA_SOURCE"];

export const dataSource: DataSource = clientEnv.NEXT_PUBLIC_DATA_SOURCE;
