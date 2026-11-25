import "server-only";
import { AppError } from "@/core/errors/app-error";
import { getAdminAuth } from "@/lib/firebase/admin";

/** Verifies the `Authorization: Bearer <Firebase ID token>` header and returns the user's UID. */
export async function requireUser(request: Request): Promise<string> {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice("Bearer ".length) : null;
  if (!token) throw new AppError("UNAUTHENTICATED", "Sign in to continue.");

  const auth = getAdminAuth(); // throws NOT_CONFIGURED (503), which must not look like a bad token
  try {
    const decoded = await auth.verifyIdToken(token);
    return decoded.uid;
  } catch {
    throw new AppError("UNAUTHENTICATED", "Your session has expired. Sign in again.");
  }
}
