import { DEFAULT_THRESHOLDS } from "@/core/domain/box";
import { parsePairingCode, type BoxSetup } from "@/core/domain/pairing";
import { normalizeShelves } from "@/core/domain/shelf";
import { AppError } from "@/core/errors/app-error";
import type { BoxRepository } from "@/core/ports/boxes";
import type { BoxPairing } from "@/core/ports/pairing";

/**
 * DEVELOPMENT ONLY. Accepts any correctly formatted code, so the pairing UI can
 * be exercised without Firebase. Real codes are checked server-side.
 */
export class MockBoxPairing implements BoxPairing {
  constructor(private readonly boxes: BoxRepository) {}

  async pair(rawCode: string, setup: BoxSetup): Promise<{ boxId: string }> {
    const code = parsePairingCode(rawCode);
    if (!code) throw new AppError("VALIDATION", "That pairing code is not in the expected format.");
    await this.boxes.saveBox({
      id: code.deviceId,
      deviceId: code.deviceId,
      name: setup.name.trim() || code.deviceId,
      description: "",
      location: "",
      thresholds: DEFAULT_THRESHOLDS,
      shelves: normalizeShelves(setup.shelves),
      createdAt: Date.now(),
    });
    return { boxId: code.deviceId };
  }

  async unpair(boxId: string): Promise<void> {
    await this.boxes.deleteBox(boxId);
  }
}
