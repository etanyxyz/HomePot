/**
 * The Bills screen (plan §5): list with search, category and member
 * filters; month switcher; paid ticks; add and edit.
 *
 * Two sections share the filters: the selected month's entries (with
 * per-share paid ticks and skip) and the bill definitions behind them.
 * Paid ticks are one-way — the API marks a share paid and never
 * unmarks it (plan §3), so a paid chip shows its date and is inert.
 */

import { LitElement, css, html, type TemplateResult } from "lit";
import { customElement, property, state } from "lit/decorators.js";

import { categoryColor } from "../charts/palette";
import type { MemberBarRow } from "../charts/charts";
// Side-effect import registers the chart elements.
import "../charts/charts";
import type { ScreenContext } from "../context";
import { todayIso, daysFromNowIso } from "../dates";
import { syncSelect } from "../forms";
import { formatMoney } from "../money";
import type { Bill, Entry } from "../types";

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
];

@customElement("screen-bills")
export class ScreenBills extends LitElement {
  static override styles = css`
    :host {
      display: block;
    }
    .toolbar {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
      margin-bottom: 16px;
    }
    .toolbar input[type="search"],
    .toolbar select {
      min-height: 44px;
      font: inherit;
      color: var(--primary-text-color);
      background: var(--card-background-color);
      border: 1px solid var(--divider-color);
      border-radius: 8px;
      padding: 0 10px;
      box-sizing: border-box;
    }
    .toolbar input[type="search"] {
      flex: 1 1 160px;
      min-width: 0;
    }
    .month {
      display: flex;
      align-items: center;
      gap: 4px;
      margin-left: auto;
    }
    .month button {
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
    .month span {
      min-width: 12ch;
      text-align: center;
      font-size: 0.9375rem;
    }
    h2 {
      font-size: 1rem;
      font-weight: 600;
      margin: 20px 0 8px;
    }
    ul {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    li.card {
      background: var(--card-background-color);
      border: 1px solid var(--divider-color);
      border-radius: 12px;
      padding: 12px;
    }
    .row {
      display: flex;
      align-items: baseline;
      gap: 8px;
      flex-wrap: wrap;
    }
    .row .name {
      font-weight: 500;
      flex: 1;
      min-width: 0;
    }
    .row .amount {
      font-variant-numeric: tabular-nums;
    }
    .meta {
      font-size: 0.8125rem;
      opacity: 0.7;
      margin-top: 2px;
    }
    .share {
      font-size: 0.8125rem;
      margin-top: 4px;
      font-variant-numeric: tabular-nums;
    }
    .chips {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 8px;
    }
    .chip {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-height: 36px;
      padding: 0 10px;
      border-radius: 999px;
      border: 1px solid var(--divider-color);
      background: transparent;
      color: var(--primary-text-color);
      font: inherit;
      font-size: 0.8125rem;
      cursor: pointer;
    }
    .chip[aria-pressed="true"] {
      cursor: default;
      border-color: var(--success-color, #2a9d8f);
      color: var(--success-color, #2a9d8f);
    }
    .chip .dot {
      width: 10px;
      height: 10px;
      border-radius: 50%;
      flex: none;
    }
    .chip:focus-visible {
      outline: 2px solid var(--primary-color, #1f6f8b);
      outline-offset: 1px;
    }
    .actions {
      display: flex;
      gap: 8px;
      margin-top: 8px;
    }
    .actions button {
      min-height: 44px;
      padding: 0 12px;
      font: inherit;
      font-size: 0.875rem;
      color: var(--primary-text-color);
      background: transparent;
      border: 1px solid var(--divider-color);
      border-radius: 8px;
      cursor: pointer;
    }
    .badge {
      display: inline-block;
      font-size: 0.75rem;
      padding: 2px 8px;
      border-radius: 999px;
      border: 1px solid currentColor;
    }
    .badge.overdue {
      color: var(--error-color, #b4436c);
    }
    .badge.soon {
      color: var(--warning-color, #e9a23b);
    }
    .badge.review {
      color: var(--primary-color, #1f6f8b);
    }
    .empty {
      padding: 24px;
      text-align: center;
      opacity: 0.75;
      border: 1px dashed var(--divider-color);
      border-radius: 12px;
    }
    .add-fab {
      position: fixed;
      right: 16px;
      bottom: calc(88px + env(safe-area-inset-bottom, 0px));
      min-width: 56px;
      min-height: 56px;
      border-radius: 28px;
      font: inherit;
      font-size: 1.5rem;
      background: var(--primary-color, #1f6f8b);
      color: var(--text-primary-color, #fff);
      border: none;
      cursor: pointer;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
      z-index: 15;
    }
    :host([wide]) .add-fab {
      display: none;
    }
    .add-wide {
      min-height: 44px;
      padding: 0 16px;
      font: inherit;
      border-radius: 8px;
      border: none;
      background: var(--primary-color, #1f6f8b);
      color: var(--text-primary-color, #fff);
      cursor: pointer;
    }
    :host(:not([wide])) .add-wide {
      display: none;
    }
    .banner {
      margin: 0 0 12px;
      padding: 10px 12px;
      border-radius: 8px;
      background: color-mix(in srgb, var(--error-color, #b4436c) 15%, transparent);
      border: 1px solid var(--error-color, #b4436c);
      font-size: 0.875rem;
    }
    .glance {
      display: grid;
      gap: 16px;
      margin: 8px 0 16px;
    }
    @media (min-width: 900px) {
      .glance {
        grid-template-columns: 1fr 1fr;
        align-items: start;
      }
    }
    .glance section {
      background: var(--card-background-color);
      border: 1px solid var(--divider-color);
      border-radius: 12px;
      padding: 12px;
    }
    .glance h3 {
      font-size: 0.9375rem;
      font-weight: 600;
      margin: 0 0 8px;
    }
    .glance hp-donut {
      max-width: 240px;
      margin: 0 auto;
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
    .glance details,
    .at-glance-details {
      margin: 8px 0 16px;
      font-size: 0.875rem;
    }
    .glance summary,
    .at-glance-details summary {
      cursor: pointer;
      min-height: 44px;
      line-height: 44px;
    }
    .glance table,
    .at-glance-details table {
      border-collapse: collapse;
      width: 100%;
      font-variant-numeric: tabular-nums;
    }
    .glance th,
    .glance td,
    .at-glance-details th,
    .at-glance-details td {
      text-align: left;
      padding: 6px 8px;
      border-bottom: 1px solid var(--divider-color);
    }
    .glance td.num,
    .glance th.num,
    .at-glance-details td.num,
    .at-glance-details th.num {
      text-align: right;
    }
    button:focus-visible,
    a:focus-visible {
      outline: 2px solid var(--primary-color, #1f6f8b);
      outline-offset: 1px;
    }
    a {
      color: var(--primary-color, #1f6f8b);
    }
  `;

