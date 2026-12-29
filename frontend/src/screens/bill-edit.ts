/**
 * The bill editor screen (plan §5: add and edit; route
 * ``/homepot/bills/new`` and ``/homepot/bills/<id>``).
 *
 * Saving goes through the API with the bill's revision, so a stale
 * edit gets a ``conflict`` and the screen offers to reload instead of
 * silently clobbering the other session (plan journey 12). Delete is
 * refused by the server once any share was paid (plan §4); the error
 * is shown as-is.
 */

import { LitElement, css, html, type TemplateResult } from "lit";
import { customElement, property, state } from "lit/decorators.js";

import { HomePotApiError } from "../api";
import type { ScreenContext } from "../context";
// Side-effect imports: the elements are used by tag name in the template.
import "../components/dialog";
import "../components/money-input";
import "../components/split-editor";
import { todayIso } from "../dates";
import { syncSelect } from "../forms";
import { buildPath } from "../router";
import { FREQUENCIES, type Bill, type FrequencyName, type Split } from "../types";

interface FormState {
  name: string;
  category: string;
  amountText: string;
  amount: number | null;
  oneOff: boolean;
  frequency: FrequencyName | null;
  anchorDate: string;
  endDate: string;
  notes: string;
  split: Split;
}

function emptyForm(): FormState {
  return {
    name: "",
    category: "",
    amountText: "",
    amount: null,
    oneOff: false,
    frequency: "monthly",
    anchorDate: todayIso(),
    endDate: "",
    notes: "",
    split: { method: "equal", participants: [], values: [] },
  };
}

function formFromBill(bill: Bill): FormState {
  return {
    name: bill.name,
    category: bill.category,
    amountText: String(bill.amount / 100),
    amount: bill.amount,
    oneOff: bill.one_off,
    frequency: bill.frequency,
    anchorDate: bill.anchor_date,
    endDate: bill.end_date ?? "",
    notes: bill.notes,
    split: {
      ...bill.split,
      participants: [...bill.split.participants],
      values: [...bill.split.values],
    },
  };
}

@customElement("screen-bill-edit")
export class ScreenBillEdit extends LitElement {
  static override styles = css`
    :host {
      display: block;
      max-width: 640px;
    }
    form {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .field {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .field label {
      font-size: 0.875rem;
      opacity: 0.75;
    }
    .field input[type="text"],
    .field input[type="date"],
    .field select,
    .field textarea {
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
    .field textarea {
      min-height: 88px;
      resize: vertical;
    }
    .field input:focus-visible,
    .field select:focus-visible,
    .field textarea:focus-visible {
      outline: 2px solid var(--primary-color, #1f6f8b);
      outline-offset: 1px;
    }
    .inline {
      display: flex;
      gap: 16px;
      flex-wrap: wrap;
    }
    .inline > .field {
      flex: 1 1 200px;
    }
    .toggle {
      display: flex;
      align-items: center;
      gap: 8px;
      min-height: 44px;
    }
    .toggle input {
      width: 20px;
      height: 20px;
    }
    .actions {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }
    button {
      min-height: 44px;
      padding: 0 20px;
      font: inherit;
      border-radius: 8px;
      border: 1px solid var(--divider-color);
      background: transparent;
      color: var(--primary-text-color);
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
    .banner {
      margin: 0;
      padding: 10px 12px;
      border-radius: 8px;
      font-size: 0.875rem;
    }
    .banner.error {
      background: color-mix(in srgb, var(--error-color, #b4436c) 15%, transparent);
      border: 1px solid var(--error-color, #b4436c);
    }
    .banner.info {
      background: color-mix(in srgb, var(--primary-color, #1f6f8b) 12%, transparent);
      border: 1px solid var(--divider-color);
    }
    .banner.success {
      background: color-mix(in srgb, var(--success-color, #2a9d8f) 15%, transparent);
      border: 1px solid var(--success-color, #2a9d8f);
    }
  `;

  @property({ attribute: false })
  ctx: ScreenContext | null = null;

  /** Bill id from the route; null means "new bill". */
  @property({ attribute: false })
  billId: string | null = null;

  @state()
  private form: FormState = emptyForm();

