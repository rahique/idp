import type { DashboardLayout } from "../domain/layout";
import type { Observer, Unsubscribe } from "./telemetry";

export interface LayoutRepository {
  /** Emits the saved layout, or null when the user has never saved one. */
  subscribeLayout(observer: Observer<DashboardLayout | null>): Unsubscribe;
  saveLayout(layout: DashboardLayout): Promise<void>;
}
