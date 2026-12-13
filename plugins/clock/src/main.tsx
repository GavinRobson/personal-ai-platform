import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import { applyTheme, defaultTheme } from "@personal-ai/ui";

import "@personal-ai/ui/styles.css";


applyTheme(defaultTheme);

document.body.classList.add("pai-plugin");

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
