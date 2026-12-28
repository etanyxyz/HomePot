import { LitElement, css, html } from "lit";
import { customElement } from "lit/decorators.js";

/**
 * The HomePot sidebar panel.
 *
 * Phase 0 renders an empty placeholder; the full interface arrives in
 * phase 5 (plan §5). Styling uses Home Assistant theme variables so
 * light, dark and custom themes all work (plan §5).
 */
@customElement("homepot-panel")
export class HomePotPanel extends LitElement {
  static override styles = css`
    :host {
      display: block;
      padding: 16px;
      color: var(--primary-text-color);
      font-family: var(--mdc-typography-body1-font-family, inherit);
      font-variant-numeric: tabular-nums;
    }

    .card {
      max-width: 480px;
      margin: 48px auto;
      padding: 24px;
      border-radius: 12px;
      background: var(--card-background-color);
      border: 1px solid var(--divider-color, transparent);
    }

    h1 {
      margin: 0 0 8px;
      font-size: 1.5rem;
      font-weight: 500;
    }

    p {
      margin: 0;
      opacity: 0.8;
    }
  `;

  override render() {
    return html`
      <div class="card" role="status">
        <h1>HomePot</h1>
        <p>HomePot is set up. The interface arrives in a later phase.</p>
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "homepot-panel": HomePotPanel;
  }
}
