import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { applyTheme } from "@personal-ai/ui";

import "@personal-ai/ui/styles.css";
import "./index.css";

import { ThemeProvider } from "./theme/ThemeProvider";

import { themeStorage } from "./theme/themeStorage";

import { WorkspaceProvider } from "./workspace/WorkspaceProvider";

import { workspaceStorage } from "./workspace/workspaceStorage";

import App from "./App";

const initialThemeHistory = themeStorage.load();

const initialWorkspaceHistory = workspaceStorage.load();

applyTheme(initialThemeHistory.revisions[0].value);

document.body.classList.add("pai-shell");

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider initialHistory={initialThemeHistory}>
      <WorkspaceProvider initialHistory={initialWorkspaceHistory}>
        <App />
      </WorkspaceProvider>
    </ThemeProvider>
  </StrictMode>,
);
