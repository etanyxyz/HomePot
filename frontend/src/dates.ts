/** Local-calendar date helpers (plan §3: ISO dates in HA's local zone). */

/** Today as ``YYYY-MM-DD`` in the browser's local time zone. */
export function todayIso(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

/** Today plus ``days`` days, as ``YYYY-MM-DD``. */
export function daysFromNowIso(days: number): string {
  const later = new Date();
  later.setDate(later.getDate() + days);
  const month = String(later.getMonth() + 1).padStart(2, "0");
  const day = String(later.getDate()).padStart(2, "0");
  return `${later.getFullYear()}-${month}-${day}`;
}

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

/** ``Mar 2027`` for chart axes and labels (deterministic, locale-free).
 * ``month`` is 1-12, as the API sends it. */
export function shortMonthLabel(year: number, month: number): string {
  return `${MONTHS[month - 1]} ${year}`;
}
