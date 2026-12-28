# HomePot: build plan

HomePot is a household finance manager that runs inside Home Assistant (HA) and is installed through the built-in Marketplace.

- Repository: https://github.com/etanyxyz/HomePot (public, MIT licence, one initial commit, README still says `# placeholder`)
- Audience: one household, added to the Marketplace by link
- Plan date: 28 December 2026. Versions below were current then. Re-check them at Phase 0.

## Project rules

These apply to every task, alongside your global rules.

1. Touch only the Agent Sandbox. Before your first change in a session, confirm `ha-mcp` points at it. If you cannot, stop and ask.
2. The repository is public. Never commit tokens, passwords, webhook URLs, IP addresses, `.storage` files or real financial data.
3. Money is integer pence, never floats.
4. Verify Home Assistant APIs against current official docs, not memory or HACS-era examples.
5. Do one phase at a time. A task is done only when you have run its test and seen it pass. Record results in `docs/PROGRESS.md`, and read that file at the start of each session.
6. Do not add features outside this plan or weaken a test to make it pass.
7. Stop and ask the owner when the plan conflicts with current Home Assistant behaviour, or a change would delete or rewrite stored data or Git history.
8. Keep code typed and linted (`ruff`, `mypy`, strict TypeScript, ESLint, Prettier), with business rules in `domain/`.

---

## 1. Scope

### In version 1.0

| Area | Behaviour |
|---|---|
| Users | Members are linked to HA user accounts. An HA admin turns them on or off in HomePot's settings |
| Income | Take-home pay only, GBP. Recurring or one-off (a bonus, for example) |
| Bills | Shared by the household. Recurring or one-off |
| Frequencies | Weekly, fortnightly, every 4 weeks, monthly, quarterly, annual |
| Splits | Equal, proportional to income, custom percentages, custom amounts |
| History | Month by month, with paid ticks |
| Savings goals | Personal or joint, tracked as manual contributions |
| Reminders | Bill due notifications, per member |
| Visuals | Charts and a "pot" overview, light and dark themes, mobile and desktop |

### Not in version 1.0

Bank import, gross pay or tax calculation, debt tracking, settling up who owes whom, multiple currencies, multiple households, languages other than English. Do not add these.

### Privacy rules

1. A member's income, personal goals and "left over" figure are visible only to that member, **including against HomePot admins**.
2. Bills, their splits, paid ticks and joint goals are visible to all active members.
3. **Income-proportional splits reveal salary ratios.** With two people, either one can work out the other's exact pay. So:
   - Each member has a setting `share_income_for_splits`, default off, that only they can change.
   - A proportional split is allowed only when every participant has it on.
   - The setting's text must say: "Others in a proportional split can work out your income from your share."
   - If a member turns it off, their proportional bills and goals change to equal for unpaid current and future entries, and are flagged "Needs review". Past entries stay, and the text says that past shares remain visible.
4. A combined household income figure is shown only when **every** active member has that setting on. Otherwise one member could subtract their own pay from the total.
5. Private data never goes into HA entity states, events, logs, diagnostics or shared notifications.
6. This is privacy within the app, not encryption. Anyone with file or backup access to HA can read the stored data. State this in the README.

---

## 2. Architecture

One custom integration, domain `homepot`, with its own sidebar panel.

| Layer | Choice | Reason |
|---|---|---|
| Backend | Python, HA custom integration | Required by HA |
| Storage | `homeassistant.helpers.storage.Store`, versioned | Included in HA backups, survives integration updates, no extra service |
| API | Custom WebSocket commands | Uses HA's login, so the server knows who is asking |
| Frontend | TypeScript and Lit 3 | Same model as the HA frontend |
| Charts | Apache ECharts 6, tree-shaken | Donut, bar, line, gauge and Sankey in one library |
| Build | Vite, one ES module output | No CDN, works offline |
| Tests | pytest with `pytest-homeassistant`, Vitest, Playwright | Unit, integration and browser |

