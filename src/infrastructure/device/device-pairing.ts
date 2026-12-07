import { DEFAULT_THRESHOLDS } from "@/core/domain/box";
import { parsePairingCode, type BoxSetup } from "@/core/domain/pairing";
import { normalizeShelves } from "@/core/domain/shelf";
import { AppError } from "@/core/errors/app-error";
import type { BoxRepository } from "@/core/ports/boxes";
import type { BoxPairing } from "@/core/ports/pairing";
import type { DeviceApi } from "./device-api";

/**
 * Connects the ESP32 on the local network: the board itself checks the secret in
 * the code (it shows its full code on its display and in its serial log).
 */
export class DevicePairing implements BoxPairing {
  constructor(
    private readonly api: DeviceApi,
    private readonly boxes: BoxRepository,
  ) {}

  async pair(rawCode: string, setup: BoxSetup): Promise<{ boxId: string }> {
    const code = parsePairingCode(rawCode);
    if (!code) throw new AppError("VALIDATION", "That pairing code is not in the expected format.");

    const { deviceId } = await this.api.pair(code.secret);
    if (deviceId !== code.deviceId) {
      throw new AppError(
        "NOT_FOUND",
        `This code is for ${code.deviceId}, but the board at this address is ${deviceId}. Use the code on its display.`,
      );
    }

    await this.boxes.saveBox({
      id: deviceId,
      deviceId,
      name: setup.name.trim() || deviceId,
      description: "",
      location: "",
      thresholds: DEFAULT_THRESHOLDS,
      shelves: normalizeShelves(setup.shelves),
      createdAt: Date.now(),
    });
    return { boxId: deviceId };
  }

  async unpair(boxId: string): Promise<void> {
    await this.boxes.deleteBox(boxId);
  }
}
