import { z } from "zod";
import { SDK_VERSION } from "./manifest.js";

export const PluginReadyMessageSchema = z
  .object({
    type: z.literal("plugin.ready"),
    pluginId: z.string().min(1),
    sdkVersion: z.literal(SDK_VERSION),
    nonce: z.string().uuid(),
  })
  .strict();

export type PluginReadyMessage = z.infer<typeof PluginReadyMessageSchema>;

export function validatePluginMessage(input: unknown) {
  return PluginReadyMessageSchema.safeParse(input);
}