No third-party Python requirements. No external network calls. No external fonts.

### Data flow

```
Panel (Lit) --WebSocket--> api/ (authorise) --> services/ (rules) --> domain/ (pure maths)
                                                     |
                                                store (Store)
```

`domain/` imports nothing from Home Assistant. All money, date and split logic lives there.

### Repository layout

```
HomePot/
├── README.md  CHANGELOG.md  LICENSE
├── hacs.json
├── pyproject.toml
├── docs/            PLAN.md  PROGRESS.md  TESTING.md
├── custom_components/homepot/
│   ├── __init__.py  manifest.json  const.py  config_flow.py
│   ├── store.py  coordinator.py  scheduler.py  notify.py
│   ├── sensor.py  diagnostics.py
│   ├── domain/      money.py  recurrence.py  splits.py  goals.py  summary.py  models.py
│   ├── services/    members.py  incomes.py  bills.py  entries.py  goals.py
│   ├── api/         __init__.py  auth.py  one module per area
│   ├── translations/en.json
│   ├── brand/       icon.png (256)  icon@2x.png (512)
│   └── www/         homepot-panel.js   (built, committed)
├── frontend/
│   ├── package.json  tsconfig.json  vite.config.ts
│   ├── src/         app/  pages/  components/  charts/  api/  styles/  util/
│   └── test/
├── tests/           unit/  integration/  e2e/
└── .github/workflows/  validate.yml  test.yml  release.yml
```

---

## 3. Home Assistant integration details

Confirm every API against the current docs before using it. They changed during 2026.

### manifest.json

Include `domain`, `name` ("HomePot"), `version`, `codeowners` (`@etanyxyz`), `config_flow: true`, `single_config_entry: true`, `documentation`, `issue_tracker`, `iot_class: "calculated"`, `integration_type: "service"`, `dependencies: ["http", "frontend", "panel_custom"]`, `requirements: []`. Add `categories` from the official category list if one fits; do not invent one.

### hacs.json

```json
{ "name": "HomePot", "homeassistant": "2026.12.0" }
```

Raise the minimum if testing shows a newer version is needed.

### Panel registration

- In `async_setup`: register `www/` at the URL path `/homepot_static` with `hass.http.async_register_static_paths`, with `cache_headers=False`.
- In `async_setup_entry`: call `panel_custom.async_register_panel` with `frontend_url_path="homepot"`, `webcomponent_name="homepot-panel"`, `sidebar_title="HomePot"`, `sidebar_icon="mdi:piggy-bank"`, `require_admin=False`, `embed_iframe=False`, and `module_url="/homepot_static/homepot-panel.js?v=<manifest version>"`.
- On unload: `frontend.async_remove_panel`.

### WebSocket API

- Declare schemas the way the current developer docs do (they use `probatio`).
- Every command takes identity **only** from `connection.user.id`. Never accept the caller's identity from the message.
- Every command checks: entry loaded, caller is an active member (or HA admin for member management), caller may see or change that record.
- Return private fields only to their owner. Build responses from an allow-list of fields; never return a raw store record.
- Error codes: `not_loaded`, `not_member`, `forbidden`, `not_found`, `invalid`, `conflict`. A request for someone else's private record returns `not_found`.

| Group | Commands (prefix `homepot/`) |
|---|---|
| Session | `session/get`, `subscribe` |
| Members (admin) | `members/candidates`, `members/list`, `members/set_active`, `members/erase` |
| Own profile | `profile/update` |
| Income (own only) | `incomes/list`, `create`, `update`, `end`, `delete` |
| Bills | `bills/list`, `create`, `update`, `end`, `delete`, `preview_split` |
| Month | `month/get`, `entries/set_share_paid`, `entries/update`, `entries/skip` |
| Goals | `goals/list`, `create`, `update`, `archive`, `delete`, `contributions/add`, `contributions/delete` |
| Dashboard | `summary/household`, `summary/me`, `summary/trends` |

