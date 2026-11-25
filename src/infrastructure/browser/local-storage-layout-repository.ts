import type { DashboardLayout } from "@/core/domain/layout";
import type { LayoutRepository } from "@/core/ports/layout";
import type { Observer, Unsubscribe } from "@/core/ports/telemetry";
import { parseStoredLayout } from "../serialization/layout-schema";

/** Demo-mode layout storage: persists in this browser across sessions. */
export class LocalStorageLayoutRepository implements LayoutRepository {
  private observers = new Set<Observer<DashboardLayout | null>>();

  constructor(private readonly storageKey: string) {}

  subscribeLayout(observer: Observer<DashboardLayout | null>): Unsubscribe {
    this.observers.add(observer);
    observer.next(this.read());
    return () => this.observers.delete(observer);
  }

  async saveLayout(layout: DashboardLayout): Promise<void> {
    window.localStorage.setItem(this.storageKey, JSON.stringify(layout));
    this.observers.forEach((observer) => observer.next(layout));
  }

  private read(): DashboardLayout | null {
    try {
      const raw = window.localStorage.getItem(this.storageKey);
      return raw ? parseStoredLayout(JSON.parse(raw)) : null;
    } catch {
      return null;
    }
  }
}
