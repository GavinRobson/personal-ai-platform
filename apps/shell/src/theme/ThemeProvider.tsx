import {
  useState,
  useLayoutEffect,
  useEffect,
  useCallback,
  type ReactNode,
} from "react";

import { ThemeSchema, type Theme } from "@personal-ai/contracts";

import { applyTheme, defaultTheme } from "@personal-ai/ui";

import { ThemeContext } from "./themeContext";
import { storeTheme } from "./themeStorage";

interface ThemeProviderProps {
  initialTheme: Theme;
  children: ReactNode;
}

export function ThemeProvider({ initialTheme, children }: ThemeProviderProps) {
  const [theme, setActiveTheme] = useState<Theme>(initialTheme);

  const setTheme = useCallback((next: Theme) => {
    const validated = ThemeSchema.parse(next);

    setActiveTheme(validated);
  }, []);

  const resetTheme = useCallback(() => {
    setActiveTheme(defaultTheme);
  }, []);

  useLayoutEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    storeTheme(theme);
  }, [theme]);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        setTheme,
        resetTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}
