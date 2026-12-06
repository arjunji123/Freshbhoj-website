// Shared admin formatters: INR money, IST dates, compact numbers.
const IST = "Asia/Kolkata";

const inr0 = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const inr2 = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const num = new Intl.NumberFormat("en-IN");
const compact = new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 });

/** Amount in RUPEES. Pass `{ paise: true }` if the API returns paise. */
export function formatMoney(value: number | string | null | undefined, opts: { paise?: boolean; decimals?: boolean } = {}): string {
  if (value === null || value === undefined || value === "") return "—";
  let n = Number(value);
  if (Number.isNaN(n)) return "—";
  if (opts.paise) n /= 100;
  return (opts.decimals || (!Number.isInteger(n) && opts.decimals !== false) ? inr2 : inr0).format(n);
}
export const formatNumber = (v: number | null | undefined) => (v === null || v === undefined ? "—" : num.format(v));
export const formatCompact = (v: number | null | undefined) => (v === null || v === undefined ? "—" : compact.format(v));

function toDate(v: string | number | Date | null | undefined): Date | null {
  if (v === null || v === undefined || v === "") return null;
  const d = v instanceof Date ? v : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatDateTime(v: string | number | Date | null | undefined, opts: { seconds?: boolean } = {}): string {
  const d = toDate(v);
  if (!d) return "—";
  return (
    new Intl.DateTimeFormat("en-IN", { timeZone: IST, day: "2-digit", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", second: opts.seconds ? "2-digit" : undefined, hour12: true }).format(d) + " IST"
  );
}
export function formatDate(v: string | number | Date | null | undefined): string {
  const d = toDate(v);
  if (!d) return "—";
  return new Intl.DateTimeFormat("en-IN", { timeZone: IST, day: "2-digit", month: "short", year: "numeric" }).format(d);
}
export function formatRelative(v: string | number | Date | null | undefined): string {
  const d = toDate(v);
  if (!d) return "—";
  const diff = (Date.now() - d.getTime()) / 1000;
  const abs = Math.abs(diff);
  const fut = diff < 0;
  const unit = abs < 60 ? null : abs < 3600 ? [Math.floor(abs / 60), "m"] : abs < 86400 ? [Math.floor(abs / 3600), "h"] : abs < 86400 * 30 ? [Math.floor(abs / 86400), "d"] : null;
  if (!unit) return abs < 60 ? "just now" : formatDate(d);
  return fut ? `in ${unit[0]}${unit[1]}` : `${unit[0]}${unit[1]} ago`;
}

/** YYYY-MM-DD of a date in IST (for date filters). */
export function istDateString(d: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: IST, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}
export function shiftIstDate(days: number, from: Date = new Date()): string {
  return istDateString(new Date(from.getTime() + days * 86400000));
}
