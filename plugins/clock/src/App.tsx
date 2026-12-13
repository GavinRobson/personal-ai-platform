import { useEffect, useState } from "react";

import { Panel, Text, Stack } from "@personal-ai/ui";
import { plugin } from "./plugin";

export default function App() {
  const [time, setTime] = useState(new Date());

  useEffect(() => {
    plugin?.ready();

    const interval = setInterval(() => {
      setTime(new Date());
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  return (
    <Panel title="Clock">
      <Stack gap="small">
        <Text variant="display">{time.toLocaleTimeString()}</Text>

        <Text variant="muted">
          {time.toLocaleDateString(undefined, {
            weekday: "long",
            month: "long",
            day: "numeric",
          })}
        </Text>
      </Stack>
    </Panel>
  );
}
