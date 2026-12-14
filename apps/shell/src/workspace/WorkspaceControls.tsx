import { Button, Stack } from "@personal-ai/ui";

import { useWorkspace } from "./workspaceContext";

export function WorkspaceControls() {
  const { workspace, candidate, previewWorkspace, resetWorkspace } =
    useWorkspace();

  function changeHomeColumns(columns: number) {
    const base = candidate?.value ?? workspace;

    const next = {
      ...base,

      pages: base.pages.map((page) =>
        page.id === "home"
          ? {
            ...page,

            layout: {
              type: "grid",
              columns,
            },
          }
          : page,
      ),
    };

    previewWorkspace(next);
  }

  function createEmptyPage() {
    const base = candidate?.value ?? workspace;

    const id = `page-${crypto.randomUUID()}`;

    previewWorkspace({
      ...base,

      pages: [
        ...base.pages,
        {
          id,
          name: "New page",

          layout: {
            type: "grid",
            columns: 2,
          },

          instances: [],
        },
      ],
    });
  }

  function removeHomeStopwatch() {
    const base = candidate?.value ?? workspace;

    previewWorkspace({
      ...base,

      pages: base.pages.map((page) =>
        page.id === "home"
          ? {
            ...page,

            instances: page.instances.filter(
              (instance) => instance.instanceId !== "home-stopwatch",
            ),
          }
          : page,
      ),
    });
  }

  return (
    <details className="workspace-controls">
      <summary>Workspace development controls</summary>

      <Stack gap="medium">
        <Button variant="secondary" onClick={() => changeHomeColumns(1)}>
          One-column Home
        </Button>

        <Button variant="secondary" onClick={() => changeHomeColumns(2)}>
          Two-column Home
        </Button>

        <Button variant="secondary" onClick={() => changeHomeColumns(3)}>
          Three-column Home
        </Button>

        <Button variant="secondary" onClick={createEmptyPage}>
          Create page
        </Button>

        <Button variant="secondary" onClick={removeHomeStopwatch}>
          Remove Home stopwatch
        </Button>

        <Button variant="secondary" onClick={resetWorkspace}>
          Restore default workspace
        </Button>
      </Stack>
    </details>
  );
}
