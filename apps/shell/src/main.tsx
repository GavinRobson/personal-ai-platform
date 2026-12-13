import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { applyTheme } from "@personal-ai/ui";

import "@personal-ai/ui/styles.css";

import { ThemeProvider } from "./theme/ThemeProvider";
import { readStoredTheme } from "./theme/themeStorage";

import App from "./App";

const initialTheme = readStoredTheme();

applyTheme(initialTheme);

document.body.classList.add("pai-shell");

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider initialTheme={initialTheme}>
      <App />
    </ThemeProvider>
  </StrictMode>,
);
