import { z } from "zod";

import { SurfaceIdSchema } from "./surface.js";

export const NavigationPositionSchema = z.enum([
  "top",
  "bottom",
  "left",
  "right",
]);

export const NavigationAppearanceSchema = z.enum(["floating", "attached"]);

export const NavigationSizeSchema = z.enum(["small", "medium", "large"]);

export const NavigationIconSchema = z.enum([
  "house",
  "clock",
  "timer",
  "calendar",
  "gamepad",
  "music",
  "weather",
  "settings",
  "chart",
  "grid",
]);

export const NavigationItemSchema = z
  .object({
    pageId: SurfaceIdSchema,

    icon: NavigationIconSchema.optional(),

    label: z.string().trim().min(1).max(40).optional(),
  })
  .strict();

export const NavigationSchema = z
  .object({
    position: NavigationPositionSchema,

    appearance: NavigationAppearanceSchema,

    size: NavigationSizeSchema,

    showLabels: z.boolean(),

    visibility: z.literal("always"),

    items: z.array(NavigationItemSchema).max(32),
  })
  .strict()
  .superRefine((navigation, ctx) => {
    const pageIds = navigation.items.map((item) => item.pageId);

    if (new Set(pageIds).size !== pageIds.length) {
      ctx.addIssue({
        code: "custom",
        path: ["items"],
        message: "Navigation page IDs must be unique",
      });
    }
  });

export type Navigation = z.infer<typeof NavigationSchema>;

export type NavigationItem = z.infer<typeof NavigationItemSchema>;

export type NavigationPosition = z.infer<typeof NavigationPositionSchema>;

export type NavigationIcon = z.infer<typeof NavigationIconSchema>;

export const defaultNavigation: Navigation = {
  position: "bottom",

  appearance: "floating",

  size: "medium",

  showLabels: true,

  visibility: "always",

  items: [],
};
