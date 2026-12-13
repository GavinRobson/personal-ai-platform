import type { PluginManifest } from "@personal-ai/contracts";

export interface InstalledPlugin {
  manifest: PluginManifest;
  entryUrl: string;
}
