/**
 * Placeholder screen for phases that have not landed yet: the Overview
 * pot arrives in phase 7 (plan §8). Goals landed in phase 6 and have
 * their own screen; the shell and routing are complete, so every route
 * stays reachable in the meantime.
 */

import { LitElement, css, html, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

@customElement("screen-placeholder")
export class ScreenPlaceholder extends LitElement {
  static override styles = css`
    :host {
      display: block;
      max-width: 560px;
      margin: 48px auto;
      padding: 24px;
      border-radius: 12px;
      background: var(--card-background-color);
      border: 1px solid var(--divider-color);
      text-align: center;
    }
    h2 {
      margin: 0 0 8px;
      font-size: 1.25rem;
      font-weight: 500;
    }
    p {
      margin: 0;
      opacity: 0.8;
    }
  `;

  override render(): TemplateResult {
    return html`
      <h2>Overview</h2>
      <p>The overview pot arrives in phase 7. Bills, Goals and My money are ready now.</p>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "screen-placeholder": ScreenPlaceholder;
  }
}