  @property({ attribute: false })
  ctx: ScreenContext | null = null;

  /** True on wide layouts (the panel sets this from its own narrow flag). */
  @property({ type: Boolean, reflect: true })
  wide = false;

  @state()
  private search = "";

  @state()
  private categoryFilter = "";

  @state()
  private memberFilter = "";

  private unsubscribe: (() => void) | null = null;
  private cleanupMedia: (() => void) | null = null;

  override connectedCallback(): void {
    super.connectedCallback();
    const mq = window.matchMedia("(min-width: 996px)");
    const onMq = (): void => {
      this.wide = mq.matches;
    };
    this.wide = mq.matches;
    mq.addEventListener("change", onMq);
    this.cleanupMedia = () => mq.removeEventListener("change", onMq);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.unsubscribe?.();
    this.unsubscribe = null;
    this.cleanupMedia?.();
    this.cleanupMedia = null;
  }

  override willUpdate(changed: Map<PropertyKey, unknown>): void {
    if (changed.has("ctx") && this.ctx !== null && this.unsubscribe === null) {
      this.unsubscribe = this.ctx.store.subscribe(() => this.requestUpdate());
    }
  }

  override updated(): void {
    // The filter selects: sync after the options exist (see forms.ts).
    syncSelect(this.shadowRoot, "category-filter", this.categoryFilter);
    syncSelect(this.shadowRoot, "member-filter", this.memberFilter);
  }

