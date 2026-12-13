import { useEffect } from "react";

import { applyTheme, Panel, Text, Button, Stack } from "@personal-ai/ui";
import { plugin } from "./plugin";
import { useStopwatch } from "./useStopwatch";
import { formatTime } from "./formatTime";

export default function App() {
  const { elapsed, isRunning, start, pause, reset } = useStopwatch();

  useEffect(() => {
    const unsubscribe = plugin?.onThemeChange((theme) => {
      applyTheme(theme);
    });

    plugin?.ready();

    return () => {
      unsubscribe?.();
    };
  }, []);

  return (
    <Panel title="Stopwatch">
      <Text variant="display">{formatTime(elapsed)}</Text>

      <Stack direction="row">
        <Button onClick={isRunning ? pause : start}>
          {isRunning ? "Pause" : "Start"}
        </Button>

        <Button variant="secondary" onClick={reset}>
          Reset
        </Button>
      </Stack>
    </Panel>
  );
}
