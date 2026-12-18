import { useEffect, useRef } from "react";

import type { InstalledPlugin } from "../plugins/types";

import { useWorkspace } from "./workspaceContext";

import { validateWorkspace } from "./validateWorkspace";
import { WorkspaceSchematic } from "./WorkspaceSchematic";

interface WorkspacePreviewProps {
  activePageId: string;
  plugins: readonly InstalledPlugin[];
}

export function WorkspacePreview({
  activePageId,
  plugins,
}: WorkspacePreviewProps) {
  const { candidate, acceptPreview, cancelPreview, error, isSaving } =
    useWorkspace();
  const overlayRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!candidate && !error) return;

    const previouslyFocused = document.activeElement;
    const frame = requestAnimationFrame(() => overlayRef.current?.focus());

    return () => {
      cancelAnimationFrame(frame);

      if (previouslyFocused instanceof HTMLElement) {
        previouslyFocused.focus();
      }
    };
  }, [candidate, error]);

  if (!candidate && !error) return null;

  const validationErrors = candidate
    ? validateWorkspace(candidate.value, plugins)
    : [];

  function handleAccept() {
    if (!candidate) return;

    const currentErrors = validateWorkspace(candidate.value, plugins);

    if (currentErrors.length === 0) acceptPreview(candidate.id);
  }

  return (
    <section
      ref={overlayRef}
      className="workspace-preview-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Workspace preview"
      tabIndex={-1}
    >
      <header className="workspace-preview-top">
        <strong>Preview</strong>
        <span>Your running workspace has not changed.</span>
      </header>

      <div className="workspace-preview-content">
        {candidate && (
          <WorkspaceSchematic
            workspace={candidate.value}
            plugins={plugins}
            initialPageId={activePageId}
          />
        )}

        {(validationErrors.length > 0 || error) && (
          <div className="workspace-preview-errors" role="alert">
            {validationErrors.map((message, index) => (
              <p key={index}>{message}</p>
            ))}

            {error && <p>{error}</p>}
          </div>
        )}
      </div>

      <footer className="workspace-preview-footer">
        <button
          className="workspace-preview-decline"
          disabled={isSaving}
          onClick={cancelPreview}
        >
          Decline
        </button>

        {candidate && (
          <button
            className="workspace-preview-accept"
            disabled={validationErrors.length > 0 || isSaving}
            onClick={handleAccept}
          >
            {isSaving ? "Saving..." : "Accept"}
          </button>
        )}
      </footer>
    </section>
  );
}
