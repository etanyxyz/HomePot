/**
 * The Settings screen (plan §5): profile, income sharing, reminders;
 * admins also see members.
 *
 * The consent checkbox carries the exact wording plan §1 rule 3
 * demands: "Others in a proportional split can work out your income
 * from your share." Turning a member off lists the affected bills
 * before confirming (plan §4); erasing removes the member and their
 * private data while history keeps their past shares.
 *
 * The admin section uses ``members/list`` (admin-only, includes
 * ``ha_user_id``); everyone else only ever sees the public roster.
 */

import { LitElement, css, html, type TemplateResult } from "lit";
import { customElement, property, state } from "lit/decorators.js";

import { HomePotApiError } from "../api";
import type { ScreenContext } from "../context";
import "../components/dialog";
import { syncSelect } from "../forms";
import type { Candidate, Entry, NotifyTarget, OwnMember } from "../types";

/** The member colour palette, mirrored from the backend store. */
const PALETTE = [
  "#e63946",
  "#f4a261",
  "#2a9d8f",
  "#457b9d",
  "#9b5de5",
  "#00bbf9",
  "#f15bb5",
  "#00f5d4",
];

/** The typed confirmation phrase for erasing all data (plan §7). */
const ERASE_PHRASE = "ERASE";

/** A member the admin is acting on, with the bills that affect them. */
interface PendingToggle {
  memberId: string;
  haUserId: string;
  displayName: string;
  turningOff: boolean;
  affectedBills: string[];
  affectedGoals: string[];
}

@customElement("screen-settings")
export class ScreenSettings extends LitElement {
  static override styles = css`
    :host {
      display: block;
      max-width: 640px;
    }
    section {
      background: var(--card-background-color);
      border: 1px solid var(--divider-color);
      border-radius: 12px;
      padding: 16px;
      margin-bottom: 16px;
    }
    h2 {
      font-size: 1rem;
      font-weight: 600;
      margin: 0 0 12px;
    }
    .field {
      display: flex;
      flex-direction: column;
      gap: 4px;
      margin-bottom: 12px;
    }
    .field > label {
      font-size: 0.875rem;
      opacity: 0.75;
    }
    .field input[type="text"],
    .field input[type="number"],
    .field input[type="time"],
    .field select {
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
    .field input:focus-visible,
    .field select:focus-visible {
      outline: 2px solid var(--primary-color, #1f6f8b);
      outline-offset: 1px;
    }
    .swatches {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }
    .swatch {
      width: 44px;
      height: 44px;
      border-radius: 50%;
      border: 3px solid transparent;
      cursor: pointer;
      padding: 0;
    }
    .swatch[aria-pressed="true"] {
      border-color: var(--primary-text-color);
    }
    .swatch:focus-visible {
      outline: 2px solid var(--primary-color, #1f6f8b);
      outline-offset: 2px;
    }
    .consent {
      display: flex;
      gap: 10px;
      align-items: flex-start;
      min-height: 44px;
      margin-bottom: 8px;
    }
    .consent input {
      width: 22px;
      height: 22px;
      margin-top: 2px;
      flex: none;
    }
    .consent .warning {
      font-size: 0.8125rem;
      opacity: 0.8;
      margin: 4px 0 0;
    }
    button {
      min-height: 44px;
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
    .dialog-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      margin-top: 16px;
    }
    .banner {
      margin: 0 0 12px;
      padding: 10px 12px;
      border-radius: 8px;
      font-size: 0.875rem;
    }
    .banner.error {
      background: color-mix(in srgb, var(--error-color, #b4436c) 15%, transparent);
      border: 1px solid var(--error-color, #b4436c);
    }
    .banner.success {
      background: color-mix(in srgb, var(--success-color, #2a9d8f) 15%, transparent);
      border: 1px solid var(--success-color, #2a9d8f);
    }
    ul.members {
      list-style: none;
      margin: 0 0 12px;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    ul.members li {
      display: flex;
      align-items: center;
      gap: 10px;
      min-height: 44px;
      padding: 8px 10px;
      border: 1px solid var(--divider-color);
      border-radius: 8px;
      flex-wrap: wrap;
    }
    ul.members .dot {
      width: 12px;
      height: 12px;
      border-radius: 50%;
      flex: none;
    }
    ul.members .who {
      flex: 1;
      min-width: 0;
    }
    .off {
      opacity: 0.6;
    }
    .empty {
      padding: 16px;
      text-align: center;
      opacity: 0.75;
      border: 1px dashed var(--divider-color);
      border-radius: 12px;
    }
    ul.affected {
      margin: 8px 0;
      padding-left: 20px;
    }
  `;

