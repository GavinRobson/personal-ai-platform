import { useState, type CSSProperties } from "react";

import type { Workspace } from "@personal-ai/contracts";

import { NavigationBar } from "../navigation/NavigationBar";
import { WorkspaceLayout } from "../navigation/WorkspaceLayout";

import type { InstalledPlugin } from "../plugins/types";

import { resolveSurface } from "./resolveSurface";

interface WorkspaceSchematicProps {
  workspace: Workspace;
  plugins: readonly InstalledPlugin[];
  initialPageId: string;
}

export function WorkspaceSchematic({
  workspace,
  plugins,
  initialPageId,
}: WorkspaceSchematicProps) {
  const [activePageId, setActivePageId] = useState(() =>
    workspace.pages.some((page) => page.id === initialPageId)
      ? initialPageId
      : workspace.defaultPageId,
  );

  const activePage =
    workspace.pages.find((page) => page.id === activePageId) ??
    workspace.pages.find((page) => page.id === workspace.defaultPageId)!;

  const gridColumns =
    activePage.layout.type === "grid" ? activePage.layout.columns : null;
  const layoutStyle: CSSProperties | undefined = gridColumns
    ? ({
        "--workspace-columns": gridColumns,
      } as CSSProperties)
    : undefined;

  return (
    <div className="workspace-schematic">
      <WorkspaceLayout
        position={workspace.navigation.position}
        preview
        navigation={
          <NavigationBar
            workspace={workspace}
            activePageId={activePage.id}
            onSelectPage={setActivePageId}
            preview
          />
        }
      >
        <section
          className="workspace-preview-page"
          aria-label={activePage.name}
        >
          <div
            className={gridColumns ? "workspace-grid" : "workspace-fullscreen"}
            style={layoutStyle}
          >
            {activePage.instances.map((instance, index) => {
              const result = resolveSurface(instance, plugins);
              const surfaceName = result.success
                ? result.data.surface.name
                : instance.surfaceId;

              return (
                <div
                  key={instance.instanceId}
                  className="workspace-preview-tile"
                >
                  <strong>{surfaceName}</strong>
                  <span>{instance.pluginId}</span>
                  <small>
                    Position {index + 1} of {activePage.instances.length}
                    {gridColumns
                      ? ` · approximately 1/${gridColumns} width`
                      : " · full available area"}
                  </small>
                </div>
              );
            })}

            {activePage.instances.length === 0 && (
              <div className="workspace-preview-empty">Empty page</div>
            )}
          </div>
        </section>
      </WorkspaceLayout>
    </div>
  );
}
