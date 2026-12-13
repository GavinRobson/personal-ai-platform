import { describe, expect, it } from "vitest";
import { validateManifest } from "./manifest.js";

const validManifest = {
  pluginId: "clock",
  version: "0.1.0",
  sdkVersion: "0.1.0",
  entrypoint: "index.html",
  permissions: [],
  targetPlatform: "web"
};

describe("Plugin manifest validation", () => {
  it("accepts a valid manifest", () => {
    const result = validateManifest(validManifest);

    expect(result.success).toBe(true);
  });

  it("rejects a missing plugin ID", () => {
    const result = validateManifest({
      ...validManifest,
      pluginId: undefined
    });

    expect(result.success).toBe(false);
  });

  it("rejects an unsupported SDK version", () => {
    const result = validateManifest({
      ...validManifest,
      sdkVersion: "9.0.0"
    });

    expect(result.success).toBe(false);
  });

  it("rejects an unsafe entrypoint", () => {
    const result = validateManifest({
      ...validManifest,
      entrypoint: "../../index.html"
    });

    expect(result.success).toBe(false);
  });

  it("rejects unsupported permissions", () => {
    const result = validateManifest({
      ...validManifest,
      permissions: ["filesystem.write"]
    });

    expect(result.success).toBe(false);
  });

  it("rejects unknown manifest fields", () => {
    const result = validateManifest({
      ...validManifest,
      admin : true
    });

    expect(result.success).toBe(false);
  });
});
