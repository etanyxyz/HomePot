/**
 * Placeholder screens for phases that have not landed yet: the
 * Overview pot arrives in phase 7, Goals in phase 6 (plan §8). The
 * shell and routing are complete in phase 5; these screens keep every
 * route reachable in the meantime.
 */

import { LitElement, css, html, type TemplateResult } from "lit";
import { customElement, property } from "lit/decorators.js";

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

  @property()
  screen: "overview" | "goals" = "overview";

  override render(): TemplateResult {
    const title = this.screen === "goals" ? "Goals" : "Overview";
    const when = this.screen === "goals" ? "phase 6" : "phase 7";
    return html`
      <h2>${title}</h2>
      <p>This screen arrives in ${when}. Bills and My money are ready now.</p>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "screen-placeholder": ScreenPlaceholder;
  }
}
