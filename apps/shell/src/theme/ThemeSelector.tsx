import { builtInThemes } from "@personal-ai/ui";

import { useTheme } from "./themeContext";

export function ThemeSelector() {
  const {
    theme,
    committedTheme,
    previewTheme,
    cancelPreview
  } = useTheme();

  const isBuiltIn = builtInThemes.some(
    item => item.id === theme.id
  );

  return (
    <select
      className="theme-selector"
      aria-label="Preview platform theme"
      value={theme.id}
      onChange={event => {
        const selected = builtInThemes.find(
          item => item.id === event.target.value
        );

        if (!selected) return;

        if (selected.id === committedTheme.id) {
          cancelPreview();
          return;
        }

        previewTheme(selected);
      }}
    >
      {!isBuiltIn && (
        <option value={theme.id}>
          {theme.name}
        </option>
      )}

      {builtInThemes.map(item => (
        <option
          key={item.id}
          value={item.id}
        >
          {item.name}
        </option>
      ))}
    </select>
  );
}
