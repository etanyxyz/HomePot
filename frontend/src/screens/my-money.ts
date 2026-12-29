/**
 * The My money screen (plan §5): your income, your shares, left over.
 *
 * Income is private (plan §1 rule 1): the API only ever returns the
 * caller's own records. A figure change is sent as an update — the
 * server ends the old record and starts a new one, so history stays
 * (plan §3).
 *
 * The left-over figures come from ``summary/me`` (plan §4) in two
 * clearly labelled views — Budget (averaged, with a Monthly/Yearly
 * switch) and This month (what actually falls due, one-offs included)
 * — and the Sankey shows where the monthly income goes. The tables
 * are the Sankey's text alternative (plan §5).
 */

import { LitElement, css, html, type TemplateResult } from "lit";
import { customElement, property, state } from "lit/decorators.js";

import { HomePotApiError } from "../api";
import { FILLS } from "../charts/palette";
import type { SankeyFlow } from "../charts/charts";
// Side-effect import registers the chart elements.
import "../charts/charts";
import type { ScreenContext } from "../context";
import "../components/dialog";
import "../components/money-input";
import { todayIso } from "../dates";
import { syncSelect } from "../forms";
import { formatMoney } from "../money";
import { FREQUENCIES, type FrequencyName, type Income } from "../types";

interface IncomeForm {
  id: string | null;
  revision: number;
  name: string;
  amountText: string;
  amount: number | null;
  oneOff: boolean;
  frequency: FrequencyName | null;
  anchorDate: string;
  endDate: string;
}

function emptyIncomeForm(): IncomeForm {
  return {
    id: null,
    revision: 0,
    name: "",
    amountText: "",
    amount: null,
    oneOff: false,
    frequency: "monthly",
    anchorDate: todayIso(),
    endDate: "",
  };
}

@customElement("screen-my-money")
export class ScreenMyMoney extends LitElement {
  static override styles = css`
    :host {
      display: block;
      max-width: 720px;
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
    .amount {
      font-variant-numeric: tabular-nums;
    }
    .meta {
      font-size: 0.8125rem;
      opacity: 0.7;
      margin-top: 2px;
    }
    .actions {
      display: flex;
      gap: 8px;
      margin-top: 8px;
      flex-wrap: wrap;
    }
    button {
      min-height: 44px;
      padding: 0 14px;
      font: inherit;
      font-size: 0.875rem;
      color: var(--primary-text-color);
      background: transparent;
      border: 1px solid var(--divider-color);
      border-radius: 8px;
      cursor: pointer;
    }
    button.primary {
      background: var(--primary-color, #1f6f8b);
      border-color: transparent;
      color: var(--text-primary-color, #fff);
    }
    button.danger {
      color: var(--error-color, #b4436c);
      border-color: var(--error-color, #b4436c);
    }
    button:disabled {
      opacity: 0.5;
      cursor: default;
    }
    button:focus-visible {
      outline: 2px solid var(--primary-color, #1f6f8b);
      outline-offset: 2px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.9375rem;
    }
    th,
    td {
      text-align: left;
      padding: 8px 4px;
      border-bottom: 1px solid var(--divider-color);
    }
    td.num,
    th.num {
      text-align: right;
      font-variant-numeric: tabular-nums;
    }
    .empty {
      padding: 24px;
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
    .banner.success {
      background: color-mix(in srgb, var(--success-color, #2a9d8f) 15%, transparent);
      border-color: var(--success-color, #2a9d8f);
    }
    .field {
      display: flex;
      flex-direction: column;
      gap: 4px;
      margin-bottom: 12px;
    }
    .field > label {
      font-size: 0.875rem;
      opacity: 0.75;
    }
    .field input[type="text"],
    .field input[type="date"],
    .field select {
      min-height: 44px;
      font: inherit;
      color: var(--primary-text-color);
      background: var(--card-background-color);
      border: 1px solid var(--divider-color);
      border-radius: 8px;
      padding: 8px 12px;
      box-sizing: border-box;
      width: 100%;
    }
    .toggle {
      display: flex;
      align-items: center;
      gap: 8px;
      min-height: 44px;
      margin-bottom: 12px;
    }
    .toggle input {
      width: 20px;
      height: 20px;
    }
    .leftover {
      font-size: 1.25rem;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
    }
    .views {
      display: grid;
      gap: 16px;
    }
    @media (min-width: 720px) {
      .views {
        grid-template-columns: 1fr 1fr;
        align-items: start;
      }
    }
    .views h3 {
      font-size: 0.9375rem;
      font-weight: 600;
      margin: 12px 0 4px;
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .toggle-group {
      display: inline-flex;
      border: 1px solid var(--divider-color);
      border-radius: 8px;
      overflow: hidden;
    }
    .toggle-group button {
      min-height: 44px;
      padding: 0 12px;
      font-size: 0.8125rem;
      border: none;
      border-radius: 0;
    }
    .toggle-group button[aria-pressed="true"] {
      background: color-mix(in srgb, var(--primary-color, #1f6f8b) 14%, transparent);
      color: var(--primary-color, #1f6f8b);
    }
    .meta {
      font-size: 0.8125rem;
      opacity: 0.75;
      margin: 4px 0;
    }
  `;

