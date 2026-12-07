import { z } from "zod";
import { AppError } from "@/core/errors/app-error";

/**
 * HTTP client for the ESP32's local API (firmware/lib/LocalApi), used when
 * NEXT_PUBLIC_DATA_SOURCE=device: the dashboard reads the board directly over the
 * local network, without Firebase. Readings use the same JSON as the Realtime Database.
 */
const latestSchema = z.object({ deviceId: z.string(), reading: z.unknown() });
const recentSchema = z.object({ deviceId: z.string(), readings: z.array(z.unknown()) });
const pairSchema = z.object({ deviceId: z.string() });
const errorSchema = z.object({ error: z.string() });

export type DeviceLatest = z.infer<typeof latestSchema>;
export type DeviceRecent = z.infer<typeof recentSchema>;

const REQUEST_TIMEOUT_MS = 4_000;

export class DeviceApi {
  private readonly baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl.replace(/\/+$/, "");
  }

  /** The newest reading (null before the board has taken one) and the board's ID. */
  async latest(): Promise<DeviceLatest> {
    return latestSchema.parse(await this.get("/api/reading"));
  }

  /** The readings the board still holds in memory, oldest first. */
  async recent(): Promise<DeviceRecent> {
    return recentSchema.parse(await this.get("/api/readings"));
  }

  /** Asks the board whether `secret` is its pairing secret. Returns the board's ID if so. */
  async pair(secret: string): Promise<{ deviceId: string }> {
    const response = await this.request(`/api/pair?secret=${encodeURIComponent(secret)}`);
    if (response.ok) return pairSchema.parse(await response.json());
    const message = errorSchema.safeParse(await response.json().catch(() => null));
    if (response.status === 403) throw new AppError("NOT_FOUND", "Wrong pairing code. Check the code on the box's display.");
    if (response.status === 429) {
      throw new AppError("RATE_LIMITED", message.success ? message.data.error : "Too many wrong codes. Wait a minute.");
    }
    throw new Error(`The ESP32 answered HTTP ${response.status}.`);
  }

  private async get(path: string): Promise<unknown> {
    const response = await this.request(path);
    if (!response.ok) throw new Error(`The ESP32 answered HTTP ${response.status} for ${path}.`);
    return response.json();
  }

  private async request(path: string): Promise<Response> {
    if (!this.baseUrl) {
      throw new Error("No ESP32 address set. Add NEXT_PUBLIC_DEVICE_URL=http://<board-ip> to .env.local and restart npm run dev.");
    }
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        cache: "no-store",
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch {
      throw new Error(`Can't reach the ESP32 at ${this.baseUrl}. Check NEXT_PUBLIC_DEVICE_URL and that both are on the same network.`);
    }
    return response;
  }
}
