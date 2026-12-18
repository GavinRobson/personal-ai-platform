import { useEffect } from "react";

import { applyTheme, Panel } from "@personal-ai/ui";

import { Countdown } from "./Countdown";
import { plugin } from "./plugin";

export default function App() {
  useEffect(() => {
    const unsubscribe = plugin?.onThemeChange(applyTheme);
    plugin?.ready();
    return () => unsubscribe?.();
  }, []);

  return (
    <Panel title="Countdown">
      <Countdown />
    </Panel>
  );
}
