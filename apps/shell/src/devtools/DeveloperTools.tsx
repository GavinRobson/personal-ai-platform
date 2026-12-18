import { useEffect, useRef, useState } from "react";

import { NavigationControls } from "../navigation/NavigationControls";
import { ThemeHistory } from "../theme/ThemeHistory";
import { ThemeSelector } from "../theme/ThemeSelector";
import { WorkspaceControls } from "../workspace/WorkspaceControls";
import { WorkspaceHistory } from "../workspace/WorkspaceHistory";
import { useWorkspace } from "../workspace/workspaceContext";
import type { InstalledPlugin } from "../plugins/types";
import { AddSurfaceControls } from "../workspace/AddSurfaceControls";

interface DeveloperToolsProps {
  plugins: readonly InstalledPlugin[];
}

export function DeveloperTools({ plugins }: DeveloperToolsProps) {
  const { candidate } = useWorkspace();
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!candidate) return;

    const timeout = window.setTimeout(() => setIsOpen(false), 0);

    return () => window.clearTimeout(timeout);
  }, [candidate]);

  useEffect(() => {
    if (isOpen) closeRef.current?.focus();
  }, [isOpen]);

  function closeDrawer() {
    setIsOpen(false);
    requestAnimationFrame(() => triggerRef.current?.focus());
  }

  return (
    <>
      <button
        ref={triggerRef}
        className="pai-button pai-button--primary developer-tools-trigger"
        type="button"
        aria-expanded={isOpen}
        aria-controls="developer-tools-drawer"
        onClick={() => setIsOpen(true)}
      >
        Dev
      </button>

      {isOpen && (
        <>
          <button
            className="developer-tools-backdrop"
            type="button"
            aria-label="Close developer tools"
            onClick={closeDrawer}
          />

          <aside
            id="developer-tools-drawer"
            className="developer-tools-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Developer tools"
          >
            <header className="developer-tools-header">
              <strong>Developer tools</strong>

              <button
                ref={closeRef}
                className="pai-button pai-button--secondary"
                type="button"
                onClick={closeDrawer}
              >
                Close
              </button>
            </header>

            <div className="developer-tools-content">
              <ThemeSelector />
              <ThemeHistory />
              <WorkspaceControls />
              <AddSurfaceControls plugins={plugins} />
              <WorkspaceHistory />
              <NavigationControls />
            </div>
          </aside>
        </>
      )}
    </>
  );
}
