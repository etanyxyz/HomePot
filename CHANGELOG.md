# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/); HomePot adheres to
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.3.0] - 2026-12-29

Owner feedback round 3: no bill due-status badges, a Shared | Personal
Overview, private personal bills, and Bills filters that drive the
charts.

### Added

- **Shared | Personal Overview toggle** (remembered in the browser):
  Shared shows shared bills only — the pot total by category, due list,
  category donut and twelve-month trends. Personal shows your own
  expenses — your share of all bills (shared bills plus your own
  personal bills) — in the same cards. Personal bills stay out of the
  shared pot and shared trends.
- **Personal bills**: a bill whose split has only one participant is
  that member's personal bill and is private to them everywhere —
  listings, calendar, month entries, summaries, trends, sensors,
  reminders and entry edits; another member sees it as not found. A
  member cannot create or assign a personal bill for someone else.
  Existing shared bills stay shared.
- **Personal pot table view** with a Your share column; the shared pot
  keeps Category | Total | Your share.

### Changed

- **Bill due-status badges removed** from the Overview due list: no
  Overdue, Due soon or plain Due chips — each row shows name, date and
  amount. Goal overdue badges and due-date reminders are unchanged.
- **Bills filters drive the charts**: search, category and member
  filters now apply to both the By category donut and Share per member
  bars (plus their table alternatives). The member filter matches bills
  where they are a participant and shows every participant's share of
  those bills. The heading shows "· filtered" when a filter is active,
  and matching nothing shows "No matching bills.".
- Household sensors cover shared bills only (personal bills never
  publish); reminder privacy follows the same visibility rules.

### Fixed

- Bills tab filters previously affected only the bill list and left the
  charts unfiltered.

## [1.2.0] - 2026-12-29

Owner feedback round 3: the pot redesigned as a glass jar, and the
table view now shows each member their own share.

### Changed

- **The pot** on the Overview is drawn as a proper glass jar — neck,
  lip, open mouth, rounded base and a ground shadow — with category
  bands inset inside the glass, small gaps between them, rounded base
  corners, a subtle bevel and a liquid-surface highlight, plus vertical
  glass glints over the layers. Tiny categories keep a minimum visible
  band height. The total is larger and a compact legend row under it
  names each category with its amount. The empty state still offers
  "Add a bill".
- **Table view** now has a **Your share** column (categories plus a
  **Total** footer row); ``summary/household`` returns the caller's
  share per category and in total.
- SVG geometry stays pure and unit-tested (water-filled band heights,
  gaps, corner radii, bevel paths); bevel tints are computed from the
  category colour (no SVG gradients inside shadow DOM).

## [1.1.1] - 2026-12-29

### Fixed

- Removed the last paid-tracking wording from the bill editor: the
  delete and end-bill dialogs and the delete fallback error message no
  longer mention paid shares (feedback round 2 follow-up; the bundle is
  rebuilt).

## [1.1.0] - 2026-12-29

Owner feedback round 2: HomePot tracks planned household expenses, not
payments — a new Calendar tab, no paid tracking, and the Budget's
Monthly/Yearly switch now drives the chart.

### Added

- **Calendar tab** (fifth main tab, `/homepot/calendar`): a Monday-first
  month grid showing which days bills come out — each day lists the
  bills due with their household amount, with previous/next month and
  the month's grand total. Fetched per month; member-guarded like every
  other screen.

### Changed

- **Bills tab** — the month's "due" list is gone; the tab shows the two
  at-a-glance charts (by category, share per member), the list of every
  bill with your own share, the month switcher and the search/filters.
- **The pot** on the Overview is the month's grand total of all bills
  by category (the jar stays, fully filled) — no paid/still-to-pay
  split; the table view lists categories and totals only.
- **My money** — the Yearly switch now also scales the income Sankey
  and its caption; the This month table shows your shares due only.
- **Overview** due list keeps the date-based badges (Overdue, Due soon)
  and links to the Calendar instead of "tick paid".

### Removed

- **Payment tracking**: paid ticks and the paid-date state, "Skip this
  one", the `entries/set_share_paid` and `entries/skip` commands, and
  the "Unpaid this month" sensor. Store migration `(1,4)` → `(1,5)`
  drops the stored `paid` and `skipped` entry fields (`overridden`
  stays — a single occurrence can still be edited directly). Deleting a
  bill is no longer blocked by paid shares; reminders go by due date
  only.