`subscribe` sends only `{"changed": "<area>"}`. The client then refetches. This keeps private data out of broadcasts.

Updates carry the record's `revision`. A stale revision returns `conflict`, and the UI offers to reload. Serialise all writes behind one `asyncio.Lock`.

### Data model

All ids are UUIDs. All money is an **integer number of pence**. Percentages are integer basis points (10000 = 100%). Dates are ISO `YYYY-MM-DD` in HA's local time zone.

| Record | Fields |
|---|---|
| Member | id, ha_user_id, display_name, colour, active, share_income_for_splits, notify_target, remind_days_before, remind_time |
| Income | id, member_id, name, amount, frequency or `one_off`, anchor_date, end_date, revision |
| Bill | id, name, category, amount, frequency or `one_off`, anchor_date, end_date, split, needs_review, notes, revision |
| Split | method (`equal`, `income`, `percent`, `amount`), participants in order, values |
| Entry (one dated occurrence of a bill) | id, bill_id, due_date, name, category, amount, shares {member_id: pence}, paid {member_id: date}, skipped, overridden |
| Goal | id, type (`personal`, `joint`), owner_id, name, target, target_date, planned_monthly, split, archived, revision |
| Contribution | id, goal_id, member_id, amount (negative for a withdrawal), date, note |
| Settings | publish_sensors (default false) |

Store key `homepot`, with `version` and `minor_version` and a migration function. Never silently reset data that fails to load: raise, create a repair issue and leave the file untouched.

Save a new income amount as an end date on the old record plus a new record, so past months stay correct.

---

## 4. Business rules (implement test-first)

### Frequency conversion

`annual = amount × n`, `monthly = annual ÷ 12`, rounded half up to a penny.

| Frequency | n |
|---|---|
| weekly | 52 |
| fortnightly | 26 |
| every 4 weeks | 13 |
| monthly | 12 |
| quarterly | 4 |
| annual | 1 |

One-off items have no monthly average. They count only in the month they fall due.

### Two views, clearly labelled

- **Budget:** averaged figures. A Monthly / Yearly switch applies to it.
- **This month:** what actually falls due. An annual bill appears in its own month; a 4-weekly bill can appear twice.

### Recurrence

Always calculate from the anchor date, never from the previous occurrence. A bill anchored on 31 January is due 28 February (29 in leap years) and then 31 March.

### Splits

- Split with the largest remainder method. Ties go by participant order. Shares always add up exactly to the total.
- `percent` must total 10000. `amount` must total the bill amount.
- `income` uses each participant's recurring income, as a monthly figure, effective on the due date. One-off income is ignored. A participant with no income pays 0. If all have none, use equal and flag "Needs review".
- In the Budget view, split the monthly figure and the yearly figure separately. A member's yearly share may differ from 12 × monthly by a few pence. That is expected.

### Entries and history

- Create entries for the current month at setup, at each local midnight and after any bill change. Creation is idempotent on (bill_id, due_date).
- If HA was off, backfill missed months, but never before the later of the bill's anchor date and the month the bill was created.
- Future months are calculated for preview and not stored.
- Editing a bill recalculates unpaid, non-overridden entries from the current month onwards. An entry with any paid share, or from a past month, never changes unless edited directly.
- Editing income or consent recalculates unpaid proportional entries from the current month onwards.
- "End bill" keeps history. "Delete" is offered only when no share was ever paid; otherwise offer "End bill".

### Members

- Candidates come from `hass.auth.async_get_users()`, excluding system-generated and inactive users. Accounts such as an agent or a wall tablet are simply not enabled.
- HA admins can open member management even if they are not members. The first admin to open HomePot gets a setup screen.
- Turning a member off: hide them from pickers, keep all their data, show them the "HomePot is turned off for you" screen. Before confirming, list the affected bills and joint goals. Equal and income splits recalculate among the rest. Percent and amount splits are flagged "Needs review" and create no new entries until fixed; show the flag prominently on the Overview.
- A deleted HA account appears as "Former member". An admin can erase that member's private data without seeing it. History keeps their past shares.

