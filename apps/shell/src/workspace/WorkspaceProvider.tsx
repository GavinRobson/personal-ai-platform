import type { ReactNode } from "react";

import {
  WorkspaceSchema,
  type Workspace,
  type ConfigHistory,
} from "@personal-ai/contracts";

import { useVersionedConfig } from "../configuration/useVersionedConfig";
import { runtimeWorkspaceStorage } from "../configuration/runtimeStorage";

import { WorkspaceContext } from "./workspaceContext";

import { defaultWorkspace } from "./defaultWorkspace";

interface WorkspaceProviderProps {
  initialHistory: ConfigHistory<Workspace>;
  children: ReactNode;
}

export function WorkspaceProvider({
  initialHistory,
  children,
}: WorkspaceProviderProps) {
  const config = useVersionedConfig({
    schema: WorkspaceSchema,
    storage: runtimeWorkspaceStorage,
    initialHistory,
  });

  return (
    <WorkspaceContext.Provider
      value={{
        workspace: config.committed,

        candidate: config.candidate,

        revisions: config.revisions,

        error: config.error,

        isSaving: config.isSaving,

        previewWorkspace: (input) => config.preview(input, "custom"),

        acceptPreview: config.accept,

        cancelPreview: config.cancel,

        restoreRevision: config.restore,

        resetWorkspace: () => {
          config.preview(defaultWorkspace, "selection");
        },

        reloadConfiguration: config.reload,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}
