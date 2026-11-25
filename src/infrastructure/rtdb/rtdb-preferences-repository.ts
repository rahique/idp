import { onValue, ref, set, type Database } from "firebase/database";
import type { UserPreferences } from "@/core/domain/preferences";
import type { PreferencesRepository } from "@/core/ports/preferences";
import type { Observer, Unsubscribe } from "@/core/ports/telemetry";
import { parseStoredPreferences } from "../serialization/preferences-schema";
import { rtdbPaths } from "./paths";

/** Stored per user, so preferences follow them to any device. */
export class RtdbPreferencesRepository implements PreferencesRepository {
  constructor(
    private readonly db: Database,
    private readonly uid: string,
  ) {}

  subscribePreferences(observer: Observer<UserPreferences | null>): Unsubscribe {
    return onValue(
      ref(this.db, rtdbPaths.preferences(this.uid)),
      (snap) => observer.next(parseStoredPreferences(snap.val())),
      (error) => observer.error?.(error),
    );
  }

  savePreferences(preferences: UserPreferences): Promise<void> {
    return set(ref(this.db, rtdbPaths.preferences(this.uid)), preferences);
  }
}
