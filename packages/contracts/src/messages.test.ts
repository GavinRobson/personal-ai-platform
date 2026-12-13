import { describe, expect, it } from "vitest";
import { validateHostMessage, validatePluginMessage } from "./messages.js";
import { ThemeSchema } from "./theme.js";

const validMessage = {
  type: "plugin.ready",
  pluginId: "clock",
  sdkVersion: "0.1.0",
  nonce: "550e8400-e29b-41d4-a716-446655440000",
};

describe("Plugin message validation", () => {
  it("accepts a valid ready message", () => {
    expect(validatePluginMessage(validMessage).success).toBe(true);
  });

  it("rejects unknown message types", () => {
    expect(
      validatePluginMessage({
        ...validMessage,
        type: "kernel.execute",
      }).success,
    ).toBe(false);
  });

  it("rejects a missing nonce", () => {
    expect(
      validatePluginMessage({
        ...validMessage,
        nonce: undefined,
      }).success,
    ).toBe(false);
  });

  it("rejects malformed messages", () => {
    expect(validatePluginMessage(null).success).toBe(false);
  });
});

const validTheme = ThemeSchema.parse({
  id: "forest",
  version: 1,
  name: "Forest",
  colors: {
    background: "#101d18",
    surface: "#1c3026",
    text: "#e6f5eb",
    muted: "#a1bfae",
    primary: "#287047",
    primaryText: "#ffffff",
    border: "#395847",
    danger: "#ef4444",
  },
  radius: { small: 6, medium: 8, large: 12 },
  spacing: { small: 8, medium: 16, large: 24 },
});

const validThemeMessage = {
  type: "theme.updated",
  nonce: validMessage.nonce,
  theme: validTheme,
};

describe("Host message validation", () => {
  it("accepts a complete theme update", () => {
    expect(validateHostMessage(validThemeMessage).success).toBe(true);
  });

  it("rejects malformed theme tokens", () => {
    expect(
      validateHostMessage({
        ...validThemeMessage,
        theme: {
          ...validTheme,
          colors: { ...validTheme.colors, primary: "green" },
        },
      }).success,
    ).toBe(false);
  });

  it("rejects an invalid nonce or additional fields", () => {
    expect(
      validateHostMessage({ ...validThemeMessage, nonce: "not-a-uuid" })
        .success,
    ).toBe(false);
    expect(
      validateHostMessage({ ...validThemeMessage, extra: true }).success,
    ).toBe(false);
  });
});
