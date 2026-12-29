/**
 * Calendar layout helpers (feedback round 2): the month grid, Monday
 * first, with the month's entries grouped by due date. Pure, so tests
 * cover the layout without a DOM.
 */

import type { Entry } from "./types";

/** One day cell of the month grid: a day of the month, or a blank pad. */
export interface CalendarDay {
  /** Day of the month (1..31), or null for a padding cell. */
  day: number | null;
  /** ISO date (YYYY-MM-DD) for a real day, null for a padding cell. */
  iso: string | null;
  /** The entries falling due that day, sorted by bill name. */
  entries: Entry[];
}

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

/** The seven column labels, Monday first. */
export function weekdayLabels(): readonly string[] {
  return WEEKDAYS;
}

/**
 * The month laid out as weeks of seven day cells, Monday first. Leading
 * and trailing padding cells are blank (``day: null``).
 */
export function monthGrid(year: number, month: number, entries: Entry[]): CalendarDay[][] {
  const byIso = new Map<string, Entry[]>();
  for (const entry of entries) {
    const list = byIso.get(entry.due_date);
    if (list === undefined) {
      byIso.set(entry.due_date, [entry]);
    } else {
      list.push(entry);
    }
  }
  for (const list of byIso.values()) {
    list.sort((a, b) => a.name.localeCompare(b.name));
  }
  const first = new Date(year, month - 1, 1);
  // getDay(): 0 = Sunday .. 6 = Saturday -> Monday-first offset.
  const offset = (first.getDay() + 6) % 7;
  const count = new Date(year, month, 0).getDate();
  const cells: CalendarDay[] = [];
  for (let i = 0; i < offset; i++) {
    cells.push({ day: null, iso: null, entries: [] });
  }
  for (let day = 1; day <= count; day++) {
    const iso = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    cells.push({ day, iso, entries: byIso.get(iso) ?? [] });
  }
  while (cells.length % 7 !== 0) {
    cells.push({ day: null, iso: null, entries: [] });
  }
  const weeks: CalendarDay[][] = [];
  for (let i = 0; i < cells.length; i += 7) {
    weeks.push(cells.slice(i, i + 7));
  }
  return weeks;
}

/** The month's grand total across its entries (pence). */
export function monthTotal(entries: Entry[]): number {
  return entries.reduce((sum, entry) => sum + entry.amount, 0);
}
