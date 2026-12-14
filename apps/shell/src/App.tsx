import { useState } from "react";

import { Button, Text, Stack } from "@personal-ai/ui";

import { usePlugins } from "./plugins/usePlugins";

import { ThemeSelector } from "./theme/ThemeSelector";

import { ThemePreviewBar } from "./theme/ThemePreviewBar";

import { ThemeHistory } from "./theme/ThemeHistory";

import { defaultWorkspace } from "./workspace/defaultWorkspace";

import { PageRenderer } from "./workspace/PageRenderer";

import { PageSelector } from "./workspace/PageSelector";

import "./App.css";

export default function App() {
  const { plugins, error } = usePlugins();

  const [activePageId, setActivePageId] = useState(
    defaultWorkspace.defaultPageId,
  );

  const activePage =
    defaultWorkspace.pages.find((page) => page.id === activePageId) ??
    defaultWorkspace.pages.find(
      (page) => page.id === defaultWorkspace.defaultPageId,
    )!;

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

      <PageSelector
        pages={defaultWorkspace.pages}
        activePageId={activePage.id}
        onSelectPage={setActivePageId}
      />

      {error && (
        <div className="shell-error" role="alert">
          Plugin catalog error: {error}
        </div>
      )}

      <PageRenderer page={activePage} plugins={plugins} />

      <ThemeHistory />
    </main>
  );
}
