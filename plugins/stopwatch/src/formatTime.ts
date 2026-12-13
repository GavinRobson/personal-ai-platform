export function formatTime(ms: number): string {
  const hours = Math.floor(ms / 3_600_000);
  const minutes = Math.floor(ms / 60_000) % 60;
  const seconds = Math.floor(ms / 1000) % 60;
  const hundredths = Math.floor(ms / 10) % 100;

  const pad = (value: number) => value.toString().padStart(2, "0");

  const time = `${pad(minutes)}:` + `${pad(seconds)}.` + `${pad(hundredths)}`;

  return hours > 0 ? `${pad(hours)}:${time}` : time;
}
