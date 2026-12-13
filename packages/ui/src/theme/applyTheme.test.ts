import { describe, expect, it, vi } from "vitest";

import { forestTheme } from "./themes.js";
import { applyTheme } from "./applyTheme.js";

describe("applyTheme", () => {
  it("applies every theme token to the target document root", () => {
    const setProperty = vi.fn();
    const root = { style: { setProperty } } as unknown as HTMLElement;

    applyTheme(forestTheme, root);

    expect(Object.fromEntries(setProperty.mock.calls)).toEqual({
      "--pai-color-background": "#101d18",
      "--pai-color-surface": "#1c3026",
      "--pai-color-text": "#e6f5eb",
      "--pai-color-muted": "#a1bfae",
      "--pai-color-primary": "#287047",
      "--pai-color-primary-text": "#ffffff",
      "--pai-color-border": "#395847",
      "--pai-color-danger": "#ef4444",
      "--pai-radius-small": "6px",
      "--pai-radius-medium": "8px",
      "--pai-radius-large": "12px",
      "--pai-spacing-small": "8px",
      "--pai-spacing-medium": "16px",
      "--pai-spacing-large": "24px",
    });
  });

  it("rejects incomplete themes before changing styles", () => {
    const setProperty = vi.fn();
    const root = { style: { setProperty } } as unknown as HTMLElement;

    expect(() => applyTheme({ id: "invalid" }, root)).toThrow();
    expect(setProperty).not.toHaveBeenCalled();
  });
});
