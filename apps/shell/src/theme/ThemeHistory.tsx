import { Button, Text, Stack } from "@personal-ai/ui";

import { useTheme } from "./themeContext";

export function ThemeHistory() {
  const { revisions, restoreRevision, resetTheme } = useTheme();

  return (
    <details className="theme-history">
      <summary>Theme history</summary>

      <Stack gap="medium">
        {revisions.map((revision, index) => (
          <div key={revision.id} className="theme-revision">
            <div className="theme-swatches">
              {[
                revision.theme.colors.background,
                revision.theme.colors.surface,
                revision.theme.colors.primary,
              ].map((color, colorIndex) => (
                <span key={colorIndex} style={{ backgroundColor: color }} />
              ))}
            </div>

            <div className="theme-revision-info">
              <Text variant="heading">{revision.theme.name}</Text>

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
        ))}

        <Button variant="secondary" onClick={resetTheme}>
          Reset to default theme
        </Button>
      </Stack>
    </details>
  );
}