  private matchesFilters(name: string, category: string, memberIds: string[]): boolean {
    const query = this.search.trim().toLowerCase();
    if (query !== "" && !name.toLowerCase().includes(query)) {
      return false;
    }
    if (this.categoryFilter !== "" && category !== this.categoryFilter) {
      return false;
    }
    if (this.memberFilter !== "" && !memberIds.includes(this.memberFilter)) {
      return false;
    }
    return true;
  }

  private shiftMonth(delta: number): void {
    const { year, month } = this.ctx?.store.state.month ?? { year: 0, month: 1 };
    const total = year * 12 + (month - 1) + delta;
    const nextYear = Math.floor(total / 12);
    const nextMonth = (total % 12) + 1;
    void this.ctx?.store.setMonth(nextYear, nextMonth);
  }

  private async markPaid(entry: Entry, memberId: string): Promise<void> {
    if (this.ctx === null || entry.paid[memberId] !== undefined) {
      return;
    }
    try {
      await this.ctx.store.api.setSharePaid(entry.id, memberId);
      await this.ctx.store.refresh("entries");
    } catch (err) {
      this.ctx.store.setError(err instanceof Error ? err.message : "Failed to mark paid.");
    }
  }

  private async skip(entry: Entry): Promise<void> {
    if (this.ctx === null) {
      return;
    }
    try {
      await this.ctx.store.api.skipEntry(entry.id);
      await this.ctx.store.refresh("entries");
    } catch (err) {
      this.ctx.store.setError(err instanceof Error ? err.message : "Failed to skip.");
    }
  }

  private entryStatus(entry: Entry): TemplateResult | null {
    if (entry.skipped) {
      return html`<span class="badge">Skipped</span>`;
    }
    const allPaid = Object.keys(entry.shares).every((id) => entry.paid[id] !== undefined);
    if (allPaid) {
      return html`<span class="badge" style="color:var(--success-color,#2a9d8f)">Paid</span>`;
    }
    const today = todayIso();
    if (entry.due_date < today) {
      return html`<span class="badge overdue">Overdue</span>`;
    }
    if (entry.due_date <= daysFromNowIso(3)) {
      return html`<span class="badge soon">Due soon</span>`;
    }
    return null;
  }

  private renderEntry(entry: Entry): TemplateResult {
    const ctx = this.ctx;
    if (ctx === null) {
      return html`<li></li>`;
    }
    const store = ctx.store;
    return html`
      <li class="card">
        <div class="row">
          <span class="name">
            <a
              href=${`/homepot/bills/${entry.bill_id}`}
              @click=${(event: MouseEvent) => {
                event.preventDefault();
                ctx.navigate(`/homepot/bills/${entry.bill_id}`);
              }}
              >${entry.name}</a
            >
          </span>
          <span class="amount">${formatMoney(entry.amount)}</span>
          ${this.entryStatus(entry)}
        </div>
        <div class="meta">Due ${entry.due_date}${entry.overridden ? " · edited" : ""}</div>
        <div class="chips">
          ${Object.entries(entry.shares).map(([memberId, pence]) => {
            const paidOn = entry.paid[memberId];
            const paid = paidOn !== undefined;
            return html`
              <button
                class="chip"
                aria-pressed=${paid ? "true" : "false"}
                aria-label=${`${store.memberName(memberId)} ${paid ? `paid ${paidOn}` : `owes ${formatMoney(pence)}`}`}
                @click=${() => void this.markPaid(entry, memberId)}
              >
                <span
                  class="dot"
                  style="background:${store.memberColour(memberId)}"
                  aria-hidden="true"
                ></span>
                ${store.memberName(memberId)} ${formatMoney(pence)} ${paid ? `✓ ${paidOn}` : ""}
              </button>
            `;
          })}
        </div>
        ${
          entry.skipped
            ? ""
            : html`<div class="actions">
                <button @click=${() => void this.skip(entry)}>Skip this one</button>
              </div>`
        }
      </li>
    `;
  }

