/** "HH:mm" -> minutes since midnight. */
function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map((v) => parseInt(v, 10));
  return h * 60 + m;
}

/**
 * Validates one opening window - the same rule the backend enforces. End must be strictly after start unless the
 * partner explicitly says the window runs past midnight ("overnight"), in which case end must be before start.
 * Returns a clear message, or null when fine.
 */
export function timingProblem(start: string, end: string, overnight: boolean): string | null {
  if (!start || !end) return null;
  const s = toMinutes(start);
  const e = toMinutes(end);
  if (s === e) return `Closing time (${end}) must be different from opening time (${start}).`;
  if (overnight) return e < s ? null : `For hours that run past midnight, closing (${end}) must be earlier than opening (${start}).`;
  return e > s ? null : `Closing time (${end}) must be after opening time (${start}). If you close after midnight, tick "Closes after midnight".`;
}

/** Formats a YYYY-MM-DD (IST calendar day) as "14 Nov" without letting the viewer's timezone shift it. */
export function formatDay(value: string, withWeekday = false): string {
  const [y, m, d] = value.slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-IN", {
    ...(withWeekday ? { weekday: "short" as const } : {}),
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

/** "12-14 Nov" / "12 Nov" / "30 Nov - 2 Dec" for a closure range. */
export function formatRange(from: string, to: string): string {
  if (from === to) return formatDay(from);
  const [, fm] = from.split("-");
  const [, tm] = to.split("-");
  if (fm === tm) return `${Number(from.slice(8, 10))}-${formatDay(to)}`;
  return `${formatDay(from)} - ${formatDay(to)}`;
}
