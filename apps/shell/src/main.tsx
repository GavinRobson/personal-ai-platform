import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { applyTheme, defaultTheme } from "@personal-ai/ui";

import "@personal-ai/ui/styles.css";


applyTheme(defaultTheme);

document.body.classList.add("pai-shell");

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
