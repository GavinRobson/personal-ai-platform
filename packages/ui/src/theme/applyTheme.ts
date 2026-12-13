import { ThemeSchema } from "@personal-ai/contracts";

const colorProperties = {
  background: "--pai-color-background",
  surface: "--pai-color-surface",
  text: "--pai-color-text",
  muted: "--pai-color-muted",
  primary: "--pai-color-primary",
  primaryText: "--pai-color-primary-text",
  border: "--pai-color-border",
  danger: "--pai-color-danger",
} as const;

export function applyTheme(
  input: unknown,
  root: HTMLElement = document.documentElement,
) {
  const theme = ThemeSchema.parse(input);

  for (const key of Object.keys(colorProperties) as Array<
    keyof typeof colorProperties
  >) {
    root.style.setProperty(colorProperties[key], theme.colors[key]);
  }

  for (const [key, value] of Object.entries(theme.radius)) {
    root.style.setProperty(`--pai-radius-${key}`, `${value}px`);
  }

  for (const [key, value] of Object.entries(theme.spacing)) {
    root.style.setProperty(`--pai-spacing-${key}`, `${value}px`);
  }
}
