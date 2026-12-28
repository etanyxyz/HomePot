/**
 * The money input field (plan §5).
 *
 * ``inputmode="decimal"``, accepts ``1,234.56``, and shows the
 * converted monthly and yearly figures as the user types. Emits
 * ``money-change`` with the parsed pence (or null when unparseable).
 */

import { LitElement, css, html, type TemplateResult } from "lit";
import { customElement, property, state } from "lit/decorators.js";

import { conversionHint, formatPence, parseMoney } from "../money";
import type { FrequencyName } from "../types";

@customElement("hp-money-input")
export class HpMoneyInput extends LitElement {
  static override styles = css`
    :host {
      display: block;
    }
    label {
      display: block;
      font-size: 0.875rem;
      opacity: 0.75;
      margin-bottom: 4px;
    }
    input {
      box-sizing: border-box;
      width: 100%;
      min-height: 44px; /* touch target (plan §5) */
      padding: 8px 12px;
      font: inherit;
      font-variant-numeric: tabular-nums;
      color: var(--primary-text-color);
      background: var(--card-background-color);
      border: 1px solid var(--divider-color);
      border-radius: 8px;
    }
    input:focus-visible {
      outline: 2px solid var(--primary-color, #1f6f8b);
      outline-offset: 1px;
    }
    input[aria-invalid="true"] {
      border-color: var(--error-color, #b4436c);
    }
    .hint {
      margin-top: 4px;
      font-size: 0.8125rem;
      opacity: 0.7;
      min-height: 1.2em;
      font-variant-numeric: tabular-nums;
    }
    .error {
      color: var(--error-color, #b4436c);
      opacity: 1;
    }
  `;

  @property()
  label = "Amount";

  /** The amount in pence, or null when empty. */
  @property({ attribute: false })
  value: number | null = null;

  /** Frequency for the conversion hint; null hides it (one-off). */
  @property({ attribute: false })
  frequency: FrequencyName | null = null;

  @property({ type: Boolean, attribute: "required" })
  required = false;

  @state()
  private text = "";

  @state()
  private touched = false;

  override willUpdate(changed: Map<PropertyKey, unknown>): void {
    // Sync the text box when the value changes from outside (edit forms),
    // but never fight the user's own typing.
    if (changed.has("value") && !this.touched) {
      this.text = this.value === null ? "" : formatPence(this.value);
    }
  }

  private onInput(event: Event): void {
    this.touched = true;
    const input = event.target as HTMLInputElement;
    this.text = input.value;
    const parsed = parseMoney(this.text);
    this.value = parsed;
    this.dispatchEvent(
      new CustomEvent<{ value: number | null }>("money-change", {
        detail: { value: parsed },
        bubbles: false,
        composed: true,
      }),
    );
  }

  private invalid(): boolean {
    return this.touched && this.required && this.value === null;
  }

  override render(): TemplateResult {
    const id = `money-${this.label.toLowerCase().replace(/\W+/g, "-")}`;
    const hint = conversionHint(this.value, this.frequency);
    return html`
      <label for=${id}>${this.label}</label>
      <input
        id=${id}
        type="text"
        inputmode="decimal"
        autocomplete="off"
        .value=${this.text}
        @input=${this.onInput}
        aria-invalid=${this.invalid() ? "true" : "false"}
        aria-describedby=${`${id}-hint`}
      />
      <div
        id=${`${id}-hint`}
        class="hint ${this.invalid() ? "error" : ""}"
        role=${this.invalid() ? "alert" : "none"}
      >
        ${this.invalid() ? "Enter an amount, e.g. 1,234.56" : hint}
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "hp-money-input": HpMoneyInput;
  }
}
