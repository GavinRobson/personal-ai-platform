import { z } from "zod";
import { ThemeSchema } from "./theme.js";

export const ThemeRevisionSchema = z
  .object({
    id: z.uuid(),
    createdAt: z.iso.datetime(),
    theme: ThemeSchema,

    reason: z.enum(["initial", "selection", "custom", "restore"]),

    restoredFrom: z.uuid().optional(),
  })
  .strict();

export type ThemeRevision = z.infer<typeof ThemeRevisionSchema>;

export const ThemeHistorySchema = z
  .object({
    version: z.literal(1),

    revisions: z.array(ThemeRevisionSchema).min(1).max(50),
  })
  .strict();

export type ThemeHistory = z.infer<typeof ThemeHistorySchema>;
