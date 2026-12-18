import { useEffect, useRef, useState } from "react";

export function useCountdown(initialDuration = 60_000) {
  const [duration, setDuration] = useState(initialDuration);
  const [remaining, setRemaining] = useState(initialDuration);
  const [isRunning, setIsRunning] = useState(false);
  const deadline = useRef<number | null>(null);

  function selectDuration(nextDuration: number) {
    deadline.current = null;
    setDuration(nextDuration);
    setRemaining(nextDuration);
    setIsRunning(false);
  }

  function start() {
    if (isRunning || remaining <= 0) return;
    deadline.current = performance.now() + remaining;
    setIsRunning(true);
  }

  function pause() {
    if (deadline.current === null) return;
    setRemaining(Math.max(0, deadline.current - performance.now()));
    deadline.current = null;
    setIsRunning(false);
  }

  function reset() {
    deadline.current = null;
    setRemaining(duration);
    setIsRunning(false);
  }

  useEffect(() => {
    if (!isRunning) return;

    const update = () => {
      if (deadline.current === null) return;
      const next = Math.max(0, deadline.current - performance.now());
      setRemaining(next);

      if (next === 0) {
        deadline.current = null;
        setIsRunning(false);
      }
    };

    update();
    const interval = window.setInterval(update, 100);
    return () => window.clearInterval(interval);
  }, [isRunning]);

  return { remaining, isRunning, selectDuration, start, pause, reset };
}
