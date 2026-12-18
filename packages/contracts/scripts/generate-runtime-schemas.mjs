import { z } from "zod";

import { mkdir, writeFile } from "node:fs/promises";

import {
  ThemeSchema,
  WorkspaceSchema,
  PluginManifestSchema,
  createConfigHistorySchema,
} from "../dist/index.js";

const outputDirectory = new URL(
  "../../../apps/runtime/internal/configuration/schemas/",
  import.meta.url,
);

await mkdir(outputDirectory, { recursive: true });

const schemas = {
  "theme.json": ThemeSchema,
  "workspace.json": WorkspaceSchema,
  "theme-history.json": createConfigHistorySchema(ThemeSchema),
  "plugin-manifest.json": PluginManifestSchema,
  "workspace-history.json": createConfigHistorySchema(WorkspaceSchema),
};

for (const [filename, schema] of Object.entries(schemas)) {
  const jsonSchema = z.toJSONSchema(schema, {
    target: "draft-2020-12",
    io: "output",
  });

  await writeFile(
    new URL(filename, outputDirectory),
    JSON.stringify(jsonSchema, null, 2) + "\n",
    "utf8",
  );

  console.log(`Generated ${filename}`);
}
