import { useState, useEffect } from "react";

import { Button, Text, Stack } from "@personal-ai/ui";

import { usePlugins } from "./plugins/usePlugins";

import { ThemeSelector } from "./theme/ThemeSelector";

import { ThemePreviewBar } from "./theme/ThemePreviewBar";

import { ThemeHistory } from "./theme/ThemeHistory";

import { useWorkspace } from "./workspace/workspaceContext";

import { PageRenderer } from "./workspace/PageRenderer";

import { PageSelector } from "./workspace/PageSelector";

import { WorkspacePreview } from "./workspace/WorkspacePreview";

import { WorkspaceControls } from "./workspace/WorkspaceControls";

import { WorkspaceHistory } from "./workspace/WorkspaceHistory";

import "./App.css";

export default function App() {
  const { plugins, error } = usePlugins();

  const { workspace } = useWorkspace();

  const [activePageId, setActivePageId] = useState(workspace.defaultPageId);

  const activePage =
    workspace.pages.find((page) => page.id === activePageId) ??
    workspace.pages.find((page) => page.id === workspace.defaultPageId)!;

  useEffect(() => {
    if (activePageId !== activePage.id) {
      setActivePageId(activePage.id);
    }
  }, [activePageId, activePage.id]);

  function handleFeatureRequest() {
    console.log("Feature request");
  }

  return (
    <main className="shell">
      <header className="shell-header">
        <Text variant="heading">Personal AI Platform</Text>

        <Stack direction="row" gap="small">
          <ThemeSelector />

          <Button onClick={handleFeatureRequest}>+ Request feature</Button>
        </Stack>
      </header>

      <ThemePreviewBar />

      <WorkspacePreview plugins={plugins} />

      <PageSelector
        pages={workspace.pages}
        activePageId={activePage.id}
        onSelectPage={setActivePageId}
      />

      {error && (
        <div className="shell-error" role="alert">
          Plugin catalog error: {error}
        </div>
      )}

      <PageRenderer page={activePage} plugins={plugins} />

      <WorkspaceControls />

      <WorkspaceHistory />

      <ThemeHistory />
    </main>
  );
}
