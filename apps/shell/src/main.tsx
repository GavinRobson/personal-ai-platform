import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { applyTheme } from "@personal-ai/ui";

import "@personal-ai/ui/styles.css";
import "./index.css";

import { ThemeProvider } from "./theme/ThemeProvider";
import { themeStorage } from "./theme/themeStorage";
import { WorkspaceProvider } from "./workspace/WorkspaceProvider";
import { workspaceStorage } from "./workspace/workspaceStorage";

import { initializeConfiguration } from "./configuration/initializeConfiguration";
import {
  runtimeThemeStorage,
  runtimeWorkspaceStorage,
} from "./configuration/runtimeStorage";

import App from "./App";

document.body.classList.add("pai-shell");

const root = createRoot(document.getElementById("root")!);

async function start() {
  root.render(<main className="startup-status">Starting Personal AI...</main>);

  try {
    const [initialThemeHistory, initialWorkspaceHistory] = await Promise.all([
      initializeConfiguration(runtimeThemeStorage, themeStorage),
      initializeConfiguration(runtimeWorkspaceStorage, workspaceStorage),
    ]);

    applyTheme(initialThemeHistory.revisions[0].value);

    root.render(
      <StrictMode>
        <ThemeProvider initialHistory={initialThemeHistory}>
          <WorkspaceProvider initialHistory={initialWorkspaceHistory}>
            <App />
          </WorkspaceProvider>
        </ThemeProvider>
      </StrictMode>,
    );
  } catch (error) {
    console.error("Configuration initialization failed:", error);
    root.render(
      <main className="startup-status" role="alert">
        <h1>Unable to start Personal AI</h1>
        <p>The runtime configuration could not be loaded.</p>
        <button onClick={() => void start()}>Retry</button>
      </main>,
    );
  }
}

void start();
