import { Button, Stack, Text } from "@personal-ai/ui";

import { useCountdown } from "./useCountdown";

function formatRemaining(milliseconds: number) {
  const seconds = Math.ceil(milliseconds / 1000);
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

export function Countdown() {
  const { remaining, isRunning, selectDuration, start, pause, reset } =
    useCountdown();

  return (
    <Stack gap="medium">
      <div className="countdown-presets" aria-label="Timer presets">
        {[1, 5, 10].map((minutes) => (
          <Button
            key={minutes}
            variant="secondary"
            onClick={() => selectDuration(minutes * 60_000)}
          >
            {minutes} min
          </Button>
        ))}
      </div>

      <Text variant="display">{formatRemaining(remaining)}</Text>

      {remaining === 0 && (
        <Text variant="body">Timer complete</Text>
      )}

      <Stack direction="row">
        <Button onClick={isRunning ? pause : start} disabled={remaining === 0}>
          {isRunning ? "Pause" : remaining > 0 ? "Start / Resume" : "Start"}
        </Button>
        <Button variant="secondary" onClick={reset}>
          Reset
        </Button>
      </Stack>
    </Stack>
  );
}
