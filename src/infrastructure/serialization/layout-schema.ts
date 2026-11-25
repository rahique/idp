import { z } from "zod";
import { DEFAULT_LAYOUT, type DashboardLayout } from "@/core/domain/layout";

/**
 * Parses a stored layout. Every field has a default so that older saved
 * layouts, and the Realtime Database's habit of dropping empty arrays and
 * objects, still produce a complete layout.
 */
const layoutSchema = z.object({
  mode: z.enum(["grid", "list"]).catch(DEFAULT_LAYOUT.mode),
  columns: z.union([z.literal(2), z.literal(3), z.literal(4)]).catch(DEFAULT_LAYOUT.columns),
  density: z.enum(["comfortable", "compact"]).catch(DEFAULT_LAYOUT.density),
  order: z.array(z.string()).catch([]),
  cardSizes: z.record(z.string(), z.union([z.literal(1), z.literal(2)])).catch({}),
  fields: z
    .object({
      temperature: z.boolean().catch(true),
      temperatureStatus: z.boolean().catch(true),
      door: z.boolean().catch(true),
      shelf: z.boolean().catch(true),
      lastUpdated: z.boolean().catch(true),
    })
    .catch(DEFAULT_LAYOUT.fields),
  updatedAt: z.number().catch(0),
});

export function parseStoredLayout(raw: unknown): DashboardLayout | null {
  if (raw === null || typeof raw !== "object") return null;
  return layoutSchema.parse({ ...raw });
}
