/**
 * The Overview screen (plan §5): the pot, this month's due list, goal
 * rings and anything needing review — plus the category donut and the
 * twelve-month trends. Household-level data only: no income figures
 * appear here (plan §1 privacy rules; those live on My money).
 *
 * Every chart ships with a table alternative in a collapsed
 * ``<details>`` (plan §5), and the charts themselves carry an
 * ``aria-label`` and ``<title>``.
 */

import { LitElement, css, html, type TemplateResult } from "lit";
import { customElement, property } from "lit/decorators.js";

import { categoryColor, FILLS } from "../charts/palette";
// Side-effect imports register the chart elements.
import "../charts/charts";
import "../charts/pot";
import type { ScreenContext } from "../context";
import { daysFromNowIso, todayIso } from "../dates";
import { formatMoney } from "../money";
import type { Entry, Goal } from "../types";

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

@customElement("screen-overview")
export class ScreenOverview extends LitElement {
  static override styles = css`
    :host {
      display: block;
    }
    .grid {
      display: grid;
      gap: 16px;
    }
    @media (min-width: 900px) {
      .grid {
        grid-template-columns: 1fr 1fr;
        align-items: start;
      }
    }
    .card {
      background: var(--card-background-color);
      border: 1px solid var(--divider-color);
      border-radius: 12px;
      padding: 16px;
    }
    .card hp-donut {
      max-width: 280px;
      margin: 0 auto;
    }
    h2 {
      font-size: 1rem;
      font-weight: 600;
      margin: 0 0 12px;
    }
    .pot-figure {
      text-align: center;
      margin: 10px 0 0;
    }
    .pot-figure .big {
      font-size: 2rem;
      font-weight: 600;
      line-height: 1.15;
      font-variant-numeric: tabular-nums;
    }
    .pot-figure .sub {
      display: block;
      font-size: 0.875rem;
      opacity: 0.8;
      margin-top: 2px;
    }
    .pot-legend {
      list-style: none;
      margin: 10px 0 0;
      padding: 0;
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 6px 16px;
      font-size: 0.8125rem;
    }
    .pot-legend .swatch {
      display: inline-block;
      width: 11px;
      height: 11px;
      border-radius: 3px;
      margin-right: 6px;
      vertical-align: -1px;
    }
    .pot-legend .amount {
      margin-left: 6px;
      font-variant-numeric: tabular-nums;
      opacity: 0.8;
    }
    ul {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    li.row {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 10px 12px;
      border: 1px solid var(--divider-color);
      border-radius: 10px;
      min-height: 44px;
      box-sizing: border-box;
    }
    li.row .name {
      flex: 1;
      min-width: 0;
      font-weight: 500;
    }
    li.row .meta {
      font-size: 0.8125rem;
      opacity: 0.75;
      font-variant-numeric: tabular-nums;
    }
    .badge {
      font-size: 0.75rem;
      padding: 2px 8px;
      border-radius: 999px;
      border: 1px solid var(--divider-color);
      white-space: nowrap;
    }
    .badge.overdue {
      color: var(--error-color, #b4436c);
      border-color: var(--error-color, #b4436c);
    }
    .badge.soon {
      color: var(--warning-color, #c77f1a);
      border-color: var(--warning-color, #c77f1a);
    }
    .review {
      border-color: var(--warning-color, #c77f1a);
    }
    .rings {
      display: flex;
      flex-wrap: wrap;
      gap: 16px;
    }
    .rings figure {
      margin: 0;
      width: 104px;
      text-align: center;
    }
    .rings figcaption {
      font-size: 0.8125rem;
      margin-top: 4px;
      overflow-wrap: anywhere;
    }
    .rings button {
      all: unset;
      cursor: pointer;
      display: block;
      border-radius: 50%;
    }
    .rings button:focus-visible {
      outline: 2px solid var(--primary-color, #2a7d99);
      outline-offset: 2px;
    }
    .legend {
      list-style: none;
      margin: 12px 0 0;
      padding: 0;
      display: flex;
      flex-wrap: wrap;
      gap: 8px 16px;
      font-size: 0.8125rem;
    }
    .legend .swatch {
      display: inline-block;
      width: 12px;
      height: 12px;
      border-radius: 3px;
      margin-right: 6px;
      vertical-align: -1px;
    }
    details {
      margin-top: 12px;
      font-size: 0.875rem;
    }
    summary {
      cursor: pointer;
      min-height: 44px;
      line-height: 44px;
    }
    table {
      border-collapse: collapse;
      width: 100%;
      font-variant-numeric: tabular-nums;
    }
    th,
    td {
      text-align: left;
      padding: 6px 8px;
      border-bottom: 1px solid var(--divider-color);
    }
    td.num,
    th.num {
      text-align: right;
    }
    tfoot th,
    tfoot td {
      font-weight: 600;
      border-bottom: none;
    }
    .empty {
      text-align: center;
      padding: 24px 8px;
      opacity: 0.85;
    }
    button.link {
      font: inherit;
      min-height: 44px;
      padding: 0 14px;
      color: var(--primary-text-color);
      background: transparent;
      border: 1px solid var(--divider-color);
      border-radius: 8px;
      cursor: pointer;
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

  private unsubscribe: (() => void) | null = null;

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.unsubscribe?.();
    this.unsubscribe = null;
  }

  override willUpdate(changed: Map<PropertyKey, unknown>): void {
    if (changed.has("ctx") && this.ctx !== null && this.unsubscribe === null) {
      this.unsubscribe = this.ctx.store.subscribe(() => this.requestUpdate());
    }
  }

  private renderEntry(entry: Entry, memberId: string): TemplateResult {
    const share = entry.shares[memberId] ?? 0;
    let badge: TemplateResult;
    if (entry.due_date < todayIso()) {
      badge = html`<span class="badge overdue">Overdue</span>`;
    } else if (entry.due_date <= daysFromNowIso(7)) {
      badge = html`<span class="badge soon">Due soon</span>`;
    } else {
      badge = html`<span class="badge">Due</span>`;
    }
    return html`
      <li class="row">
        <span class="name">${entry.name}</span>
        <span class="meta">${entry.due_date}</span>
        <span class="meta">${formatMoney(share)}</span>
        ${badge}
      </li>
    `;
  }

  private renderRing(goal: Goal): TemplateResult {
    const fraction = goal.target > 0 ? goal.saved / goal.target : 0;
    const colour = goal.overdue ? FILLS.berry : FILLS.teal;
    return html`
      <figure>
        <button
          aria-label=${`${goal.name}: ${Math.round(fraction * 100)}% saved. Open Goals.`}
          @click=${() => this.ctx?.navigate("/homepot/goals")}
        >
          <hp-ring .fraction=${fraction} .colour=${colour}></hp-ring>
        </button>
        <figcaption>${goal.name}</figcaption>
      </figure>
    `;
  }

  override render(): TemplateResult {
    const ctx = this.ctx;
    if (ctx === null) {
      return html`<p>Loading…</p>`;
    }
    const { store } = ctx;
    const { state } = store;
    const session = state.session;
    if (session !== null && session.member === null) {
      return html`
        <div class="empty">
          <p>You are not a HomePot member yet.</p>
          <p>Ask an admin to turn you on in Settings → Members.</p>
        </div>
      `;
    }
    if (session !== null && session.member !== null && !session.member.active) {
      return html`<div class="empty"><p>HomePot is turned off for you.</p></div>`;
    }
    const pot = state.pot;
    const memberId = session?.member?.id ?? "";
    const monthLabel = pot !== null ? `${MONTH_NAMES[pot.month - 1]} ${pot.year}` : "This month";
    const entries = [...state.entries].sort((a, b) => a.due_date.localeCompare(b.due_date));
    const goals = state.goals.filter((goal) => !goal.archived);
    const categories = pot?.categories ?? [];
    const trendCategories = [
      ...new Set(state.trends.flatMap((month) => Object.keys(month.by_category))),
    ].sort();
    return html`
      ${
        state.error !== null
          ? html`<p class="banner" role="alert">
              ${state.error}
              <button @click=${() => void store.refresh("all")}>Retry</button>
            </p>`
          : ""
      }
      ${
        state.loading && pot === null
          ? html`<p role="status">Loading…</p>`
          : html`<div class="grid">
              <section class="card" aria-label="The pot">
                <h2>The pot — ${monthLabel}</h2>
                <hp-pot .categories=${categories} .total=${pot?.total ?? 0}></hp-pot>
                ${
                  pot !== null && pot.total > 0
                    ? html`<p class="pot-figure">
                          <span class="big">${formatMoney(pot.total)}</span>
                          <span class="sub">total bills this month</span>
                        </p>
                        <ul class="pot-legend">
                          ${pot.categories.map(
                            (row) => html`
                              <li>
                                <span
                                  class="swatch"
                                  style="background:${categoryColor(row.category)}"
                                ></span>
                                <span>${row.category}</span>
                                <span class="amount">${formatMoney(row.total)}</span>
                              </li>
                            `,
                          )}
                        </ul>
                        <details>
                          <summary>Table view</summary>
                          <table>
                            <thead>
                              <tr>
                                <th scope="col">Category</th>
                                <th scope="col" class="num">Total</th>
                                <th scope="col" class="num">Your share</th>
                              </tr>
                            </thead>
                            <tbody>
                              ${pot.categories.map(
                                (row) => html`
                                  <tr>
                                    <td>${row.category}</td>
                                    <td class="num">${formatMoney(row.total)}</td>
                                    <td class="num">${formatMoney(row.share)}</td>
                                  </tr>
                                `,
                              )}
                            </tbody>
                            <tfoot>
                              <tr>
                                <th scope="row">Total</th>
                                <td class="num">${formatMoney(pot.total)}</td>
                                <td class="num">${formatMoney(pot.share)}</td>
                              </tr>
                            </tfoot>
                          </table>
                        </details>`
                    : html`<div class="empty">
                        <p>No bills this month.</p>
                        <p>
                          <button class="link" @click=${() => ctx.navigate("/homepot/bills/new")}>
                            Add a bill
                          </button>
                        </p>
                      </div>`
                }
              </section>

              <section class="card" aria-label="Due this month">
                <h2>Due — ${monthLabel}</h2>
                ${
                  entries.length === 0
                    ? html`<div class="empty"><p>No entries this month.</p></div>`
                    : html`<ul>
                        ${entries.map((entry) => this.renderEntry(entry, memberId))}
                      </ul>`
                }
                <p>
                  <button class="link" @click=${() => ctx.navigate("/homepot/calendar")}>
                    Open the calendar
                  </button>
                </p>
              </section>

              ${
                pot !== null && pot.needs_review.length > 0
                  ? html`<section class="card review" aria-label="Needs review">
                      <h2>Needs review</h2>
                      <ul>
                        ${pot.needs_review.map(
                          (bill) =>
                            html`<li class="row">
                              <span class="name">${bill.name}</span>
                              <span class="badge soon">Check split</span>
                            </li>`,
                        )}
                      </ul>
                      <p class="meta">
                        These bills need their split checked: an income split with no recorded
                        income fell back to an equal split, and a percent or amount split with a
                        turned-off member cannot be shared out automatically. Adjust the split in
                        Bills.
                      </p>
                    </section>`
                  : ""
              }
              ${
                goals.length > 0
                  ? html`<section class="card" aria-label="Goal progress">
                      <h2>Goals</h2>
                      <div class="rings">${goals.map((goal) => this.renderRing(goal))}</div>
                    </section>`
                  : ""
              }

              <section class="card" aria-label="Spending by category">
                <h2>By category</h2>
                <hp-donut
                  .categories=${categories.map((row) => row.category)}
                  .values=${categories.map((row) => row.total)}
                ></hp-donut>
                ${
                  categories.length > 0
                    ? html`<ul class="legend">
                        ${categories.map(
                          (row) =>
                            html`<li>
                              <span
                                class="swatch"
                                style="background:${categoryColor(row.category)}"
                              ></span>
                              ${row.category} · ${formatMoney(row.total)}
                            </li>`,
                        )}
                      </ul>`
                    : html`<div class="empty"><p>No categories yet.</p></div>`
                }
              </section>

              <section class="card" aria-label="Last twelve months">
                <h2>Last 12 months</h2>
                <hp-stacked-bars
                  .months=${state.trends}
                  .categories=${trendCategories}
                ></hp-stacked-bars>
                ${
                  trendCategories.length > 0
                    ? html`<ul class="legend">
                        ${trendCategories.map(
                          (category) =>
                            html`<li>
                              <span
                                class="swatch"
                                style="background:${categoryColor(category)}"
                              ></span>
                              ${category}
                            </li>`,
                        )}
                      </ul>`
                    : ""
                }
                <details>
                  <summary>Table view</summary>
                  <table>
                    <thead>
                      <tr>
                        <th scope="col">Month</th>
                        <th scope="col" class="num">Total</th>
                        <th scope="col">By category</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${state.trends.map((month) => {
                        const breakdown = Object.entries(month.by_category)
                          .map(([category, value]) => `${category} ${formatMoney(value)}`)
                          .join(", ");
                        return html`<tr>
                          <td>${MONTH_NAMES[month.month - 1]} ${month.year}</td>
                          <td class="num">${formatMoney(month.total)}</td>
                          <td>${breakdown}</td>
                        </tr>`;
                      })}
                    </tbody>
                  </table>
                </details>
              </section>
            </div>`
      }
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "screen-overview": ScreenOverview;
  }
}
