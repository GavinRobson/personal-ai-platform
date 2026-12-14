import { z } from "zod";

export const SurfaceIdSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

export const SurfaceSchema = z
  .object({
    id: SurfaceIdSchema,
    name: z.string().min(1).max(100),
    type: z.enum(["panel", "page"]),
    description: z.string().max(500).optional(),
  })
  .strict();

export type Surface = z.infer<typeof SurfaceSchema>;

export const SurfacesSchema = z
  .array(SurfaceSchema)
  .min(1)
  .max(32)
  .refine(
    (surfaces) => new Set(surfaces.map((s) => s.id)).size === surfaces.length,
    {
      message: "Surface IDs must be unique within a plugin",
    },
  );
