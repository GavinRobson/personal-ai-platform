import { afterEach, describe, expect, it, vi } from "vitest";

import { createPlugin } from "./bridge.js";

const nonce = "550e8400-e29b-41d4-a716-446655440000";
const hostOrigin = "https://shell.example";
const theme = {
  id: "forest",
  version: 1 as const,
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
};

function setupWindow() {
  const listeners = new Set<(event: MessageEvent) => void>();
  const parent = { postMessage: vi.fn() };

  vi.stubGlobal("window", {
    parent,
    addEventListener: vi.fn(
      (type: string, listener: (event: MessageEvent) => void) => {
        if (type === "message") listeners.add(listener);
      },
    ),
    removeEventListener: vi.fn(
      (type: string, listener: (event: MessageEvent) => void) => {
        if (type === "message") listeners.delete(listener);
      },
    ),
  });

  return {
    parent,
    dispatch(data: unknown, origin = hostOrigin, source: unknown = parent) {
      for (const listener of listeners) {
        listener({ data, origin, source } as MessageEvent);
      }
    },
    listenerCount: () => listeners.size,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("plugin bridge theme updates", () => {
  it("accepts a valid parent message and removes its listener", () => {
    const host = setupWindow();
    const plugin = createPlugin({ pluginId: "clock", nonce, hostOrigin });
    const callback = vi.fn();
    const unsubscribe = plugin.onThemeChange(callback);

    host.dispatch({ type: "theme.updated", nonce, theme });

    expect(callback).toHaveBeenCalledWith(theme);
    expect(host.listenerCount()).toBe(1);

    unsubscribe();
    expect(host.listenerCount()).toBe(0);
  });

  it("rejects the wrong source, origin, nonce, and schema", () => {
    const host = setupWindow();
    const plugin = createPlugin({ pluginId: "clock", nonce, hostOrigin });
    const callback = vi.fn();
    plugin.onThemeChange(callback);
    const message = { type: "theme.updated", nonce, theme };

    host.dispatch(message, hostOrigin, {});
    host.dispatch(message, "https://attacker.example");
    host.dispatch({ ...message, nonce: crypto.randomUUID() });
    host.dispatch({ ...message, theme: { ...theme, colors: {} } });

    expect(callback).not.toHaveBeenCalled();
  });

  it("announces readiness only to the configured host origin", () => {
    const host = setupWindow();
    const plugin = createPlugin({ pluginId: "clock", nonce, hostOrigin });

    plugin.ready();

    expect(host.parent.postMessage).toHaveBeenCalledWith(
      {
        type: "plugin.ready",
        pluginId: "clock",
        sdkVersion: "0.1.0",
        nonce,
      },
      hostOrigin,
    );
  });
});
