/**
 * The HomePot sidebar panel: app shell, routing and screens
 * (plan §5, phase 5).
 *
 * Home Assistant sets ``hass``, ``narrow``, ``route`` and ``panel`` on
 * this element. Routing follows the plan: real paths under ``/homepot``
 * via ``history.pushState`` and the ``location-changed`` event; browser
 * and Android back resync the route, closing an open dialog first.
 * ``hass`` is reassigned on every state change, so it is never a
 * refetch trigger — the store refetches on navigation and on
 * subscription messages only.
 */

import { LitElement, css, html, type TemplateResult } from "lit";
import { customElement, property, state } from "lit/decorators.js";

// First: make element registration idempotent for a second evaluation
// of this bundle in the same document (see define-guard.ts).
import "./define-guard";
import type { PanelHass } from "./api";
import type { ScreenContext } from "./context";
import { buildPath, parseRoute, parentPath, type RouteInfo, type Screen } from "./router";
import { HomePotStore } from "./store";
// Side-effect imports register the screen elements.
import "./screens/bills";
import "./screens/bill-edit";
import "./screens/calendar";
import "./screens/goals";
import "./screens/my-money";
import "./screens/overview";
import "./screens/settings";

/** Screen titles for the header. */
const TITLES: Record<Screen, string> = {
  overview: "HomePot",
  bills: "Bills",
  "bill-edit": "Bill",
  calendar: "Calendar",
  money: "My money",
  settings: "Settings",
  goals: "Goals",
  "not-found": "HomePot",
};

/** Bottom-bar screens on narrow layouts (plan §5 + the Calendar tab). */
const BOTTOM_SCREENS: { screen: Screen; label: string; icon: string }[] = [
  { screen: "overview", label: "Overview", icon: "⌂" },
  { screen: "bills", label: "Bills", icon: "▤" },
  { screen: "calendar", label: "Calendar", icon: "▦" },
  { screen: "goals", label: "Goals", icon: "◎" },
  { screen: "money", label: "My money", icon: "£" },
];

