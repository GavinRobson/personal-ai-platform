import { ThemeSchema } from "@personal-ai/contracts";

export function applyTheme(
  input: unknown,
  root: HTMLElement = document.documentElement
) {
  const theme = ThemeSchema.parse(input);

  for (const [key, value] of Object.entries(theme.colors)) {
    root.style.setProperty(
      `--pai-color-${key}`,
      value
    );
  }

  for (const [key, value] of Object.entries(theme.radius)) {
    root.style.setProperty(
      `--pai-radius-${key}`,
      `${value}px`
    )
  }

  for (const [key, value] of Object.entries(theme.spacing)) {
    root.style.setProperty(
      `--pai-spacing-${key}`,
      `${value}px`
    )
  }
}
