import "server-only";
import { PairingService } from "@/core/services/pairing-service";
import { sha256Hasher } from "@/infrastructure/crypto/sha256-hasher";
import { AdminDeviceRegistry } from "@/infrastructure/rtdb/admin-device-registry";
import { getAdminDatabase } from "@/lib/firebase/admin";

/**
 * Server-side composition root: wires concrete adapters into services.
 * Route handlers ask for services here instead of constructing them.
 */
export function getPairingService(): PairingService {
  return new PairingService(new AdminDeviceRegistry(getAdminDatabase()), sha256Hasher);
}
