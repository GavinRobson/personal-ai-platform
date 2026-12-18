import {
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  writeFile,
  copyFile,
  rename,
  rm,
  lstat,
} from "node:fs/promises";

import path from "node:path";

import { fileURLToPath } from "node:url";

import { createHash, randomUUID } from "node:crypto";

import { isDeepStrictEqual } from "node:util";

import * as contracts from "../packages/contracts/dist/index.js";

// --------------------------------------------------
// Configuration
// --------------------------------------------------

const ROOT = fileURLToPath(new URL("../", import.meta.url));

const RUNTIME_DIR = process.env.PAI_DATA_DIR
  ? path.resolve(process.env.PAI_DATA_DIR)
  : path.join(ROOT, ".runtime");

const PLUGINS_DIR = path.join(RUNTIME_DIR, "plugins");

const REGISTRY_PATH = path.join(RUNTIME_DIR, "registry.json");

const PLUGINS = ["clock", "stopwatch"];

const MAX_REGISTRY_BYTES = 2 * 1024 * 1024;

const ManifestSchema =
  contracts.PluginManifestSchema ?? contracts.ManifestSchema;

if (!ManifestSchema?.parse) {
  throw new Error(
    "Could not locate the plugin manifest schema. " +
      "Check packages/contracts/src/manifest.ts.",
  );
}

// --------------------------------------------------
// Filesystem helpers
// --------------------------------------------------

async function exists(filename) {
  try {
    await lstat(filename);
    return true;
  } catch (error) {
    if (error.code === "ENOENT") {
      return false;
    }

    throw error;
  }
}

async function ensureDirectory(directory) {
  await mkdir(directory, { recursive: true });

  const info = await lstat(directory);

  if (info.isSymbolicLink() || !info.isDirectory()) {
    throw new Error(`Invalid directory: ${directory}`);
  }
}

async function readJSON(filename) {
  const info = await lstat(filename);

  if (!info.isFile() || info.isSymbolicLink()) {
    throw new Error(`Not a regular JSON file: ${filename}`);
  }

  return JSON.parse(await readFile(filename, "utf8"));
}

// --------------------------------------------------
// Manifest validation
// --------------------------------------------------