@customElement("homepot-panel")
export class HomePotPanel extends LitElement {
  static override styles = css`
    :host {
      display: block;
      min-height: 100vh;
      color: var(--primary-text-color);
      font-family: var(--mdc-typography-body1-font-family, inherit);
      font-variant-numeric: tabular-nums;
      background: var(--primary-background-color);
    }
    .layout {
      display: flex;
      min-height: 100vh;
      box-sizing: border-box;
    }
    /* Wide: side rail; narrow: bottom bar (plan §5). */
    nav.rail {
      display: none;
    }
    nav.bar {
      position: fixed;
      bottom: 0;
      left: 0;
      right: 0;
      display: flex;
      justify-content: space-around;
      background: var(--card-background-color);
      border-top: 1px solid var(--divider-color);
      padding: 4px 0 calc(4px + env(safe-area-inset-bottom, 0px));
      z-index: 10;
    }
    :host([narrow]) nav.bar {
      display: flex;
    }
    :host([narrow]) nav.rail {
      display: none;
    }
    :host(:not([narrow])) nav.rail {
      display: flex;
      flex-direction: column;
      gap: 4px;
      width: 200px;
      flex: none;
      padding: 16px 8px;
      box-sizing: border-box;
      border-right: 1px solid var(--divider-color);
      background: var(--card-background-color);
      position: sticky;
      top: 0;
      height: 100vh;
    }
    :host(:not([narrow])) nav.bar {
      display: none;
    }
    nav button {
      display: flex;
      align-items: center;
      gap: 10px;
      min-height: 44px;
      padding: 0 12px;
      font: inherit;
      font-size: 0.9375rem;
      color: var(--primary-text-color);
      background: transparent;
      border: none;
      border-radius: 8px;
      cursor: pointer;
      text-align: left;
    }
    nav.bar button {
      flex-direction: column;
      gap: 2px;
      font-size: 0.75rem;
      flex: 1;
      justify-content: center;
    }
    nav button[aria-current="page"] {
      background: color-mix(in srgb, var(--primary-color, #1f6f8b) 14%, transparent);
      color: var(--primary-color, #1f6f8b);
    }
    nav button:focus-visible {
      outline: 2px solid var(--primary-color, #1f6f8b);
      outline-offset: -2px;
    }
    nav .icon {
      font-size: 1.125rem;
      line-height: 1;
    }
    header {
      position: sticky;
      top: 0;
      z-index: 20;
      display: flex;
      align-items: center;
      gap: 4px;
      min-height: 56px;
      padding: 0 8px;
      background: var(--primary-background-color);
      border-bottom: 1px solid var(--divider-color);
      box-sizing: border-box;
    }
    header h1 {
      flex: 1;
      margin: 0;
      font-size: 1.25rem;
      font-weight: 500;
      padding-left: 4px;
    }
    header button {
      min-width: 44px;
      min-height: 44px;
      font: inherit;
      font-size: 1.25rem;
      color: var(--primary-text-color);
      background: transparent;
      border: none;
      border-radius: 8px;
      cursor: pointer;
    }
    header button:focus-visible {
      outline: 2px solid var(--primary-color, #1f6f8b);
      outline-offset: -2px;
    }
    main {
      flex: 1;
      min-width: 0;
      padding: 16px;
      box-sizing: border-box;
    }
    :host(:not([narrow])) main {
      max-width: 1200px;
    }
    :host([narrow]) main {
      padding-bottom: 96px; /* clear the bottom bar and the Add button */
    }
    .banner {
      margin: 0 0 12px;
      padding: 10px 12px;
      border-radius: 8px;
      background: color-mix(in srgb, var(--error-color, #b4436c) 15%, transparent);
      border: 1px solid var(--error-color, #b4436c);
      font-size: 0.875rem;
    }
    .options {
      position: relative;
    }
    .options menu {
      position: absolute;
      right: 0;
      top: 100%;
      margin: 0;
      padding: 4px;
      list-style: none;
      background: var(--card-background-color);
      border: 1px solid var(--divider-color);
      border-radius: 8px;
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.25);
      min-width: 180px;
      z-index: 30;
    }
    .options menu button {
      width: 100%;
      font-size: 0.9375rem;
      text-align: left;
    }
  `;

  /** Set by Home Assistant; reassigned on every state change (never refetch on it). */
  @property({ attribute: false })
  hass: PanelHass | null = null;

  /** Set by Home Assistant: true on narrow layouts. */
  @property({ type: Boolean, reflect: true })
  narrow = false;

  /** Set by Home Assistant: {prefix, path} of the current location. */
  @property({ attribute: false })
  route: { prefix: string; path: string } | null = null;

  @state()
  private store: HomePotStore | null = null;

  @state()
  private currentPath = buildPath("overview");

  @state()
  private optionsOpen = false;

  @state()
  private offline = false;

  /** Paths pushed by in-app navigation, for the deep-link Back fallback. */
  private navStack: string[] = [];

  /** Open dialog ids; Back closes these before navigating (plan §5). */
  private dialogStack: string[] = [];

  /** How to close each open dialog (the screen owns its dialog state). */
  private dialogClosers = new Map<string, () => void>();

  private onPopState = (): void => this.syncFromLocation();
  private onLocationChanged = (): void => this.syncFromLocation();
  private onOnline = (): void => {
    this.offline = false;
  };
  private onOffline = (): void => {
    this.offline = true;
  };

  override connectedCallback(): void {
    super.connectedCallback();
    window.addEventListener("popstate", this.onPopState);
    window.addEventListener("location-changed", this.onLocationChanged);
    window.addEventListener("online", this.onOnline);
    window.addEventListener("offline", this.onOffline);
    this.offline = typeof navigator !== "undefined" && !navigator.onLine;
    this.currentPath = this.pathFromLocation();
    if (this.hass !== null) {
      this.attachStore(this.hass);
    }
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    window.removeEventListener("popstate", this.onPopState);
    window.removeEventListener("location-changed", this.onLocationChanged);
    window.removeEventListener("online", this.onOnline);
    window.removeEventListener("offline", this.onOffline);
    this.store?.dispose();
    this.store = null;
  }

