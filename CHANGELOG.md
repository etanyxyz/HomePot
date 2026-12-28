# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/); HomePot adheres to
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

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