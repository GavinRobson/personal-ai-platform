import { describe, expect, it } from "vitest";

import { WorkspaceSchema } from "./workspace.js";

function createWorkspace() {
  return {
    version: 1,
    defaultPageId: "home",

    pages: [
      {
        id: "home",
        name: "Home",

        layout: {
          type: "grid",
          columns: 2,
        },

        instances: [
          {
            instanceId: "home-clock",
            pluginId: "clock",
            surfaceId: "default",
          },
        ],
      },
    ],
  };
}

describe("WorkspaceSchema", () => {
  it("accepts a valid workspace", () => {
    expect(WorkspaceSchema.safeParse(createWorkspace()).success).toBe(true);
  });

  it("rejects a missing default page", () => {
    const workspace = createWorkspace();

    workspace.defaultPageId = "missing";

    expect(WorkspaceSchema.safeParse(workspace).success).toBe(false);
  });

  it("rejects duplicate page IDs", () => {
    const workspace = createWorkspace();

    workspace.pages.push({
      ...workspace.pages[0],
    });

    expect(WorkspaceSchema.safeParse(workspace).success).toBe(false);
  });

  it("rejects duplicate instance IDs", () => {
    const workspace = createWorkspace();

    workspace.pages[0].instances.push({
      ...workspace.pages[0].instances[0],
    });

    expect(WorkspaceSchema.safeParse(workspace).success).toBe(false);
  });

  it("rejects invalid column counts", () => {
    const workspace = createWorkspace();

    workspace.pages[0].layout.columns = 10;

    expect(WorkspaceSchema.safeParse(workspace).success).toBe(false);
  });

  it("rejects empty fullscreen pages", () => {
    const workspace = createWorkspace();

    expect(
      WorkspaceSchema.safeParse({
        ...workspace,

        pages: [
          {
            ...workspace.pages[0],

            layout: {
              type: "fullscreen",
            },

            instances: [],
          },
        ],
      }).success,
    ).toBe(false);
  });

  it("rejects arbitrary entry URLs", () => {
    const workspace = createWorkspace();

    expect(
      WorkspaceSchema.safeParse({
        ...workspace,

        pages: [
          {
            ...workspace.pages[0],

            instances: [
              {
                ...workspace.pages[0].instances[0],

                entryUrl: "https://example.com",
              },
            ],
          },
        ],
      }).success,
    ).toBe(false);
  });
});
