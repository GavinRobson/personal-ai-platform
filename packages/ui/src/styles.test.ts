import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const styles = readFileSync(new URL("./styles.css", import.meta.url), "utf8");

describe("shared UI styles", () => {
  it("uses semantic tokens for every button color", () => {
    expect(styles).toContain("background: var(--pai-color-primary)");
    expect(styles).toContain("color: var(--pai-color-primary-text)");
    expect(styles).toContain("background: var(--pai-color-border)");
    expect(styles).toContain("background: var(--pai-color-danger)");
    expect(styles).not.toMatch(/\.pai-button[^}]*#[0-9a-f]{3,8}/is);
  });
});
