import { ThemeSchema, type Theme } from "@personal-ai/contracts";

import { defaultTheme } from "@personal-ai/ui";

const STORAGE_KEY = "personal-ai:active-theme";

export function readStoredTheme(): Theme {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);

    if (!stored) return defaultTheme;

    const result = ThemeSchema.safeParse(JSON.parse(stored));

    return result.success ? result.data : defaultTheme;
  } catch {
    return defaultTheme;
  }
}

export function storeTheme(theme: Theme): void {
  try {
    const validated = ThemeSchema.parse(theme);

    localStorage.setItem(STORAGE_KEY, JSON.stringify(validated));
  } catch (err) {
    console.warn("Unable to persist theme:", err);
  }
}
