import { z } from "zod";

/** Request body for POST /api/boxes/pair. */
export const pairBoxRequestSchema = z.object({
  code: z.string().trim().min(1, "Enter the pairing code from the box label.").max(64),
  name: z.string().trim().max(60).default(""),
});

export type PairBoxRequest = z.infer<typeof pairBoxRequestSchema>;

/** Box settings form. */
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
