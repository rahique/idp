import { onValue, ref, remove, set, type Database } from "firebase/database";
import { z } from "zod";
import type { Box } from "@/core/domain/box";
import type { BoxRepository } from "@/core/ports/boxes";
import type { Observer, Unsubscribe } from "@/core/ports/telemetry";
import { rtdbPaths } from "./paths";

const storedBoxSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().default(""),
  location: z.string().default(""),
  deviceId: z.string(),
  thresholds: z.object({ minC: z.number(), maxC: z.number() }),
  createdAt: z.number(),
});

/** Box configuration owned by one signed-in user. */
export class RtdbBoxRepository implements BoxRepository {
  constructor(
    private readonly db: Database,
    private readonly uid: string,
  ) {}

  subscribeBoxes(observer: Observer<Box[]>): Unsubscribe {
    return onValue(
      ref(this.db, rtdbPaths.boxes(this.uid)),
      (snap) => {
        const raw: Record<string, unknown> = snap.val() ?? {};
        const boxes = Object.values(raw)
          .map((value) => storedBoxSchema.safeParse(value))
          .filter((result) => result.success)
          .map((result) => result.data)
          .sort((a, b) => a.createdAt - b.createdAt);
        observer.next(boxes);
      },
      (error) => observer.error?.(error),
    );
  }

  saveBox(box: Box): Promise<void> {
    return set(ref(this.db, rtdbPaths.box(this.uid, box.id)), box);
  }

  deleteBox(boxId: string): Promise<void> {
    return remove(ref(this.db, rtdbPaths.box(this.uid, boxId)));
  }
}
