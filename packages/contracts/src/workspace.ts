import { z } from "zod";

import { NavigationSchema, defaultNavigation } from "./navigation.js";
import { PageSchema } from "./page.js";
import { SurfaceIdSchema } from "./surface.js";

export const WorkspaceSchema = z
  .object({
    version: z.literal(1),

    defaultPageId: SurfaceIdSchema,

    pages: z.array(PageSchema).min(1).max(32),

    navigation: NavigationSchema.default(defaultNavigation),
  })
  .strict()
  .superRefine((workspace, ctx) => {
    const ids = workspace.pages.map((page) => page.id);

    if (new Set(ids).size !== ids.length) {
      ctx.addIssue({
        code: "custom",
        path: ["pages"],
        message: "Page IDs must be unique",
      });
    }

    if (!ids.includes(workspace.defaultPageId)) {
      ctx.addIssue({
        code: "custom",
        path: ["defaultPageId"],
        message: "Default page must exist",
      });
    }

    const instanceIds = workspace.pages.flatMap((page) =>
      page.instances.map((instance) => instance.instanceId),
    );

    if (new Set(instanceIds).size !== instanceIds.length) {
      ctx.addIssue({
        code: "custom",
        path: ["pages"],
        message: "Instance IDs must be unique across the workspace",
      });
    }

    for (const item of workspace.navigation.items) {
      const pageExists = workspace.pages.some(
        (page) => page.id === item.pageId,
      );

      if (!pageExists) {
        ctx.addIssue({
          code: "custom",
          path: ["navigation", "items"],
          message: `Navigation references unknown page: ${item.pageId}`,
        });
      }
    }
  });

export type Workspace = z.infer<typeof WorkspaceSchema>;
