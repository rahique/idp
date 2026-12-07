import type { UserPreferences } from "@/core/domain/preferences";
import type { PreferencesRepository } from "@/core/ports/preferences";
import type { Observer, Unsubscribe } from "@/core/ports/telemetry";
import { parseStoredPreferences } from "../serialization/preferences-schema";

/** Device-mode preferences (no Firebase), kept in this browser across sessions. */
export class LocalStoragePreferencesRepository implements PreferencesRepository {
  private observers = new Set<Observer<UserPreferences | null>>();

  constructor(private readonly storageKey: string) {}

  subscribePreferences(observer: Observer<UserPreferences | null>): Unsubscribe {
    this.observers.add(observer);
    observer.next(this.read());
    return () => this.observers.delete(observer);
  }

  async savePreferences(preferences: UserPreferences): Promise<void> {
    window.localStorage.setItem(this.storageKey, JSON.stringify(preferences));
    this.observers.forEach((observer) => observer.next(preferences));
  }

  private read(): UserPreferences | null {
    try {
      const raw = window.localStorage.getItem(this.storageKey);
      return raw ? parseStoredPreferences(JSON.parse(raw)) : null;
    } catch {
      return null;
    }
  }
}
