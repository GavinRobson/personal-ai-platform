import type { Theme } from "@personal-ai/contracts";
import { defaultTheme } from "./defaultTheme.js";

export const midnightTheme = defaultTheme;

export const daylightTheme: Theme = {
  ...defaultTheme,

  id: "daylight",
  name: "Daylight",

  colors: {
    background: "#f1f5f9",
    surface: "#ffffff",
    text: "#0f172a",
    muted: "#475569",
    primary: "#2563eb",
    primaryText: "#ffffff",
    border: "#cbd5e1",
    danger: "#dc2626"
  }
};

export const oledTheme: Theme = {
  ...defaultTheme,

  id: "oled",
  name: "OLED",

  colors: {
    background: "#000000",
    surface: "#141414",
    text: "#fafafa",
    muted: "#a3a3a3",
    primary: "#7c3aed",
    primaryText: "#ffffff",
    border: "#303030",
    danger: "#ef4444"
  },

  radius: {
    small: 8,
    medium: 12,
    large: 16
  }
};

export const forestTheme: Theme = {
  ...defaultTheme,

  id: "forest",
  name: "Forest",

  colors: {
    background: "#101d18",
    surface: "#1c3026",
    text: "#e6f5eb",
    muted: "#a1bfae",
    primary: "#287047",
    primaryText: "#ffffff",
    border: "#395847",
    danger: "#ef4444"
  }
};

export const builtInThemes: readonly Theme[] = [
  midnightTheme,
  daylightTheme,
  oledTheme,
  forestTheme
];
