import { z } from "zod";

import { PageSchema } from "./page.js";
import { SurfaceIdSchema } from "./surface.js";

export const WorkspaceSchema = z
  .object({
    version: z.literal(1),

    defaultPageId: SurfaceIdSchema,

    pages: z.array(PageSchema).min(1).max(32),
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
  });

export type Workspace = z.infer<typeof WorkspaceSchema>;