### Goals

- `saved = sum(contributions)`.
- `months = (target_year − year) × 12 + (target_month − month) + 1`
- `suggested = ceil((target − saved) ÷ months)`, never below 0. A past target date shows "Overdue".
- Joint goals use the split methods above to suggest each member's amount. The same income consent applies.
- Only the contributor can delete their own contribution. All contributions to joint goals are visible.

### Left over (own view only)

`recurring income − own share of recurring bills − own planned goal contributions`, as monthly figures. The This month view also includes one-off income and one-off bill shares.

### Required test cases

| Case | Expected |
|---|---|
| £100.00 split equally, 3 people | 33.34, 33.33, 33.33 |
| £600 annual | £50.00 monthly |
| £10 weekly | £43.33 monthly |
| £100 every 4 weeks | £108.33 monthly |
| Incomes £3,000 and £2,000, bill £1,000, income split | £600, £400 |
| £1,250 at 70% / 30% | £875, £375 |
| Every 4 weeks from 1 Jan 2027 | two entries in January 2027 (1st and 29th) |
| Monthly from 31 Jan 2027 | 28 Feb, 31 Mar |
| Goal needs £1,000, today Dec 2026, target Sep 2027 | £100 a month |

Also property-test that shares always sum to the total.

---

## 5. User interface

### Navigation

| Screen | Content |
|---|---|
| Overview | The pot, this month's due list, goal rings, anything needing review |
| Bills | List with search, category and member filters; month switcher; paid ticks; add and edit |
| Goals | Joint goals and your own; progress, projection, add money |
| My money | Your income, shares, left over, Sankey of where it goes |
| Settings | Profile, income sharing, reminders; admins also see members, sensors, erase all data |

- Narrow screens: bottom bar (four screens), Settings in the header menu, a floating "Add" button.
- Wide screens: side rail, content in two or three columns, maximum width about 1200 px.
- Header: menu button on narrow screens (dispatch the `hass-toggle-menu` event), back button on every sub-screen, title, options menu.
- Routing: use the `route` property with real paths (`/homepot/bills/<id>`), `history.pushState` and the `location-changed` event. The browser and Android back actions must work, including closing an open dialog first. A deep link with no history goes to the parent screen on Back.

### Visual direction

The one memorable element is **the pot**: a drawn jar on the Overview, filled in coloured layers by bill category, with what is still unpaid shown as an outline. It needs no private data. Keep everything else quiet.

| Token | Value |
|---|---|
| Glaze blue (primary) | `#1F6F8B` |
| Teal (paid, on track) | `#2A9D8F` |
| Honey (due soon) | `#E9A23B` |
| Berry (overdue) | `#B4436C` |
| Plum | `#6D5A9E` |
| Moss | `#6F8F3F` |

- Backgrounds and text use HA theme variables (`--primary-background-color`, `--card-background-color`, `--primary-text-color` and so on), so light, dark and custom themes work. Check contrast of the tokens in both and adjust shades if needed.
- Use HA's font stack with `font-variant-numeric: tabular-nums` for money.
- Never signal state by colour alone: add an icon or word.

### Charts

| Chart | Where |
|---|---|
| Pot (own SVG) | Overview |
| Donut by category | Overview, Bills |
| Stacked bars, last 12 months | Overview (trends) |
| Bar per member share | Bills |
| Sankey: income to bills, goals, left over | My money |
| Progress ring and projection line | Goals |

Every chart has a text or table alternative, resizes with `ResizeObserver`, is disposed on disconnect and respects `prefers-reduced-motion`. Names typed by users must not be injected into tooltip HTML: use ECharts rich text tooltips or escape them.

### Behaviour

