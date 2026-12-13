import { builtInThemes } from "@personal-ai/ui";

import { useTheme } from "./themeContext";

export function ThemeSelector() {
  const { theme, setTheme } = useTheme();

  const isBuiltIn = builtInThemes.some((item) => item.id === theme.id);

  return (
    <select
      className="theme-selector"
      aria-label="Platform theme"
      value={theme.id}
      onChange={(event) => {
        const selected = builtInThemes.find(
          (item) => item.id === event.target.value,
        );

        if (selected) {
          setTheme(selected);
        }
      }}
    >
      {!isBuiltIn && <option value={theme.id}>{theme.name}</option>}

      {builtInThemes.map((item) => (
        <option key={item.id} value={item.id}>
          {item.name}
        </option>
      ))}
    </select>
  );
}