  @property({ attribute: false })
  ctx: ScreenContext | null = null;

  @state()
  private displayName = "";

  @state()
  private colour = PALETTE[0] as string;

  @state()
  private shareIncome = false;

  @state()
  private remindDays = 3;

  @state()
  private remindTime = "09:00";

  /** The member's reminder target: a notify entity id, or null (plan §6). */
  @state()
  private notifyTarget: string | null = null;

  /** The notify entities this instance offers (loaded for members). */
  @state()
  private notifyTargets: NotifyTarget[] = [];

  /** The admin sensor switch; null until the admin section loads. */
  @state()
  private publishSensors: boolean | null = null;

  @state()
  private initialised = false;

  @state()
  private saving = false;

  @state()
  private saved = false;

  @state()
  private error: string | null = null;

  @state()
  private candidates: Candidate[] = [];

  /** Full member records (admin only; includes ha_user_id). */
  @state()
  private fullMembers: OwnMember[] = [];

  @state()
  private pendingToggle: PendingToggle | null = null;

  @state()
  private confirmingErase: OwnMember | null = null;

  /** The typed-confirmation dialog for erasing everything (plan §7). */
  @state()
  private confirmingEraseAll = false;

  @state()
  private erasePhrase = "";

  /** Shown once the household data has been erased. */
  @state()
  private erased = false;

