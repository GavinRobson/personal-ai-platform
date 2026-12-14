import { describe, expect, it } from "vitest";

import type { Workspace } from "@personal-ai/contracts";

import { resolveNavigation } from "./resolveNavigation";

describe("resolveNavigation", () => {
  it("applies configured ordering and appends unlisted pages", () => {
    const workspace: Workspace = {
      version: 1,
      defaultPageId: "home",
      navigation: {
        position: "bottom",
        appearance: "floating",
        size: "medium",
        showLabels: true,
        visibility: "always",
        items: [
          {
            pageId: "stopwatch",
            label: "Timer",
            icon: "clock",
          },
        ],
      },
      pages: [
        {
          id: "home",
          name: "Home",
          layout: { type: "grid", columns: 1 },
          instances: [],
        },
        {
          id: "stopwatch",
          name: "Stopwatch",
          layout: { type: "grid", columns: 1 },
          instances: [],
        },
        {
          id: "notes",
          name: "Notes",
          layout: { type: "grid", columns: 1 },
          instances: [],
        },
      ],
    };

    expect(resolveNavigation(workspace)).toEqual([
      { pageId: "stopwatch", label: "Timer", icon: "clock" },
      { pageId: "home", label: "Home", icon: "house" },
      { pageId: "notes", label: "Notes", icon: "grid" },
    ]);
  });
});
