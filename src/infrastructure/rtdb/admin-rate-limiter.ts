import "server-only";
import type { Database } from "firebase-admin/database";
import type { Clock } from "@/core/ports/devices";
import type { RateLimiter } from "@/core/ports/pairing";
import { rtdbPaths } from "./paths";

interface Window {
  start: number;
  count: number;
}

/**
 * Fixed-window limiter stored in the Realtime Database, so the limit holds
 * across serverless instances (an in-memory counter would not).
 */
export class AdminRateLimiter implements RateLimiter {
  constructor(
    private readonly db: Database,
    private readonly clock: Clock,
    private readonly limit: number,
    private readonly windowMs: number,
  ) {}

  async consume(key: string): Promise<boolean> {
    const now = this.clock.now();
    let allowed = false;
    await this.db.ref(rtdbPaths.rateLimit(key)).transaction((current: Window | null) => {
      if (!current || now - current.start >= this.windowMs) {
        allowed = true;
        return { start: now, count: 1 };
      }
      allowed = current.count < this.limit;
      return allowed ? { start: current.start, count: current.count + 1 } : current;
    });
    return allowed;
  }
}
