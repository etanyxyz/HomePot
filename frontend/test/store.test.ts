/**
 * The store's refresh: membership errors (``not_member`` /
 * ``forbidden``) degrade to the empty view so an admin who is not a
 * member yet — or a turned-off member — still gets the panel shell
 * instead of a load failure (plan §3), while genuine errors surface.
 */

import { describe, expect, it, vi } from "vitest";

import { HomePotApiError, type PanelHass } from "../src/api";
import { HomePotStore } from "../src/store";
import type { SessionInfo } from "../src/types";

const ADMIN_SESSION: SessionInfo = { member: null, is_admin: true };

function fakeHass(
  fail: (type: string) => Error | null,
  session: SessionInfo = ADMIN_SESSION,
): { hass: PanelHass; calls: string[] } {
  const calls: string[] = [];
  const hass = {
    callWS: vi.fn((message: Record<string, unknown>): Promise<unknown> => {
      const type = String(message["type"]);
      calls.push(type);
      const err = fail(type);
      if (err !== null) {
        return Promise.reject(err);
      }
      if (type === "homepot/session/get") {
        return Promise.resolve(session);
      }
      return Promise.resolve({});
    }),
    connection: {
      subscribeMessage: vi.fn((): Promise<() => void> => Promise.resolve(() => undefined)),
    },
  } as unknown as PanelHass;
  return { hass, calls };
}

describe("store refresh", () => {
  it("degrades membership errors to the empty view", async () => {
    const { hass, calls } = fakeHass((type) =>
      type === "homepot/session/get"
        ? null
        : new HomePotApiError("not_member", "You are not a HomePot member"),
    );
    const store = new HomePotStore(hass);
    await store.refresh("all");
    // The session always loads; everything member-gated stands down.
    expect(store.state.session).toEqual(ADMIN_SESSION);
    expect(store.state.pot).toBeNull();
    expect(store.state.me).toBeNull();
    expect(store.state.trends).toEqual([]);
    expect(store.state.roster).toEqual([]);
    expect(store.state.bills).toEqual([]);
    expect(store.state.incomes).toEqual([]);
    expect(store.state.entries).toEqual([]);
    expect(store.state.goals).toEqual([]);
    expect(store.state.contributions).toEqual([]);
    expect(store.state.error).toBeNull();
    expect(store.state.loading).toBe(false);
    expect(calls).toContain("homepot/session/get");
    expect(calls).toContain("homepot/summary/me");
  });

  it("degrades a turned-off member too", async () => {
    const turnedOff: SessionInfo = {
      member: {
        id: "a",
        ha_user_id: "u-a",
        display_name: "Alex",
        colour: "#e63946",
        active: false,
        share_income_for_splits: false,
        notify_target: null,
        remind_days_before: 3,
        remind_time: "09:00",
      },
      is_admin: false,
    };
    const { hass } = fakeHass(
      (type) =>
        type === "homepot/session/get"
          ? null
          : new HomePotApiError("forbidden", "HomePot is turned off for you"),
      turnedOff,
    );
    const store = new HomePotStore(hass);
    await store.refresh("all");
    // The session (and its turned-off flag) survives; the member-gated
    // listings stand down without an error banner.
    expect(store.state.error).toBeNull();
    expect(store.state.session?.member?.active).toBe(false);
    expect(store.state.bills).toEqual([]);
  });

  it("still surfaces genuine failures", async () => {
    const { hass } = fakeHass(() => new Error("boom"));
    const store = new HomePotStore(hass);
    await store.refresh("all");
    expect(store.state.error).toBe("boom");
    expect(store.state.loading).toBe(false);
  });
});
