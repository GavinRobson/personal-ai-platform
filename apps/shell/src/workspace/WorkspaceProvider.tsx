import type { ReactNode } from "react";

import {
  WorkspaceSchema,
  type Workspace,
  type ConfigHistory,
} from "@personal-ai/contracts";

import { useVersionedConfig } from "../configuration/useVersionedConfig";

import { WorkspaceContext } from "./workspaceContext";

import { workspaceStorage } from "./workspaceStorage";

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
    storage: workspaceStorage,
    initialHistory,
  });

  return (
    <WorkspaceContext.Provider
      value={{
        workspace: config.committed,

        candidate: config.candidate,

        revisions: config.revisions,

        error: config.error,

        previewWorkspace: (input) => config.preview(input, "custom"),

        acceptPreview: config.accept,

        cancelPreview: config.cancel,

        restoreRevision: config.restore,

        resetWorkspace: () => {
          config.preview(defaultWorkspace, "selection");
        },
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}
