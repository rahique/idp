import { z } from "zod";

/** Request body for POST /api/boxes/pair. */
export const pairBoxRequestSchema = z.object({
  code: z.string().trim().min(1, "Enter the pairing code from the box label.").max(64),
});

export type PairBoxRequest = z.infer<typeof pairBoxRequestSchema>;

/** Box configuration form (Phase 2). */
export const boxConfigSchema = z
  .object({
    name: z.string().trim().min(1, "Give the box a name.").max(60),
    description: z.string().trim().max(200).default(""),
    location: z.string().trim().max(100).default(""),
    minC: z.number().min(-40).max(60),
    maxC: z.number().min(-40).max(60),
  })
  .refine((value) => value.minC < value.maxC, {
    message: "Minimum must be lower than maximum.",
    path: ["maxC"],
  });

export type BoxConfigInput = z.infer<typeof boxConfigSchema>;
