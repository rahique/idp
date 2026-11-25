import type { UserPreferences } from "../domain/preferences";
import type { Observer, Unsubscribe } from "./telemetry";

export interface PreferencesRepository {
  /** Emits the saved preferences, or null when none were saved yet. */
  subscribePreferences(observer: Observer<UserPreferences | null>): Unsubscribe;
  savePreferences(preferences: UserPreferences): Promise<void>;
}
