import { createContext, useContext } from "react";

import type {
  Workspace,
  ConfigRevision,
  ConfigCandidate,
} from "@personal-ai/contracts";

export interface WorkspaceContextValue {
  workspace: Workspace;

  candidate: ConfigCandidate<Workspace> | null;

  revisions: readonly ConfigRevision<Workspace>[];

  error: string | null;

  previewWorkspace: (input: unknown) => boolean;

  acceptPreview: (candidateId: string) => boolean;

  cancelPreview: () => void;

  restoreRevision: (revisionId: string) => boolean;

  resetWorkspace: () => void;
}

export const WorkspaceContext = createContext<WorkspaceContextValue | null>(
  null,
);

export function useWorkspace(): WorkspaceContextValue {
  const context = useContext(WorkspaceContext);

  if (!context) {
    throw new Error("useWorkspace must be used inside WorkspaceProvider");
  }

  return context;
}
