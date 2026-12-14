import { z } from "zod";
import { SurfaceIdSchema } from "./surface.js";

export const InstanceIdSchema = SurfaceIdSchema;

export const SurfaceInstanceSchema = z
  .object({
    instanceId: InstanceIdSchema,
    pluginId: z
      .string()
      .min(1)
      .max(64)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),

    surfaceId: SurfaceIdSchema,
  })
  .strict();

export type SurfaceInstance = z.infer<typeof SurfaceInstanceSchema>;

export const PageLayoutSchema = z.discriminatedUnion("type", [
  z
    .object({
      type: z.literal("grid"),
      columns: z.number().int().min(1).max(4),
    })
    .strict(),

  z
    .object({
      type: z.literal("fullscreen"),
    })
    .strict(),
]);

export type PageLayout = z.infer<typeof PageLayoutSchema>;

export const PageSchema = z
  .object({
    id: SurfaceIdSchema,
    name: z.string().min(1).max(100),
    layout: PageLayoutSchema,
    instances: z.array(SurfaceInstanceSchema).max(32),
  })
  .strict()
  .superRefine((page, ctx) => {
    const ids = page.instances.map((instance) => instance.instanceId);

    if (new Set(ids).size !== ids.length) {
      ctx.addIssue({
        code: "custom",
        path: ["instances"],
        message: "Instance IDs must be unique within a page",
      });
    }

    if (page.layout.type === "fullscreen" && page.instances.length !== 1) {
      ctx.addIssue({
        code: "custom",
        path: ["instances"],
        message: "Fullscreen pages require exactly one instance",
      });
    }
  });

export type Page = z.infer<typeof PageSchema>;
