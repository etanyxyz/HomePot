/**
 * The Settings screen (plan §6): the reminder-target picker and the
 * admin sensor switch. The picker lists the notify entities the
 * instance offers; the switch warns about visibility and reverts on
 * failure.
 */

import { afterEach, describe, expect, it, vi } from "vitest";

import { HomePotStore } from "../src/store";
import type { PanelHass } from "../src/api";
import type { SessionInfo } from "../src/types";
import "../src/screens/settings";
import type { ScreenSettings } from "../src/screens/settings";

const SESSION: SessionInfo = {
  member: {
    id: "a",
    ha_user_id: "u-a",
    display_name: "Alex",
    colour: "#e63946",
    active: true,
    share_income_for_splits: false,
    notify_target: null,
    remind_days_before: 3,
    remind_time: "09:00",
  },
  is_admin: false,
};

const ADMIN_SESSION: SessionInfo = { ...SESSION, is_admin: true };

const TARGETS = [
  { id: "notify.phone", name: "My Phone" },
  { id: "notify.tablet", name: "Family Tablet" },
];

/** One recorded ``callWS`` command. */
interface Call {
  type: string;
  params: Record<string, unknown>;
}

/**
 * A hass double that routes commands by type. An ``Error`` in the
 * response map makes that command reject.
 */
function fakeHass(overrides: Record<string, unknown> = {}): {
  hass: PanelHass;
  calls: Call[];
} {
  const calls: Call[] = [];
  const responses: Record<string, unknown> = {
    "homepot/session/get": SESSION,
    "homepot/summary/household": {},
    "homepot/summary/me": {},
    "homepot/summary/trends": { months: [] },
    "homepot/members/roster": { members: [] },
    "homepot/members/candidates": { candidates: [] },
    "homepot/members/list": { members: [] },
    "homepot/notify/targets": { targets: TARGETS },
    "homepot/settings/get": { publish_sensors: false },
    ...overrides,
  };
  const hass = {
    callWS: vi.fn((message: Record<string, unknown>): Promise<unknown> => {
      const type = String(message["type"]);
      calls.push({ type, params: message });
      const response = responses[type];
      if (response instanceof Error) {
        return Promise.reject(response);
      }
      return Promise.resolve(response ?? {});
    }),
    connection: {
      subscribeMessage: vi.fn((): Promise<() => void> => Promise.resolve(() => undefined)),
    },
  } as unknown as PanelHass;
  return { hass, calls };
}

/** Let pending Lit updates and fetch callbacks flush. */
async function settle(el: ScreenSettings): Promise<void> {
  el.requestUpdate();
  await el.updateComplete;
  await el.updateComplete;
}

async function screen(
  session: SessionInfo,
  responses: Record<string, unknown> = {},
): Promise<{ el: ScreenSettings; calls: Call[] }> {
  const { hass, calls } = fakeHass(responses);
  const s = new HomePotStore(hass);
  s.state = {
    session,
    roster: [],
    bills: [],
    incomes: [],
    entries: [],
    goals: [],
    contributions: [],
    pot: null,
    me: null,
    trends: [],
    month: { year: 2027, month: 3 },
    loading: false,
    error: null,
  };
  const el = document.createElement("screen-settings") as ScreenSettings;
  document.body.append(el);
  el.ctx = { store: s, navigate: vi.fn(), openDialog: vi.fn(), dismissDialog: vi.fn() };
  await settle(el);
  return { el, calls };
}

function text(el: ScreenSettings): string {
  return (el.shadowRoot?.textContent ?? "").replace(/\s+/g, " ");
}

function select(el: ScreenSettings): HTMLSelectElement {
  const found = el.shadowRoot?.querySelector("select");
  if (found === null) {
    throw new Error("no reminder-target select");
  }
  return found as HTMLSelectElement;
}

function button(el: ScreenSettings, label: string): HTMLButtonElement {
  const found = [...el.shadowRoot!.querySelectorAll("button")].find((b) =>
    (b.textContent ?? "").trim().startsWith(label),
  );
  if (found === undefined) {
    throw new Error(`no button starting with "${label}"`);
  }
  return found;
}

