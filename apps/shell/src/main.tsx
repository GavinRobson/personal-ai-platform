import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { applyTheme } from "@personal-ai/ui";

import "@personal-ai/ui/styles.css";

import { ThemeProvider } from "./theme/ThemeProvider";
import { readThemeHistory } from "./theme/themeStorage";

import App from "./App";

const initialHistory = readThemeHistory();

applyTheme(initialHistory.revisions[0].theme);

document.body.classList.add("pai-shell");

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider initialHistory={initialHistory}>
      <App />
    </ThemeProvider>
  </StrictMode>
);
