import { z } from "zod";
import { SDK_VERSION } from "./manifest.js";
import { ThemeSchema } from "./theme.js";

export const PluginReadyMessageSchema = z
  .object({
    type: z.literal("plugin.ready"),
    pluginId: z.string().min(1),
    sdkVersion: z.literal(SDK_VERSION),
    nonce: z.uuid(),
  })
  .strict();

export type PluginReadyMessage = z.infer<typeof PluginReadyMessageSchema>;

export function validatePluginMessage(input: unknown) {
  return PluginReadyMessageSchema.safeParse(input);
}

export const ThemeUpdatedMessageSchema = z
  .object({
    type: z.literal("theme.updated"),
    nonce: z.uuid(),
    theme: ThemeSchema,
  })
  .strict();

export type ThemeUpdatedMessage = z.infer<typeof ThemeUpdatedMessageSchema>;

export function validateHostMessage(input: unknown) {
  return ThemeUpdatedMessageSchema.safeParse(input);
}
