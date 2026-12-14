import { Button, Text, Stack } from "@personal-ai/ui";

import { useWorkspace } from "./workspaceContext";

export function WorkspaceHistory() {
  const { revisions, restoreRevision } = useWorkspace();

  return (
    <details className="workspace-history">
      <summary>Workspace history</summary>

      <Stack gap="medium">
        {revisions.map((revision, index) => {
          const instanceCount = revision.value.pages.reduce(
            (total, page) => total + page.instances.length,
            0,
          );

          return (
            <div key={revision.id} className="workspace-revision">
              <div>
                <Text variant="heading">
                  {revision.value.pages.length} pages
                </Text>

                <Text variant="muted">{instanceCount} surface instances</Text>

                <Text variant="muted">
                  Navigation: {revision.value.navigation.position}
                  {" · "}
                  {revision.value.navigation.appearance}
                </Text>

                <Text variant="muted">
                  {revision.value.navigation.size}
                  {" · "}
                  {revision.value.navigation.showLabels
                    ? "Labels visible"
                    : "Icons only"}
                </Text>

                <Text variant="muted">
                  {new Date(revision.createdAt).toLocaleString()}
                </Text>

                <Text variant="muted">{revision.reason}</Text>
              </div>

              {index === 0 ? (
                <Text variant="muted">Current</Text>
              ) : (
                <Button
                  variant="secondary"
                  onClick={() => restoreRevision(revision.id)}
                >
                  Restore
                </Button>
              )}
            </div>
          );
        })}
      </Stack>
    </details>
  );
}
