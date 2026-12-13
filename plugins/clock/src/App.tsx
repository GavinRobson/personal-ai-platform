import { useEffect, useState } from "react";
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
    <main>
      <h1>{time.toLocaleTimeString()}</h1>
    </main>
  )
}