afterEach(() => {
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

describe("settings screen", () => {
  it("offers the notify entities as reminder targets", async () => {
    const { el } = await screen(SESSION);
    const picker = select(el);
    const options = [...picker.querySelectorAll("option")].map((o) => o.textContent?.trim());
    expect(options).toContain("No reminders");
    expect(options).toContain("My Phone");
    expect(options).toContain("Family Tablet");
    const none = [...picker.querySelectorAll("option")].find((o) => o.value === "");
    expect(none?.selected).toBe(true);
  });

  it("sends the chosen reminder target with the profile", async () => {
    const { el, calls } = await screen(SESSION);
    const picker = select(el);
    picker.value = "notify.phone";
    picker.dispatchEvent(new Event("change", { bubbles: true }));
    await settle(el);
    button(el, "Save profile").click();
    await vi.waitFor(() => {
      expect(calls.some((c) => c.type === "homepot/profile/update")).toBe(true);
    });
    const update = calls.find((c) => c.type === "homepot/profile/update");
    expect(update?.params["notify_target"]).toBe("notify.phone");
  });

  it("keeps a saved target that the instance no longer offers", async () => {
    const { el } = await screen({
      ...SESSION,
      member: { ...SESSION.member!, notify_target: "notify.gone" },
    });
    const picker = select(el);
    const gone = [...picker.querySelectorAll("option")].find((o) => o.value === "notify.gone");
    expect(gone?.selected).toBe(true);
    expect(gone?.textContent).toContain("no longer available");
  });

  it("admins see the sensor switch and toggling it saves", async () => {
    const { el, calls } = await screen(ADMIN_SESSION);
    expect(text(el)).toContain("Publish household sensors");
    expect(text(el)).toContain("Every Home Assistant user can see them");
    const box = el.shadowRoot?.querySelector("#set-publish-sensors") as HTMLInputElement | null;
    expect(box).not.toBeNull();
    expect(box?.disabled).toBe(false);
    expect(box?.checked).toBe(false);
    if (box === null) {
      return;
    }
    box.checked = true;
    box.dispatchEvent(new Event("change", { bubbles: true }));
    await vi.waitFor(() => {
      expect(calls.some((c) => c.type === "homepot/settings/update")).toBe(true);
    });
    const update = calls.find((c) => c.type === "homepot/settings/update");
    expect(update?.params["publish_sensors"]).toBe(true);
  });

  it("reverts the switch and shows an error when saving fails", async () => {
    const { el } = await screen(ADMIN_SESSION, {
      "homepot/settings/update": new Error("boom"),
    });
    const box = el.shadowRoot?.querySelector("#set-publish-sensors") as HTMLInputElement;
    box.checked = true;
    box.dispatchEvent(new Event("change", { bubbles: true }));
    await vi.waitFor(() => {
      expect(text(el)).toContain("boom");
    });
    await settle(el);
    expect(box.checked).toBe(false);
  });

  it("hides the sensor switch from non-admins", async () => {
    const { el, calls } = await screen(SESSION);
    expect(el.shadowRoot?.querySelector("#set-publish-sensors")).toBeNull();
    expect(calls.some((c) => c.type === "homepot/settings/get")).toBe(false);
  });

  it("hides the danger zone from non-admins", async () => {
    const { el } = await screen(SESSION);
    expect(text(el)).not.toContain("Danger zone");
    const labels = [...el.shadowRoot!.querySelectorAll("button")].map((b) =>
      (b.textContent ?? "").trim(),
    );
    expect(labels).not.toContain("Erase all data");
  });

  it("gates erasing behind a typed confirmation and erases on confirm", async () => {
    const { el, calls } = await screen(ADMIN_SESSION);
    expect(text(el)).toContain("Danger zone");
    button(el, "Erase all data").click();
    await settle(el);
    const dialog = [...el.shadowRoot!.querySelectorAll("hp-dialog")].find((d) =>
      (d.getAttribute("title") ?? "").includes("Erase all data?"),
    );
    expect(dialog).toBeDefined();
    const phrase = dialog!.querySelector("#erase-phrase") as HTMLInputElement;
    const confirm = [...dialog!.querySelectorAll("button")].find((b) =>
      (b.textContent ?? "").includes("Erase everything"),
    ) as HTMLButtonElement;
    // Disabled until the exact phrase is typed.
    expect(confirm.disabled).toBe(true);
    phrase.value = "erase";
    phrase.dispatchEvent(new Event("input", { bubbles: true }));
    await settle(el);
    expect(confirm.disabled).toBe(true);
    phrase.value = "ERASE";
    phrase.dispatchEvent(new Event("input", { bubbles: true }));
    await settle(el);
    expect(confirm.disabled).toBe(false);
    confirm.click();
    await vi.waitFor(() => {
      expect(calls.some((c) => c.type === "homepot/settings/erase_all")).toBe(true);
    });
    await vi.waitFor(() => {
      expect(text(el)).toContain("All HomePot data erased.");
    });
  });
});
