/**
 * The Goals screen (plan §5): joint goals and your own, with progress,
 * projection and add money.
 *
 * Personal goals are private to their owner (plan §1): the API only
 * ever returns joint goals plus the caller's own, so everything shown
 * here is already visible to the caller. The type is fixed at
 * creation — the editor never offers a type change. Contributions are
 * one list per goal; only the contributor's own can be deleted.
 */

import { LitElement, css, html, type TemplateResult } from "lit";
import { customElement, property, state } from "lit/decorators.js";

import { HomePotApiError } from "../api";
import { FILLS } from "../charts/palette";
// Side-effect import registers the chart elements.
import "../charts/charts";
import type { ScreenContext } from "../context";
import "../components/dialog";
import "../components/money-input";
import "../components/split-editor";
import { todayIso } from "../dates";
import { syncSelect } from "../forms";
import { formatMoney } from "../money";
import { dateLabel, goalSplitProblem, monthsUntil, progressPercent } from "../goals";
import type { Contribution, Goal, Split } from "../types";

interface GoalForm {
  id: string | null;
  revision: number;
  goalType: "personal" | "joint";
  name: string;
  target: number | null;
  /** ``YYYY-MM-DD`` target date, stored and used by its month. */
  targetDate: string;
  plannedMonthly: number | null;
  split: Split;
}

function emptyGoalForm(ownId: string | null): GoalForm {
  return {
    id: null,
    revision: 0,
    goalType: "personal",
    name: "",
    target: null,
    targetDate: todayIso(),
    plannedMonthly: null,
    split: {
      method: "equal",
      participants: ownId === null ? [] : [ownId],
      values: [],
    },
  };
}

function formFromGoal(goal: Goal): GoalForm {
  return {
    id: goal.id,
    revision: goal.revision,
    goalType: goal.type,
    name: goal.name,
    target: goal.target,
    targetDate: goal.target_date,
    plannedMonthly: goal.planned_monthly,
    split: {
      ...goal.split,
      participants: [...goal.split.participants],
      values: [...goal.split.values],
    },
  };
}

interface ContributionForm {
  goalId: string;
  amount: number | null;
  withdraw: boolean;
  date: string;
  note: string;
}

