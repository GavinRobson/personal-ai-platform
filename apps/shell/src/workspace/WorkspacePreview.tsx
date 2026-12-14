import type { CSSProperties } from "react";

import type { InstalledPlugin } from "../plugins/types";

import { useWorkspace } from "./workspaceContext";

import { validateWorkspace } from "./validateWorkspace";
import { resolveSurface } from "./resolveSurface";

interface WorkspacePreviewProps {
  plugins: readonly InstalledPlugin[];
}

export function WorkspacePreview({ plugins }: WorkspacePreviewProps) {
  const { candidate, acceptPreview, cancelPreview, error } = useWorkspace();

  if (!candidate && !error) return null;

  const errors = candidate ? validateWorkspace(candidate.value, plugins) : [];

  return (
    <section className="workspace-preview" aria-label="Workspace preview">
      {candidate && (
        <>
          <header className="workspace-preview-header">
            <div>
              <strong>Workspace preview</strong>

              <p>Your running workspace has not changed.</p>
            </div>

            <div className="workspace-preview-actions">
              <button className="theme-preview-cancel" onClick={cancelPreview}>
                Cancel
              </button>

              <button
                className="theme-preview-accept"
                disabled={errors.length > 0}
                onClick={() => {
                  if (
                    validateWorkspace(candidate.value, plugins).length === 0
                  ) {
                    acceptPreview(candidate.id);
                  }
                }}
              >
                Accept workspace
              </button>
            </div>
          </header>

          {candidate.value.pages.map((page) => (
            <section key={page.id} className="workspace-preview-page">
              <strong>{page.name}</strong>

              <div
                className="workspace-preview-grid"
                style={
                  {
                    "--preview-columns":
                      page.layout.type === "grid" ? page.layout.columns : 1,
                  } as CSSProperties
                }
              >
                {page.instances.map((instance) => {
                  const result = resolveSurface(instance, plugins);

                  return (
                    <div
                      key={instance.instanceId}
                      className="workspace-preview-tile"
                    >
                      <strong>
                        {result.success
                          ? result.data.surface.name
                          : instance.pluginId}
                      </strong>

                      <small>{instance.surfaceId}</small>
                    </div>
                  );
                })}

                {page.instances.length === 0 && <span>Empty page</span>}
              </div>
            </section>
          ))}

          <p>
            Applying this configuration may restart removed, moved, or replaced
            plugin instances.
          </p>

          {errors.map((message, index) => (
            <p key={index} role="alert">
              {message}
            </p>
          ))}
        </>
      )}

      {error && <p role="alert">{error}</p>}
    </section>
  );
}
