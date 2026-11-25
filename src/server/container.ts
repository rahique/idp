import "server-only";
import { systemClock } from "@/core/ports/devices";
import { PairingService } from "@/core/services/pairing-service";
import { sha256Hasher } from "@/infrastructure/crypto/sha256-hasher";
import { AdminBoxStore } from "@/infrastructure/rtdb/admin-box-store";
import { AdminDeviceRegistry } from "@/infrastructure/rtdb/admin-device-registry";
import { AdminRateLimiter } from "@/infrastructure/rtdb/admin-rate-limiter";
import { getAdminDatabase } from "@/lib/firebase/admin";

/** 5 pairing attempts per user per 10 minutes (a 6-char secret has ~2 billion values). */
const PAIRING_ATTEMPTS = 5;
const PAIRING_WINDOW_MS = 10 * 60 * 1000;

/**
 * Server-side composition root: wires concrete adapters into services.
 * Route handlers ask for services here instead of constructing them.
 */
export function getPairingService(): PairingService {
  const db = getAdminDatabase();
  return new PairingService({
    registry: new AdminDeviceRegistry(db),
    hasher: sha256Hasher,
    boxes: new AdminBoxStore(db),
    rateLimiter: new AdminRateLimiter(db, systemClock, PAIRING_ATTEMPTS, PAIRING_WINDOW_MS),
    clock: systemClock,
  });
}
