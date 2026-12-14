import type { Workspace } from "@personal-ai/contracts";

import type { InstalledPlugin } from "../plugins/types";

import { resolveSurface } from "./resolveSurface";

export function validateWorkspace(
  workspace: Workspace,
  plugins: readonly InstalledPlugin[],
): string[] {
  const errors: string[] = [];

  for (const page of workspace.pages) {
    for (const instance of page.instances) {
      const result = resolveSurface(instance, plugins);

      if (!result.success) {
        errors.push(`${page.name}: ${result.error}`);

        continue;
      }

      if (page.layout.type === "grid" && result.data.surface.type === "page") {
        errors.push(
          `${page.name}: ${result.data.surface.name}` +
          " requires a fullscreen layout.",
        );
      }
    }
  }

  return errors;
}
