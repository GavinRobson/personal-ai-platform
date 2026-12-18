import { useState } from "react";

import { Button, Text, Stack } from "@personal-ai/ui";

import { environment } from "./config/environment";
import { DeveloperTools } from "./devtools/DeveloperTools";
import { usePlugins } from "./plugins/usePlugins";

import { ThemePreviewBar } from "./theme/ThemePreviewBar";

import { NavigationBar } from "./navigation/NavigationBar";

import { WorkspaceLayout } from "./navigation/WorkspaceLayout";

import { useWorkspace } from "./workspace/workspaceContext";

import { PageRenderer } from "./workspace/PageRenderer";

import { WorkspacePreview } from "./workspace/WorkspacePreview";

import "./navigation/navigation.css";
import "./App.css";

export default function App() {
  const { plugins, error } = usePlugins();

  const { workspace, candidate, error: workspaceError } = useWorkspace();

  const [activePageId, setActivePageId] = useState(workspace.defaultPageId);

  const activePage =
    workspace.pages.find((page) => page.id === activePageId) ??
    workspace.pages.find((page) => page.id === workspace.defaultPageId)!;

  if (activePageId !== activePage.id) {
    setActivePageId(activePage.id);
  }

  function handleFeatureRequest() {
    console.log("Feature request");
  }

  const isWorkspacePreviewActive = Boolean(candidate || workspaceError);

  return (
    <>
      <main
        className="shell"
        inert={isWorkspacePreviewActive ? true : undefined}
      >
        <header className="shell-header">
          <Text variant="heading">Personal AI Platform</Text>

          <Stack direction="row" gap="small">
            <Button onClick={handleFeatureRequest}>+ Request feature</Button>
          </Stack>
        </header>

        <ThemePreviewBar />

        {error && (
          <div className="shell-error" role="alert">
            Plugin catalog error: {error}
          </div>
        )}

        <WorkspaceLayout
          position={workspace.navigation.position}
          navigation={
            <NavigationBar
              workspace={workspace}
              activePageId={activePage.id}
              onSelectPage={setActivePageId}
            />
          }
        >
          <PageRenderer page={activePage} plugins={plugins} />
        </WorkspaceLayout>

        {environment.showDevTools && <DeveloperTools plugins={plugins} />}
      </main>

      <WorkspacePreview activePageId={activePage.id} plugins={plugins} />
    </>
  );
}
