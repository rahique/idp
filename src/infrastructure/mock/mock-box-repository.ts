import { z } from "zod";
import type { Box } from "@/core/domain/box";
import type { BoxRepository } from "@/core/ports/boxes";
import type { Observer, Unsubscribe } from "@/core/ports/telemetry";
import { MOCK_BOXES } from "./mock-data";

const storedBoxesSchema = z.array(
  z.object({
    id: z.string(),
    name: z.string(),
    description: z.string(),
    location: z.string(),
    deviceId: z.string(),
    thresholds: z.object({ minC: z.number(), maxC: z.number() }),
    createdAt: z.number(),
  }),
);

/**
 * DEVELOPMENT ONLY. Boxes are kept in this browser's localStorage, seeded with
 * the demo box the first time. Storage is touched only on the client (in
 * subscribe/save), never during server rendering.
 */
export class MockBoxRepository implements BoxRepository {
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
      const loaded = this.load() ?? MOCK_BOXES;
      this.boxes = new Map(loaded.map((box) => [box.id, box]));
    }
    return this.boxes;
  }

  private load(): Box[] | null {
    try {
      const raw = window.localStorage.getItem(this.storageKey);
      if (!raw) return null;
      const parsed = storedBoxesSchema.safeParse(JSON.parse(raw));
      return parsed.success ? parsed.data : null;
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
