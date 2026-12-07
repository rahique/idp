import { describe, expect, it, vi } from "vitest";
import type { TelemetrySnapshot } from "@/core/domain/telemetry";
import type { DeviceApi } from "./device-api";
import { DeviceTelemetryRepository } from "./device-telemetry-repository";

const reading = (timestamp: number, temperature = 21.5) => ({ timestamp, temperature, tempWarning: "high" });

function fakeApi(overrides: Partial<DeviceApi>): DeviceApi {
  return {
    latest: vi.fn(async () => ({ deviceId: "FRIDGE-A1B2", reading: reading(1_800_000_000) })),
    recent: vi.fn(async () => ({ deviceId: "FRIDGE-A1B2", readings: [] })),
    ...overrides,
  } as unknown as DeviceApi;
}

/** Subscribes, waits for the first poll to settle, then unsubscribes. */
async function firstEvent(repo: DeviceTelemetryRepository, boxId: string) {
  const next = vi.fn<(value: TelemetrySnapshot | null) => void>();
  const error = vi.fn<(error: Error) => void>();
  const stop = repo.subscribeLatest(boxId, { next, error });
  await vi.waitFor(() => expect(next.mock.calls.length + error.mock.calls.length).toBeGreaterThan(0));
  stop();
  return { next, error };
}

describe("DeviceTelemetryRepository", () => {
  it("maps the board's latest reading for its own box", async () => {
    const { next } = await firstEvent(new DeviceTelemetryRepository(fakeApi({})), "FRIDGE-A1B2");
    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ boxId: "FRIDGE-A1B2", temperatureC: 21.5, door: "unknown", recordedAt: 1_800_000_000_000 }),
    );
  });

  it("gives other boxes no data", async () => {
    const { next } = await firstEvent(new DeviceTelemetryRepository(fakeApi({})), "FRIDGE-ZZZZ");
    expect(next).toHaveBeenCalledWith(null);
  });

  it("gives no data before the board's first reading", async () => {
    const api = fakeApi({ latest: vi.fn(async () => ({ deviceId: "FRIDGE-A1B2", reading: null })) });
    const { next } = await firstEvent(new DeviceTelemetryRepository(api), "FRIDGE-A1B2");
    expect(next).toHaveBeenCalledWith(null);
  });

  it("reports an unreachable board", async () => {
    const api = fakeApi({ latest: vi.fn(async () => Promise.reject(new Error("unreachable"))) });
    const { error } = await firstEvent(new DeviceTelemetryRepository(api), "FRIDGE-A1B2");
    expect(error).toHaveBeenCalledWith(expect.objectContaining({ message: "unreachable" }));
  });

  it("returns history inside the range, oldest first", async () => {
    const api = fakeApi({
      recent: vi.fn(async () => ({
        deviceId: "FRIDGE-A1B2",
        readings: [reading(300), reading(100), { bad: true }, reading(900)],
      })),
    });
    const history = await new DeviceTelemetryRepository(api).getHistory("FRIDGE-A1B2", { from: 0, to: 500_000 });
    expect(history.map((snapshot) => snapshot.recordedAt)).toEqual([100_000, 300_000]);
  });
});