@customElement("screen-goals")
export class ScreenGoals extends LitElement {
  static override styles = css`
    :host {
      display: block;
      max-width: 720px;
    }
    h2 {
      font-size: 1rem;
      font-weight: 600;
      margin: 20px 0 8px;
    }
    ul {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    li.card {
      background: var(--card-background-color);
      border: 1px solid var(--divider-color);
      border-radius: 12px;
      padding: 12px;
    }
    li.card.archived {
      opacity: 0.75;
    }
    .row {
      display: flex;
      align-items: baseline;
      gap: 8px;
      flex-wrap: wrap;
    }
    .row .name {
      font-weight: 500;
      flex: 1;
      min-width: 0;
    }
    .badge {
      display: inline-block;
      font-size: 0.75rem;
      padding: 2px 8px;
      border-radius: 999px;
      border: 1px solid currentColor;
    }
    .badge.joint {
      color: var(--primary-color, #1f6f8b);
    }
    .badge.personal {
      opacity: 0.75;
    }
    .badge.overdue {
      color: var(--error-color, #b4436c);
    }
    .badge.reached {
      color: var(--success-color, #2a9d8f);
    }
    .badge.archived {
      opacity: 0.75;
    }
    .meta {
      font-size: 0.8125rem;
      opacity: 0.7;
      margin-top: 2px;
    }
    .progress {
      margin-top: 8px;
      display: flex;
      align-items: center;
      gap: 16px;
    }
    .progress hp-ring {
      width: 96px;
      flex: none;
    }
    .figures {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 16px;
      margin-top: 0;
      font-size: 0.875rem;
      font-variant-numeric: tabular-nums;
    }
    .figures .suggested {
      font-weight: 600;
    }
    .projection {
      margin-top: 8px;
    }
    .shares {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 8px;
    }
    .chip {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-height: 32px;
      padding: 0 10px;
      border-radius: 999px;
      border: 1px solid var(--divider-color);
      font-size: 0.8125rem;
      font-variant-numeric: tabular-nums;
    }
    .chip .dot {
      width: 10px;
      height: 10px;
      border-radius: 50%;
      flex: none;
    }
    .actions {
      display: flex;
      gap: 8px;
      margin-top: 8px;
      flex-wrap: wrap;
    }
    button {
      min-height: 44px; /* touch target (plan §5) */
      padding: 0 14px;
      font: inherit;
      font-size: 0.875rem;
      color: var(--primary-text-color);
      background: transparent;
      border: 1px solid var(--divider-color);
      border-radius: 8px;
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
    .contributions {
      margin-top: 8px;
      border-top: 1px solid var(--divider-color);
      padding-top: 8px;
    }
    .contributions li {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
      min-height: 44px;
      font-size: 0.875rem;
    }
    .contributions .who {
      flex: 1;
      min-width: 0;
    }
    .contributions .amount {
      font-variant-numeric: tabular-nums;
    }
    .contributions .amount.withdrawal {
      color: var(--error-color, #b4436c);
    }
    .contributions .note {
      width: 100%;
      font-size: 0.8125rem;
      opacity: 0.7;
    }
    .contributions button {
      min-height: 36px;
      padding: 0 10px;
      font-size: 0.8125rem;
    }
    .empty {
      padding: 24px;
      text-align: center;
      opacity: 0.75;
      border: 1px dashed var(--divider-color);
      border-radius: 12px;
    }
    .banner {
      margin: 0 0 12px;
      padding: 10px 12px;
      border-radius: 8px;
      background: color-mix(in srgb, var(--error-color, #b4436c) 15%, transparent);
      border: 1px solid var(--error-color, #b4436c);
      font-size: 0.875rem;
    }
    .banner.success {
      background: color-mix(in srgb, var(--success-color, #2a9d8f) 15%, transparent);
      border-color: var(--success-color, #2a9d8f);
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
    .field input[type="date"],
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
    .toggle {
      display: flex;
      align-items: center;
      gap: 8px;
      min-height: 44px;
      margin-bottom: 12px;
    }
    .toggle input {
      width: 20px;
      height: 20px;
    }
  `;

  @property({ attribute: false })
  ctx: ScreenContext | null = null;

  @state()
  private form: GoalForm = emptyGoalForm(null);

  @state()
  private editorOpen = false;

  @state()
  private contributionForm: ContributionForm | null = null;

  @state()
  private confirmingArchive: Goal | null = null;

  @state()
  private confirmingDelete: Goal | null = null;

  /** Goal id whose contribution history is expanded. */
  @state()
  private expandedId: string | null = null;

  @state()
  private saving = false;

  @state()
  private saved = false;

  @state()
  private error: string | null = null;

