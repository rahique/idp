import { onValue, ref, set, type Database } from "firebase/database";
import type { DashboardLayout } from "@/core/domain/layout";
import type { LayoutRepository } from "@/core/ports/layout";
import type { Observer, Unsubscribe } from "@/core/ports/telemetry";
import { parseStoredLayout } from "../serialization/layout-schema";
import { rtdbPaths } from "./paths";

/** Stored per user, so the layout follows them to any device. */
export class RtdbLayoutRepository implements LayoutRepository {
  constructor(
    private readonly db: Database,
    private readonly uid: string,
  ) {}

  subscribeLayout(observer: Observer<DashboardLayout | null>): Unsubscribe {
    return onValue(
      ref(this.db, rtdbPaths.layout(this.uid)),
      (snap) => observer.next(parseStoredLayout(snap.val())),
      (error) => observer.error?.(error),
    );
  }

  saveLayout(layout: DashboardLayout): Promise<void> {
    return set(ref(this.db, rtdbPaths.layout(this.uid)), layout);
  }
}
