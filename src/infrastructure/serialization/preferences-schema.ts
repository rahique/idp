import { z } from "zod";
import { DEFAULT_PREFERENCES, type UserPreferences } from "@/core/domain/preferences";

const categories = DEFAULT_PREFERENCES.alertCategories;

/** Tolerant parse: unknown or broken fields fall back to the defaults. */
const storedPreferencesSchema = z.object({
  temperatureUnit: z.enum(["C", "F"]).catch(DEFAULT_PREFERENCES.temperatureUnit),
  alertCategories: z
    .object({
      temperature: z.boolean().catch(categories.temperature),
      door: z.boolean().catch(categories.door),
      shelf: z.boolean().catch(categories.shelf),
      connectivity: z.boolean().catch(categories.connectivity),
    })
    .catch(categories),
});

export function parseStoredPreferences(raw: unknown): UserPreferences | null {
  if (raw === null || typeof raw !== "object") return null;
  return storedPreferencesSchema.parse({ alertCategories: {}, ...raw });
}
