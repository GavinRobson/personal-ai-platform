import { useEffect, useRef, useState } from "react";

export function useStopwatch() {
  const [elapsed, setElapsed] = useState(0);
  const [isRunning, setIsRunning] = useState(false);

  const accumulated = useRef(0);
  const startedAt = useRef<number | null>(null);

  function start() {
    if (startedAt.current !== null) return;

    startedAt.current = performance.now();
    setIsRunning(true);
  }

  function pause() {
    if (startedAt.current === null) return;

    accumulated.current += performance.now() - startedAt.current;
    startedAt.current = null;

    setElapsed(accumulated.current);
    setIsRunning(false);
  }

  function reset() {
    accumulated.current = 0;
    startedAt.current = null;

    setElapsed(0);
    setIsRunning(false);
  }

  useEffect(() => {
    if (!isRunning) return;

    const interval = window.setInterval(() => {
      if (startedAt.current === null) return;

      setElapsed(
        accumulated.current + performance.now() - startedAt.current
      );
    }, 20);

    return () => window.clearInterval(interval);
  }, [isRunning]);

  return {
    elapsed,
    isRunning,
    start,
    pause,
    reset
  };
}
