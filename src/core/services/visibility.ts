import type { Alert } from "../domain/alert";
import { ALERT_CATEGORY_OF, isCategoryShown, type AlertCategory, type UserPreferences } from "../domain/preferences";
import type { BoxEvent, BoxEventType } from "./events";

export const EVENT_CATEGORY_OF: Record<BoxEventType, AlertCategory> = {
  "door-opened": "door",
  "door-closed": "door",
  "temperature-high": "temperature",
  "temperature-low": "temperature",
  "temperature-normal": "temperature",
  "compartment-emptied": "shelf",
  "compartment-refilled": "shelf",
  "data-gap": "connectivity",
};

/** Alerts in categories the user chose to see. */
export function visibleAlerts(alerts: readonly Alert[], preferences: UserPreferences): Alert[] {
  return alerts.filter((alert) => isCategoryShown(preferences, ALERT_CATEGORY_OF[alert.type]));
}

/** Events in categories the user chose to see. */
export function visibleEvents(events: readonly BoxEvent[], preferences: UserPreferences): BoxEvent[] {
  return events.filter((event) => isCategoryShown(preferences, EVENT_CATEGORY_OF[event.type]));
}
