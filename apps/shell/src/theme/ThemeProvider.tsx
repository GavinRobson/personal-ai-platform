import {
  useState,
  useLayoutEffect,
  type ReactNode
} from "react";

import {
  ThemeSchema,
  type Theme,
  type ThemeHistory
} from "@personal-ai/contracts";

import {
  applyTheme,
  defaultTheme
} from "@personal-ai/ui";

import {
  ThemeContext,
  type ThemeCandidate
} from "./themeContext";

import {
  createThemeRevision,
  storeThemeHistory,
  MAX_THEME_REVISIONS
} from "./themeStorage";

interface ThemeProviderProps {
  initialHistory: ThemeHistory;
  children: ReactNode;
}

export function ThemeProvider({
  initialHistory,
  children
}: ThemeProviderProps) {
  const [history, setHistory] =
    useState<ThemeHistory>(initialHistory);

  const [candidate, setCandidate] =
    useState<ThemeCandidate | null>(null);

  const [error, setError] =
    useState<string | null>(null);

  const committedTheme = history.revisions[0].theme;

  const theme = candidate?.theme ?? committedTheme;

  useLayoutEffect(() => {
    applyTheme(theme);
  }, [theme]);

  function previewTheme(
    next: Theme,
    reason: "selection" | "custom" = "selection"
  ) {
    const result = ThemeSchema.safeParse(next);

    if (!result.success) {
      setError("Invalid theme configuration.");
      return;
    }

    setCandidate({
      id: crypto.randomUUID(),
      theme: result.data,
      reason
    });

    setError(null);
  }

  function acceptPreview(candidateId: string): boolean {
    if (!candidate || candidate.id !== candidateId) {
      setError("This theme preview is no longer active.");
      return false;
    }

    try {
      const revision = createThemeRevision(
        candidate.theme,
        candidate.reason,
        candidate.restoredFrom
      );

      const nextHistory: ThemeHistory = {
        version: 1,

        revisions: [
          revision,
          ...history.revisions
        ].slice(0, MAX_THEME_REVISIONS)
      };

      // Persist before updating committed state.
      storeThemeHistory(nextHistory);

      setHistory(nextHistory);
      setCandidate(null);
      setError(null);

      return true;
    } catch (error) {
      console.error("Theme commit failed:", error);

      setError("Unable to save the theme.");

      return false;
    }
  }

  function cancelPreview() {
    setCandidate(null);
    setError(null);
  }

  function restoreRevision(revisionId: string) {
    const revision = history.revisions.find(
      item => item.id === revisionId
    );

    if (!revision) {
      setError("Theme revision not found.");
      return;
    }

    setCandidate({
      id: crypto.randomUUID(),
      theme: ThemeSchema.parse(revision.theme),
      reason: "restore",
      restoredFrom: revision.id
    });

    setError(null);
  }

  function resetTheme() {
    previewTheme(defaultTheme);
  }

  return (
    <ThemeContext.Provider
      value={{
        theme,
        committedTheme,
        candidate,
        revisions: history.revisions,
        error,
        previewTheme,
        acceptPreview,
        cancelPreview,
        restoreRevision,
        resetTheme
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}
