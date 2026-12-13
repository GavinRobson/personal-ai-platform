import { z } from "zod";

const color = z.string().regex(/^#[0-9a-fA-F]{6}$/);

export const ThemeSchema = z.object({
  id: z.string().min(1),
  version: z.literal(1),
  name: z.string().min(1),

  colors: z.object({
    background: color,
    surface: color,
    text: color,
    muted: color,
    primary: color,
    primaryText: color,
    border: color,
    danger: color
  }).strict(),

  radius: z.object({
    small: z.number().min(0).max(32),
    medium: z.number().min(0).max(32),
    large: z.number().min(0).max(48)
  }).strict(),

  spacing: z.object({
    small: z.number().min(4).max(16),
    medium: z.number().min(8).max(32),
    large: z.number().min(12).max(48)
  }).strict()
}).strict();

export type Theme = z.infer<typeof ThemeSchema>;
