import { Button, Text, Stack } from "@personal-ai/ui";

import { PluginFrame } from "./plugins/PluginFrame";
import { usePlugins } from "./plugins/usePlugins";

import { ThemeSelector } from "./theme/ThemeSelector";
import { ThemePreviewBar } from "./theme/ThemePreviewBar";
import { ThemeHistory } from "./theme/ThemeHistory";

import "./App.css";

export default function App() {
  const { plugins, error } = usePlugins();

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

      {error && (
        <div className="shell-error" role="alert">
          Plugin catalog error: {error}
        </div>
      )}

      <div className="plugin-grid">
        {plugins.map((plugin) => (
          <PluginFrame
            key={JSON.stringify([
              plugin.manifest.pluginId,
              plugin.manifest.version,
              plugin.entryUrl,
            ])}
            plugin={plugin}
          />
        ))}
      </div>

      <ThemeHistory />
    </main>
  );
}
