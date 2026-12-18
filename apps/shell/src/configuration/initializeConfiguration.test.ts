import { describe, expect, it, vi } from "vitest";

import type { ConfigHistory } from "@personal-ai/contracts";

import { ConfigurationApiError } from "./configApi";
import type { ConfigStorage, RuntimeConfigStorage } from "./configStorage";
import { initializeConfiguration } from "./initializeConfiguration";

const legacyHistory: ConfigHistory<string> = {
  version: 1,
  revisions: [
    {
      id: "00000000-0000-4000-8000-000000000002",
      createdAt: "2026-01-02T00:00:00.000Z",
      value: "current",
      reason: "custom",
    },
    {
      id: "00000000-0000-4000-8000-000000000001",
      createdAt: "2026-01-01T00:00:00.000Z",
      value: "original",
      reason: "initial",
    },
  ],
};

function legacyStorage(): ConfigStorage<string> {
  return {
    load: vi.fn(() => legacyHistory),
    save: vi.fn(),
  };
}

describe("initializeConfiguration", () => {
  it("returns authoritative runtime history without loading legacy storage", async () => {
    const legacy = legacyStorage();
    const runtime: RuntimeConfigStorage<string> = {
      load: vi.fn(async () => legacyHistory),
      initialize: vi.fn(),
      commit: vi.fn(),
    };

    await expect(initializeConfiguration(runtime, legacy)).resolves.toBe(
      legacyHistory,
    );
    expect(legacy.load).not.toHaveBeenCalled();
    expect(runtime.initialize).not.toHaveBeenCalled();
  });

  it("imports the complete legacy history when explicitly uninitialized", async () => {
    const legacy = legacyStorage();
    const runtime: RuntimeConfigStorage<string> = {
      load: vi.fn(async () => {
        throw new ConfigurationApiError("configuration not initialized", 404);
      }),
      initialize: vi.fn(async (history) => history),
      commit: vi.fn(),
    };

    await expect(initializeConfiguration(runtime, legacy)).resolves.toBe(
      legacyHistory,
    );
    expect(runtime.initialize).toHaveBeenCalledWith(legacyHistory);
  });

  it("does not use legacy storage for unrelated failures", async () => {
    const legacy = legacyStorage();
    const failure = new ConfigurationApiError("Not Found", 404);
    const runtime: RuntimeConfigStorage<string> = {
      load: vi.fn(async () => {
        throw failure;
      }),
      initialize: vi.fn(),
      commit: vi.fn(),
    };

    await expect(initializeConfiguration(runtime, legacy)).rejects.toBe(
      failure,
    );
    expect(legacy.load).not.toHaveBeenCalled();
  });

  it("reloads runtime history when another client initializes first", async () => {
    const authoritative = {
      ...legacyHistory,
      revisions: [legacyHistory.revisions[0]],
    };
    const runtime: RuntimeConfigStorage<string> = {
      load: vi
        .fn<RuntimeConfigStorage<string>["load"]>()
        .mockRejectedValueOnce(
          new ConfigurationApiError("configuration not initialized", 404),
        )
        .mockResolvedValueOnce(authoritative),
      initialize: vi.fn(async () => {
        throw new ConfigurationApiError(
          "configuration already initialized",
          409,
        );
      }),
      commit: vi.fn(),
    };

    await expect(
      initializeConfiguration(runtime, legacyStorage()),
    ).resolves.toBe(authoritative);
    expect(runtime.load).toHaveBeenCalledTimes(2);
  });
});
