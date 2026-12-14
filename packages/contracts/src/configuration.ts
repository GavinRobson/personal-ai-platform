import { z } from "zod";

export const MAX_CONFIG_REVISIONS = 50;

export const ConfigRevisionReasonSchema = z.enum([
  "initial",
  "selection",
  "custom",
  "restore",
]);

export type ConfigRevisionReason = z.infer<typeof ConfigRevisionReasonSchema>;

export type ConfigProposalReason = Exclude<ConfigRevisionReason, "initial">;

export function createConfigRevisionSchema<TSchema extends z.ZodType>(
  schema: TSchema,
) {
  return z
    .object({
      id: z.uuid(),
      createdAt: z.iso.datetime(),
      value: schema,
      reason: ConfigRevisionReasonSchema,
      restoredFrom: z.uuid().optional(),
    })
    .strict();
}

export function createConfigHistorySchema<TSchema extends z.ZodType>(
  schema: TSchema,
) {
  return z
    .object({
      version: z.literal(1),
      revisions: z
        .array(createConfigRevisionSchema(schema))
        .min(1)
        .max(MAX_CONFIG_REVISIONS),
    })
    .strict();
}

export interface ConfigRevision<T> {
  id: string;
  createdAt: string;
  value: T;
  reason: ConfigRevisionReason;
  restoredFrom?: string;
}

export interface ConfigHistory<T> {
  version: 1;
  revisions: ConfigRevision<T>[];
}

export interface ConfigCandidate<T> {
  id: string;
  baseRevisionId: string;
  value: T;
  reason: ConfigProposalReason;
  restoredFrom?: string;
}
