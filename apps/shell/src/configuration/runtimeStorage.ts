import {
  ThemeSchema,
  WorkspaceSchema,
  type ConfigCandidate,
  type ConfigHistory,
} from "@personal-ai/contracts";

import {
  commitConfiguration,
  initializeRuntimeConfiguration,
  loadConfiguration,
  type ConfigurationDomain,
} from "./configApi";
import type { RuntimeConfigStorage } from "./configStorage";

import type { z } from "zod";

function createRuntimeConfigStorage<T>(
  domain: ConfigurationDomain,
  schema: z.ZodType<T>,
): RuntimeConfigStorage<T> {
  return {
    load: () => loadConfiguration(domain, schema),
    initialize: (history: ConfigHistory<T>) =>
      initializeRuntimeConfiguration(domain, schema, history),
    commit: (candidate: ConfigCandidate<T>) =>
      commitConfiguration(domain, schema, candidate),
  };
}

export const runtimeThemeStorage = createRuntimeConfigStorage(
  "theme",
  ThemeSchema,
);

export const runtimeWorkspaceStorage = createRuntimeConfigStorage(
  "workspace",
  WorkspaceSchema,
);