  private unsubscribe: (() => void) | null = null;

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.unsubscribe?.();
    this.unsubscribe = null;
  }

  override willUpdate(changed: Map<PropertyKey, unknown>): void {
    if (changed.has("ctx") && this.ctx !== null) {
      if (this.unsubscribe === null) {
        this.unsubscribe = this.ctx.store.subscribe(() => this.onStore());
      }
      this.onStore();
    }
  }

  override updated(): void {
    // The reminder-target picker: sync after the options exist (see forms.ts).
    syncSelect(this.shadowRoot, "set-notify-target", this.notifyTarget ?? "");
  }

  private onStore(): void {
    const store = this.ctx?.store;
    if (store === undefined) {
      return;
    }
    const member = store.state.session?.member;
    if (member !== undefined && member !== null && !this.initialised) {
      this.displayName = member.display_name;
      this.colour = member.colour;
      this.shareIncome = member.share_income_for_splits;
      this.notifyTarget = member.notify_target;
      this.remindDays = member.remind_days_before;
      this.remindTime = member.remind_time;
      this.initialised = true;
    }
    if (member !== undefined && member !== null) {
      void store.api
        .notifyTargets()
        .then((result) => {
          this.notifyTargets = result.targets ?? [];
        })
        .catch(() => {
          // The picker stays at "No reminders" until the next refresh.
        });
    }
    const session = store.state.session;
    if (session !== null && session.is_admin) {
      void store.api
        .candidates()
        .then((result) => {
          this.candidates = result.candidates;
        })
        .catch(() => {
          this.candidates = [];
        });
      void store.api
        .membersList()
        .then((result) => {
          this.fullMembers = (result.members ?? []).filter((m): m is OwnMember => m !== null);
        })
        .catch(() => {
          this.fullMembers = [];
        });
      void store.api
        .settingsGet()
        .then((result) => {
          this.publishSensors = result.publish_sensors;
        })
        .catch(() => {
          this.publishSensors = null;
        });
    }
  }

  private async saveProfile(): Promise<void> {
    const ctx = this.ctx;
    if (ctx === null || this.saving) {
      return;
    }
    this.saving = true;
    this.error = null;
    this.saved = false;
    try {
      await ctx.store.api.updateProfile({
        display_name: this.displayName.trim(),
        colour: this.colour,
        share_income_for_splits: this.shareIncome,
        notify_target: this.notifyTarget,
        remind_days_before: this.remindDays,
        remind_time: this.remindTime,
      });
      await ctx.store.refresh("members");
      this.saved = true;
    } catch (err) {
      this.error = err instanceof Error ? err.message : "Saving failed.";
    } finally {
      this.saving = false;
    }
  }

  /** The admin sensor switch: optimistic, reverted on failure (plan §6). */
  private async toggleSensors(publish: boolean): Promise<void> {
    const ctx = this.ctx;
    if (ctx === null) {
      return;
    }
    this.publishSensors = publish;
    try {
      await ctx.store.api.settingsUpdate(publish);
    } catch (err) {
      this.publishSensors = !publish;
      this.error = err instanceof HomePotApiError ? err.message : "Updating the sensors failed.";
    }
  }

  /** Open the typed-confirmation dialog for the destructive erase (plan §7). */
  private askEraseAll(): void {
    this.erasePhrase = "";
    this.confirmingEraseAll = true;
    this.ctx?.openDialog("erase-all", () => {
      this.confirmingEraseAll = false;
      this.erasePhrase = "";
    });
  }

  /** Erase everything; the phrase gate lives in the dialog's disabled button. */
  private async eraseAll(): Promise<void> {
    const ctx = this.ctx;
    if (ctx === null || this.erasePhrase !== ERASE_PHRASE) {
      return;
    }
    this.confirmingEraseAll = false;
    ctx.dismissDialog("erase-all");
    try {
      await ctx.store.api.settingsEraseAll();
      await ctx.store.refresh("all");
      this.initialised = false;
      this.erased = true;
    } catch (err) {
      this.error = err instanceof HomePotApiError ? err.message : "Erasing failed.";
    }
  }

  /** Bills whose split includes this member — shown before turning off (plan §4). */
  private affectedBillNames(memberId: string): string[] {
    const store = this.ctx?.store;
    if (store === undefined) {
      return [];
    }
    const entries: Entry[] = store.state.entries;
    const names = new Set<string>();
    for (const bill of store.state.bills) {
      if (bill.split.participants.includes(memberId)) {
        names.add(bill.name);
      }
    }
    for (const entry of entries) {
      if (entry.shares[memberId] !== undefined) {
        names.add(entry.name);
      }
    }
    return [...names].sort();
  }

  /** Joint goals this member is part of — shown before turning off (plan §4). */
  private affectedGoalNames(memberId: string): string[] {
    const store = this.ctx?.store;
    if (store === undefined) {
      return [];
    }
    return store.state.goals
      .filter((goal) => goal.type === "joint" && goal.split.participants.includes(memberId))
      .map((goal) => goal.name)
      .sort();
  }

  private askToggle(
    target: { memberId: string; haUserId: string; displayName: string },
    turningOff: boolean,
  ): void {
    this.pendingToggle = {
      ...target,
      turningOff,
      affectedBills: turningOff ? this.affectedBillNames(target.memberId) : [],
      affectedGoals: turningOff ? this.affectedGoalNames(target.memberId) : [],
    };
    this.ctx?.openDialog("member-toggle", () => {
      this.pendingToggle = null;
    });
  }

  private async confirmToggle(): Promise<void> {
    const ctx = this.ctx;
    const pending = this.pendingToggle;
    this.pendingToggle = null;
    ctx?.dismissDialog("member-toggle");
    if (ctx === null || pending === null) {
      return;
    }
    try {
      await ctx.store.api.setActive(pending.haUserId, !pending.turningOff);
      await this.afterMemberChange();
    } catch (err) {
      this.error = err instanceof HomePotApiError ? err.message : "Updating the member failed.";
    }
  }

  private async afterMemberChange(): Promise<void> {
    const ctx = this.ctx;
    if (ctx === null) {
      return;
    }
    await ctx.store.refresh("members");
    try {
      const [candidates, list] = await Promise.all([
        ctx.store.api.candidates(),
        ctx.store.api.membersList(),
      ]);
      this.candidates = candidates.candidates;
      this.fullMembers = (list.members ?? []).filter((m): m is OwnMember => m !== null);
    } catch {
      // The refresh above already surfaced the roster; keep what we have.
    }
  }

  private async erase(member: OwnMember): Promise<void> {
    const ctx = this.ctx;
    if (ctx === null) {
      return;
    }
    this.confirmingErase = null;
    ctx.dismissDialog("member-erase");
    try {
      await ctx.store.api.eraseMember(member.id);
      await this.afterMemberChange();
    } catch (err) {
      this.error = err instanceof HomePotApiError ? err.message : "Erasing failed.";
    }
  }

  override render(): TemplateResult {
    const ctx = this.ctx;
    if (ctx === null) {
      return html`<p>Loading…</p>`;
    }
    const store = ctx.store;
    const session = store.state.session;
    const member = session?.member ?? null;

    return html`
      ${this.error !== null ? html`<p class="banner error" role="alert">${this.error}</p>` : ""}
      ${this.saved ? html`<p class="banner success" role="status">Saved.</p>` : ""}
      ${
        this.erased
          ? html`<p class="banner success" role="status">All HomePot data erased.</p>`
          : ""
      }
      ${
        member === null
          ? html`<section>
              <h2>You</h2>
              <p>
                You are not a HomePot member.
                ${
                  session?.is_admin === true
                    ? "Enable members below to get started."
                    : "Ask an admin to turn you on in their Settings → Members."
                }
              </p>
            </section>`
          : this.renderProfile(member)
      }
      ${session?.is_admin === true ? this.renderAdmin() : ""}

      <hp-dialog
        .open=${this.pendingToggle !== null}
        title=${
          this.pendingToggle?.turningOff === true ? "Turn this member off?" : "Turn this member on?"
        }
        confirm-label=${this.pendingToggle?.turningOff === true ? "Turn off" : "Turn on"}
        @dialog-confirm=${() => void this.confirmToggle()}
        @dialog-close=${() => {
          this.pendingToggle = null;
          ctx.dismissDialog("member-toggle");
        }}
      >
        ${
          this.pendingToggle?.turningOff === true
            ? html`<p>
                  Their data is kept and they disappear from pickers. Equal and income splits
                  recalculate among the others; percent and amount splits are flagged "Needs review"
                  until fixed.
                </p>
                ${
                  this.pendingToggle.affectedBills.length === 0 &&
                  this.pendingToggle.affectedGoals.length === 0
                    ? html`<p>No bills or joint goals involve them right now.</p>`
                    : html`
                        ${
                          this.pendingToggle.affectedBills.length === 0
                            ? ""
                            : html`<p>Bills affected:</p>
                                <ul class="affected">
                                  ${this.pendingToggle.affectedBills.map(
                                    (name) => html`<li>${name}</li>`,
                                  )}
                                </ul>`
                        }
                        ${
                          this.pendingToggle.affectedGoals.length === 0
                            ? ""
                            : html`<p>Joint goals affected:</p>
                                <ul class="affected">
                                  ${this.pendingToggle.affectedGoals.map(
                                    (name) => html`<li>${name}</li>`,
                                  )}
                                </ul>`
                        }
                      `
                }`
            : html`<p>They become an active member immediately and keep any data they had.</p>`
        }
      </hp-dialog>

      <hp-dialog
        .open=${this.confirmingErase !== null}
        title="Erase this member?"
        confirm-label="Erase"
        @dialog-confirm=${() => {
          const target = this.confirmingErase;
          if (target !== null) {
            void this.erase(target);
          }
        }}
        @dialog-close=${() => {
          this.confirmingErase = null;
          ctx.dismissDialog("member-erase");
        }}
      >
        <p>
          This removes the member's profile and private data. Their past shares in history stay. To
          keep the data but hide them, turn them off instead.
        </p>
      </hp-dialog>

      <hp-dialog
        .open=${this.confirmingEraseAll}
        title="Erase all data?"
        @dialog-close=${() => {
          this.confirmingEraseAll = false;
          this.erasePhrase = "";
          ctx.dismissDialog("erase-all");
        }}
      >
        <p>
          This deletes every HomePot record — members, incomes, bills, entries, goals, contributions
          and reminder history — and turns the published sensors back off. Removing the integration
          keeps the data; this is the only way to delete it.
        </p>
        <div class="field">
          <label for="erase-phrase">Type ${ERASE_PHRASE} to confirm</label>
          <input
            id="erase-phrase"
            type="text"
            autocomplete="off"
            .value=${this.erasePhrase}
            @input=${(event: Event) => {
              this.erasePhrase = (event.target as HTMLInputElement).value;
            }}
          />
        </div>
        <div class="dialog-actions">
          <button
            @click=${() => {
              this.confirmingEraseAll = false;
              this.erasePhrase = "";
              ctx.dismissDialog("erase-all");
            }}
          >
            Cancel
          </button>
          <button
            class="danger"
            ?disabled=${this.erasePhrase !== ERASE_PHRASE}
            @click=${() => void this.eraseAll()}
          >
            Erase everything
          </button>
        </div>
      </hp-dialog>
    `;
  }

  private renderProfile(member: OwnMember): TemplateResult {
    return html`
      <section>
        <h2>Your profile</h2>
        ${
          !member.active
            ? html`<p class="banner error" role="status">
                HomePot is turned off for you. An admin can turn you back on.
              </p>`
            : ""
        }
        <div class="field">
          <label for="set-name">Display name</label>
          <input
            id="set-name"
            type="text"
            .value=${this.displayName}
            @input=${(event: Event) => {
              this.displayName = (event.target as HTMLInputElement).value;
              this.saved = false;
            }}
          />
        </div>
        <div class="field">
          <label id="colour-label">Colour</label>
          <div class="swatches" role="group" aria-labelledby="colour-label">
            ${PALETTE.map(
              (shade) => html`
                <button
                  class="swatch"
                  style="background:${shade}"
                  aria-label=${`Colour ${shade}`}
                  aria-pressed=${this.colour === shade ? "true" : "false"}
                  @click=${() => {
                    this.colour = shade;
                    this.saved = false;
                  }}
                ></button>
              `,
            )}
          </div>
        </div>
        <div class="consent">
          <input
            id="set-income"
            type="checkbox"
            .checked=${this.shareIncome}
            @change=${(event: Event) => {
              this.shareIncome = (event.target as HTMLInputElement).checked;
              this.saved = false;
            }}
          />
          <div>
            <label for="set-income">Use my income for proportional splits</label>
            <p class="warning">
              Others in a proportional split can work out your income from your share.
            </p>
          </div>
        </div>
        <div class="field">
          <label for="set-remind-days">Remind me this many days before a bill is due</label>
          <input
            id="set-remind-days"
            type="number"
            min="0"
            max="14"
            .value=${String(this.remindDays)}
            @input=${(event: Event) => {
              const parsed = Number((event.target as HTMLInputElement).value);
              this.remindDays = Number.isFinite(parsed)
                ? Math.min(14, Math.max(0, Math.round(parsed)))
                : 0;
              this.saved = false;
            }}
          />
        </div>
        <div class="field">
          <label for="set-remind-time">Remind me at</label>
          <input
            id="set-remind-time"
            type="time"
            .value=${this.remindTime}
            @change=${(event: Event) => {
              this.remindTime = (event.target as HTMLInputElement).value;
              this.saved = false;
            }}
          />
        </div>
        <div class="field">
          <label for="set-notify-target">Send bill reminders to</label>
          <select
            id="set-notify-target"
            @change=${(event: Event) => {
              const value = (event.target as HTMLSelectElement).value;
              this.notifyTarget = value === "" ? null : value;
              this.saved = false;
            }}
          >
            <option value="">No reminders</option>
            ${
              this.notifyTarget !== null &&
              !this.notifyTargets.some((target) => target.id === this.notifyTarget)
                ? html`<option value=${this.notifyTarget}>
                    ${this.notifyTarget} (no longer available)
                  </option>`
                : ""
            }
            ${this.notifyTargets.map(
              (target) => html`<option value=${target.id}>${target.name}</option>`,
            )}
          </select>
          <p class="warning" style="font-size: 0.8125rem; opacity: 0.8; margin: 4px 0 0">
            Reminders name the bill and its due date — never amounts or anyone's income.
          </p>
        </div>
        <button class="primary" ?disabled=${this.saving} @click=${() => void this.saveProfile()}>
          ${this.saving ? "Saving…" : "Save profile"}
        </button>
      </section>
    `;
  }

  private renderAdmin(): TemplateResult {
    return html`
      <section>
        <h2>Members</h2>
        ${
          this.fullMembers.length === 0
            ? html`<div class="empty"><p>No members yet — enable someone below.</p></div>`
            : html`<ul class="members">
                ${this.fullMembers.map(
                  (member) => html`
                    <li class=${member.active ? "" : "off"}>
                      <span
                        class="dot"
                        style="background:${member.colour}"
                        aria-hidden="true"
                      ></span>
                      <span class="who">
                        ${member.display_name}${member.active ? "" : " (turned off)"}
                      </span>
                      <button
                        @click=${() =>
                          this.askToggle(
                            {
                              memberId: member.id,
                              haUserId: member.ha_user_id,
                              displayName: member.display_name,
                            },
                            member.active,
                          )}
                      >
                        ${member.active ? "Turn off" : "Turn on"}
                      </button>
                      <button
                        class="danger"
                        @click=${() => {
                          this.confirmingErase = member;
                          this.ctx?.openDialog("member-erase", () => {
                            this.confirmingErase = null;
                          });
                        }}
                      >
                        Erase
                      </button>
                    </li>
                  `,
                )}
              </ul>`
        }
        <h2>Potential members</h2>
        ${
          this.candidates.length === 0
            ? html`<p>Everyone on this Home Assistant instance is already a member.</p>`
            : html`<ul class="members">
                ${this.candidates.map(
                  (candidate) => html`
                    <li>
                      <span class="who">${candidate.name}</span>
                      <button
                        class="primary"
                        @click=${() =>
                          this.askToggle(
                            {
                              memberId: "",
                              haUserId: candidate.ha_user_id,
                              displayName: candidate.name,
                            },
                            false,
                          )}
                      >
                        Enable
                      </button>
                    </li>
                  `,
                )}
              </ul>`
        }
      </section>

      <section>
        <h2>Sensors</h2>
        <div class="consent">
          <input
            id="set-publish-sensors"
            type="checkbox"
            .checked=${this.publishSensors === true}
            ?disabled=${this.publishSensors === null}
            @change=${(event: Event) =>
              void this.toggleSensors((event.target as HTMLInputElement).checked)}
          />
          <div>
            <label for="set-publish-sensors">Publish household sensors</label>
            <p class="warning">
              Turning this on creates Home Assistant sensor entities — monthly and yearly bills
              totals, unpaid bills this month, the next bill due, and one progress sensor per joint
              goal. Every Home Assistant user can see them; no personal data is published. Turning
              it off removes the entities.
            </p>
          </div>
        </div>
      </section>

      <section>
        <h2>Danger zone</h2>
        <p class="warning" style="font-size: 0.875rem; margin: 0 0 12px">
          Erasing deletes every HomePot record for good. Removing the integration keeps the data;
          this is the only way to delete it.
        </p>
        <button class="danger" @click=${() => this.askEraseAll()}>Erase all data</button>
      </section>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "screen-settings": ScreenSettings;
  }
}
