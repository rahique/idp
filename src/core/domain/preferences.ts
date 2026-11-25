import type { AlertType } from "./alert";
import type { TemperatureUnit } from "../services/units";

/** Groups of alerts and events the user can show or hide. */
export type AlertCategory = "temperature" | "door" | "shelf" | "connectivity";

export const ALERT_CATEGORY_OF: Record<AlertType, AlertCategory> = {
  "temperature-high": "temperature",
  "temperature-low": "temperature",
  "door-open": "door",
  "shelf-empty": "shelf",
  "device-offline": "connectivity",
};

export interface UserPreferences {
  temperatureUnit: TemperatureUnit;
  /** false hides that category's alerts and events everywhere (they still happen). */
  alertCategories: Record<AlertCategory, boolean>;
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  temperatureUnit: "C",
  alertCategories: { temperature: true, door: true, shelf: true, connectivity: true },
};

export function isCategoryShown(preferences: UserPreferences, category: AlertCategory): boolean {
  return preferences.alertCategories[category];
}