  @state()
  private loaded = false;

  @state()
  private saving = false;

  @state()
  private error: string | null = null;

  @state()
  private saved = false;

  @state()
  private splitValid = false;

  @state()
  private splitProblem: string | null = null;

  @state()
  private confirmingDelete = false;

  @state()
  private confirmingEnd = false;

  private revision = 0;
  private unsubscribe: (() => void) | null = null;

  override connectedCallback(): void {
    super.connectedCallback();
    if (this.ctx !== null) {
      this.unsubscribe = this.ctx.store.subscribe(() => this.onStoreChange());
    }
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.unsubscribe?.();
    this.unsubscribe = null;
  }

  override willUpdate(changed: Map<PropertyKey, unknown>): void {
    if (changed.has("ctx") && this.ctx !== null && this.unsubscribe === null) {
      this.unsubscribe = this.ctx.store.subscribe(() => this.onStoreChange());
    }
    if ((changed.has("ctx") || changed.has("billId")) && !this.loaded) {
      this.loadForm();
    }
  }

  override updated(): void {
    // The Repeats select: sync after the options exist (see forms.ts).
    syncSelect(this.shadowRoot, "bill-frequency", this.form.frequency ?? "monthly");
  }

  private onStoreChange(): void {
    if (!this.loaded) {
      this.loadForm();
    }
  }

  private loadForm(): void {
    const store = this.ctx?.store;
    if (store === undefined) {
      return;
    }
    if (this.billId === null) {
      this.form = emptyForm();
      this.revision = 0;
      this.loaded = true;
      // Seed participants with the caller so a new bill is one tap away.
      const own = store.state.session?.member;
      if (own !== undefined && own !== null && this.form.split.participants.length === 0) {
        this.form = {
          ...this.form,
          split: { ...this.form.split, participants: [own.id] },
        };
      }
      return;
    }
    const bill = store.state.bills.find((b) => b.id === this.billId);
    if (bill === undefined) {
      // Not loaded yet (or gone): wait for the store, then retry once.
      if (!store.state.loading) {
        this.error = "This bill no longer exists.";
        this.loaded = true;
      }
      return;
    }
    this.form = formFromBill(bill);
    this.revision = bill.revision;
    this.loaded = true;
  }

  private onSplitChange(
    event: CustomEvent<{ split: Split; valid: boolean; problem: string | null }>,
  ): void {
    // Adopt the editor's split into the form: the parent binding
    // ``.value=${this.form.split}`` must always hand back the newest
    // object, or a parent re-render would reset the editor to a stale
    // participant list mid-edit.
    this.form = { ...this.form, split: event.detail.split };
    this.saved = false;
    this.splitValid = event.detail.valid;
    this.splitProblem = event.detail.problem;
  }

  /** Update a form field and clear the "Saved." confirmation. */
  private edit(patch: Partial<FormState>): void {
    this.form = { ...this.form, ...patch };
    this.saved = false;
  }

  private async save(): Promise<void> {
    const ctx = this.ctx;
    const store = ctx?.store;
    if (ctx === null || store === undefined || this.saving) {
      return;
    }
    if (this.form.name.trim() === "") {
      this.error = "Give the bill a name.";
      return;
    }
    if (this.form.amount === null || this.form.amount <= 0) {
      this.error = "Enter an amount greater than zero.";
      return;
    }
    if (!this.splitValid) {
      this.error = this.splitProblem ?? "The split is not complete.";
      return;
    }
    this.saving = true;
    this.error = null;
    const payload = {
      name: this.form.name.trim(),
      category: this.form.category.trim(),
      amount: this.form.amount,
      one_off: this.form.oneOff,
      frequency: this.form.oneOff ? null : this.form.frequency,
      anchor_date: this.form.anchorDate,
      split: this.form.split,
      notes: this.form.notes,
    };
    try {
      if (this.billId === null) {
        const result = await store.api.billCreate(payload);
        // Replace rather than push: Back must return to the bills list,
        // not to the empty "new bill" form.
        window.history.replaceState(null, "", buildPath("bill-edit", result.bill.id));
        window.dispatchEvent(new CustomEvent("location-changed"));
        this.billId = result.bill.id;
        this.revision = result.bill.revision;
      } else {
        const result = await store.api.billUpdate(this.billId, this.revision, payload);
        this.revision = result.bill.revision;
        this.form = formFromBill(result.bill);
      }
      await store.refresh("bills");
      this.saved = true;
    } catch (err) {
      this.handleError(err);
    } finally {
      this.saving = false;
    }
  }