function validateAssetPath(relativePath) {
  if (
    typeof relativePath !== "string" ||
    !relativePath ||
    /[\\:%?#\u0000-\u001f\u007f]/.test(relativePath) ||
    relativePath
      .split("/")
      .some((segment) => !segment || segment.startsWith("."))
  ) {
    throw new Error(`Unsafe asset path: ${relativePath}`);
  }
}

function validateManifest(input) {
  const manifest = ManifestSchema.parse(input);

  if (
    manifest.pluginId.length > 64 ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(manifest.pluginId)
  ) {
    throw new Error("Invalid plugin ID");
  }

  if (
    manifest.version.length > 64 ||
    !/^\d+\.\d+\.\d+$/.test(manifest.version)
  ) {
    throw new Error("Invalid plugin version");
  }

  validateAssetPath(manifest.entrypoint);

  return manifest;
}

async function loadManifest(pluginName) {
  const pluginDirectory = path.join(ROOT, "plugins", pluginName);

  const candidates = [
    path.join(pluginDirectory, "manifest.json"),

    path.join(pluginDirectory, "plugin.json"),

    path.join(pluginDirectory, "public", "manifest.json"),

    path.join(pluginDirectory, "public", "plugin.json"),
  ];

  for (const filename of candidates) {
    if (await exists(filename)) {
      return validateManifest(await readJSON(filename));
    }
  }

  throw new Error(`Manifest not found for plugin: ${pluginName}`);
}

// --------------------------------------------------
// Artifact inspection
// --------------------------------------------------

async function collectFiles(directory, relativeDirectory = "") {
  const info = await lstat(directory);

  if (!info.isDirectory() || info.isSymbolicLink()) {
    throw new Error(`Invalid artifact directory: ${directory}`);
  }

  const entries = await readdir(directory, {
    withFileTypes: true,
  });

  const files = [];

  for (const entry of entries) {
    const absolutePath = path.join(directory, entry.name);

    const relativePath = relativeDirectory
      ? `${relativeDirectory}/${entry.name}`
      : entry.name;

    validateAssetPath(relativePath);

    const entryInfo = await lstat(absolutePath);

    if (entryInfo.isSymbolicLink()) {
      throw new Error(`Symbolic links are not allowed: ${absolutePath}`);
    }

    if (entryInfo.isDirectory()) {
      files.push(...(await collectFiles(absolutePath, relativePath)));

      continue;
    }

    if (!entryInfo.isFile()) {
      throw new Error(`Unsupported artifact file: ${absolutePath}`);
    }

    files.push({
      absolutePath,
      relativePath,
    });
  }

  return files.sort((a, b) =>
    a.relativePath < b.relativePath
      ? -1
      : a.relativePath > b.relativePath
        ? 1
        : 0,
  );
}

// --------------------------------------------------
// Artifact integrity
// --------------------------------------------------

async function hashDirectory(directory) {
  const files = await collectFiles(directory);

  const hash = createHash("sha256");

  for (const file of files) {
    const contents = await readFile(file.absolutePath);

    const fileHash = createHash("sha256").update(contents).digest("hex");

    hash.update(JSON.stringify([file.relativePath, fileHash]) + "\n");
  }

  return hash.digest("hex");
}

async function copyArtifact(source, destination) {
  const files = await collectFiles(source);

  for (const file of files) {
    const target = path.join(destination, file.relativePath);

    await mkdir(path.dirname(target), {
      recursive: true,
    });

    await copyFile(file.absolutePath, target);
  }
}

// --------------------------------------------------
// Seed a single plugin
// --------------------------------------------------

async function seedPlugin(pluginName, manifest) {
  console.log(`\nSeeding ${manifest.pluginId}@${manifest.version}`);

  const source = path.join(ROOT, "plugins", pluginName, "dist");

  if (!(await exists(source))) {
    throw new Error(
      `Build output not found: ${source}\n` +
        "Build the plugin before seeding.",
    );
  }

  const sourceFiles = await collectFiles(source);

  const entrypointExists = sourceFiles.some(
    (file) => file.relativePath === manifest.entrypoint,
  );

  if (!entrypointExists) {
    throw new Error(`Entrypoint not found: ${manifest.entrypoint}`);
  }

  const pluginRoot = path.join(PLUGINS_DIR, manifest.pluginId);

  await ensureDirectory(pluginRoot);

  const destination = path.join(pluginRoot, manifest.version);

  const sourceHash = await hashDirectory(source);

  // Never overwrite an existing version.
  if (await exists(destination)) {
    const installedHash = await hashDirectory(destination);

    if (sourceHash !== installedHash) {
      throw new Error(
        `${manifest.pluginId}@${manifest.version} ` +
          "already exists with different contents.\n" +
          "Increment the plugin version before reseeding.",
      );
    }

    console.log("  Artifact already exists and is unchanged.");

    return { manifest };
  }

  // Stage files before making them available.
  const staging = await mkdtemp(path.join(pluginRoot, ".staging-"));

  try {
    await copyArtifact(source, staging);

    const stagedHash = await hashDirectory(staging);

    if (stagedHash !== sourceHash) {
      throw new Error("Staged artifact failed integrity verification.");
    }

    // Publish the completed artifact.
    await rename(staging, destination);

    console.log(`  Installed ${destination}`);

    console.log(`  SHA-256: ${sourceHash}`);

    return { manifest };
  } finally {
    await rm(staging, {
      recursive: true,
      force: true,
    });
  }
}

// --------------------------------------------------
// Registry management
// --------------------------------------------------

async function loadRegistry() {
  if (!(await exists(REGISTRY_PATH))) {
    return {
      version: 1,
      plugins: [],
    };
  }

  const info = await lstat(REGISTRY_PATH);

  if (info.size > MAX_REGISTRY_BYTES) {
    throw new Error("Existing registry exceeds size limit.");
  }

  const registry = await readJSON(REGISTRY_PATH);

  if (
    registry?.version !== 1 ||
    !Array.isArray(registry.plugins) ||
    Object.keys(registry).some((key) => key !== "version" && key !== "plugins")
  ) {
    throw new Error("Existing runtime registry is invalid.");
  }

  const seen = new Set();

  const plugins = registry.plugins.map((entry) => {
    if (!entry || Object.keys(entry).length !== 1 || !entry.manifest) {
      throw new Error("Invalid registry entry.");
    }

    const manifest = validateManifest(entry.manifest);

    if (seen.has(manifest.pluginId)) {
      throw new Error(`Duplicate plugin: ${manifest.pluginId}`);
    }

    seen.add(manifest.pluginId);

    return { manifest };
  });

  return {
    version: 1,
    plugins,
  };
}

async function saveRegistry(registry) {
  const temporaryFile = path.join(
    RUNTIME_DIR,
    `.registry-${randomUUID()}.json`,
  );

  const contents = JSON.stringify(registry, null, 2) + "\n";

  if (Buffer.byteLength(contents) > MAX_REGISTRY_BYTES) {
    throw new Error("Registry exceeds size limit.");
  }

  try {
    await writeFile(temporaryFile, contents, {
      encoding: "utf8",
      flag: "wx",
    });

    // Publish the registry only after all artifacts
    // have been successfully installed.
    await rename(temporaryFile, REGISTRY_PATH);
  } finally {
    await rm(temporaryFile, {
      force: true,
    });
  }

  console.log(`\nRegistry saved: ${REGISTRY_PATH}`);
}

// --------------------------------------------------
// Main
// --------------------------------------------------

async function main() {
  console.log("Seeding Personal AI Platform runtime");

  await ensureDirectory(RUNTIME_DIR);
  await ensureDirectory(PLUGINS_DIR);

  const registry = await loadRegistry();

  const installed = new Map(
    registry.plugins.map((plugin) => [plugin.manifest.pluginId, plugin]),
  );

  for (const pluginName of PLUGINS) {
    const manifest = await loadManifest(pluginName);

    if (manifest.pluginId !== pluginName) {
      throw new Error(`Manifest ID does not match ${pluginName}`);
    }

    const previous = installed.get(pluginName);

    if (
      previous?.manifest.version === manifest.version &&
      !isDeepStrictEqual(previous.manifest, manifest)
    ) {
      throw new Error(
        `Manifest changed without a version bump: ` +
          `${pluginName}@${manifest.version}`,
      );
    }

    const plugin = await seedPlugin(pluginName, manifest);

    installed.set(plugin.manifest.pluginId, plugin);
  }

  await saveRegistry({
    version: 1,
    plugins: [...installed.values()],
  });

  console.log("\nRuntime seeding completed successfully.");

  console.log(`Registered plugins: ${installed.size}`);
}

main().catch((error) => {
  console.error("\nRuntime seeding failed:");

  console.error(error.message);

  process.exitCode = 1;
});
