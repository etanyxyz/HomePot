/**
 * A modal dialog (plan §5).
 *
 * Focus is trapped inside while open, Escape and the backdrop close
 * it, and focus returns to the element that opened it. The panel's
 * history interplay (Back closes the dialog first) lives in the panel;
 * this component only owns the modal behaviour.
 */

import { LitElement, css, html, type TemplateResult } from "lit";
import { customElement, property } from "lit/decorators.js";

@customElement("hp-dialog")
export class HpDialog extends LitElement {
  static override styles = css`
    :host {
      position: fixed;
      inset: 0;
      z-index: 1000;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 16px;
      box-sizing: border-box;
    }
    /* A closed dialog must not cover the page: the host is fixed and
       full-screen, so hide it entirely unless open. */
    :host(:not([open])) {
      display: none;
    }
    .backdrop {
      position: absolute;
      inset: 0;
      background: rgba(0, 0, 0, 0.45);
    }
    .paper {
      position: relative;
      max-width: 560px;
      width: 100%;
      max-height: calc(100dvh - 64px);
      overflow-y: auto;
      box-sizing: border-box;
      background: var(--card-background-color);
      color: var(--primary-text-color);
      border-radius: 12px;
      padding: 20px;
      box-shadow: 0 8px 32px rgba(0, 0, 0, 0.35);
    }
    h2 {
      margin: 0 0 12px;
      font-size: 1.25rem;
      font-weight: 500;
    }
    ::slotted(*) {
      display: block;
    }
    .actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      margin-top: 16px;
      /* Keep the buttons reachable above the on-screen keyboard. */
      position: sticky;
      bottom: 0;
      background: var(--card-background-color);
      padding: 8px 0 0;
    }
    button {
      min-height: 44px;
      min-width: 44px;
      padding: 0 16px;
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
      color: var(--text-primary-color, #ffffff);
    }
    button:focus-visible {
      outline: 2px solid var(--primary-color, #1f6f8b);
      outline-offset: 2px;
    }
  `;

  @property()
  override title = "";

  /** Text for the primary action; hidden when empty. */
  @property({ attribute: "confirm-label" })
  confirmLabel = "";

  @property({ type: Boolean, reflect: true })
  open = false;

  private previouslyFocused: HTMLElement | null = null;

  override willUpdate(changed: Map<PropertyKey, unknown>): void {
    if (changed.has("open")) {
      if (this.open) {
        this.previouslyFocused =
          this.getRootNode() instanceof Document ? (document.activeElement as HTMLElement) : null;
      } else if (this.previouslyFocused !== null) {
        this.previouslyFocused.focus();
        this.previouslyFocused = null;
      }
    }
  }

  override firstUpdated(): void {
    if (this.open) {
      this.focusFirst();
    }
  }

  private focusFirst(): void {
    const focusables = this.focusable();
    (focusables[0] ?? this).focus?.();
  }

  private focusable(): HTMLElement[] {
    return [
      ...this.querySelectorAll<HTMLElement>(
        "button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])",
      ),
    ].filter((el) => !el.hasAttribute("disabled"));
  }

  /** Escape closes; Tab cycles inside the dialog. */
  private onKeydown(event: KeyboardEvent): void {
    if (event.key === "Escape") {
      event.stopPropagation();
      this.requestClose();
      return;
    }
    if (event.key !== "Tab") {
      return;
    }
    const focusables = this.focusable();
    if (focusables.length === 0) {
      return;
    }
    const first = focusables[0] as HTMLElement;
    const last = focusables[focusables.length - 1] as HTMLElement;
    // Slotted content lives in the light DOM, so document.activeElement
    // is the focused button; contains() tells us whether it is ours.
    const active = document.activeElement as HTMLElement | null;
    const inDialog = active !== null && this.contains(active);
    if (event.shiftKey && (active === first || !inDialog)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (active === last || !inDialog)) {
      event.preventDefault();
      first.focus();
    }
  }

  private requestClose(): void {
    this.dispatchEvent(new CustomEvent("dialog-close", { bubbles: true, composed: true }));
  }

  private requestConfirm(): void {
    this.dispatchEvent(new CustomEvent("dialog-confirm", { bubbles: true, composed: true }));
  }

  private onBackdrop(): void {
    this.requestClose();
  }

  override render(): TemplateResult {
    if (!this.open) {
      return html``;
    }
    return html`
      <div class="backdrop" @click=${this.onBackdrop} aria-hidden="true"></div>
      <div
        class="paper"
        role="dialog"
        aria-modal="true"
        aria-label=${this.title}
        tabindex="-1"
        @keydown=${this.onKeydown}
      >
        <h2>${this.title}</h2>
        <slot></slot>
        ${
          this.confirmLabel === ""
            ? ""
            : html`<div class="actions">
                <button @click=${this.requestClose}>Cancel</button>
                <button class="primary" @click=${this.requestConfirm}>${this.confirmLabel}</button>
              </div>`
        }
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "hp-dialog": HpDialog;
  }
}