  @property({ attribute: false })
  ctx: ScreenContext | null = null;

  @state()
  private form: IncomeForm = emptyIncomeForm();

  @state()
  private editorOpen = false;

  @state()
  private confirmingDelete: Income | null = null;

  @state()
  private confirmingEnd = false;

  /** The income the End dialog is acting on. */
  private pendingEnd: Income | null = null;

  @state()
  private error: string | null = null;

  @state()
  private saving = false;

  @state()
  private saved = false;

  /** Budget view basis: yearly multiplies the monthly figures by 12. */
  @state()
  private budgetYearly = false;

  private unsubscribe: (() => void) | null = null;

  override connectedCallback(): void {
    super.connectedCallback();
  }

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

  override updated(): void {
    // The Repeats select: sync after the options exist (see forms.ts).
    syncSelect(this.shadowRoot, "income-frequency", this.form.frequency ?? "monthly");
  }

  private openEditor(income: Income | null): void {
    this.form =
      income === null
        ? emptyIncomeForm()
        : {
            id: income.id,
            revision: income.revision,
            name: income.name,
            amountText: String(income.amount / 100),
            amount: income.amount,
            oneOff: income.one_off,
            frequency: income.frequency,
            anchorDate: income.anchor_date,
            endDate: "",
          };
    this.error = null;
    this.saved = false;
    this.editorOpen = true;
    this.ctx?.openDialog("income-editor", () => {
      this.editorOpen = false;
    });
  }

  private closeEditor(): void {
    this.editorOpen = false;
    this.ctx?.dismissDialog("income-editor");
  }

  private async saveIncome(): Promise<void> {
    const ctx = this.ctx;
    if (ctx === null || this.saving) {
      return;
    }
    if (this.form.name.trim() === "") {
      this.error = "Give the income a name.";
      return;
    }
    if (this.form.amount === null || this.form.amount <= 0) {
      this.error = "Enter an amount greater than zero.";
      return;
    }
    this.saving = true;
    this.error = null;
    try {
      if (this.form.id === null) {
        await ctx.store.api.incomeCreate({
          name: this.form.name.trim(),
          amount: this.form.amount,
          one_off: this.form.oneOff,
          frequency: this.form.oneOff ? null : this.form.frequency,
          anchor_date: this.form.anchorDate,
        });
      } else {
        await ctx.store.api.incomeUpdate(this.form.id, this.form.revision, {
          name: this.form.name.trim(),
          amount: this.form.amount,
          one_off: this.form.oneOff,
          frequency: this.form.oneOff ? null : this.form.frequency,
          anchor_date: this.form.anchorDate,
        });
      }
      await ctx.store.refresh("incomes");
      this.closeEditor();
      this.saved = true;
    } catch (err) {
      this.error =
        err instanceof HomePotApiError && err.code === "conflict"
          ? "This income changed in another session. Reload and try again."
          : err instanceof Error
            ? err.message
            : "Saving failed.";
    } finally {
      this.saving = false;
    }
  }