- Do not depend on HA's internal `ha-*` components. They are not a stable API.
- `hass` is reassigned on every state change. Do not refetch or redraw charts because of it. Refetch on navigation and on `subscribe` messages.
- Touch targets at least 44 px. Money fields use `inputmode="decimal"` and accept `1,234.56`.
- Every amount field shows the converted monthly and yearly figures as you type.
- The split editor shows each person's share live and blocks Save until totals match.
- Each screen has loading, empty (with the next action), error and offline states.
- Keyboard usable, visible focus, labelled controls, focus trapped in dialogs.
- Handle safe areas and the on-screen keyboard: the Save button must stay reachable.
- TypeScript with Lit decorators needs `experimentalDecorators: true` and `useDefineForClassFields: false`, or reactive properties break.

---

## 6. Reminders and sensors

**Reminders:** each member picks their own notify target (discover what the sandbox offers; support the current `notify` mechanisms). Send at their chosen time for unpaid shares due within their chosen days. Send once per entry per member, and record that it was sent. A failing target logs a warning without amounts and does not stop others.

**Sensors (off by default, admin switch):** monthly bills total, yearly bills total, next bill due date (name as attribute), unpaid this month, one progress sensor per joint goal. The switch warns that every HA user can see them. Turning it off removes the entities. Create no sensor from private data.

---

## 7. Setup, deployment and release

### Phase 0 checks (do these before writing code)

1. Confirm the control channel to the **Agent Sandbox VM** and that it is not another HA instance. The agent's channel is SSH (key `Agent-Sandbox`) + Docker + the HA REST/WS API with a sandbox long-lived access token. `ha-mcp` is **not required** for agent testing (owner decision, 2026-12-28); it stays installed on the sandbox for the owner's own AI assistant. Read the instance URL and name and record them in `docs/PROGRESS.md` (no tokens). If unsure, stop and ask.
2. Read the sandbox HA version. Update it to the latest 2026.12.x if older: recent `ha-mcp` needs 2026.12.1 or newer. Back up first.
3. Confirm you can push to the repository and restart the container.
4. Use Python 3.14.2 or newer and a current Node LTS. Run tools in containers on the VM if the host lacks them.
5. Install `pytest-homeassistant` with the **same version number** as the sandbox HA. Do not also install `pytest-homeassistant-custom-component`.
6. Pin every dependency. Skip releases less than 14 days old. TypeScript 7 is new: use it only if the lint and build tools support it, otherwise the newest version they do.
7. Create sandbox test users: `hp_admin`, `hp_alex`, `hp_sam`, `hp_guest` (never enabled). Keep passwords outside the repo.

### Development loop

Build the frontend, copy `custom_components/homepot` into the sandbox config folder (`docker cp` or a volume), restart the container, check the logs, then test. Before the Marketplace test, remove the hand-copied folder.

### Steps that need the owner

Ask for these and wait:

- **Accept the Marketplace warning** the first time.
- **Connect GitHub** to the sandbox Marketplace (a device code entered at github.com). Custom repositories require it.
- **Check on a real phone** in the HA Companion app before 1.0.0.

### Marketplace and repository

- Set the repo description, topics (`home-assistant`, `finance`, `budget`) and keep Issues on.
- README: what it does, screenshots using made-up data, install steps (Settings > Marketplace > Add from link), setup, the privacy limits, backup and removal.
- Removing the integration keeps the data. "Erase all data" in Settings is the only way to delete it, with typed confirmation. Document this.
- Workflows: `validate.yml` (hassfest and `hacs/action` with `category: integration`, no ignores), `test.yml` (lint, type check, pytest, Vitest, and a check that the committed `www/` matches a fresh build), `release.yml` (refuse a tag that differs from the manifest version).
- Publish **full GitHub releases**, not only tags. Use pre-releases (`0.x.0-beta.n`) for trials, and confirm HA accepts the version string.
- Marketplace checks custom repositories only every 48 hours. To test an update, use "Install another version" on the repository page, then restart.

---

## 8. Phases

Finish each phase, meet its exit test, commit, and update `docs/PROGRESS.md` before the next.

