import { useEffect, useRef, useState } from "react";

import {
  ThemeUpdatedMessageSchema,
  validatePluginMessage,
  type Theme,
} from "@personal-ai/contracts";

import type { InstalledPlugin } from "./types";
import { useTheme } from "../theme/themeContext";

interface PluginFrameProps {
  plugin: InstalledPlugin;
  instanceId: string;
  surfaceId: string;
}

function sendTheme(
  iframe: HTMLIFrameElement | null,
  theme: Theme,
  nonce: string,
) {
  const message = ThemeUpdatedMessageSchema.parse({
    type: "theme.updated",
    nonce,
    theme,
  });

  iframe?.contentWindow?.postMessage(message, "*");
}

export function PluginFrame({ plugin, instanceId, surfaceId }: PluginFrameProps) {
  const { theme } = useTheme();

  const iframeRef = useRef<HTMLIFrameElement>(null);

  const [nonce] = useState(() => crypto.randomUUID());

  const [canMount, setCanMount] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);

  const { manifest, entryUrl } = plugin;

  const url = new URL(entryUrl);

  url.searchParams.set("nonce", nonce);
  url.searchParams.set("instanceId", instanceId);
  url.searchParams.set("surfaceId", surfaceId);

  useEffect(() => {
    let ready = false;

    const timeout = window.setTimeout(() => {
      if (!ready) {
        setHasFailed(true);
      }
    }, 10000);

    function handleMessage(e: MessageEvent) {
      if (!iframeRef.current || e.source !== iframeRef.current.contentWindow) {
        return;
      }

      if (e.origin !== "null") return;

      const result = validatePluginMessage(e.data);

      if (!result.success) return;

      const message = result.data;

      if (message.pluginId !== manifest.pluginId) return;
      if (message.nonce !== nonce) return;

      if (message.type === "plugin.ready") {
        ready = true;

        window.clearTimeout(timeout);

        setIsReady(true);
        setHasFailed(false);
      }
    }

    window.addEventListener("message", handleMessage);

    const mountTimeout = window.setTimeout(() => {
      setCanMount(true);
    }, 0);

    return () => {
      window.removeEventListener("message", handleMessage);
      window.clearTimeout(mountTimeout);
      window.clearTimeout(timeout);
    };
  }, [manifest.pluginId, nonce]);

  useEffect(() => {
    if (!isReady) return;

    sendTheme(iframeRef.current, theme, nonce);
  }, [theme, isReady, nonce]);

  return (
    <section className="plugin-frame">
      {!isReady && (
        <div className="plugin-status" role="status">
          {hasFailed
            ? `Plugin failed to load: ${manifest.pluginId}`
            : `Loading ${manifest.pluginId}...`}
        </div>
      )}

      {canMount && (
        <iframe
          ref={iframeRef}
          src={url.toString()}
          title={`${manifest.pluginId}: ${surfaceId}`}
          sandbox="allow-scripts"
          className="plugin-iframe"
          style={{
            visibility: isReady ? "visible" : "hidden",
          }}
        />
      )}
    </section>
  );
}
