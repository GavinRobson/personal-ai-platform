import type { Surface, SurfaceInstance } from "@personal-ai/contracts";

import type { InstalledPlugin } from "../plugins/types";

export interface ResolvedSurface {
  instance: SurfaceInstance;
  plugin: InstalledPlugin;
  surface: Surface;
}

export type SurfaceResolution =
  | {
    success: true;
    data: ResolvedSurface;
  }
  | {
    success: false;
    error: string;
  };

export function resolveSurface(
  instance: SurfaceInstance,
  plugins: readonly InstalledPlugin[],
): SurfaceResolution {
  const plugin = plugins.find(
    (item) => item.manifest.pluginId === instance.pluginId,
  );

  if (!plugin) {
    return {
      success: false,
      error: `Plugin not installed: ${instance.pluginId}`,
    };
  }

  // Compatibility for existing single-surface plugins.
  const surfaces: Surface[] = plugin.manifest.surfaces ?? [
    {
      id: "default",
      name: plugin.manifest.pluginId,
      type: "panel",
    },
  ];

  const surface = surfaces.find((item) => item.id === instance.surfaceId);

  if (!surface) {
    return {
      success: false,
      error: `Surface not found: ${instance.surfaceId}`,
    };
  }

  return {
    success: true,
    data: {
      instance,
      plugin,
      surface,
    },
  };
}