  private handleError(err: unknown): void {
    if (err instanceof HomePotApiError && err.code === "conflict") {
      this.error =
        "This bill changed in another session. Reload to see the latest, then re-apply your edit.";
      void this.ctx?.store.refresh("bills");
      return;
    }
    this.error = err instanceof Error ? err.message : "Saving failed.";
  }

  private async endBill(): Promise<void> {
    const ctx = this.ctx;
    if (ctx === null || this.billId === null || this.form.endDate === "") {
      return;
    }
    this.confirmingEnd = false;
    try {
      await ctx.store.api.billEnd(this.billId, this.form.endDate);
      await ctx.store.refresh("bills");
      this.loadForm();
    } catch (err) {
      this.error = err instanceof Error ? err.message : "Ending the bill failed.";
    }
  }

  private async deleteBill(): Promise<void> {
    const ctx = this.ctx;
    if (ctx === null || this.billId === null) {
      return;
    }
    this.confirmingDelete = false;
    try {
      await ctx.store.api.billDelete(this.billId);
      ctx.navigate(buildPath("bills"));
    } catch (err) {
      this.error =
        err instanceof HomePotApiError
          ? err.message
          : "Deleting failed. A bill with a paid share cannot be deleted.";
    }
  }

  override render(): TemplateResult {
    const ctx = this.ctx;
    if (ctx === null) {
      return html`<p>Loading…</p>`;
    }
    if (!this.loaded) {
      return html`<p role="status">Loading…</p>`;
    }
    const store = ctx.store;
    const activeMembers = store.state.roster.filter((m) => m.active);
    const canSave = this.form.name.trim() !== "" && this.splitValid && !this.saving;
    return html`
      <form
        @submit=${(event: Event) => {
          event.preventDefault();
          void this.save();
        }}
      >
        ${this.error !== null ? html`<p class="banner error" role="alert">${this.error}</p>` : ""}
        ${this.saved ? html`<p class="banner success" role="status">Saved.</p>` : ""}

        <div class="field">
          <label for="bill-name">Name</label>
          <input
            id="bill-name"
            type="text"
            .value=${this.form.name}
            @input=${(event: Event) => {
              this.edit({ name: (event.target as HTMLInputElement).value });
            }}
          />
        </div>

        <div class="inline">
          <div class="field">
            <label for="bill-category">Category</label>
            <input
              id="bill-category"
              type="text"
              list="homepot-categories"
              .value=${this.form.category}
              @input=${(event: Event) => {
                this.edit({ category: (event.target as HTMLInputElement).value });
              }}
            />
            <datalist id="homepot-categories">
              ${[...new Set(store.state.bills.map((b) => b.category).filter((c) => c !== ""))].map(
                (category) => html`<option value=${category}></option>`,
              )}
            </datalist>
          </div>
          <div class="field">
            <hp-money-input
              label="Amount"
              required
              .value=${this.form.amount}
              .frequency=${this.form.oneOff ? null : this.form.frequency}
              @money-change=${(event: CustomEvent<{ value: number | null }>) => {
                this.edit({
                  amount: event.detail.value,
                  amountText: event.detail.value === null ? "" : String(event.detail.value / 100),
                });
              }}
            ></hp-money-input>
          </div>
        </div>

        <div class="inline">
          <div class="toggle">
            <input
              id="bill-oneoff"
              type="checkbox"
              .checked=${this.form.oneOff}
              @change=${(event: Event) => {
                this.edit({
                  oneOff: (event.target as HTMLInputElement).checked,
                  // A one-off has no frequency; unchecking it starts
                  // from monthly instead of leaving it null.
                  frequency: this.form.frequency ?? "monthly",
                });
              }}
            />
            <label for="bill-oneoff">One-off (no repeats)</label>
          </div>
          ${
            this.form.oneOff
              ? ""
              : html`<div class="field">
                  <label for="bill-frequency">Repeats</label>
                  <select
                    id="bill-frequency"
                    @change=${(event: Event) => {
                      this.edit({
                        frequency: (event.target as HTMLSelectElement).value as FrequencyName,
                      });
                    }}
                  >
                    ${FREQUENCIES.map((f) => html`<option value=${f.name}>${f.label}</option>`)}
                  </select>
                </div>`
          }
          <div class="field">
            <label for="bill-anchor">First due</label>
            <input
              id="bill-anchor"
              type="date"
              .value=${this.form.anchorDate}
              @change=${(event: Event) => {
                this.edit({ anchorDate: (event.target as HTMLInputElement).value });
              }}
            />
          </div>
        </div>

        <hp-split-editor
          .members=${activeMembers}
          .amount=${this.form.amount ?? 0}
          .value=${this.form.split}
          .previewIncome=${(amount: number, split: Split) =>
            store.api.previewSplit(amount, split).then((r) => r.shares)}
          @split-change=${this.onSplitChange}
        ></hp-split-editor>

        <div class="field">
          <label for="bill-notes">Notes</label>
          <textarea
            id="bill-notes"
            .value=${this.form.notes}
            @input=${(event: Event) => {
              this.edit({ notes: (event.target as HTMLTextAreaElement).value });
            }}
          ></textarea>
        </div>

        <div class="actions">
          <button type="submit" class="primary" ?disabled=${!canSave}>
            ${this.saving ? "Saving…" : "Save"}
          </button>
          <button type="button" @click=${() => ctx.navigate(buildPath("bills"))}>Cancel</button>
        </div>

        ${
          this.billId !== null
            ? html`<div class="field">
                  <label for="bill-end">End this bill on (optional)</label>
                  <div class="inline">
                    <input
                      id="bill-end"
                      type="date"
                      .value=${this.form.endDate}
                      @change=${(event: Event) => {
                        this.edit({ endDate: (event.target as HTMLInputElement).value });
                      }}
                    />
                    <button
                      type="button"
                      ?disabled=${this.form.endDate === ""}
                      @click=${() => {
                        this.confirmingEnd = true;
                        ctx.openDialog("bill-end", () => {
                          this.confirmingEnd = false;
                        });
                      }}
                    >
                      End bill
                    </button>
                  </div>
                </div>
                <div class="actions">
                  <button
                    type="button"
                    class="danger"
                    @click=${() => {
                      this.confirmingDelete = true;
                      ctx.openDialog("bill-delete", () => {
                        this.confirmingDelete = false;
                      });
                    }}
                  >
                    Delete bill
                  </button>
                </div>`
            : ""
        }
      </form>

      <hp-dialog
        .open=${this.confirmingEnd}
        title="End this bill?"
        confirm-label="End bill"
        @dialog-confirm=${() => {
          this.confirmingEnd = false;
          ctx.dismissDialog("bill-end");
          void this.endBill();
        }}
        @dialog-close=${() => {
          this.confirmingEnd = false;
          ctx.dismissDialog("bill-end");
        }}
      >
        <p>
          The bill stops after
          <strong>${this.form.endDate || "the chosen date"}</strong>. Past entries and paid shares
          stay as history.
        </p>
      </hp-dialog>

      <hp-dialog
        .open=${this.confirmingDelete}
        title="Delete this bill?"
        confirm-label="Delete"
        @dialog-confirm=${() => {
          this.confirmingDelete = false;
          ctx.dismissDialog("bill-delete");
          void this.deleteBill();
        }}
        @dialog-close=${() => {
          this.confirmingDelete = false;
          ctx.dismissDialog("bill-delete");
        }}
      >
        <p>
          This removes the bill and its unpaid entries. A bill with any paid share cannot be deleted
          — end it instead.
        </p>
      </hp-dialog>
    `;
  }
}

/** Re-exported so tests can build form states without the DOM. */
export { emptyForm, formFromBill };

declare global {
  interface HTMLElementTagNameMap {
    "screen-bill-edit": ScreenBillEdit;
  }
}
