/**
 * Returns the remaining seconds for a running interval using wall-clock arithmetic.
 * Clamps to 0 — never returns negative values.
 */
export function calculateRemaining(
  startTimestamp: number,
  durationSeconds: number,
  now: number
): number {
  const elapsed = Math.floor((now - startTimestamp) / 1000);
  return Math.max(0, durationSeconds - elapsed);
}

/**
 * Formats a total-seconds value as "MM:SS" with zero-padding.
 * e.g. 90 → "01:30", 1500 → "25:00"
 */
export function formatTime(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * Formats a Date.now() millisecond timestamp as "HH:MM" (24-hour clock).
 * e.g. 1700000000000 → "06:13" (depending on local timezone)
 */
export function formatTimestamp(ms: number): string {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
