/**
 * The panel shell (plan §9 frontend tests): routing through the
 * ``route`` property, the Back-button fallback for deep links, and
 * dialog-first Back behaviour.
 */

import { afterEach, describe, expect, it, vi } from "vitest";

import "../src/homepot-panel";
import type { HomePotPanel } from "../src/homepot-panel";
import type { PanelHass } from "../src/api";

/** A hass stub that records WS calls and never resolves listings. */
function mockHass(): PanelHass & { calls: string[] } {
  const calls: string[] = [];
  const callWS = vi.fn((message: Record<string, unknown>): Promise<unknown> => {
    calls.push(String(message["type"]));
    if (message["type"] === "homepot/session/get") {
      return Promise.resolve({ member: null, is_admin: false });
    }
    return Promise.resolve({ members: [], bills: [], incomes: [], entries: [] });
  });
  const subscribeMessage = vi.fn((): Promise<() => void> => Promise.resolve(() => undefined));
  return {
    calls,
    callWS: callWS as unknown as PanelHass["callWS"],
    connection: {
      subscribeMessage: subscribeMessage as unknown as PanelHass["connection"]["subscribeMessage"],
    },
  };
}

function panel(): HomePotPanel {
  const el = document.createElement("homepot-panel") as HomePotPanel;
  document.body.append(el);
  return el;
}

afterEach(() => {
  document.body.innerHTML = "";
  window.history.replaceState(null, "", "/homepot/");
});

describe("homepot-panel", () => {
  it("is registered as a custom element", () => {
    expect(customElements.get("homepot-panel")).toBeDefined();
  });

  it("creates the store when hass arrives and renders the overview", async () => {
    const el = panel();
    const hass = mockHass();
    el.hass = hass;
    await el.updateComplete;
    // The store loads asynchronously: wait for its first fetches.
    await vi.waitFor(() => {
      expect(hass.calls).toContain("homepot/session/get");
    });
    expect(el.shadowRoot?.querySelector("header h1")?.textContent).toBe("HomePot");
    el.remove();
  });

  it("follows the route property to the right screen", async () => {
    const el = panel();
    el.hass = mockHass();
    el.route = { prefix: "/homepot", path: "/bills" };
    await el.updateComplete;
    expect(el.shadowRoot?.querySelector("header h1")?.textContent).toBe("Bills");
    expect(el.shadowRoot?.querySelector("screen-bills")).not.toBeNull();
    el.remove();
  });

  it("shows a back button only on sub-screens", async () => {
    const el = panel();
    el.hass = mockHass();
    await el.updateComplete;
    const back = (): HTMLElement | null =>
      el.shadowRoot?.querySelector('button[aria-label="Back"]') ?? null;
    expect(back()).toBeNull();
    el.route = { prefix: "/homepot", path: "/bills/xyz" };
    await el.updateComplete;
    expect(back()).not.toBeNull();
    el.remove();
  });

  it("navigates in-app with pushState and history", async () => {
    const el = panel();
    el.hass = mockHass();
    window.history.replaceState(null, "", "/homepot/");
    await el.updateComplete;
    const billsButton = [...el.shadowRoot!.querySelectorAll("nav button")].find(
      (b) => b.getAttribute("aria-label") === "Bills",
    ) as HTMLButtonElement;
    billsButton.click();
    await el.updateComplete;
    expect(window.location.pathname).toBe("/homepot/bills");
    expect(el.shadowRoot?.querySelector("header h1")?.textContent).toBe("Bills");
    el.remove();
  });

  it("dispatches hass-toggle-menu from the narrow menu button", async () => {
    const el = panel();
    el.hass = mockHass();
    el.narrow = true;
    await el.updateComplete;
    const seen: Event[] = [];
    el.addEventListener("hass-toggle-menu", (event) => seen.push(event));
    const menu = el.shadowRoot?.querySelector('button[aria-label="Open menu"]');
    expect(menu).not.toBeNull();
    (menu as HTMLButtonElement).click();
    expect(seen).toHaveLength(1);
    el.remove();
  });

  it("closes a dialog before navigating on Back", async () => {
    const el = panel();
    el.hass = mockHass();
    window.history.replaceState(null, "", "/homepot/bills");
    await el.updateComplete;

    // Simulate a screen opening a dialog through the panel.
    let closed = false;
    (el as unknown as { openDialog(id: string, onClose: () => void): void }).openDialog(
      "test",
      () => {
        closed = true;
      },
    );
    window.history.back(); // asynchronous popstate
    await new Promise((resolve) => setTimeout(resolve, 0));
    await el.updateComplete;

    // The dialog consumed the back press; the route did not change.
    expect(window.location.pathname).toBe("/homepot/bills");
    expect(closed).toBe(true);
    const stack = (el as unknown as { dialogStack: string[] }).dialogStack;
    expect(stack).toHaveLength(0);
    el.remove();
  });
});
