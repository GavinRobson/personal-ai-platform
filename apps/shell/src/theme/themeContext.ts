import { createContext, useContext } from "react";

import type { Theme, ThemeRevision } from "@personal-ai/contracts";

export interface ThemeCandidate {
  id: string;
  theme: Theme;

  reason: "selection" | "custom" | "restore";

  restoredFrom?: string;
}

export interface ThemeContextValue {
  theme: Theme;
  committedTheme: Theme;

  candidate: ThemeCandidate | null;

  revisions: readonly ThemeRevision[];

  error: string | null;
  isSaving: boolean;

  previewTheme: (theme: Theme, reason?: "selection" | "custom") => void;

  acceptPreview: (candidateId: string) => Promise<boolean>;
  cancelPreview: () => void;
  restoreRevision: (revisionId: string) => void;
  resetTheme: () => void;
  reloadConfiguration: () => Promise<boolean>;
}

export const ThemeContext = createContext<ThemeContextValue | null>(null);

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);

  if (!context) {
    throw new Error("useTheme must be used inside ThemeProvider");
  }

  return context;
}