## [1.0.1] - 2026-12-29

Fixes from the owner's first real-use session (`docs/FEEDBACK.md`), plus
the two plan §4 recalculation gaps found while investigating them.

### Fixed

- **Editing a bill's schedule now moves its entries at once.** Changing
  the first due date, frequency, one-off flag or end date re-syncs the
  current month's entries: stale unpaid entries are dropped and the new
  schedule's entries created immediately (plan §4: entries are created
  after any bill change) — no more waiting for the midnight sync, which
  left Overview and My money empty in the meantime.
- **A recurring bill due later this month counts in the Budget view.**
  "Active recurring bills" now uses a month-overlap rule, so a bill
  anchored later this month (or one that ended earlier this month) is
  in My money's recurring share, the left-over figure and the
  monthly/yearly sensors.
- **Repeats no longer resets to Weekly when editing.** Selects are
  synced after their options exist (the "Repeats" picker on bills and
  incomes, the goal type, the Bills filters and the reminder-target
  picker).
- **Unchecking "One-off"** on a one-off bill or income now starts from
  Monthly instead of failing with "frequency is required".
- **Goal target is a real date picker.** The goal editor's target uses
  a native date input (labelled "Target date") instead of a month input
  that Firefox renders as free text; the goal card shows the full date.

### Added

- **Save feedback**: the bill editor shows a "Saved." confirmation, and
  My money and Goals confirm their dialog saves the same way.
- **Your share on the Bills list**: each bill shows the member's own
  share beside the total (e.g. £995.00 total · Your share £545.00).
- **Plan §4 recalculation gaps**: changing the income-sharing consent
  recalculates unpaid income-method entries; turning a member off (or
  erasing them) recalculates equal and income splits among the
  remaining active participants and flags percent/amount splits "Needs
  review" (no new entries until fixed). The member-off confirmation
  now also lists affected joint goals, and the Overview's needs-review
  note explains both causes.

## [1.0.0] - 2026-12-28

The first full release: everything the plan promises, demonstrated on a
sandbox Home Assistant instance with made-up data only.

### Added

- **Domain maths** (`domain/`): pence-only money with annual/monthly
  conversion, recurrence and due dates, equal/income/percent/amount
  splits, entry generation with backfill and month rollover, goal
  projections and suggestions — 100% branch coverage.
- **Storage and security** (`store.py`, `api/`): one versioned store
  file with additive migrations; every command authenticated over
  WebSockets with allow-listed views — members, other members' private
  data and turned-off members are each denied their own way.
- **Income and bills**: own incomes, recurring and one-off bills,
  per-month entries, paying/skipping/overriding, split previews,
  affected-bill warnings when a member is turned off.
- **The panel** (Lit, committed bundle): Overview (pot, due list,
  charts), Bills, My money (private left-over figures), Goals,
  Settings — phone and desktop, light and dark, keyboard usable,
  labelled controls, focus-trapped dialogs, table alternatives for
  every chart.
- **Goals**: joint goals with rings, suggestions and contributions;
  personal goals invisible to everyone but their owner.
- **Reminders and sensors** (plan §6): per-member notify targets
  discovered live from the instance, one claim-per-entry sweep that
  never double-sends; opt-in household sensors with a visibility
  warning whose removal leaves no trace.
- **Erase all data** (plan §7): admin-only, typed confirmation — the
  only way to delete the household's data; removing the integration
  keeps it.
- **Documentation**: this README, `docs/PLAN.md`, `docs/PROGRESS.md`,
  `docs/TESTING.md`, screenshots of every screen in both themes.

### Privacy

No income, personal goal or left-over figure ever reaches an entity
state, an event payload, a log line or the diagnostics; published
sensors carry household figures only and are off until an admin turns
them on.

## [0.1.0-beta.1] - 2026-12-28

### Added

- Phase 0 skeleton: integration package (`homepot`) with config flow and
  sidebar panel registration, empty Lit panel, brand icon, CI workflows
  (validate / test / release), pinned Python and Node toolchains.