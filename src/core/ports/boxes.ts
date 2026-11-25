import type { Box } from "../domain/box";
import type { Observer, Unsubscribe } from "./telemetry";

export interface BoxReader {
  subscribeBoxes(observer: Observer<Box[]>): Unsubscribe;
}

export interface BoxWriter {
  saveBox(box: Box): Promise<void>;
  deleteBox(boxId: string): Promise<void>;
}

export type BoxRepository = BoxReader & BoxWriter;
