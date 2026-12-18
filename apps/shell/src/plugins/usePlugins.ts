import { useEffect, useState } from "react";
import { validateManifest } from "@personal-ai/contracts";
import type { InstalledPlugin } from "./types";
import { environment } from "../config/environment";

const allowedOrigins = new Set([new URL(environment.pluginAssetOrigin).origin]);

function validateInstalledPlugin(input: unknown): InstalledPlugin {
  if (typeof input !== "object" || input === null) {
    throw new Error("Invalid installed plugin");
  }

  const record = input as Record<string, unknown>;

  const result = validateManifest(record.manifest);

  if (!result.success) {
    throw new Error("Invalid plugin manifest");
  }

  if (typeof record.entryUrl !== "string") {
    throw new Error("Missing plugin entry URL");
  }

  const url = new URL(record.entryUrl);
  const expectedPath = `/plugins/${result.data.pluginId}/${result.data.version}/${result.data.entrypoint}`;

  if (
    !allowedOrigins.has(url.origin) ||
    url.pathname !== expectedPath ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw new Error("Invalid plugin entry URL");
  }

  return {
    manifest: result.data,
    entryUrl: url.toString(),
  };
}

export function usePlugins() {
  const [plugins, setPlugins] = useState<InstalledPlugin[]>([]);

  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    let loading = false;

    async function refresh() {
      if (loading || controller.signal.aborted) return;

      loading = true;

      try {
        const response = await fetch("/api/v1/plugins", {
          cache: "no-store",
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error("Unable to load plugin catalog");
        }

        const data: unknown = await response.json();

        if (!Array.isArray(data)) {
          throw new Error("Invalid plugin catalog");
        }

        const next = data.map(validateInstalledPlugin);

        const ids = next.map((item) => item.manifest.pluginId);

        if (new Set(ids).size !== ids.length) {
          throw new Error("Duplicate plugin IDs");
        }

        if (!controller.signal.aborted) {
          setPlugins(next);
          setError(null);
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setError(String(error));
        }
      } finally {
        loading = false;
      }
    }

    void refresh();

    const interval = window.setInterval(refresh, 3000);

    return () => {
      controller.abort();
      window.clearInterval(interval);
    };
  }, []);

  return { plugins, error };
}