| Phase | Work | Exit test |
|---|---|---|
| 0 Foundations | Checks above, skeleton, CI, config flow, empty panel, brand icon (original artwork of a pot) | Panel opens in the sandbox; CI green |
| 1 Walking skeleton release | `v0.1.0-beta.1` | Installed through Marketplace "Add from link" and set up with no manual file copy |
| 2 Domain maths | `domain/` | All required cases pass; 100% branch coverage of `domain/` |
| 3 Storage, members, API security | Store, migrations, members, auth | Permission tests pass for admin, member, other member, turned-off member, non-member |
| 4 Income and bills | Services, API, entries, scheduler | Integration tests including restart, backfill, month rollover, edits after payment |
| 5 Core UI | App shell, routing, Bills, My money, Settings | Add, edit, split and pay work on phone and desktop sizes |
| 6 Goals | Backend and UI | Personal goals invisible to others, proven by test |
| 7 Visuals | Pot, charts, dark theme, states | Screenshots of each screen at each size, reviewed |
| 8 Reminders and sensors | Section 6 | Reminder received once; no private data in states or logs |
| 9 Hardening and release | Accessibility, performance, docs, upgrade test | Definition of done met; `v1.0.0` released |

---

## 9. Testing

All tests run on the Agent Sandbox VM, driven over SSH + Docker and the HA REST/WS API; browser tests use Playwright in containers on the VM. The agent does not use ha-mcp (owner decision, 2026-12-28); ha-mcp remains on the sandbox for the owner's assistant.

| Level | Covers |
|---|---|
| Unit (pytest) | `domain/`, migrations |
| Integration (pytest) | Setup, unload, reload, every WebSocket command, permission matrix, scheduler with frozen time, DST changes |
| Frontend (Vitest) | Money parsing and formatting, split editor, routing |
| End to end (Playwright) | Against the sandbox, in Chromium and WebKit |

**Sizes:** 360×740, 390×844, 768×1024, 1440×900. No sideways page scrolling at any size.

**End-to-end journeys**

1. Admin enables two members.
2. Each adds income; neither can see the other's, in the UI or in the raw WebSocket replies.
3. Add monthly, annual and one-off bills with each split method.
4. Income split is refused until both consent.
5. Tick shares paid; the pot updates on a second device without reload.
6. Edit a bill; paid history is unchanged.
7. Create personal and joint goals; add and withdraw money.
8. Turn a member off and on.
9. Back button and browser back from every screen and dialog.
10. Restart HA; data persists and nothing is duplicated.
11. Update from the previous release through the Marketplace; data persists.
12. Two sessions edit the same bill; the second gets a conflict message.

**Performance:** with 100 bills and 36 months of history, the Overview loads in under 2 seconds on the sandbox. Aim for a panel bundle under 250 KB gzipped.

Record results and screenshots in `docs/TESTING.md`, using made-up data only.

### Definition of done

- [ ] All eight requirements demonstrated: multiple users with on/off; monthly and annual input with conversion; equal and custom splits; charts; mobile and desktop; personal and joint goals; back button and options; clean code
- [ ] All tests and both validation actions pass
- [ ] No errors or warnings from HomePot in HA logs, apart from the standard custom integration notice
- [ ] Clean install and update through the Marketplace verified
- [ ] Owner has checked it on a phone
- [ ] No secrets or real financial data in the repository or its history

---

## 10. References

- Marketplace: https://www.home-assistant.io/integrations/marketplace/
- Publishing an integration: https://contributors.home-assistant.io/marketplace/guides/integrations/
- Testing: https://contributors.home-assistant.io/marketplace/guides/testing/
- hacs.json: https://contributors.home-assistant.io/marketplace/reference/hacs-json/
- Custom panels: https://contributors.home-assistant.io/frontend/custom-ui/panel/
- WebSocket commands: https://developers.home-assistant.io/docs/frontend/extending/websocket-api/
- ha-mcp: https://github.com/homeassistant-ai/ha-mcp
