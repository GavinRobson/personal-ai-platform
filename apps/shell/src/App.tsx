import { PluginFrame } from "./plugins/PluginFrame";
import { usePlugins } from "./plugins/usePlugins";

import "./App.css";

export default function App() {
  const { plugins, error } = usePlugins();

  return (
    <main className="shell">
      <header className="shell-header">
        <h1>Personal AI Platform</h1>

        <button
          onClick={() => {
            console.log("Feature request");
          }}
        >
          + Request feature
        </button>
      </header>

      {error && <div role="alert">Plugin catalog error: {error}</div>}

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
    </main>
  );
}
