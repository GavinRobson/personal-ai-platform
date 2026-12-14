import { z } from "zod";

import { SurfacesSchema } from "./surface.js";

export const SDK_VERSION = "0.1.0";

export const PluginManifestSchema = z
  .object({
    pluginId: z
      .string()
      .min(1)
      .max(64)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),

    version: z.string().regex(/^\d+\.\d+\.\d+$/),

    sdkVersion: z.literal(SDK_VERSION),

    entrypoint: z.literal("index.html"),

    permissions: z.array(z.never()).max(0),

    targetPlatform: z.literal("web"),

    surfaces: SurfacesSchema.optional(),
  })
  .strict();

export type PluginManifest = z.infer<typeof PluginManifestSchema>;

export function validateManifest(input: unknown) {
  return PluginManifestSchema.safeParse(input);
}
