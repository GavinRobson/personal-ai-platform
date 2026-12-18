import { mkdir, readdir, readFile, writeFile, lstat } from "node:fs/promises";

import path from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";

import { zipSync, strToU8 } from "fflate";

import * as contracts from "../packages/contracts/dist/index.js";

const ROOT = fileURLToPath(new URL("../", import.meta.url));

const ManifestSchema =
  contracts.PluginManifestSchema ?? contracts.ManifestSchema;

const MAX_FILE_BYTES = 16 * 1024 * 1024;
const MAX_TOTAL_BYTES = 64 * 1024 * 1024;
const MAX_ARCHIVE_BYTES = 32 * 1024 * 1024;
const MAX_MANIFEST_BYTES = 256 * 1024;
const MAX_FILES = 2000;

function validatePath(value) {
  if (
    !value ||
    value.length > 512 ||
    /[\\:%?#\p{Cc}]/u.test(value) ||
    value.split("/").some((part) => !part || part.startsWith("."))
  ) {
    throw new Error(`Unsafe artifact path: ${value}`);
  }
}

async function collectFiles(directory, relative = "", result = []) {
  const info = await lstat(directory);

  if (!info.isDirectory() || info.isSymbolicLink()) {
    throw new Error(`Invalid artifact directory: ${directory}`);
  }

  const entries = await readdir(directory);

  for (const name of entries.sort()) {
    const absolute = path.join(directory, name);

    const filename = relative ? `${relative}/${name}` : name;

    validatePath(filename);

    const stat = await lstat(absolute);

    if (stat.isSymbolicLink()) {
      throw new Error(`Symbolic link not allowed: ${absolute}`);
    }

    if (stat.isDirectory()) {
      await collectFiles(absolute, filename, result);

      continue;
    }

    if (!stat.isFile()) {
      throw new Error(`Unsupported file: ${absolute}`);
    }

    if (stat.size > MAX_FILE_BYTES) {
      throw new Error(`Artifact file too large: ${filename}`);
    }

    result.push({
      absolute,
      filename,
      size: stat.size,
    });

    if (result.length + 1 > MAX_FILES) {
      throw new Error("Too many artifact files.");
    }
  }

  return result;
}

async function main() {
  const [pluginDirectoryArg, manifestArg] = process.argv.slice(2);

  if (!pluginDirectoryArg || !manifestArg) {
    throw new Error(
      "Usage: node scripts/package-plugin.mjs " +
      "<plugin-directory> <manifest-file>",
    );
  }

  if (!ManifestSchema?.parse) {
    throw new Error("Plugin manifest schema not found.");
  }

  const pluginDirectory = path.resolve(pluginDirectoryArg);

  const manifestPath = path.resolve(manifestArg);

  const manifest = ManifestSchema.parse(
    JSON.parse(await readFile(manifestPath, "utf8")),
  );

  if (
    manifest.pluginId.length > 64 ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(manifest.pluginId)
  ) {
    throw new Error("Invalid plugin ID.");
  }

  if (
    manifest.version.length > 64 ||
    !/^\d+\.\d+\.\d+$/.test(manifest.version)
  ) {
    throw new Error("Invalid plugin version.");
  }

  validatePath(manifest.entrypoint);

  const dist = path.join(pluginDirectory, "dist");

  const files = await collectFiles(dist);

  const names = files.map((file) => file.filename.toLowerCase());
  if (new Set(names).size !== names.length) {
    throw new Error("Case-insensitive artifact path collision.");
  }

  if (!files.some((file) => file.filename === manifest.entrypoint)) {
    throw new Error(`Missing entrypoint: ${manifest.entrypoint}`);
  }

  const archiveFiles = Object.create(null);

  archiveFiles["manifest.json"] = strToU8(JSON.stringify(manifest, null, 2));

  if (archiveFiles["manifest.json"].length > MAX_MANIFEST_BYTES) {
    throw new Error("Manifest exceeds size limit.");
  }

  let total = archiveFiles["manifest.json"].length;

  for (const file of files) {
    total += file.size;

    if (total > MAX_TOTAL_BYTES) {
      throw new Error("Artifact exceeds uncompressed size limit.");
    }

    const data = new Uint8Array(await readFile(file.absolute));

    if (data.length !== file.size || data.length > MAX_FILE_BYTES) {
      throw new Error(`Artifact file changed while packaging: ${file.filename}`);
    }

    const current = await lstat(file.absolute);
    if (!current.isFile() || current.isSymbolicLink() || current.size !== file.size) {
      throw new Error(`Artifact file changed while packaging: ${file.filename}`);
    }

    archiveFiles[`dist/${file.filename}`] = data;
  }

  const artifact = zipSync(archiveFiles, {
    level: 6,

    // Stable timestamp for repeatable packaging.
    mtime: new Date("2020-01-01T00:00:00Z"),
  });

  if (artifact.length > MAX_ARCHIVE_BYTES) {
    throw new Error("Artifact exceeds compressed size limit.");
  }

  const digest = createHash("sha256").update(artifact).digest("hex");

  const outputDirectory = path.join(ROOT, "artifacts");

  await mkdir(outputDirectory, {
    recursive: true,
  });

  const filename = `${manifest.pluginId}-${manifest.version}.pai`;

  const output = path.join(outputDirectory, filename);

  await writeFile(output, artifact);

  await writeFile(`${output}.sha256`, `${digest}\n`, "utf8");

  console.log(`Artifact: ${output}`);
  console.log(`SHA-256: ${digest}`);
  console.log(`Size: ${artifact.length} bytes`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
