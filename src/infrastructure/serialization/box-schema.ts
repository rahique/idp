import { z } from "zod";
import type { Box } from "@/core/domain/box";
import { normalizeShelves } from "@/core/domain/shelf";

const storedShelfSchema = z.object({
  id: z.string(),
  name: z.string(),
  contents: z.string().catch(""),
  capacity: z.number().int().positive().nullable().catch(null),
  notes: z.string().catch(""),
  monitorOccupancy: z.boolean().catch(true),
});

/**
 * Parses a stored box (Realtime Database or demo localStorage). Boxes saved
 * before shelves existed, or whose empty shelf list the database dropped,
 * get a default shelf.
 */
const storedBoxSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().catch(""),
  location: z.string().catch(""),
  deviceId: z.string(),
  thresholds: z.object({ minC: z.number(), maxC: z.number() }),
  shelves: z.array(storedShelfSchema).optional().catch(undefined),
  createdAt: z.number(),
});

export function parseStoredBox(raw: unknown): Box | null {
  const parsed = storedBoxSchema.safeParse(raw);
  if (!parsed.success) return null;
  return { ...parsed.data, shelves: normalizeShelves(parsed.data.shelves) };
}
