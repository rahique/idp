import type { Box } from "@/core/domain/box";
import type { BoxRepository } from "@/core/ports/boxes";
import type { Observer, Unsubscribe } from "@/core/ports/telemetry";
import { MOCK_BOXES } from "./mock-data";

/** DEVELOPMENT ONLY. In-memory boxes; changes last until the page reloads. */
export class MockBoxRepository implements BoxRepository {
  private boxes = new Map<string, Box>(MOCK_BOXES.map((box) => [box.id, box]));
  private observers = new Set<Observer<Box[]>>();

  subscribeBoxes(observer: Observer<Box[]>): Unsubscribe {
    this.observers.add(observer);
    observer.next(this.snapshot());
    return () => this.observers.delete(observer);
  }

  async saveBox(box: Box): Promise<void> {
    this.boxes.set(box.id, box);
    this.notify();
  }

  async deleteBox(boxId: string): Promise<void> {
    this.boxes.delete(boxId);
    this.notify();
  }

  private snapshot(): Box[] {
    return [...this.boxes.values()].sort((a, b) => a.createdAt - b.createdAt);
  }

  private notify() {
    const boxes = this.snapshot();
    this.observers.forEach((observer) => observer.next(boxes));
  }
}
