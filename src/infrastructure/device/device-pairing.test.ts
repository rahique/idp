import { describe, expect, it, vi } from "vitest";
import type { Box } from "@/core/domain/box";
import { AppError } from "@/core/errors/app-error";
import type { BoxRepository } from "@/core/ports/boxes";
import type { DeviceApi } from "./device-api";
import { DevicePairing } from "./device-pairing";

function setup(pair: DeviceApi["pair"]) {
  const saved: Box[] = [];
  const boxes = {
    saveBox: vi.fn(async (box: Box) => void saved.push(box)),
    deleteBox: vi.fn(async () => {}),
    subscribeBoxes: vi.fn(),
  } as unknown as BoxRepository;
  const api = { pair: vi.fn(pair) } as unknown as DeviceApi;
  return { pairing: new DevicePairing(api, boxes), api, saved };
}

describe("DevicePairing", () => {
  it("asks the board to check the secret, then adds the box", async () => {
    const { pairing, api, saved } = setup(async () => ({ deviceId: "FRIDGE-A1B2" }));
    await expect(pairing.pair("fridge-a1b2-7k9p2q", { name: "Lab fridge" })).resolves.toEqual({ boxId: "FRIDGE-A1B2" });
    expect(api.pair).toHaveBeenCalledWith("7K9P2Q");
    expect(saved).toEqual([expect.objectContaining({ id: "FRIDGE-A1B2", deviceId: "FRIDGE-A1B2", name: "Lab fridge" })]);
  });

  it("rejects a code for another board", async () => {
    const { pairing, saved } = setup(async () => ({ deviceId: "FRIDGE-C3D4" }));
    await expect(pairing.pair("FRIDGE-A1B2-7K9P2Q", { name: "" })).rejects.toThrow(/board at this address is FRIDGE-C3D4/);
    expect(saved).toEqual([]);
  });

  it("passes on the board's answer to a wrong secret", async () => {
    const { pairing, saved } = setup(async () => Promise.reject(new AppError("NOT_FOUND", "Wrong pairing code.")));
    await expect(pairing.pair("FRIDGE-A1B2-AAAAAA", { name: "" })).rejects.toThrow("Wrong pairing code.");
    expect(saved).toEqual([]);
  });

  it("rejects a malformed code without asking the board", async () => {
    const { pairing, api } = setup(async () => ({ deviceId: "FRIDGE-A1B2" }));
    await expect(pairing.pair("FRIDGE-A1B2", { name: "" })).rejects.toThrow(/expected format/);
    expect(api.pair).not.toHaveBeenCalled();
  });
});
