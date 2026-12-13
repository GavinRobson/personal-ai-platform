import { describe, expect, it } from "vitest";
import { validatePluginMessage } from "./messages.js";

const validMessage = {
  type: "plugin.ready",
  pluginId: "clock",
  sdkVersion: "0.1.0",
  nonce: "550e8400-e29b-41d4-a716-446655440000"
};

describe("Plugin message validation", () => {
  it("accepts a valid ready message", () => {
    expect(
      validatePluginMessage(validMessage).success
    ).toBe(true);
  });

  it("rejects unknown message types", () => {
    expect(
      validatePluginMessage({
        ...validMessage,
        type: "kernel.execute"
      }).success
    ).toBe(false);
  });

  it("rejects a missing nonce", () => {
    expect(
      validatePluginMessage({
        ...validMessage,
        nonce: undefined
      }).success
    ).toBe(false);
  });

  it("rejects malformed messages", () => {
    expect(
      validatePluginMessage(null).success
    ).toBe(false);
  });
});