  private renderBill(bill: Bill): TemplateResult {
    const ctx = this.ctx;
    if (ctx === null) {
      return html`<li></li>`;
    }
    const frequency = bill.one_off ? "one-off" : (bill.frequency ?? "").replace(/_/g, " ");
    const ownId = ctx.store.state.session?.member?.id ?? null;
    const ownShare = ownId === null ? undefined : bill.shares[ownId];
    return html`
      <li class="card">
        <div class="row">
          <span class="name">
            <a
              href=${`/homepot/bills/${bill.id}`}
              @click=${(event: MouseEvent) => {
                event.preventDefault();
                ctx.navigate(`/homepot/bills/${bill.id}`);
              }}
              >${bill.name}</a
            >
          </span>
          <span class="amount">${formatMoney(bill.amount)}</span>
          ${bill.needs_review ? html`<span class="badge review">Needs review</span>` : null}
        </div>
        <div class="meta">
          ${bill.category || "uncategorised"} · ${frequency}
          ${bill.end_date ? ` · ends ${bill.end_date}` : ""}
        </div>
        ${
          ownShare === undefined
            ? ""
            : html`<div class="share">Your share ${formatMoney(ownShare)}</div>`
        }
      </li>
    `;
  }

  /**
   * The viewed month at a glance (plan §5 charts): a donut by category
   * and a bar per member share, both computed from the month's entries
   * (household-level; the list filters do not apply). The tables in
   * the collapsed details are the charts' text alternative.
   */
  private atGlance(year: number, month: number): TemplateResult {
    const ctx = this.ctx;
    if (ctx === null) {
      return html``;
    }
    const { entries, roster } = ctx.store.state;
    const byCategory = new Map<string, number>();
    const byMember = new Map<string, number>();
    for (const entry of entries) {
      if (entry.skipped) {
        continue;
      }
      let total = 0;
      for (const [memberId, pence] of Object.entries(entry.shares)) {
        total += pence;
        byMember.set(memberId, (byMember.get(memberId) ?? 0) + pence);
      }
      byCategory.set(entry.category, (byCategory.get(entry.category) ?? 0) + total);
    }
    if (byCategory.size === 0) {
      return html``;
    }
    const categories = [...byCategory.entries()].sort(
      (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
    );
    const members: MemberBarRow[] = roster
      .filter((member) => member.active)
      .map((member) => ({
        label: member.display_name,
        value: byMember.get(member.id) ?? 0,
        colour: member.colour,
      }));
    // Erased members' past shares still exist (plan §4); show them as
    // "Former member" rather than hiding money.
    const known = new Set(roster.map((member) => member.id));
    for (const [memberId, value] of byMember) {
      if (!known.has(memberId)) {
        members.push({ label: "Former member", value, colour: "#888888" });
      }
    }
    return html`
      <h2>${MONTH_NAMES[month - 1]} ${year} at a glance</h2>
      <div class="glance">
        <section aria-label="Spending by category">
          <h3>By category</h3>
          <hp-donut
            .categories=${categories.map(([name]) => name)}
            .values=${categories.map(([, total]) => total)}
          ></hp-donut>
          <ul class="legend">
            ${categories.map(
              ([name, total]) =>
                html`<li>
                  <span class="swatch" style="background:${categoryColor(name)}"></span>
                  ${name} · ${formatMoney(total)}
                </li>`,
            )}
          </ul>
        </section>
        <section aria-label="Share per member">
          <h3>Share per member</h3>
          <hp-member-bars .rows=${members}></hp-member-bars>
        </section>
      </div>
      <details class="at-glance-details">
        <summary>Table view</summary>
        <table>
          <thead>
            <tr>
              <th scope="col">Category</th>
              <th scope="col" class="num">Total</th>
            </tr>
          </thead>
          <tbody>
            ${categories.map(
              ([name, total]) =>
                html`<tr>
                  <td>${name}</td>
                  <td class="num">${formatMoney(total)}</td>
                </tr>`,
            )}
          </tbody>
        </table>
        <table>
          <thead>
            <tr>
              <th scope="col">Member</th>
              <th scope="col" class="num">Share</th>
            </tr>
          </thead>
          <tbody>
            ${members.map(
              (row) =>
                html`<tr>
                  <td>${row.label}</td>
                  <td class="num">${formatMoney(row.value)}</td>
                </tr>`,
            )}
          </tbody>
        </table>
      </details>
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
    const categories = [
      ...new Set(state.bills.map((b) => b.category).filter((c) => c !== "")),
    ].sort();
    const entries = state.entries.filter((entry) =>
      this.matchesFilters(entry.name, entry.category, Object.keys(entry.shares)),
    );
    const bills = state.bills.filter((bill) =>
      this.matchesFilters(bill.name, bill.category, bill.split.participants),
    );
    const { year, month } = state.month;
    return html`
      <div class="toolbar">
        <input
          type="search"
          placeholder="Search bills…"
          aria-label="Search bills"
          .value=${this.search}
          @input=${(event: Event) => {
            this.search = (event.target as HTMLInputElement).value;
          }}
        />
        <select
          id="category-filter"
          aria-label="Filter by category"
          @change=${(event: Event) => {
            this.categoryFilter = (event.target as HTMLSelectElement).value;
          }}
        >
          <option value="">All categories</option>
          ${categories.map((category) => html`<option value=${category}>${category}</option>`)}
        </select>
        <select
          id="member-filter"
          aria-label="Filter by member"
          @change=${(event: Event) => {
            this.memberFilter = (event.target as HTMLSelectElement).value;
          }}
        >
          <option value="">Everyone</option>
          ${state.roster
            .filter((member) => member.active)
            .map((member) => html`<option value=${member.id}>${member.display_name}</option>`)}
        </select>
        <button class="add-wide" @click=${() => ctx.navigate("/homepot/bills/new")}>
          + Add bill
        </button>
        <div class="month" aria-label="Month">
          <button aria-label="Previous month" @click=${() => this.shiftMonth(-1)}>‹</button>
          <span>${MONTH_NAMES[month - 1]} ${year}</span>
          <button aria-label="Next month" @click=${() => this.shiftMonth(1)}>›</button>
        </div>
      </div>

      ${
        state.error !== null
          ? html`<p class="banner" role="alert">
              ${state.error}
              <button @click=${() => void store.refresh("all")}>Retry</button>
            </p>`
          : ""
      }
      ${
        state.loading
          ? html`<p role="status">Loading…</p>`
          : html`<h2>${MONTH_NAMES[month - 1]} ${year} — due</h2>
              ${
                entries.length === 0
                  ? html`<div class="empty">
                      <p>
                        Nothing due this
                        month${this.search !== "" || this.categoryFilter !== "" || this.memberFilter !== "" ? " matching your filters" : ""}.
                      </p>
                      ${
                        this.search === "" && this.categoryFilter === "" && this.memberFilter === ""
                          ? html`<p>
                              <button
                                class="add-wide"
                                @click=${() => ctx.navigate("/homepot/bills/new")}
                              >
                                Add your first bill
                              </button>
                            </p>`
                          : ""
                      }
                    </div>`
                  : html`<ul>
                      ${entries.map((entry) => this.renderEntry(entry))}
                    </ul>`
              }
              ${this.atGlance(year, month)}

              <h2>Bills</h2>
              ${
                bills.length === 0
                  ? html`<div class="empty"><p>No bills yet.</p></div>`
                  : html`<ul>
                      ${bills.map((bill) => this.renderBill(bill))}
                    </ul>`
              }`
      }

      <button
        class="add-fab"
        aria-label="Add bill"
        @click=${() => ctx.navigate("/homepot/bills/new")}
      >
        +
      </button>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "screen-bills": ScreenBills;
  }
}
