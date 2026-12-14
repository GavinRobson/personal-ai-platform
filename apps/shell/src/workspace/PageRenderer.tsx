import type { CSSProperties } from "react";

import type { Page } from "@personal-ai/contracts";

import { Text } from "@personal-ai/ui";

import { PluginFrame } from "../plugins/PluginFrame";

import type { InstalledPlugin } from "../plugins/types";

import { resolveSurface } from "./resolveSurface";

import "./workspace.css";

interface PageRendererProps {
  page: Page;
  plugins: readonly InstalledPlugin[];
}

export function PageRenderer({ page, plugins }: PageRendererProps) {
  const isGrid = page.layout.type === "grid";

  const layoutStyle: CSSProperties | undefined =
    page.layout.type === "grid"
      ? ({
        "--workspace-columns": page.layout.columns,
      } as CSSProperties)
      : undefined;

  return (
    <section className="workspace-page" aria-label={page.name}>
      <div
        className={isGrid ? "workspace-grid" : "workspace-fullscreen"}
        style={layoutStyle}
      >
        {page.instances.length === 0 && (
          <div className="workspace-empty">
            <Text variant="muted">This page is empty.</Text>
          </div>
        )}

        {page.instances.map((instance) => {
          const result = resolveSurface(instance, plugins);

          if (!result.success) {
            return (
              <div key={instance.instanceId} className="workspace-placeholder">
                <Text variant="heading">Surface unavailable</Text>

                <Text variant="muted">{result.error}</Text>
              </div>
            );
          }

          const { plugin, surface } = result.data;

          if (isGrid && surface.type === "page") {
            return (
              <div key={instance.instanceId} className="workspace-placeholder">
                <Text variant="heading">Incompatible layout</Text>

                <Text variant="muted">
                  This surface requires a fullscreen page.
                </Text>
              </div>
            );
          }

          return (
            <div key={instance.instanceId} className="workspace-instance">
              <PluginFrame
                key={JSON.stringify([
                  plugin.manifest.pluginId,
                  plugin.manifest.version,
                  plugin.entryUrl,
                  instance.surfaceId,
                ])}
                plugin={plugin}
                instanceId={instance.instanceId}
                surfaceId={instance.surfaceId}
              />
            </div>
          );
        })}
      </div>
    </section>
  );
}
