/**
 * The split editor (plan §5).
 *
 * Shows each person's share live and blocks Save until the totals
 * match: percentages must total 100%, custom amounts must total the
 * bill. Equal and percent/amount shares are computed locally with the
 * same largest-remainder maths as the backend; the income method asks
 * the API to preview, because other members' income is private.
 */

import { LitElement, css, html, type TemplateResult } from "lit";
import { customElement, property, state } from "lit/decorators.js";

import { formatMoney } from "../money";
import { PERCENT_TOTAL, computeShares, validateSplit } from "../splits";
import type { RosterMember, Split, SplitMethod } from "../types";

const METHODS: { value: SplitMethod; label: string }[] = [
  { value: "equal", label: "Equally" },
  { value: "income", label: "By income" },
  { value: "percent", label: "By percentage" },
  { value: "amount", label: "By amount" },
];

@customElement("hp-split-editor")
export class HpSplitEditor extends LitElement {
  static override styles = css`
    :host {
      display: block;
    }
    fieldset {
      border: 1px solid var(--divider-color);
      border-radius: 8px;
      margin: 0 0 12px;
      padding: 8px 12px 12px;
    }
    legend {
      font-size: 0.875rem;
      padding: 0 4px;
      opacity: 0.75;
    }
    select {
      min-height: 44px;
      font: inherit;
      color: var(--primary-text-color);
      background: var(--card-background-color);
      border: 1px solid var(--divider-color);
      border-radius: 8px;
      padding: 0 8px;
      width: 100%;
      box-sizing: border-box;
    }
    .person {
      display: flex;
      align-items: center;
      gap: 8px;
      min-height: 44px;
      flex-wrap: wrap;
    }
    .person label {
      display: flex;
      align-items: center;
      gap: 8px;
      flex: 1;
      min-width: 0;
    }
    .swatch {
      width: 12px;
      height: 12px;
      border-radius: 50%;
      flex: none;
    }
    .share {
      font-variant-numeric: tabular-nums;
      opacity: 0.8;
      min-width: 7ch;
      text-align: right;
    }
    input[type="checkbox"] {
      width: 20px;
      height: 20px;
    }
    input[type="number"] {
      min-height: 44px;
      width: 9ch;
      font: inherit;
      font-variant-numeric: tabular-nums;
      color: var(--primary-text-color);
      background: var(--card-background-color);
      border: 1px solid var(--divider-color);
      border-radius: 8px;
      padding: 0 8px;
      box-sizing: border-box;
    }
    .totals {
      margin: 8px 0 0;
      font-size: 0.875rem;
      font-variant-numeric: tabular-nums;
    }
    .bad {
      color: var(--error-color, #b4436c);
    }
    .good {
      color: var(--success-color, #2a9d8f);
    }
    .note {
      font-size: 0.8125rem;
      opacity: 0.7;
      margin: 8px 0 0;
    }
  `;

  /** Active members available as participants. */
  @property({ attribute: false })
  members: RosterMember[] = [];

  /** The bill total in pence; amount splits must match it. */
  @property({ type: Number })
  amount = 0;

  /** The split being edited. */
  @property({ attribute: false })
  value: Split = { method: "equal", participants: [], values: [] };

  /**
   * Income-method preview hook, injected so tests stay offline; in the
   * panel it calls ``bills/preview_split``.
   */
  @property({ attribute: false })
  previewIncome: ((amount: number, split: Split) => Promise<Record<string, number>>) | null = null;

  @state()
  private incomeShares: Record<string, number> | null = null;

  @state()
  private incomePreviewError: string | null = null;