  override willUpdate(changed: Map<PropertyKey, unknown>): void {
    if (changed.has("hass") && this.hass !== null && this.store === null) {
      this.attachStore(this.hass);
    }
    if (changed.has("route")) {
      // HA recomputed the route (navigation, back, deep link): adopt it.
      const path = this.pathFromRoute();
      if (path !== null && path !== this.currentPath) {
        this.currentPath = path;
        this.onNavigate();
      }
    }
  }

  private attachStore(hass: PanelHass): void {
    const store = new HomePotStore(hass);
    this.store = store;
    void store.init();
  }

  /** Current path from HA's route property. */
  private pathFromRoute(): string | null {
    if (this.route === null) {
      return null;
    }
    const prefix = this.route.prefix.replace(/\/$/, "");
    const path = this.route.path && this.route.path !== "/" ? this.route.path : "";
    return `${prefix}${path}`;
  }

  private pathFromLocation(): string {
    if (typeof window === "undefined") {
      return buildPath("overview");
    }
    const { pathname } = window.location;
    const match = pathname.match(/^\/homepot(?:\/(.*))?$/);
    return match === null ? pathname : `/homepot${match[1] ? `/${match[1]}` : ""}`;
  }

  private syncFromLocation(): void {
    if (this.dialogStack.length > 0) {
      // Back closes the open dialog first; the URL is already correct.
      const id = this.dialogStack.pop() as string;
      this.dialogClosers.get(id)?.();
      this.dialogClosers.delete(id);
      this.requestUpdate();
      return;
    }
    const path = this.pathFromLocation();
    if (path !== this.currentPath) {
      this.currentPath = path;
      this.onNavigate();
    }
  }

  private onNavigate(): void {
    const route = parseRoute(this.currentPath);
    // Refetch on navigation (plan §5) — but never because hass changed.
    void this.store?.refreshForScreen(route.screen);
    this.requestUpdate();
  }

  /** In-app navigation: push history and tell HA so it recomputes route. */
  navigate(path: string): void {
    if (path === this.currentPath) {
      return;
    }
    this.navStack.push(this.currentPath);
    this.currentPath = path;
    window.history.pushState(null, "", path);
    window.dispatchEvent(new CustomEvent("location-changed"));
    this.onNavigate();
  }

  /** Back button: history when we pushed it, parent screen on a deep link. */
  goBack(): void {
    if (this.navStack.length > 0) {
      this.navStack.pop();
      window.history.back(); // popstate resyncs the route
      return;
    }
    this.navigate(parentPath(parseRoute(this.currentPath)));
  }

  /**
   * A screen opened a modal: remember it and push a history entry so
   * Back closes the dialog instead of leaving the screen. ``onClose``
   * lets the screen clear its own dialog state when Back pops it.
   */
  openDialog(id: string, onClose: () => void): void {
    this.dialogStack.push(id);
    this.dialogClosers.set(id, onClose);
    window.history.pushState({ homepotDialog: id }, "", window.location.href);
  }

  /**
   * The user dismissed a dialog (cancel, confirm, Escape): pop the
   * history entry. The popstate that follows finds an empty dialog
   * stack and resyncs the (unchanged) route.
   */
  dismissDialog(id: string): void {
    const index = this.dialogStack.lastIndexOf(id);
    if (index === -1) {
      return;
    }
    this.dialogStack.splice(index, 1);
    this.dialogClosers.delete(id);
    window.history.back();
  }

  private toggleMenu(): void {
    // The HA app shell listens for this on the panel (verified in the
    // 2026.12.2 frontend bundle).
    this.dispatchEvent(new CustomEvent("hass-toggle-menu", { bubbles: true, composed: true }));
  }

  private routeInfo(): RouteInfo {
    return parseRoute(this.currentPath);
  }

