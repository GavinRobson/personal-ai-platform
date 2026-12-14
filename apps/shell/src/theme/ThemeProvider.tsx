import { useLayoutEffect, type ReactNode } from "react";

import {
  ThemeSchema,
  type Theme,
  type ConfigHistory,
} from "@personal-ai/contracts";

import { applyTheme, defaultTheme } from "@personal-ai/ui";

import { useVersionedConfig } from "../configuration/useVersionedConfig";

import { ThemeContext } from "./themeContext";
import { themeStorage } from "./themeStorage";

interface ThemeProviderProps {
  initialHistory: ConfigHistory<Theme>;
  children: ReactNode;
}

export function ThemeProvider({
  initialHistory,
  children,
}: ThemeProviderProps) {
  const config = useVersionedConfig({
    schema: ThemeSchema,
    storage: themeStorage,
    initialHistory,
  });

  useLayoutEffect(() => {
    applyTheme(config.effective);
  }, [config.effective]);

  return (
    <ThemeContext.Provider
      value={{
        theme: config.effective,

        committedTheme: config.committed,

        candidate: config.candidate
          ? {
            ...config.candidate,
            theme: config.candidate.value,
          }
          : null,

        revisions: config.revisions.map(({ value, ...revision }) => ({
          ...revision,
          theme: value,
        })),

        error: config.error,

        previewTheme: (theme, reason) => {
          config.preview(theme, reason);
        },

        acceptPreview: config.accept,

        cancelPreview: config.cancel,

        restoreRevision: (revisionId) => {
          config.restore(revisionId);
        },

        resetTheme: () => {
          config.preview(defaultTheme, "selection");
        },
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}
