/**
 * The Calendar screen (feedback round 2): a month grid (Monday first)
 * showing which days bills come out — each day lists the bills due that
 * day with their household amount. Prev/next month navigation, with the
 * month's grand total under the heading.
 *
 * Household-level figures only (plan §1 rule 2). The month's entries
 * are fetched per month through ``month/get``; the store's own
 * ``entries`` belong to the Bills month switcher, so the calendar keeps
 * its own month.
 */

import { LitElement, css, html, type TemplateResult } from "lit";
import { customElement, property, state } from "lit/decorators.js";

import { monthGrid, monthTotal, weekdayLabels, type CalendarDay } from "../calendar";
import type { ScreenContext } from "../context";
import { todayIso } from "../dates";
import { formatMoney } from "../money";
import type { Entry } from "../types";

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

@customElement("screen-calendar")
export class ScreenCalendar extends LitElement {
  static override styles = css`
    :host {
      display: block;
      max-width: 900px;
    }
    .head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 8px;
    }
    .head h2 {
      margin: 0;
      font-size: 1rem;
      font-weight: 600;
    }
    .head button {
      min-width: 44px;
      min-height: 44px;
      font: inherit;
      font-size: 1.125rem;
      color: var(--primary-text-color);
      background: var(--card-background-color);
      border: 1px solid var(--divider-color);
      border-radius: 8px;
      cursor: pointer;
    }
    .head button:focus-visible {
      outline: 2px solid var(--primary-color, #1f6f8b);
      outline-offset: 2px;
    }
    .meta {
      font-size: 0.875rem;
      opacity: 0.75;
      margin: 0 0 12px;
    }
    table.calendar {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
    }
    table.calendar th {
      font-size: 0.75rem;
      font-weight: 500;
      opacity: 0.75;
      text-align: left;
      padding: 4px 6px;
    }
    td.day {
      vertical-align: top;
      width: 14.2857%;
      height: 88px;
      padding: 4px 6px;
      border: 1px solid var(--divider-color);
      box-sizing: border-box;
      overflow-wrap: anywhere;
    }
    td.day.pad {
      background: color-mix(in srgb, var(--divider-color) 25%, transparent);
    }
    td.day .num {
      display: block;
      font-size: 0.8125rem;
      opacity: 0.75;
    }
    td.day[aria-current="date"] .num {
      color: var(--primary-color, #1f6f8b);
      font-weight: 600;
      opacity: 1;
    }
    ul.bills {
      list-style: none;
      margin: 2px 0 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    ul.bills li {
      line-height: 1.2;
    }
    .bill-name {
      display: block;
      font-size: 0.6875rem;
      font-weight: 500;
    }
    .bill-amount {
      display: block;
      font-size: 0.6875rem;
      opacity: 0.8;
      font-variant-numeric: tabular-nums;
    }
    .empty {
      padding: 16px;
      text-align: center;
      opacity: 0.75;
      border: 1px dashed var(--divider-color);
      border-radius: 12px;
    }
    .banner {
      margin: 0 0 12px;
      padding: 10px 12px;
      border-radius: 8px;
      background: color-mix(in srgb, var(--error-color, #b4436c) 15%, transparent);
      border: 1px solid var(--error-color, #b4436c);
      font-size: 0.875rem;
    }
  `;

  @property({ attribute: false })
  ctx: ScreenContext | null = null;

  @state()
  private year = new Date().getFullYear();

  @state()
  private month = new Date().getMonth() + 1;

  @state()
  private entries: Entry[] = [];

  @state()
  private loading = true;

  @state()
  private error: string | null = null;

  private loadSeq = 0;
  private unsubscribe: (() => void) | null = null;

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.unsubscribe?.();
    this.unsubscribe = null;
  }

  override willUpdate(changed: Map<PropertyKey, unknown>): void {
    if (changed.has("ctx") && this.ctx !== null && this.unsubscribe === null) {
      this.unsubscribe = this.ctx.store.subscribe(() => {
        void this.load();
      });
      void this.load();
    }
  }

  private async load(): Promise<void> {
    const ctx = this.ctx;
    if (ctx === null) {
      return;
    }
    const seq = ++this.loadSeq;
    this.loading = true;
    try {
      const result = await ctx.store.api.monthGet(this.year, this.month);
      if (seq !== this.loadSeq) {
        return;
      }
      this.entries = result.entries;
      this.error = null;
    } catch (err) {
      if (seq !== this.loadSeq) {
        return;
      }
      this.error = err instanceof Error ? err.message : "Loading the calendar failed.";
    } finally {
      if (seq === this.loadSeq) {
        this.loading = false;
      }
    }
  }

  private moveMonth(delta: number): void {
    const total = this.year * 12 + (this.month - 1) + delta;
    this.year = Math.floor(total / 12);
    this.month = (total % 12) + 1;
    void this.load();
  }

  private renderDay(cell: CalendarDay): TemplateResult {
    if (cell.day === null) {
      return html`<td class="day pad"></td>`;
    }
    const isToday = cell.iso === todayIso();
    return html`
      <td
        class="day ${cell.entries.length > 0 ? "has-bills" : ""}"
        aria-current=${isToday ? "date" : "false"}
      >
        <span class="num">${cell.day}</span>
        ${
          cell.entries.length === 0
            ? ""
            : html`<ul class="bills">
                ${cell.entries.map(
                  (entry) => html`
                    <li>
                      <span class="bill-name">${entry.name}</span>
                      <span class="bill-amount">${formatMoney(entry.amount)}</span>
                    </li>
                  `,
                )}
              </ul>`
        }
      </td>
    `;
  }

  override render(): TemplateResult {
    const ctx = this.ctx;
    if (ctx === null) {
      return html`<p>Loading…</p>`;
    }
    const session = ctx.store.state.session;
    const own = session?.member;
    if (session !== null && own === null) {
      return html`
        <div class="empty">
          <p>You are not a HomePot member yet.</p>
          <p>Ask an admin to turn you on in Settings → Members.</p>
        </div>
      `;
    }
    if (own !== undefined && own !== null && !own.active) {
      return html`<div class="empty"><p>HomePot is turned off for you.</p></div>`;
    }
    const weeks = monthGrid(this.year, this.month, this.entries);
    const total = monthTotal(this.entries);
    return html`
      <div class="head">
        <button aria-label="Previous month" @click=${() => this.moveMonth(-1)}>‹</button>
        <h2>${MONTH_NAMES[this.month - 1]} ${this.year}</h2>
        <button aria-label="Next month" @click=${() => this.moveMonth(1)}>›</button>
      </div>
      ${
        this.error !== null
          ? html`<p class="banner" role="alert">
              ${this.error}
              <button @click=${() => void this.load()}>Retry</button>
            </p>`
          : ""
      }
      <p class="meta">
        ${
          this.entries.length === 0
            ? "No bills this month."
            : `${formatMoney(total)} in bills this month`
        }
      </p>
      ${
        this.loading && this.entries.length === 0
          ? html`<p role="status">Loading…</p>`
          : html`<table class="calendar">
              <thead>
                <tr>
                  ${weekdayLabels().map((label) => html`<th scope="col">${label}</th>`)}
                </tr>
              </thead>
              <tbody>
                ${weeks.map(
                  (week) =>
                    html`<tr>
                      ${week.map((cell) => this.renderDay(cell))}
                    </tr>`,
                )}
              </tbody>
            </table>`
      }
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "screen-calendar": ScreenCalendar;
  }
}