  private async endIncome(income: Income): Promise<void> {
    const ctx = this.ctx;
    if (ctx === null) {
      return;
    }
    this.confirmingEnd = false;
    ctx.dismissDialog("income-end");
    try {
      await ctx.store.api.incomeEnd(income.id, todayIso());
      await ctx.store.refresh("incomes");
    } catch (err) {
      this.error = err instanceof Error ? err.message : "Ending the income failed.";
    }
  }

  private async deleteIncome(income: Income): Promise<void> {
    const ctx = this.ctx;
    if (ctx === null) {
      return;
    }
    this.confirmingDelete = null;
    ctx.dismissDialog("income-delete");
    try {
      await ctx.store.api.incomeDelete(income.id);
      await ctx.store.refresh("incomes");
    } catch (err) {
      this.error = err instanceof Error ? err.message : "Deleting failed.";
    }
  }

  /** Actual figures for the viewed month, from the entries. */
  private summary(): TemplateResult {
    const ctx = this.ctx;
    if (ctx === null) {
      return html``;
    }
    const store = ctx.store;
    const own = store.state.session?.member;
    if (own === undefined || own === null) {
      return html``;
    }
    const entries = store.state.entries.filter((entry) => !entry.skipped);
    const owed = entries.reduce((sum, entry) => sum + (entry.shares[own.id] ?? 0), 0);
    const paid = entries.reduce(
      (sum, entry) => sum + (entry.paid[own.id] !== undefined ? (entry.shares[own.id] ?? 0) : 0),
      0,
    );
    return html`
      <h2>This month</h2>
      <table>
        <tbody>
          <tr>
            <th scope="row">Your shares due</th>
            <td class="num">${formatMoney(owed)}</td>
          </tr>
          <tr>
            <th scope="row">Paid so far</th>
            <td class="num">${formatMoney(paid)}</td>
          </tr>
          <tr>
            <th scope="row">Still to pay</th>
            <td class="num">${formatMoney(owed - paid)}</td>
          </tr>
        </tbody>
      </table>
    `;
  }

  /**
   * The left-over figures from ``summary/me`` (plan §4): the Budget
   * view (averaged figures, Monthly/Yearly switch) and the This month
   * view (one-offs included), plus the Sankey of where the monthly
   * income goes. Own view only.
   */
  private leftOver(): TemplateResult {
    const me = this.ctx?.store.state.me;
    if (me === undefined || me === null) {
      return html``;
    }
    const factor = this.budgetYearly ? 12 : 1;
    const scaled = (pence: number): string => formatMoney(pence * factor);
    // A deduction row shows the minus only when there is something to
    // deduct — "−£0.00" would just be noise.
    const deduct = (pence: number): string => (pence === 0 ? formatMoney(0) : `−${scaled(pence)}`);
    const flows: SankeyFlow[] = [
      { label: "Recurring bills", value: me.recurring_bill_share, colour: FILLS.honey },
      { label: "Planned goals", value: me.planned_goals, colour: FILLS.plum },
      me.leftover_monthly >= 0
        ? { label: "Left over", value: me.leftover_monthly, colour: FILLS.teal }
        : { label: "Shortfall", value: -me.leftover_monthly, colour: FILLS.berry },
    ];
    return html`
      <h2>Left over</h2>
      <p class="meta">Your own figures only — nobody else can see these.</p>
      <div class="views">
        <section aria-label="Budget view">
          <h3>
            Budget
            <span class="toggle-group" role="group" aria-label="Budget basis">
              <button
                aria-pressed=${this.budgetYearly ? "false" : "true"}
                @click=${() => {
                  this.budgetYearly = false;
                }}
              >
                Monthly
              </button>
              <button
                aria-pressed=${this.budgetYearly ? "true" : "false"}
                @click=${() => {
                  this.budgetYearly = true;
                }}
              >
                Yearly
              </button>
            </span>
          </h3>
          <table>
            <tbody>
              <tr>
                <th scope="row">Income (recurring, averaged)</th>
                <td class="num">${scaled(me.income_monthly)}</td>
              </tr>
              <tr>
                <th scope="row">Recurring bills (your share)</th>
                <td class="num">${deduct(me.recurring_bill_share)}</td>
              </tr>
              <tr>
                <th scope="row">Planned goal contributions</th>
                <td class="num">${deduct(me.planned_goals)}</td>
              </tr>
              <tr>
                <th scope="row">Left over per ${this.budgetYearly ? "year" : "month"}</th>
                <td class="num leftover">${scaled(me.leftover_monthly)}</td>
              </tr>
            </tbody>
          </table>
        </section>
        <section aria-label="This month view">
          <h3>This month</h3>
          <table>
            <tbody>
              <tr>
                <th scope="row">Income (recurring)</th>
                <td class="num">${formatMoney(me.income_monthly)}</td>
              </tr>
              <tr>
                <th scope="row">One-off income</th>
                <td class="num">${formatMoney(me.one_off_income)}</td>
              </tr>
              <tr>
                <th scope="row">Recurring bills (your share)</th>
                <td class="num">${deduct(me.recurring_bill_share)}</td>
              </tr>
              <tr>
                <th scope="row">One-off bills (your share)</th>
                <td class="num">${deduct(me.one_off_bill_share)}</td>
              </tr>
              <tr>
                <th scope="row">Planned goal contributions</th>
                <td class="num">${deduct(me.planned_goals)}</td>
              </tr>
              <tr>
                <th scope="row">Left over this month</th>
                <td class="num leftover">${formatMoney(me.leftover_this_month)}</td>
              </tr>
            </tbody>
          </table>
        </section>
      </div>
      <hp-sankey .income=${me.income_monthly} .outflows=${flows}></hp-sankey>
      <p class="meta">
        Where the monthly income goes. The two tables above are this chart's text alternative.
      </p>
    `;
  }

