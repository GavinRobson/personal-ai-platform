import { useState } from "react";

import { Button, Stack } from "@personal-ai/ui";

import type { InstalledPlugin } from "../plugins/types";
import { useWorkspace } from "./workspaceContext";

interface AvailableSurface {
  pluginId: string;
  pluginName: string;
  surfaceId: string;
  surfaceName: string;
  type: "panel" | "page";
}

interface AddSurfaceControlsProps {
  plugins: readonly InstalledPlugin[];
}

export function AddSurfaceControls({ plugins }: AddSurfaceControlsProps) {
  const { workspace, candidate, previewWorkspace } = useWorkspace();
  const surfaces: AvailableSurface[] = plugins.flatMap((plugin) => {
    const declared = plugin.manifest.surfaces ?? [
      { id: "default", name: plugin.manifest.pluginId, type: "panel" as const },
    ];

    return declared.map((surface) => ({
      pluginId: plugin.manifest.pluginId,
      pluginName: plugin.manifest.pluginId,
      surfaceId: surface.id,
      surfaceName: surface.name,
      type: surface.type,
    }));
  });
  const [selection, setSelection] = useState("");
  const selected = surfaces.find(
    (surface) => `${surface.pluginId}:${surface.surfaceId}` === selection,
  );
  const base = candidate?.value ?? workspace;
  const home = base.pages.find((page) => page.id === "home");
  const canAddPage = Boolean(selected && base.pages.length < 32);
  const canAddPanel = Boolean(
    selected?.type === "panel" && home && home.instances.length < 32,
  );

  function instance() {
    return {
      instanceId: `instance-${crypto.randomUUID()}`,
      pluginId: selected!.pluginId,
      surfaceId: selected!.surfaceId,
    };
  }

  function addPage() {
    if (!selected || !canAddPage) return;
    previewWorkspace({
      ...base,
      pages: [
        ...base.pages,
        {
          id: `page-${crypto.randomUUID()}`,
          name: selected.surfaceName,
          layout: { type: "fullscreen" },
          instances: [instance()],
        },
      ],
    });
  }

  function addPanel() {
    if (!selected || !home || !canAddPanel) return;
    previewWorkspace({
      ...base,
      pages: base.pages.map((page) =>
        page.id === home.id
          ? { ...page, instances: [...page.instances, instance()] }
          : page,
      ),
    });
  }

  return (
    <details className="workspace-controls">
      <summary>Add plugin surface</summary>
      <Stack gap="medium">
        <label>
          Surface
          <select value={selection} onChange={(event) => setSelection(event.target.value)}>
            <option value="">Select a surface</option>
            {surfaces.map((surface) => (
              <option
                key={`${surface.pluginId}:${surface.surfaceId}`}
                value={`${surface.pluginId}:${surface.surfaceId}`}
              >
                {surface.pluginName}: {surface.surfaceName} ({surface.type})
              </option>
            ))}
          </select>
        </label>
        <Button variant="secondary" disabled={!canAddPage} onClick={addPage}>
          Create fullscreen page
        </Button>
        <Button variant="secondary" disabled={!canAddPanel} onClick={addPanel}>
          Add panel to Home
        </Button>
      </Stack>
    </details>
  );
}
