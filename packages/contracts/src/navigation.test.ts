import { describe, expect, it } from "vitest";

import { NavigationSchema, defaultNavigation } from "./navigation.js";

import { WorkspaceSchema } from "./workspace.js";

function legacyWorkspace() {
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

        instances: [],
      },
    ],
  };
}

describe("NavigationSchema", () => {
  it("accepts default navigation", () => {
    expect(NavigationSchema.safeParse(defaultNavigation).success).toBe(true);
  });

  it("rejects unsupported positions", () => {
    expect(
      NavigationSchema.safeParse({
        ...defaultNavigation,
        position: "center",
      }).success,
    ).toBe(false);
  });

  it("rejects unsupported icons", () => {
    expect(
      NavigationSchema.safeParse({
        ...defaultNavigation,

        items: [
          {
            pageId: "home",
            icon: "unknown-icon",
          },
        ],
      }).success,
    ).toBe(false);
  });

  it("rejects duplicate page items", () => {
    expect(
      NavigationSchema.safeParse({
        ...defaultNavigation,

        items: [{ pageId: "home" }, { pageId: "home" }],
      }).success,
    ).toBe(false);
  });

  it("rejects arbitrary executable fields", () => {
    expect(
      NavigationSchema.safeParse({
        ...defaultNavigation,

        items: [
          {
            pageId: "home",
            html: "<script></script>",
          },
        ],
      }).success,
    ).toBe(false);
  });

  it("rejects unsupported visibility modes", () => {
    expect(
      NavigationSchema.safeParse({
        ...defaultNavigation,
        visibility: "hidden",
      }).success,
    ).toBe(false);
  });
});

describe("Workspace navigation", () => {
  it("supports legacy workspaces", () => {
    const result = WorkspaceSchema.parse(legacyWorkspace());

    expect(result.navigation).toEqual(defaultNavigation);
  });

  it("rejects references to missing pages", () => {
    expect(
      WorkspaceSchema.safeParse({
        ...legacyWorkspace(),

        navigation: {
          ...defaultNavigation,

          items: [{ pageId: "missing" }],
        },
      }).success,
    ).toBe(false);
  });

  it("allows pages without explicit items", () => {
    expect(
      WorkspaceSchema.safeParse({
        ...legacyWorkspace(),

        navigation: {
          ...defaultNavigation,
          items: [],
        },
      }).success,
    ).toBe(true);
  });
});
