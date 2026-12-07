import type { Box } from "@/core/domain/box";
import type { BoxRepository } from "@/core/ports/boxes";
import type { Observer, Unsubscribe } from "@/core/ports/telemetry";
import { parseStoredBox } from "../serialization/box-schema";

/**
 * Boxes kept in this browser's localStorage, for the local "device" data source
 * (no Firebase). Starts empty: boxes are added by connecting them. Storage is
 * touched only on the client (in subscribe/save), never during server rendering.
 */
export class LocalStorageBoxRepository implements BoxRepository {
  private boxes: Map<string, Box> | null = null;
  private observers = new Set<Observer<Box[]>>();

  constructor(private readonly storageKey: string) {}

  subscribeBoxes(observer: Observer<Box[]>): Unsubscribe {
    this.observers.add(observer);
    observer.next(this.snapshot());
    return () => this.observers.delete(observer);
  }

  async saveBox(box: Box): Promise<void> {
    this.store().set(box.id, box);
    this.persistAndNotify();
  }

  async deleteBox(boxId: string): Promise<void> {
    this.store().delete(boxId);
    this.persistAndNotify();
  }

  private store(): Map<string, Box> {
    if (!this.boxes) {
      const loaded = this.load() ?? [];
      this.boxes = new Map(loaded.map((box) => [box.id, box]));
    }
    return this.boxes;
  }

  private load(): Box[] | null {
    try {
      const raw = window.localStorage.getItem(this.storageKey);
      if (!raw) return null;
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) return null;
      return parsed.map(parseStoredBox).filter((box): box is Box => box !== null);
    } catch {
      return null;
    }
  }

  private snapshot(): Box[] {
    return [...this.store().values()].sort((a, b) => a.createdAt - b.createdAt);
  }

  private persistAndNotify() {
    const boxes = this.snapshot();
    try {
      window.localStorage.setItem(this.storageKey, JSON.stringify(boxes));
    } catch {
      // Storage full or blocked: changes still apply for this session.
    }
    this.observers.forEach((observer) => observer.next(boxes));
  }
}