  private unsubscribe: (() => void) | null = null;

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.unsubscribe?.();
    this.unsubscribe = null;
  }

  override willUpdate(changed: Map<PropertyKey, unknown>): void {
    if (changed.has("ctx") && this.ctx !== null && this.unsubscribe === null) {
      this.unsubscribe = this.ctx.store.subscribe(() => this.requestUpdate());
    }
  }

  override updated(): void {
    // The goal type select: sync after the options exist (see forms.ts).
    syncSelect(this.shadowRoot, "goal-type", this.form.goalType);
  }

  // --- goal editor -----------------------------------------------------------

  private openEditor(goal: Goal | null): void {
    const ownId = this.ctx?.store.state.session?.member?.id ?? null;
    this.form = goal === null ? emptyGoalForm(ownId) : formFromGoal(goal);
    this.error = null;
    this.saved = false;
    this.editorOpen = true;
    this.ctx?.openDialog("goal-editor", () => {
      this.editorOpen = false;
    });
  }

  private closeEditor(): void {
    this.editorOpen = false;
    this.ctx?.dismissDialog("goal-editor");
  }

  private onSplitChange(event: CustomEvent<{ split: Split }>): void {
    // Adopt the editor's split so a parent re-render hands back the
    // newest object (same lesson as the bill editor).
    this.form = { ...this.form, split: event.detail.split };
  }

  private async saveGoal(): Promise<void> {
    const ctx = this.ctx;
    if (ctx === null || this.saving) {
      return;
    }
    if (this.form.name.trim() === "") {
      this.error = "Give the goal a name.";
      return;
    }
    if (this.form.target === null || this.form.target <= 0) {
      this.error = "Enter a target greater than zero.";
      return;
    }
    if (this.form.targetDate === "") {
      this.error = "Choose a target date.";
      return;
    }
    const problem = goalSplitProblem(this.form.goalType, this.form.split, this.form.plannedMonthly);
    if (problem !== null) {
      this.error = problem;
      return;
    }
    this.saving = true;
    this.error = null;
    const targetDate = this.form.targetDate;
    try {
      if (this.form.id === null) {
        await ctx.store.api.goalCreate({
          goal_type: this.form.goalType,
          name: this.form.name.trim(),
          target: this.form.target,
          target_date: targetDate,
          ...(this.form.plannedMonthly === null
            ? {}
            : { planned_monthly: this.form.plannedMonthly }),
          // A personal goal's split is always owner-only; sending one
          // would be silently dropped, so send none.
          ...(this.form.goalType === "joint" ? { split: this.form.split } : {}),
        });
      } else {
        const updates: Record<string, unknown> = {
          name: this.form.name.trim(),
          target: this.form.target,
          target_date: targetDate,
          planned_monthly: this.form.plannedMonthly,
        };
        if (this.form.goalType === "joint") {
          updates.split = this.form.split;
        }
        await ctx.store.api.goalUpdate(this.form.id, this.form.revision, updates);
      }
      await ctx.store.refresh("goals");
      this.closeEditor();
      this.saved = true;
    } catch (err) {
      this.handleError(err);
    } finally {
      this.saving = false;
    }
  }

  private handleError(err: unknown): void {
    if (err instanceof HomePotApiError && err.code === "conflict") {
      this.error = "This goal changed in another session. Reload and try again.";
      void this.ctx?.store.refresh("goals");
      return;
    }
    this.error = err instanceof Error ? err.message : "Saving failed.";
  }

  // --- contributions ---------------------------------------------------------

  private openContribution(goal: Goal): void {
    this.contributionForm = {
      goalId: goal.id,
      amount: null,
      withdraw: false,
      date: todayIso(),
      note: "",
    };
    this.error = null;
    this.saved = false;
    this.ctx?.openDialog("goal-contribution", () => {
      this.contributionForm = null;
    });
  }

  private async saveContribution(): Promise<void> {
    const ctx = this.ctx;
    const form = this.contributionForm;
    if (ctx === null || form === null || this.saving) {
      return;
    }
    if (form.amount === null || form.amount <= 0) {
      this.error = "Enter an amount greater than zero.";
      return;
    }
    this.saving = true;
    this.error = null;
    try {
      await ctx.store.api.contributionAdd(
        form.goalId,
        form.withdraw ? -form.amount : form.amount,
        form.date,
        form.note,
      );
      await ctx.store.refresh("goals");
      this.contributionForm = null;
      ctx.dismissDialog("goal-contribution");
      this.saved = true;
    } catch (err) {
      this.error = err instanceof Error ? err.message : "Saving the contribution failed.";
    } finally {
      this.saving = false;
    }
  }

  private async deleteContribution(contribution: Contribution): Promise<void> {
    const ctx = this.ctx;
    if (ctx === null) {
      return;
    }
    try {
      await ctx.store.api.contributionDelete(contribution.id);
      await ctx.store.refresh("goals");
    } catch (err) {
      this.error = err instanceof Error ? err.message : "Deleting failed.";
    }
  }

  // --- archive / delete -------------------------------------------------------

  private async archiveGoal(goal: Goal): Promise<void> {
    const ctx = this.ctx;
    if (ctx === null) {
      return;
    }
    this.confirmingArchive = null;
    ctx.dismissDialog("goal-archive");
    try {
      await ctx.store.api.goalArchive(goal.id);
      await ctx.store.refresh("goals");
    } catch (err) {
      this.error = err instanceof Error ? err.message : "Archiving failed.";
    }
  }

  private async restoreGoal(goal: Goal): Promise<void> {
    const ctx = this.ctx;
    if (ctx === null) {
      return;
    }
    try {
      await ctx.store.api.goalUpdate(goal.id, goal.revision, { archived: false });
      await ctx.store.refresh("goals");
    } catch (err) {
      this.handleError(err);
    }
  }

  private async deleteGoal(goal: Goal): Promise<void> {
    const ctx = this.ctx;
    if (ctx === null) {
      return;
    }
    this.confirmingDelete = null;
    ctx.dismissDialog("goal-delete");
    try {
      await ctx.store.api.goalDelete(goal.id);
      await ctx.store.refresh("goals");
    } catch (err) {
      this.error = err instanceof Error ? err.message : "Deleting failed.";
    }
  }

  // --- rendering ---------------------------------------------------------------

  /**
   * The projection line (plan §5 Goals chart): where the goal lands if
   * contributions follow the suggested monthly rate. Hidden once the
   * target is reached or the date has passed — a projection of a past
   * deadline is not a projection.
   */
  private renderProjection(goal: Goal, reached: boolean): TemplateResult {
    if (reached || goal.overdue || goal.suggested_monthly <= 0) {
      return html``;
    }
    const months = monthsUntil(goal.target_date, new Date());
    if (months < 1) {
      return html``;
    }
    return html`
      <div class="projection">
        <hp-projection
          .saved=${goal.saved}
          .target=${goal.target}
          .monthly=${goal.suggested_monthly}
          .months=${months}
        ></hp-projection>
        <p class="meta">
          Projection at the suggested ${formatMoney(goal.suggested_monthly)}/month over ${months}
          month${months === 1 ? "" : "s"}.
        </p>
      </div>
    `;
  }

  private renderGoal(goal: Goal): TemplateResult {
    const ctx = this.ctx;
    if (ctx === null) {
      return html`<li></li>`;
    }
    const store = ctx.store;
    const ownId = store.state.session?.member?.id ?? null;
    const percent = progressPercent(goal.saved, goal.target);
    const reached = goal.saved >= goal.target;
    const contributions = store.state.contributions
      .filter((c) => c.goal_id === goal.id)
      .sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
    const expanded = this.expandedId === goal.id;
    return html`
      <li class="card ${goal.archived ? "archived" : ""}">
        <div class="row">
          <span class="name">${goal.name}</span>
          <span class="badge ${goal.type}"> ${goal.type === "joint" ? "Joint" : "Personal"} </span>
          ${goal.archived ? html`<span class="badge archived">Archived</span>` : ""}
          ${
            goal.overdue && !reached
              ? html`<span class="badge overdue">Overdue</span>`
              : reached
                ? html`<span class="badge reached">Target reached</span>`
                : ""
          }
        </div>
        <div class="meta">Target ${formatMoney(goal.target)} by ${dateLabel(goal.target_date)}</div>
        <div class="progress">
          <hp-ring
            .fraction=${goal.target > 0 ? goal.saved / goal.target : 0}
            .colour=${goal.overdue ? FILLS.berry : FILLS.teal}
            .caption=${`${percent}%`}
          ></hp-ring>
          <div class="figures">
            <span>${formatMoney(goal.saved)} of ${formatMoney(goal.target)}</span>
            ${
              goal.planned_monthly !== null
                ? html`<span>Planned ${formatMoney(goal.planned_monthly)}/month</span>`
                : ""
            }
            ${
              reached
                ? html`<span class="suggested">Saved in full 🎉</span>`
                : goal.overdue
                  ? html`<span class="suggested">The target date has passed</span>`
                  : html`<span class="suggested"
                      >Suggested ${formatMoney(goal.suggested_monthly)}/month</span
                    >`
            }
          </div>
        </div>
        ${
          goal.suggested_shares !== null
            ? html`<div class="shares">
                ${Object.entries(goal.suggested_shares).map(([memberId, pence]) =>
                  this.renderShareChip(memberId, pence),
                )}
              </div>`
            : ""
        }
        ${this.renderProjection(goal, reached)}
        <div class="actions">
          ${
            goal.archived
              ? html`<button @click=${() => void this.restoreGoal(goal)}>Restore</button>`
              : html`<button class="primary" @click=${() => this.openContribution(goal)}>
                    Add money
                  </button>
                  <button @click=${() => this.openEditor(goal)}>Edit</button>
                  <button
                    @click=${() => {
                      this.confirmingArchive = goal;
                      ctx.openDialog("goal-archive", () => {
                        this.confirmingArchive = null;
                      });
                    }}
                  >
                    Archive
                  </button>`
          }
          <button
            class="danger"
            @click=${() => {
              this.confirmingDelete = goal;
              ctx.openDialog("goal-delete", () => {
                this.confirmingDelete = null;
              });
            }}
          >
            Delete
          </button>
          <button
            aria-expanded=${expanded ? "true" : "false"}
            @click=${() => {
              this.expandedId = expanded ? null : goal.id;
            }}
          >
            ${expanded ? "Hide history" : `History (${contributions.length})`}
          </button>
        </div>
        ${
          expanded
            ? html`<div class="contributions">
                ${
                  contributions.length === 0
                    ? html`<p class="meta">No contributions yet.</p>`
                    : html`<ul>
                        ${contributions.map((c) => this.renderContribution(c, ownId))}
                      </ul>`
                }
              </div>`
            : ""
        }
      </li>
    `;
  }

  private renderShareChip(memberId: string, pence: number): TemplateResult {
    const store = this.ctx?.store;
    return html`
      <span class="chip">
        <span
          class="dot"
          style="background:${store?.memberColour(memberId) ?? "#888888"}"
          aria-hidden="true"
        ></span>
        ${store?.memberName(memberId) ?? "Former member"} ${formatMoney(pence)}
      </span>
    `;
  }

  private renderContribution(contribution: Contribution, ownId: string | null): TemplateResult {
    const store = this.ctx?.store;
    const withdrawal = contribution.amount < 0;
    return html`
      <li>
        <span class="who">
          ${store?.memberName(contribution.member_id) ?? "Former member"} · ${contribution.date}
        </span>
        <span class="amount ${withdrawal ? "withdrawal" : ""}">
          ${withdrawal ? "−" : ""}${formatMoney(Math.abs(contribution.amount))}
        </span>
        ${
          contribution.member_id === ownId
            ? html`<button
                aria-label=${`Delete this contribution of ${formatMoney(Math.abs(contribution.amount))}`}
                @click=${() => void this.deleteContribution(contribution)}
              >
                Delete
              </button>`
            : ""
        }
        ${contribution.note !== "" ? html`<span class="note">${contribution.note}</span>` : ""}
      </li>
    `;
  }

  private renderGoalEditor(): TemplateResult {
    const ctx = this.ctx;
    if (ctx === null) {
      return html``;
    }
    const store = ctx.store;
    const activeMembers = store.state.roster.filter((m) => m.active);
    const isJoint = this.form.goalType === "joint";
    const editing = this.form.id !== null;
    return html`
      <hp-dialog
        .open=${this.editorOpen}
        title=${editing ? "Edit goal" : "Add goal"}
        confirm-label=${this.saving ? "Saving…" : "Save"}
        @dialog-confirm=${() => void this.saveGoal()}
        @dialog-close=${this.closeEditor}
      >
        ${this.error !== null ? html`<p class="banner" role="alert">${this.error}</p>` : ""}
        <div class="field">
          <label for="goal-name">Name</label>
          <input
            id="goal-name"
            type="text"
            .value=${this.form.name}
            @input=${(event: Event) => {
              this.form = { ...this.form, name: (event.target as HTMLInputElement).value };
            }}
          />
        </div>
        <div class="field">
          <label>Goal type</label>
          ${
            editing
              ? html`<p class="meta">
                  ${this.form.goalType === "joint" ? "Joint" : "Personal"} — a goal's type is fixed
                  at creation.
                </p>`
              : html`<select
                  id="goal-type"
                  aria-label="Goal type"
                  @change=${(event: Event) => {
                    const goalType = (event.target as HTMLSelectElement).value as
                      "personal" | "joint";
                    // A joint goal starts from an equal split of the
                    // household; a personal one belongs to its owner.
                    const ownId = store.state.session?.member?.id ?? null;
                    this.form = {
                      ...this.form,
                      goalType,
                      split:
                        goalType === "joint"
                          ? {
                              method: "equal",
                              participants: ownId === null ? [] : [ownId],
                              values: [],
                            }
                          : this.form.split,
                    };
                  }}
                >
                  <option value="personal">Personal (only you can see it)</option>
                  <option value="joint">Joint (visible to everyone)</option>
                </select>`
          }
        </div>
        <div class="field">
          <hp-money-input
            label="Target"
            required
            .value=${this.form.target}
            @money-change=${(event: CustomEvent<{ value: number | null }>) => {
              this.form = { ...this.form, target: event.detail.value };
            }}
          ></hp-money-input>
        </div>
        <div class="field">
          <label for="goal-target-date">Target date</label>
          <input
            id="goal-target-date"
            type="date"
            .value=${this.form.targetDate}
            @change=${(event: Event) => {
              this.form = {
                ...this.form,
                targetDate: (event.target as HTMLInputElement).value,
              };
            }}
          />
        </div>
        <div class="field">
          <hp-money-input
            label="Planned monthly (optional)"
            .value=${this.form.plannedMonthly}
            @money-change=${(event: CustomEvent<{ value: number | null }>) => {
              this.form = { ...this.form, plannedMonthly: event.detail.value };
            }}
          ></hp-money-input>
        </div>
        ${
          !isJoint
            ? html`<p class="meta">
                A personal goal is visible only to you — including to HomePot admins — and its
                contributions are yours alone.
              </p>`
            : html`<hp-split-editor
                .members=${activeMembers}
                .amount=${this.form.plannedMonthly ?? 0}
                .value=${this.form.split}
                .previewIncome=${(amount: number, split: Split) =>
                  store.api.previewSplit(amount, split).then((r) => r.shares)}
                @split-change=${this.onSplitChange}
              ></hp-split-editor>`
        }
        ${
          isJoint
            ? html`<p class="meta">
                Joint goals are visible to every member, and every member can add money to them.
              </p>`
            : ""
        }
      </hp-dialog>
    `;
  }

  private renderContributionDialog(): TemplateResult {
    const ctx = this.ctx;
    const form = this.contributionForm;
    if (ctx === null || form === null) {
      return html``;
    }
    const goal = ctx.store.state.goals.find((g) => g.id === form.goalId);
    return html`
      <hp-dialog
        .open=${true}
        title=${form.withdraw ? "Withdraw from goal" : `Add money to ${goal?.name ?? "goal"}`}
        confirm-label=${this.saving ? "Saving…" : "Save"}
        @dialog-confirm=${() => void this.saveContribution()}
        @dialog-close=${() => {
          this.contributionForm = null;
          ctx.dismissDialog("goal-contribution");
        }}
      >
        ${this.error !== null ? html`<p class="banner" role="alert">${this.error}</p>` : ""}
        <div class="toggle">
          <input
            id="goal-withdraw"
            type="checkbox"
            .checked=${form.withdraw}
            @change=${(event: Event) => {
              this.contributionForm = {
                ...form,
                withdraw: (event.target as HTMLInputElement).checked,
              };
            }}
          />
          <label for="goal-withdraw">Withdraw (take money back out)</label>
        </div>
        <div class="field">
          <hp-money-input
            label="Amount"
            required
            .value=${form.amount}
            @money-change=${(event: CustomEvent<{ value: number | null }>) => {
              this.contributionForm = { ...form, amount: event.detail.value };
            }}
          ></hp-money-input>
        </div>
        <div class="field">
          <label for="goal-contribution-date">Date</label>
          <input
            id="goal-contribution-date"
            type="date"
            .value=${form.date}
            @change=${(event: Event) => {
              this.contributionForm = {
                ...form,
                date: (event.target as HTMLInputElement).value,
              };
            }}
          />
        </div>
        <div class="field">
          <label for="goal-contribution-note">Note (optional)</label>
          <input
            id="goal-contribution-note"
            type="text"
            .value=${form.note}
            @input=${(event: Event) => {
              this.contributionForm = {
                ...form,
                note: (event.target as HTMLInputElement).value,
              };
            }}
          />
        </div>
      </hp-dialog>
    `;
  }

  override render(): TemplateResult {
    const ctx = this.ctx;
    if (ctx === null) {
      return html`<p>Loading…</p>`;
    }
    const store = ctx.store;
    const { state } = store;
    const own = state.session?.member;
    if (state.session !== null && own === null) {
      return html`
        <div class="empty">
          <p>You are not a HomePot member yet.</p>
          <p>Ask an admin to turn you on in Settings → Members.</p>
        </div>
      `;
    }
    if (own !== undefined && own !== null && !own.active) {
      return html`<div class="empty"><p>HomePot is turned off for you.</p></div>`;
    }
    const active = state.goals.filter((g) => !g.archived);
    const archived = state.goals.filter((g) => g.archived);
    return html`
      ${
        state.error !== null
          ? html`<p class="banner" role="alert">
              ${state.error}
              <button @click=${() => void store.refresh("goals")}>Retry</button>
            </p>`
          : ""
      }
      ${this.saved ? html`<p class="banner success" role="status">Saved.</p>` : ""}
      ${
        state.loading
          ? html`<p role="status">Loading…</p>`
          : html`<h2>Goals</h2>
              ${
                active.length === 0
                  ? html`<div class="empty">
                      <p>No goals yet.</p>
                      <p>
                        A goal is something you are saving towards — a trip, a car, a rainy-day
                        fund. Personal goals stay private to you; joint goals are shared with the
                        whole household.
                      </p>
                      <p>
                        <button class="primary" @click=${() => this.openEditor(null)}>
                          Add your first goal
                        </button>
                      </p>
                    </div>`
                  : html`<ul>
                      ${active.map((goal) => this.renderGoal(goal))}
                    </ul>`
              }
              <p>
                <button class="primary" @click=${() => this.openEditor(null)}>+ Add goal</button>
              </p>
              ${
                archived.length === 0
                  ? ""
                  : html`<h2>Archived</h2>
                      <ul>
                        ${archived.map((goal) => this.renderGoal(goal))}
                      </ul>`
              }`
      }
      ${this.renderGoalEditor()} ${this.renderContributionDialog()}

      <hp-dialog
        .open=${this.confirmingArchive !== null}
        title="Archive this goal?"
        confirm-label="Archive"
        @dialog-confirm=${() => {
          const goal = this.confirmingArchive;
          if (goal !== null) {
            void this.archiveGoal(goal);
          }
        }}
        @dialog-close=${() => {
          this.confirmingArchive = null;
          ctx.dismissDialog("goal-archive");
        }}
      >
        <p>
          The goal moves to the archived list. Its history and contributions stay; you can restore
          it any time.
        </p>
      </hp-dialog>

      <hp-dialog
        .open=${this.confirmingDelete !== null}
        title="Delete this goal?"
        confirm-label="Delete"
        @dialog-confirm=${() => {
          const goal = this.confirmingDelete;
          if (goal !== null) {
            void this.deleteGoal(goal);
          }
        }}
        @dialog-close=${() => {
          this.confirmingDelete = null;
          ctx.dismissDialog("goal-delete");
        }}
      >
        <p>
          This removes the goal and all its contributions. Only do this for mistakes — archiving
          keeps the history.
        </p>
      </hp-dialog>
    `;
  }
}

/** Re-exported so tests can build form states without the DOM. */
export { emptyGoalForm, formFromGoal };
export type { GoalForm };

declare global {
  interface HTMLElementTagNameMap {
    "screen-goals": ScreenGoals;
  }
}
