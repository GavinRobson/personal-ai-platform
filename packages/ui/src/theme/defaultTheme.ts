import type { Theme } from "@personal-ai/contracts";

export const defaultTheme: Theme = {
  id: "midnight",
  version: 1,
  name: "Midnight",

  colors: {
    background: "#0f172a",
    surface: "#1e293b",
    text: "#f8fafc",
    muted: "#94a3b8",
    primary: "#2563eb",
    primaryText: "#ffffff",
    border: "#334155",
    danger: "#dc2626"
  },

  radius: {
    small: 6,
    medium: 8,
    large: 12
  },

  spacing: {
    small: 8,
    medium: 16,
    large: 24
  }
};
