import { onValue, ref, remove, set, type Database } from "firebase/database";
import type { Box } from "@/core/domain/box";
import type { BoxRepository } from "@/core/ports/boxes";
import type { Observer, Unsubscribe } from "@/core/ports/telemetry";
import { parseStoredBox } from "../serialization/box-schema";
import { rtdbPaths } from "./paths";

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
          .map(parseStoredBox)
          .filter((box): box is Box => box !== null)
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
