import {
  ThemeSchema,
  ThemeHistorySchema,
  ThemeRevisionSchema,
  type Theme,
  type ThemeHistory,
  type ThemeRevision,
} from "@personal-ai/contracts";

import { defaultTheme } from "@personal-ai/ui";

const HISTORY_KEY = "personal-ai:theme-history";
const LEGACY_KEY = "personal-ai:active-theme";

export const MAX_THEME_REVISIONS = 50;

export function createThemeRevision(
  theme: Theme,
  reason: ThemeRevision["reason"],
  restoredFrom?: string,
): ThemeRevision {
  return ThemeRevisionSchema.parse({
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    theme,
    reason,
    restoredFrom,
  });
}

function readLegacyTheme(): Theme {
  try {
    const stored = localStorage.getItem(LEGACY_KEY);

    if (!stored) return defaultTheme;

    const result = ThemeSchema.safeParse(JSON.parse(stored));

    return result.success ? result.data : defaultTheme;
  } catch {
    return defaultTheme;
  }
}

export function readThemeHistory(): ThemeHistory {
  try {
    const stored = localStorage.getItem(HISTORY_KEY);

    if (stored) {
      const result = ThemeHistorySchema.safeParse(JSON.parse(stored));

      if (result.success) {
        return result.data;
      }
    }
  } catch {
    // Fall back to a safe initial theme.
  }

  return {
    version: 1,
    revisions: [createThemeRevision(readLegacyTheme(), "initial")],
  };
}

export function storeThemeHistory(history: ThemeHistory): void {
  const validated = ThemeHistorySchema.parse(history);

  localStorage.setItem(HISTORY_KEY, JSON.stringify(validated));
}
