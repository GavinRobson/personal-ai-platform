import type { Navigation } from "@personal-ai/contracts";

import { Button, Stack } from "@personal-ai/ui";

import { useWorkspace } from "../workspace/workspaceContext";

import { resolveNavigation } from "./resolveNavigation";

export function NavigationControls() {
  const { workspace, candidate, previewWorkspace } = useWorkspace();

  const base = candidate?.value ?? workspace;

  const navigation = base.navigation;

  function updateNavigation(changes: Partial<Navigation>) {
    previewWorkspace({
      ...base,

      navigation: {
        ...navigation,
        ...changes,
      },
    });
  }

  function reversePageOrder() {
    const items = resolveNavigation(base);

    updateNavigation({
      items: [...items].reverse(),
    });
  }

  return (
    <details className="workspace-controls">
      <summary>Navigation development controls</summary>

      <Stack gap="medium">
        <label>
          Position
          <select
            value={navigation.position}
            onChange={(event) =>
              updateNavigation({
                position: event.target.value as Navigation["position"],
              })
            }
          >
            <option value="top">Top</option>
            <option value="bottom">Bottom</option>
            <option value="left">Left</option>
            <option value="right">Right</option>
          </select>
        </label>

        <label>
          Appearance
          <select
            value={navigation.appearance}
            onChange={(event) =>
              updateNavigation({
                appearance: event.target.value as Navigation["appearance"],
              })
            }
          >
            <option value="floating">Floating</option>

            <option value="attached">Attached</option>
          </select>
        </label>

        <label>
          Size
          <select
            value={navigation.size}
            onChange={(event) =>
              updateNavigation({
                size: event.target.value as Navigation["size"],
              })
            }
          >
            <option value="small">Small</option>
            <option value="medium">Medium</option>
            <option value="large">Large</option>
          </select>
        </label>

        <label>
          <input
            type="checkbox"
            checked={navigation.showLabels}
            onChange={(event) =>
              updateNavigation({
                showLabels: event.target.checked,
              })
            }
          />
          Show navigation labels
        </label>

        <Button variant="secondary" onClick={reversePageOrder}>
          Reverse page ordering
        </Button>
      </Stack>
    </details>
  );
}
