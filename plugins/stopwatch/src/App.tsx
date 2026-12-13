import { useEffect } from "react";

import { plugin } from "./plugin";
import { useStopwatch } from "./useStopwatch";
import { formatTime } from "./formatTime";

import "./App.css";

export default function App() {
  const {
    elapsed,
    isRunning,
    start,
    pause,
    reset
  } = useStopwatch();

  useEffect(() => {
    plugin?.ready();
  }, []);

  return (
    <main className="stopwatch">
      <h2>Stopwatch</h2>

      <div className="stopwatch-time">
        {formatTime(elapsed)}
      </div>

      <div className="stopwatch-controls">
        <button
          onClick={isRunning ? pause : start}
          className="primary-button"
        >
          {isRunning ? "Pause" : "Start"}
        </button>

        <button
          onClick={reset}
          className="secondary-button"
        >
          Reset
        </button>
      </div>
    </main>
  )
}