  private previewTimer: ReturnType<typeof setTimeout> | null = null;

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    if (this.previewTimer !== null) {
      clearTimeout(this.previewTimer);
    }
  }

  override firstUpdated(): void {
    // Tell the parent the initial validity: opening an existing bill
    // must not leave Save disabled until the split is touched.
    this.emitChange();
  }

  override willUpdate(changed: Map<PropertyKey, unknown>): void {
    if (
      (changed.has("value") || changed.has("amount") || changed.has("previewIncome")) &&
      this.value.method === "income"
    ) {
      this.scheduleIncomePreview();
    }
  }

  private scheduleIncomePreview(): void {
    if (this.previewTimer !== null) {
      clearTimeout(this.previewTimer);
    }
    if (this.previewIncome === null || this.value.participants.length === 0) {
      this.incomeShares = null;
      return;
    }
    this.previewTimer = setTimeout(() => {
      const preview = this.previewIncome;
      const split = this.value;
      if (preview === null) {
        return;
      }
      preview(this.amount, split)
        .then((shares) => {
          this.incomeShares = shares;
          this.incomePreviewError = null;
        })
        .catch((err: unknown) => {
          this.incomeShares = null;
          this.incomePreviewError = err instanceof Error ? err.message : "Preview failed.";
        });
    }, 250);
  }

  private toggleParticipant(memberId: string, on: boolean): void {
    const participants = on
      ? [...this.value.participants, memberId]
      : this.value.participants.filter((id) => id !== memberId);
    const values = on
      ? [...this.value.values]
      : this.value.participants
          .map((id, index) => ({ id, index }))
          .filter(({ id }) => id !== memberId)
          .map(({ index }) => this.value.values[index] ?? 0);
    this.setValue({ ...this.value, participants, values });
  }

  private setValue(split: Split): void {
    this.value = split;
    this.emitChange();
  }

  private emitChange(): void {
    const problem = this.problem();
    this.dispatchEvent(
      new CustomEvent<{ split: Split; valid: boolean; problem: string | null }>("split-change", {
        detail: { split: this.value, valid: problem === null, problem },
        bubbles: false,
        composed: true,
      }),
    );
  }

  /** The blocking problem, or null when the split is complete. */
  problem(): string | null {
    if (this.value.method === "income") {
      return this.value.participants.length === 0 ? "Choose at least one person." : null;
    }
    return validateSplit(
      this.value.method,
      this.value.participants,
      this.value.values,
      this.amount,
    );
  }

  /** Live shares for display; null when not computable locally. */
  private shares(): Record<string, number> | null {
    if (
      this.problem() !== null &&
      this.value.method !== "percent" &&
      this.value.method !== "amount"
    ) {
      return null;
    }
    try {
      if (this.value.method === "income") {
        return this.incomeShares;
      }
      // equal ignores values; percent reads basis points; amount reads
      // pence — all three live in ``value.values``.
      return computeShares(
        this.value.method,
        this.amount,
        this.value.participants,
        this.value.values,
        {},
      );
    } catch {
      return null;
    }
  }

  private onMethod(event: Event): void {
    const method = (event.target as HTMLSelectElement).value as SplitMethod;
    const values =
      method === "percent"
        ? this.value.participants.map(() =>
            this.value.participants.length > 0
              ? Math.floor(PERCENT_TOTAL / this.value.participants.length)
              : 0,
          )
        : method === "amount"
          ? this.value.participants.map(() => 0)
          : [];
    this.setValue({ method, participants: this.value.participants, values });
  }

  private onValueChange(index: number, raw: string): void {
    const values = [...this.value.values];
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) {
      values[index] = 0;
    } else if (this.value.method === "percent") {
      // Typed in percent, stored as basis points.
      values[index] = Math.round(parsed * 100);
    } else {
      // Typed in pounds, stored as pence.
      values[index] = Math.round(parsed * 100);
    }
    this.setValue({ ...this.value, values });
  }

  private weightInput(person: RosterMember, index: number): TemplateResult {
    // Stored in basis points (percent) or pence (amount); both are
    // typed and shown in major units, so divide by 100 either way.
    const raw = String((this.value.values[index] ?? 0) / 100);
    const step = this.value.method === "percent" ? "0.5" : "0.01";
    return html`
      <input
        type="number"
        inputmode="decimal"
        step=${step}
        min="0"
        .value=${raw}
        aria-label=${`${person.display_name} ${this.value.method === "percent" ? "percentage" : "amount"}`}
        @input=${(event: Event) => this.onValueChange(index, (event.target as HTMLInputElement).value)}
      />
      ${this.value.method === "percent" ? "%" : ""}
    `;
  }

  override render(): TemplateResult {
    const shares = this.shares();
    const problem = this.problem();
    const totals =
      this.value.method === "percent"
        ? this.value.values.reduce((a, b) => a + b, 0) / 100
        : this.value.method === "amount"
          ? this.value.values.reduce((a, b) => a + b, 0) / 100
          : null;
    return html`
      <fieldset>
        <legend>Split</legend>
        <select aria-label="Split method" @change=${this.onMethod}>
          ${METHODS.map(
            (method) => html`
              <option value=${method.value} ?selected=${this.value.method === method.value}>
                ${method.label}
              </option>
            `,
          )}
        </select>

        ${
          this.members.length === 0
            ? html`<p class="note">No active members yet.</p>`
            : this.members.map((member) => {
                const participantIndex = this.value.participants.indexOf(member.id);
                const on = participantIndex !== -1;
                return html`
                  <div class="person">
                    <label>
                      <input
                        type="checkbox"
                        .checked=${on}
                        @change=${(event: Event) =>
                          this.toggleParticipant(
                            member.id,
                            (event.target as HTMLInputElement).checked,
                          )}
                        aria-label=${`Include ${member.display_name}`}
                      />
                      <span
                        class="swatch"
                        style="background:${member.colour}"
                        aria-hidden="true"
                      ></span>
                      <span>${member.display_name}</span>
                    </label>
                    ${
                      on && (this.value.method === "percent" || this.value.method === "amount")
                        ? this.weightInput(member, participantIndex)
                        : ""
                    }
                    ${
                      on && shares
                        ? html`<span class="share">${formatMoney(shares[member.id] ?? 0)}</span>`
                        : ""
                    }
                  </div>
                `;
              })
        }
        ${
          totals !== null
            ? html`<p class="totals ${problem === null ? "good" : "bad"}" role="status">
                ${this.value.method === "percent" ? "Total" : "Sum"}:
                ${totals.toFixed(2)}${this.value.method === "percent" ? "%" : ""}
                ${this.value.method === "amount" ? ` of ${formatMoney(this.amount)}` : ""}
                ${problem === null ? " ✓" : ""}
              </p>`
            : ""
        }
        ${problem !== null ? html`<p class="totals bad" role="alert">${problem}</p>` : ""}
        ${
          this.value.method === "income"
            ? html`<p class="note">
                Shares follow each person's income; everyone included must have income sharing on.
                Others in a proportional split can work out your income from your share.
              </p>`
            : ""
        }
        ${
          this.incomePreviewError !== null
            ? html`<p class="totals bad" role="alert">${this.incomePreviewError}</p>`
            : ""
        }
      </fieldset>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "hp-split-editor": HpSplitEditor;
  }
}