  private screenContext(): ScreenContext {
    return {
      store: this.store as HomePotStore,
      navigate: (path: string) => this.navigate(path),
      openDialog: (id: string, onClose: () => void) => this.openDialog(id, onClose),
      dismissDialog: (id: string) => this.dismissDialog(id),
    };
  }

  private renderScreen(route: RouteInfo): TemplateResult {
    if (this.store === null) {
      return html`<p role="status">Loading…</p>`;
    }
    const ctx = this.screenContext();
    switch (route.screen) {
      case "bills":
        return html`<screen-bills .ctx=${ctx}></screen-bills>`;
      case "bill-edit":
        return html`<screen-bill-edit .ctx=${ctx} .billId=${route.billId}></screen-bill-edit>`;
      case "calendar":
        return html`<screen-calendar .ctx=${ctx}></screen-calendar>`;
      case "money":
        return html`<screen-my-money .ctx=${ctx}></screen-my-money>`;
      case "settings":
        return html`<screen-settings .ctx=${ctx}></screen-settings>`;
      case "goals":
        return html`<screen-goals .ctx=${ctx}></screen-goals>`;
      case "overview":
        return html`<screen-overview .ctx=${ctx}></screen-overview>`;
      case "not-found":
        return html`<p>
          That page does not exist.
          <a
            href=${buildPath("overview")}
            @click=${(event: MouseEvent) => {
              event.preventDefault();
              this.navigate(buildPath("overview"));
            }}
            >Go to the overview</a
          >.
        </p>`;
    }
  }

  override render(): TemplateResult {
    const route = this.routeInfo();
    return html`
      <div class="layout">
        <nav class="rail" aria-label="HomePot sections">
          ${BOTTOM_SCREENS.map((item) => this.renderNavButton(item))}
          ${this.renderNavButton({ screen: "settings", label: "Settings", icon: "⚙" })}
        </nav>
        <div class="column">
          <header>
            ${
              this.narrow
                ? html`<button aria-label="Open menu" @click=${this.toggleMenu}>☰</button>`
                : ""
            }
            ${
              route.screen === "bill-edit"
                ? html`<button aria-label="Back" @click=${() => this.goBack()}>←</button>`
                : ""
            }
            <h1>${TITLES[route.screen]}</h1>
            <div class="options">
              <button
                aria-label="Options"
                aria-expanded=${this.optionsOpen ? "true" : "false"}
                @click=${() => {
                  this.optionsOpen = !this.optionsOpen;
                }}
              >
                ⋮
              </button>
              ${
                this.optionsOpen
                  ? html`<menu>
                      <li>
                        <button
                          @click=${() => {
                            this.optionsOpen = false;
                            this.navigate(buildPath("settings"));
                          }}
                        >
                          Settings
                        </button>
                      </li>
                      <li>
                        <button
                          @click=${() => {
                            this.optionsOpen = false;
                            void this.store?.refresh("all");
                          }}
                        >
                          Reload data
                        </button>
                      </li>
                    </menu>`
                  : ""
              }
            </div>
          </header>
          <main>
            ${
              this.offline
                ? html`<p class="banner" role="status">
                    You are offline — changes will fail until the connection is back.
                  </p>`
                : ""
            }
            ${this.renderScreen(route)}
          </main>
        </div>
      </div>
      <nav class="bar" aria-label="HomePot sections">
        ${BOTTOM_SCREENS.map((item) => this.renderNavButton(item))}
      </nav>
    `;
  }

  private renderNavButton(item: { screen: Screen; label: string; icon: string }): TemplateResult {
    const route = this.routeInfo();
    const active =
      route.screen === item.screen || (item.screen === "bills" && route.screen === "bill-edit");
    return html`
      <button
        aria-label=${item.label}
        aria-current=${active ? "page" : "false"}
        @click=${() => this.navigate(buildPath(item.screen))}
      >
        <span class="icon" aria-hidden="true">${item.icon}</span>
        <span>${item.label}</span>
      </button>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "homepot-panel": HomePotPanel;
  }
}
