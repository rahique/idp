import { z } from "zod";
import { parsePairingCode } from "@/core/domain/pairing";
import { MAX_SHELVES_PER_BOX } from "@/core/domain/shelf";
import { isInside, MAX_TRACKS, MIN_TRACK_FRACTION, MIN_TRACKS } from "@/core/domain/shelf-grid";

const tracksSchema = z
  .array(z.number().min(MIN_TRACK_FRACTION - 0.0001).max(1))
  .min(MIN_TRACKS)
  .max(MAX_TRACKS, `At most ${MAX_TRACKS} rows or columns.`)
  .refine((sizes) => Math.abs(sizes.reduce((a, b) => a + b, 0) - 1) < 0.01, "Sizes must add up to the whole shelf.");

export const shelfGridSchema = z.object({
  columnWidths: tracksSchema,
  rowHeights: tracksSchema,
  labels: z.record(z.string().regex(/^\d+-\d+$/), z.string().trim().max(30, "Keep labels under 30 characters.")),
  ignored: z.array(z.string().regex(/^\d+-\d+$/)).max(MAX_TRACKS * MAX_TRACKS),
}).refine(
  (grid) => [...grid.ignored, ...Object.keys(grid.labels)].every((key) => isInside(key, grid.rowHeights.length, grid.columnWidths.length)),
  "A compartment setting points outside the shelf.",
);

/** One shelf as entered in the Shelf Builder. Also validates API input. */
export const shelfSchema = z.object({
  id: z.string().regex(/^shelf-\d{1,2}$/, "Invalid shelf ID."),
  name: z.string().trim().min(1, "Give the shelf a name.").max(40, "Keep the name under 40 characters."),
  contents: z.string().trim().max(80, "Keep this under 80 characters."),
  capacity: z
    .number({ error: "Enter a whole number." })
    .int("Enter a whole number.")
    .min(1, "Capacity must be at least 1.")
    .max(10_000, "That's more than a shelf can hold.")
    .nullable(),
  notes: z.string().trim().max(300, "Keep notes under 300 characters."),
  grid: shelfGridSchema,
});

export type ShelfInput = z.infer<typeof shelfSchema>;

/** Request body for POST /api/boxes/pair. */
export const pairBoxRequestSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, "Enter the pairing code from the box label.")
    .max(64)
    .superRefine((code, ctx) => {
      if (parsePairingCode(code) !== null) return;
      const onlyBoxId = /^[A-Z]+-[A-Z0-9]{4}$/.test(code.trim().toUpperCase());
      ctx.addIssue({
        code: "custom",
        message: onlyBoxId
          ? "That's only the box ID. Add the 6-character secret shown after it on the box's display, e.g. FRIDGE-A1B2-7K9P2Q."
          : "That pairing code is not in the expected format. It looks like FRIDGE-A1B2-7K9P2Q.",
      });
    }),
  name: z.string().trim().max(60, "Keep the name under 60 characters.").default(""),
  shelves: z.array(shelfSchema).max(MAX_SHELVES_PER_BOX).optional(),
});

export type PairBoxRequest = z.infer<typeof pairBoxRequestSchema>;

/** Box settings form (name, location, temperature range). */
export const boxConfigSchema = z
  .object({
    name: z.string().trim().min(1, "Give the box a name.").max(60, "Keep the name under 60 characters."),
    description: z.string().trim().max(200, "Keep the description under 200 characters."),
    location: z.string().trim().max(100, "Keep the location under 100 characters."),
    minC: z.number({ error: "Enter a minimum temperature." }).min(-40).max(60),
    maxC: z.number({ error: "Enter a maximum temperature." }).min(-40).max(60),
  })
  .refine((value) => value.minC < value.maxC, {
    message: "The maximum must be higher than the minimum.",
    path: ["maxC"],
  });

export type BoxConfigInput = z.infer<typeof boxConfigSchema>;

/** First validation message per field, for showing next to inputs. */
export function fieldErrors<T extends string>(error: z.ZodError): Partial<Record<T, string>> {
  const result: Partial<Record<T, string>> = {};
  for (const issue of error.issues) {
    const key = issue.path[0] as T;
    result[key] ??= issue.message;
  }
  return result;
}
