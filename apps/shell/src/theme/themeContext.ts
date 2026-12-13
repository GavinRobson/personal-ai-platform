import { createContext, useContext } from "react";

import type { Theme } from "@personal-ai/contracts";

export interface ThemeContextValue {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  resetTheme: () => void;
}

export const ThemeContext = createContext<ThemeContextValue | null>(null);

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);

  if (!context) {
    throw new Error("useTheme must be used inside ThemeProvider");
  }

  return context;
}