  override render(): TemplateResult {
    const ctx = this.ctx;
    if (ctx === null) {
      return html`<p>Loading…</p>`;
    }
    const store = ctx.store;
    const { state } = store;
    const own = state.session?.member;
    if (state.session !== null && own === null) {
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
    const active = state.incomes.filter((i) => i.end_date === null);
    const ended = state.incomes.filter((i) => i.end_date !== null);
    return html`
      ${
        state.error !== null
          ? html`<p class="banner" role="alert">
              ${state.error} <button @click=${() => store.setError(null)}>Dismiss</button>
            </p>`
          : ""
      }
      ${this.saved ? html`<p class="banner success" role="status">Saved.</p>` : ""}
      ${this.summary()} ${this.leftOver()}

      <h2>Your income</h2>
      ${
        active.length === 0
          ? html`<div class="empty">
              <p>No income recorded yet.</p>
              <p>
                Adding income unlocks income-proportional bill splits (with your consent) and powers
                the left-over figure.
              </p>
              <p>
                <button class="primary" @click=${() => this.openEditor(null)}>Add income</button>
              </p>
            </div>`
          : html`<ul>
              ${active.map((income) => this.renderIncome(income))}
            </ul>`
      }
      <p>
        <button class="primary" @click=${() => this.openEditor(null)}>+ Add income</button>
      </p>

      ${
        ended.length === 0
          ? ""
          : html`<h2>Ended</h2>
              <ul>
                ${ended.map((income) => this.renderIncome(income))}
              </ul>`
      }

      <hp-dialog
        .open=${this.editorOpen}
        title=${this.form.id === null ? "Add income" : "Edit income"}
        confirm-label="Save"
        @dialog-confirm=${() => void this.saveIncome()}
        @dialog-close=${this.closeEditor}
      >
        <div class="field">
          <label for="income-name">Name</label>
          <input
            id="income-name"
            type="text"
            .value=${this.form.name}
            @input=${(event: Event) => {
              this.form = { ...this.form, name: (event.target as HTMLInputElement).value };
            }}
          />
        </div>
        <hp-money-input
          label="Amount"
          required
          .value=${this.form.amount}
          .frequency=${this.form.oneOff ? null : this.form.frequency}
          @money-change=${(event: CustomEvent<{ value: number | null }>) => {
            this.form = {
              ...this.form,
              amount: event.detail.value,
              amountText: event.detail.value === null ? "" : String(event.detail.value / 100),
            };
          }}
        ></hp-money-input>
        <div class="toggle">
          <input
            id="income-oneoff"
            type="checkbox"
            .checked=${this.form.oneOff}
            @change=${(event: Event) => {
              this.form = {
                ...this.form,
                oneOff: (event.target as HTMLInputElement).checked,
                // A one-off has no frequency; unchecking it starts
                // from monthly instead of leaving it null.
                frequency: this.form.frequency ?? "monthly",
              };
            }}
          />
          <label for="income-oneoff">One-off (a bonus, for example)</label>
        </div>
        ${
          this.form.oneOff
            ? ""
            : html`<div class="field">
                <label for="income-frequency">Repeats</label>
                <select
                  id="income-frequency"
                  @change=${(event: Event) => {
                    this.form = {
                      ...this.form,
                      frequency: (event.target as HTMLSelectElement).value as FrequencyName,
                    };
                  }}
                >
                  ${FREQUENCIES.map((f) => html`<option value=${f.name}>${f.label}</option>`)}
                </select>
              </div>`
        }
        <div class="field">
          <label for="income-anchor">Starts on</label>
          <input
            id="income-anchor"
            type="date"
            .value=${this.form.anchorDate}
            @change=${(event: Event) => {
              this.form = { ...this.form, anchorDate: (event.target as HTMLInputElement).value };
            }}
          />
        </div>
        ${
          this.form.id === null
            ? ""
            : html`<p>
                Changing the amount keeps history: the old figure stays on record until today, and a
                new record starts.
              </p>`
        }
      </hp-dialog>

      <hp-dialog
        .open=${this.confirmingEnd}
        title="End this income?"
        confirm-label="End it"
        @dialog-confirm=${() => {
          const income = this.pendingEnd;
          this.confirmingEnd = false;
          if (income !== null) {
            void this.endIncome(income);
          }
        }}
        @dialog-close=${() => {
          this.confirmingEnd = false;
          this.pendingEnd = null;
          ctx.dismissDialog("income-end");
        }}
      >
        <p>History is kept: past months keep the figure that was in force then.</p>
      </hp-dialog>

      <hp-dialog
        .open=${this.confirmingDelete !== null}
        title="Delete this income?"
        confirm-label="Delete"
        @dialog-confirm=${() => {
          const income = this.confirmingDelete;
          if (income !== null) {
            void this.deleteIncome(income);
          }
        }}
        @dialog-close=${() => {
          this.confirmingDelete = null;
          ctx.dismissDialog("income-delete");
        }}
      >
        <p>This removes the record entirely. Only do this for mistakes.</p>
      </hp-dialog>
    `;
  }

  private renderIncome(income: Income): TemplateResult {
    const frequency = income.one_off ? "one-off" : (income.frequency ?? "").replace(/_/g, " ");
    const ctx = this.ctx;
    return html`
      <li class="card">
        <div class="row">
          <span class="name">${income.name}</span>
          <span class="amount">${formatMoney(income.amount)}</span>
        </div>
        <div class="meta">
          ${frequency} · from ${income.anchor_date}
          ${income.end_date !== null ? ` · ended ${income.end_date}` : ""}
        </div>
        ${
          income.end_date === null && ctx !== null
            ? html`<div class="actions">
                <button @click=${() => this.openEditor(income)}>Edit</button>
                <button
                  @click=${() => {
                    this.pendingEnd = income;
                    this.confirmingEnd = true;
                    ctx.openDialog("income-end", () => {
                      this.confirmingEnd = false;
                      this.pendingEnd = null;
                    });
                  }}
                >
                  End
                </button>
                <button
                  class="danger"
                  @click=${() => {
                    this.confirmingDelete = income;
                    ctx.openDialog("income-delete", () => {
                      this.confirmingDelete = null;
                    });
                  }}
                >
                  Delete
                </button>
              </div>`
            : ""
        }
      </li>
    `;
  }
}

/** Re-exported for tests. */
export { emptyIncomeForm };

declare global {
  interface HTMLElementTagNameMap {
    "screen-my-money": ScreenMyMoney;
  }
}
