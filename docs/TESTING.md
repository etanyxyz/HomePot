# HomePot — testing record

Results, environment notes and screenshots (made-up data only — plan rule 2)
are recorded here per phase. The full test strategy lives in `docs/PLAN.md` §9.
All tests run on the Agent Sandbox VM over SSH + Docker and the HA REST/WS API.

---

## Phase 0 — Foundations (2026-12-28)

### Environment

- Sandbox: `agent-sandbox` VM (192.168.1.11), container `ha-test`,
  Home Assistant **2026.12.2** (Docker image pinned to the exact tag),
  Python 3.14.10 inside the container / 3.14.4 on the host venv.
- Test venv on the VM (`/home/etany/venvs/homepot`):
  `pytest-homeassistant==2026.12.2` (same version as the sandbox HA),
  `pytest==9.2.0`, `ruff==0.17.7`, `mypy==2.4.1`,
  `habluetooth==7.2.1` (pinned to the version the HA 2026.12.2 runtime ships;
  newer releases removed an attribute the plugin's bluetooth fixture patches).
- Frontend toolchain in a `node:26-alpine` container on the VM:
  lit 3.3.3, vite 8.4.2, vitest 5.1.2, typescript 6.0.3, eslint 9.39.5,
  @eslint/js 9.39.5, typescript-eslint 8.75.0, prettier 3.10.2, happy-dom 21.0.4.
  All pins ≥ 14 days old at selection time (plan rule 6); TypeScript 7 is
  skipped because typescript-eslint 8.75.0 supports `<6.1.0` (plan: use the
  newest version the tooling does support).

### Unit (pytest, stdlib only)

`pytest tests/unit -q` → **5 passed** (manifest keys, hacs.json, committed
bundle present, brand PNGs valid, versions consistent).

### Type check and lint

- `mypy` (strict): **Success — no issues in 4 source files**.
- `ruff check .`: **All checks passed**. `ruff format --check .`: **9 files
  already formatted**.

### Frontend

- `eslint .`: clean. `prettier --check .`: clean. `tsc --noEmit`: clean.
- `vitest run`: **2 passed** (element registered; placeholder renders in the
  shadow root).
- `vite build`: single ES module `homepot-panel.js`, **20.68 kB (7.08 kB
  gzip)** — well under the 250 kB budget. Committed at
  `custom_components/homepot/www/homepot-panel.js`; CI verifies the committed
  bundle matches a fresh build.

### Sandbox integration + browser check

- Integration deployed to the sandbox config; config entry created through the
  REST config-flow API: state **loaded**.
- `GET /homepot_static/homepot-panel.js` → **200**, 20,686 bytes,
  `text/javascript`.
- Playwright (Chromium 159, `arr-playwright` image on the VM), logged in as the
  test user `hp_admin`:
  - `http://192.168.1.11:8123/homepot` renders the panel; shadow-root text is
    "HomePot / HomePot is set up. The interface arrives in a later phase."
  - The sidebar shows the HomePot entry (piggy-bank icon) and links to it.
  - Screenshots: `docs/screenshots/phase0-panel-desktop.png` (1440×900) and
    `phase0-panel-mobile.png` (390×844). No financial or personal data on
    screen — the panel is the phase 0 placeholder.

### Test users

`hp_admin` (admin group), `hp_alex`, `hp_sam`, `hp_guest` created through the
supported `config/auth/create` + `config/auth_provider/homeassistant/create`
WS commands; all local-only. `hp_guest` is never enabled as a HomePot member.
Passwords live only in `/home/etany/.homepot-test-users.json` on the VM
(chmod 600), never in the repo.

### CI

- Run of `2f0e81b`: Test **failure** (www diff: `www/.gitkeep` made `diff -r` see an
  extra file), Validate **failure** (manifest key order; `brand/icon.svg` rejected by
  hassfest; HACS repo metadata).
- Run of `3e1773e`: Test **success**; Validate: hassfest **success**, HACS still
  failing on repo description/topics (owner action).
- Run of `f3a97d1` (manifest key-order fix + regression test): Test **success**,
  Validate: hassfest **success**, HACS blocked on owner metadata only.
- `release.yml` run for tag `v0.1.0-beta.1`: **success**; release published as a
  pre-release; body patched with the CHANGELOG section.

### Marketplace install verification (phase 1)

- `marketplace/repositories/add` + `marketplace/repository/install` (version
  `v0.1.0-beta.1`) after removing the hand-copied folder: installed manifest
  version 0.1.0-beta.1, config entry `loaded` after restart, static bundle 200,
  Playwright browser check green, HA logs clean.

## Phase 2 — Domain maths (2026-12-28)

- Environment: same VM venv plus `coverage==7.18.0`; `pytest-cov` removed after
  its `--cov` plugin path proved incompatible with the pytest-homeassistant
  plugin import in this venv (dbus_fast/bleak annotation clash at plugin load;
  plain `pytest` and `coverage run -m pytest` both load it fine).
- `pytest tests/unit -q` → **45 passed** (5 manifest/skeleton tests + 40 domain
  tests covering every required case of plan §4 and the shares-sum property).
- `coverage run -m pytest tests/unit -q && coverage report` →
  **domain/: 100% statement and branch coverage** (141 statements, 38 branches,
  0 missing); `fail_under = 100` passes, so CI enforces it.
- `mypy` strict → no issues in 16 source files; `ruff check` / `ruff format
  --check` → clean.
## Phase 3 — Storage, members, API security (2026-12-28)

### Unit + integration (VM, pinned toolchain)

- `pytest tests/unit tests/integration -q` → **64 passed** (45 domain/skeleton +
  7 store + 12 WebSocket permission-matrix tests), ~3 s.
- `coverage report` → domain/ still **100% branch coverage** (145 statements,
  38 branches).
- `ruff check` / `ruff format --check` clean; `mypy` strict clean (29 files).
- Permission matrix (all over real WebSocket dispatch, `hass_ws_client`):
  - **admin**: candidates, list, set_active (create/enable/disable), erase —
    all succeed; members/list is allow-listed.
  - **member**: session/get shows own record; profile/update changes only own
    record; member commands → `unauthorized`.
  - **other member**: edits land on their own record only (no member id exists
    in any message).
  - **turned-off member**: session/get reports `active: false`; profile/update
    → `forbidden`; re-enabling keeps the data.
  - **non-member**: session/get → `member: null`; profile/update →
    `not_member`; subscribe stays open (area names only).
  - entry unloaded → `not_loaded`; bad types → `invalid_format`; bad values
    (colour outside palette, `remind_time` "25:00", `remind_days_before` 99,
    blank display_name) → `invalid`; extra keys (identity smuggling) →
    `invalid_format`.
  - `subscribe` receives exactly `{"changed": "members"}` — no data in
    broadcasts.
- Storage: fresh install writes the versioned envelope; current-version data
  loads unchanged; unknown future version raises, files
  `homepot.storage_load_failed` and leaves the data untouched; a corrupt file
  is moved aside as `.corrupt.*` with a repair issue (real file I/O, frozen
  clock) and HomePot starts fresh — never a silent reset.

### Sandbox journey (real HA 2026.12.2, real files, real WebSocket)

Dev-loop copy deployed (sudo — the Marketplace folder is root-owned); entry
`loaded` after restart; `.storage/homepot` mode 600, version 1, two members
after the journey; panel bundle 200; logs clean (the two ERROR lines are the
journey's own rejected first login attempt and the expected-unauthorized
check). All four test users logged in through the supported login flow
(`login_flow` → `authorization_code` exchange); **17/17 checks passed**:

1. admin session/get (is_admin, no member yet)
2. candidates include alex, sam, guest
3. admin enables alex and sam (palette colour, active)
4. alex session/get shows own member, not admin
5. alex renames themselves (profile/update)
6. sam session/get shows own member
7. members/list shows both, rename persisted
8. sam members/list → unauthorized
9. admin turns sam off
10. turned-off sam still sees own status via session/get
11. turned-off sam cannot write (forbidden)
12. re-enabling keeps sam's data
13. guest session/get → no member
14. guest profile/update → not_member
15. alex subscribes
16. subscriber receives area-only event on a member change
17. final state: alex and sam active

Note: this journey mutates sandbox state (alex and sam are now members;
guest remains a non-member) — the intended steady state for Phase 4.

### CI (commit `7a74bef`)

- `Test`: **success** (ruff, format, mypy, pytest + 64 tests, eslint, prettier,
  tsc, vitest, www-build-diff). `Validate`: **success** (hassfest + HACS — the
  owner set the repo description/topics, unblocking the HACS check).
- A stray `www/.gitkeep` (resurfaced from the VM build tree during the
  format copy-back) re-triggered the phase-0 www-build-diff failure on
  `6f6e369`; removed in `7a74bef`, after which CI is fully green.

## Phase 4 — Income and bills (2026-12-28)

### Automated (sandbox venv, HA 2026.12.2 test harness)

- `tests/unit` + `tests/integration`: **126 passed**; domain branch coverage
  **100%**; ruff clean; mypy strict clean (41 files).
- Phase 4 additions:
  - `tests/unit/test_domain_entries.py`, `tests/unit/test_services.py` —
    sync/backfill floor, recompute guards, income history, split consent
    filtering, paid-delete guard.
  - `tests/integration/test_money_api.py` (14 tests) — real WebSocket
    commands with the clock frozen at 2027-03-15: income create/list/privacy,
    figure-change history, stale-revision conflict, validation errors,
    non-member rejection, bill create → current-month entries, preview
    split, split validation (percent totals, unknown participants),
    edit-after-payment (paid entry untouched, unpaid recalculated),
    delete guard, skip, overridden edit, month boundaries.
  - `tests/integration/test_entry_lifecycle.py` (4 tests) — restart does not
    duplicate entries (ids survive), future anchor never backfills (April
    skipped when the anchor is May), midnight rollover creates the next
    month exactly once and repeats are idempotent, unload cancels the timer.

### Sandbox journey (real instance, real WebSocket)

Script `/tmp/opencode/hp_phase4_journey.py`, run inside `ha-test` against
`http://127.0.0.1:8123` with the four test users (login flow → per-user
access tokens).

**Pre-restart (fresh store, 21/21 PASS):**

1. admin enables alex and sam
2. alex creates income (3000.00 monthly)
3. sam creates income (2000.00 monthly)
4. income privacy — alex's list shows only his own records
5. guest rejected (`not_member`)
6. consent opt-in for both members (`profile/update`)
7. preview income split — 3000:2000 → 60000/40000 pence
8. alex creates the Rent bill (income split)
9. sam creates a weekly Wifi bill
10. month/get shows the rent entry with income-weighted shares
11. alex pays his share
12. bill amount update (1000.00 → 1200.00)
13. paid entry untouched after the edit (amount and paid map intact)
14. delete blocked after payment (`invalid`)
15. income figure change keeps history (new record, old one ended)
16. old salary ended, not deleted
17. another entry exists to edit
18. skip entry
19. entry edit marks overridden

**Post-restart (container restarted, 6/6 PASS):**

1. alex and sam are members (store reloaded)
2. bills persisted (2)
3. incomes persisted (alex: ended + new)
4. guest still rejected
5. no duplicate rent entries after restart (idempotent re-sync)
6. paid state persisted (amount 1000.00, alex's payment date intact)

HA logs: zero ERROR lines after both passes.

## Phase 5 — Core UI (2026-12-28)

### Automated

- Pytest (sandbox venv, HA 2026.12.2 test harness): **127 passed** —
  Phase 4's 126 plus `test_roster_is_public_fields_for_members`
  (roster returns only `id/display_name/colour/active`, works for active
  members and admins, `not_member` for non-members). Domain branch
  coverage still 100%. ruff check + format clean; mypy strict clean.
- Vitest (node:26-alpine container on the sandbox VM): **46 passed**,
  5 files — `money.test.ts` (strict `parseMoney`, `formatMoney`,
  `monthlyAveragePence`), `splits.test.ts` (equal/percent/amount
  mirroring `domain/splits.py` largest-remainder), `router.test.ts`
  (path building/parsing), `split-editor.test.ts` (validation, live
  shares, preview hook), `homepot-panel.test.ts` (routing, dialog
  stack/back protocol). ESLint, Prettier, tsc --strict: clean.
- Bundle: `www/homepot-panel.js` 115,547 bytes (25,851 gzipped, budget
  250 KB); served HTTP 200 at `/homepot_static/homepot-panel.js` from
  the sandbox.

### Sandbox browser journey (real Chromium, real HA, real WebSocket)

Script `/tmp/opencode/hp_phase5_journey.py`, run in the
`arr-playwright:latest` container (Python Playwright + Chromium) against
`http://127.0.0.1:8123` as `hp_alex` (login through the real
`/auth/authorize` form). All data made-up and run-tagged
("Playwright … <timestamp>") so re-runs never assert against stale
records — paid bills cannot be deleted by design, so the store
accumulates journey data. **38/38 PASS:**

- Phone journey, 390×844 (9): panel header renders; Bills screen; add
  bill "Playwright Rent" £1,200 equal split over both members with live
  shares £600.00/£600.00 before saving; save routes to `/homepot/bills/<id>`;
  bill listed with share chips; pay tick marks a share paid; edit to
  £1,500 leaves the paid entry untouched at £1,200.00 and the paid tick
  survives.
- Desktop journey, 1440×900 (8): side rail visible; My money screen;
  income "Playwright Salary" £3,000.00 added and listed; bill "Playwright
  Internet" £100 percent split defaults to 50/50 (£50.00 each); entry
  created at £100.00; unpaid edit recalculates to £120.00; share paid;
  Settings screen renders.
- Responsive sweep (20): all five screens at 360×740, 390×844, 768×1024
  and 1440×900 — no sideways page scrolling anywhere.
- Zero console/page errors across the whole run.

Exit test (plan phase 5): add, edit, split and pay work on phone and
desktop sizes — **passed**.

### What the journey caught (fixed before commit)

1. `hp-dialog` host was `position:fixed` full-screen even when closed,
   swallowing every click on the page behind it → `:host(:not([open]))
   { display: none }`.
2. The bill editor did not adopt the split editor's `split-change`
   payload, so a parent re-render reset the participant list mid-edit
   (checkbox appeared not to stick) → `onSplitChange` merges the newest
   split into the form.
3. The split editor only emitted validity after the first user
   interaction, leaving Save disabled when opening an existing bill →
   `firstUpdated` emits the initial validity.
4. Journey-script bug (not app): Chromium `innerText` does not cross
   shadow boundaries — screen-level text assertions had to move to
   shadow-piercing locators.

## Phase 6 — Goals (2026-12-28)

### Automated (sandbox venv, HA 2026.12.2 test harness)

- **Pytest: 155 passed** (Phase 5: 127; +9 goals service unit tests,
  +19 goals API integration tests, store tests updated for v3).
  `coverage run -m pytest`; domain branch coverage **100%** across
  all eight domain modules. ruff check + format and mypy strict: clean.
- New unit tests (`tests/unit/test_services.py`, `test_domain_goals.py`):
  visibility (joint + own personal only), `visible_goal` KeyError for
  another member's personal goal, saved sums with negatives, personal
  split forced owner-only, revision conflict, archive keeps history,
  delete cascades contributions, delete-contribution ownership, erase
  drops personal goals but keeps joint history, `total_saved_pence`.
- New integration tests (`tests/integration/test_goals_api.py`, frozen
  clock 2027-03-15): **the exit test** — Alex's personal goal absent
  from Sam's list *and* from an HA admin activated as a member, with
  update/archive/delete/contribute-by-id all `not_found`; joint goal
  visible + contributable to all; £1,000/2027-12 → £100.00 suggested;
  overdue and reached goals; withdrawal lowers saved; validation
  matrix (bad type, target ≤ 0, bad date, joint without split, percent
  totals, amount without/mismatched planned, negative plan); personal
  split fixed to owner; conflict on stale revision; amount-split shares
  pass through; income-split shares follow consent (5556/4444);
  archive → restore → delete cascade; joint manageable by any member;
  contribution delete own/forbidden/not_found; zero amount rejected;
  guest `not_member`; turned-off `forbidden`; erase removes personal
  goals.
- Store v3: fresh install, current-version load, `(1,1)`→v3 and
  `(1,2)`→v3 migrations — now asserting the **persisted envelope**
  (this caught the `_async_migrate_func` wiring bug: HA's `Store`
  silently kept old data under a new version stamp without an
  override).

### Frontend (VM node:26-alpine container)

- **Vitest: 73 passed** across 7 files. New: `test/goals.test.ts`
  (17 — projection mirror incl. the plan's £1,000→£100 case, overdue,
  reached, clamping, month helpers, `goalSplitProblem` matrix) and
  `test/goals-screen.test.ts` (10 — cards/badges/progress, overdue +
  reached, archived section, add-money dialog, **withdrawal sends
  −2500 pence**, delete-own-only with other's contribution visible,
  joint-only split editor, nameless-goal block, no type change when
  editing).
- ESLint, Prettier, `tsc --noEmit` strict: clean.
- Build: `dist/homepot-panel.js` **140,913 B** (30,460 gzipped),
  copied to `custom_components/homepot/www/` (CI www-build-diff
  requires bundle == fresh build).

### Sandbox browser journey (real Chromium, real HA, real WebSocket)

`arr-playwright:latest` against `http://127.0.0.1:8123`; Alex (phone
390×844) and Sam (desktop 1440×900) contexts; run-tagged names.
**32/32 PASS, first run:**

- Phone journey, Alex (16): Goals screen; personal goal "Playwright
  Trip" £1,000 target nine months out → **Suggested £100.00/month**
  (the plan's projection, live); +£250 → £75.00/month suggestion;
  withdraw £50 → £200.00 saved, £80.00/month; history shows both
  contributions with delete on each (own); joint goal "Playwright Car"
  £1,200 equal over both → £120.00/month, share chips £60.00 ×2; +£50
  → £115.00/month; archive flags the card, restore clears it.
- Sam journey, desktop — **the exit test through the UI** (7): joint
  goal visible; **Alex's personal goal invisible** — zero cards and
  `get_by_text` finds no trace of its name anywhere on the screen;
  Sam adds £100 → £150.00 saved, £105.00/month; joint history shows
  Alex's contribution (shared) but only Sam's own is deletable.
- Responsive sweep (8): Goals + Overview at 360×740, 390×844,
  768×1024, 1440×900 — no sideways scrolling.
- Zero console/page errors across both contexts.

Exit test (plan phase 6): personal goals invisible to others, proven
by test — **passed** at both levels (API test incl. an activated HA
admin; browser journey).

### What the deploy caught (fixed before commit)

1. **Store migration never ran**: HA's `Store.async_load` only calls
   an overridden `_async_migrate_func`; the base raises
   `NotImplementedError` and HA *keeps the old data* under the new
   version stamp when major versions match. The `(1,2)`→`(1,3)`
   migration stamped the envelope but left `goals`/`contributions`
   out of the file — masked in tests by the in-memory `_ensure_schema`
   safety net. Fixed with `_HomePotStore(Store[StoreData])` delegating
   to `async_migrate`; migration tests now assert the persisted
   envelope; the sandbox store was rewound to `(1,2)` and re-migrated
   in place to prove the real path (members/bills/incomes/entries
   intact).

## Phase 7 — Visuals (2026-12-28)

### Automated (sandbox venv, HA 2026.12.2 test harness)

- Pytest **177 passed** (155 + 22 new): summary service unit tests
  (pot sums shares and paid, skipped excluded, review list sorted,
  empty month, income + equal share, amount-split monthly scaling,
  percent and income methods, ended/future bills excluded,
  non-participant pays zero, planned goals incl. archived and
  planless, one-offs this month, skipped entries excluded, trends
  window and zeros) and summary API integration tests (active-member
  and turned-off guards, month params + invalid-month validation,
  household identical for every member, needs-review flag from the
  income-split fallback, own-view figures per caller, trends window).
- Domain branch coverage still **100%**; ruff + mypy strict clean.

### Frontend (VM node:26-alpine container)

- Vitest **124 passed / 12 files** (51 more than phase 6): palette
  (every fill ≥3:1 on `#ffffff` and `#1c1c1c`, raw honey documented
  as failing, deterministic category hash), chart geometry (arcs and
  their full-turn null, donut splits, pot layer stacking and clamping,
  stacked-bar scales, member bars, Sankey layout + ribbon paths,
  projection scaling, month labels), overview screen (membership
  guards, pot figures and remainder, empty state with next action,
  needs-review card, due-list badges by word and sort order, one ring
  per visible goal, table alternatives, error banner with retry),
  my-money (both labelled views, Monthly/Yearly switch ×12, Sankey
  flows, shortfall flow, section hidden until `summary/me` lands),
  bills at-a-glance (donut + member bars from entries, skipped
  excluded, erased members as "Former member", table view), goals
  (ring fraction and caption, projection shown and hidden cases).
- typecheck, ESLint, Prettier clean; bundle 178,031 B (38,178
  gzipped).

### Sandbox browser journey (real Chromium, real HA, real WebSocket)

`/tmp/opencode/hp_phase7_journey.py` (never committed): **27 checks,
all passing**, zero console/page errors —

- Alex, phone: Overview is the landing screen with the pot drawn and
  its "paid of … due" figures; the run bill is created through the
  real form; the at-a-glance donut, member bars and table are present;
  the paid tick shows as a word ("Paid ✓"); the pot rises by exactly
  £50.00; rings, trends and donut all render.
- Sam, desktop: My money shows the Budget and This month views, the
  Sankey and the "nobody else can see these" disclaimer; a fresh goal
  carries its ring and the projection wording (£105.00/month over
  10 months); Sam parks on the Overview.
- Second device: Alex pays Sam's share and Sam's *open* Overview pot
  moves +£50.00 with no reload — the subscribe → refresh chain.
- Settings reachable at every size (header options menu on narrow
  layouts, as designed).

### Screenshot exit test (plan phase 7)

46 PNGs: 5 screens (Overview, Bills, Goals, My money, Settings) ×
4 sizes (360×740, 390×844, 768×1024, 1440×900) × 2 themes (light and
dark via the emulated colour scheme — the frontend flips
`--primary-background-color` `#fafafa` → `#111`), plus 6 desktop
detail shots of the chart sections that sit below the fold behind the
long due list. Captured by the journey into `/tmp/opencode/hp-shots/`
(never committed) and **every image reviewed**:

- Found and fixed during review: pot layers invisible (lit-html put
  the SVG fragments in the XHTML namespace — see PROGRESS.md); the
  projection's "Target …" label clipped at the top of its viewBox;
  Sankey right-hand labels clipped at the viewBox edge; screenshots
  taken mid-scroll (the journey now resets every scrollable element
  before capture); single-category donuts rendered full-card-width
  (width capped); jar layer corners bleeding past the cavity curve
  (clipping dropped for a rectangular cavity inside the body outline).
- Verified after the fixes: layouts clean at all four sizes; the dark
  theme legible everywhere (fills keep 3:1 on `#1c1c1c`, verified in
  unit tests and by eye); badges and labels never signal by colour
  alone; every chart has a table alternative; money uses tabular
  figures and `-£` for negatives.

### What the deploy caught (fixed before commit)

1. **The pot rendered empty**: two stacked bugs — SVG fragments inside
   `.map()` callbacks were created in the XHTML namespace (lit-html
   parses each nested template on its own), and the jar's clip path
   could not resolve across the shadow boundary. Probe scripts
   (`namespaceURI`, `getBBox`, computed styles, light-DOM clip test)
   isolated both; the shipped design needs no clip at all.
2. **Label clipping** in the Sankey and the projection line, seen in
   the first reviewed screenshots: viewBox widened to 560 and the
   target label flipped below the line when the line sits at the top.

---

## Phase 8 — Reminders and sensors (2026-12-28)

### Automated (sandbox venv, HA 2026.12.2 test harness)

- `pytest tests/unit tests/integration -q` → **219 passed** (177 from
  Phase 7 + 42 new):
  - `tests/unit/test_notify.py` (12): the due-window finder (time
    passed, window edge, overdue included, skipped/paid/unclaimed
    filters, inactive and target-less members skipped), claim
    bookkeeping, failure release-and-retry, once-per-entry dedupe.
  - `tests/unit/test_sensors_service.py` (10): monthly/yearly totals
    (active recurring only, one-offs excluded), unpaid-this-month,
    next bill due (unpaid share, date ≥ today), goal progress
    (saved/target/percent, zero-target guard).
  - `tests/integration/test_settings_api.py` (7): the admin switch
    (get/update/persist/bool-validation/change-event, admin-only) and
    `notify/targets` (live list, member-gated).
  - `tests/integration/test_sensors.py` (8): entities appear when
    publishing is on (four fixed + one per joint goal), values match
    the store, renaming keeps the entity, turning off removes
    registry + state with no trace, archiving a goal removes its
    sensor.
  - `tests/integration/test_reminders.py` (4): the sweep sends once,
    a failing target retries next sweep, an unavailable target is
    skipped, target-less members never send.
  - `tests/integration/test_store.py`: the `(1,3)`→v4 migration test
    (additive, records intact).
- Domain branch coverage **100%** (`coverage report`, fail_under=100).
- ruff check + format, mypy strict: clean.

### Frontend (VM node:26-alpine container)

- Vitest: **130 passed** across 13 files — 6 new settings-screen
  tests (target picker lists the notify entities, saving sends
  `notify_target`, a stale target stays visible as "no longer
  available", the admin toggle saves, reverts and shows the error on
  failure, the section is hidden from non-admins).
- tsc --noEmit, ESLint, Prettier: clean. Build: **181,122 B**
  (39,260 gzipped), committed at `custom_components/homepot/www/`.

### Sandbox journey (real HA 2026.12.2, real WebSocket, real notify)

Exit test: *"Reminder received once; no private data in states or
logs."* — **22/22 checks, JOURNEY PASSED**
(`/tmp/opencode/hp_phase8_journey.py`, never committed).

- Setup: the admin adds the **owner (etany)** as an active member;
  HP Alex sets `notify_target` to the instance's Samsung-phone entity
  (discovered through `homepot/notify/targets`); a £50.00 monthly bill
  due today is created — its entry appears immediately, unpaid, inside
  the 3-day window.
- **Received once**: the journey listens on core `call_service`
  events (admin-only subscribe — `call_service` is not on HA's public
  allowlist) and observes exactly one `notify.send_message` to the
  target on the first sweep:
  *"1 unpaid bill is due soon: Journey test council tax £50.00 due
  2026-12-28."* — bill name, the member's own share, the due date.
  `reminders_sent` claims it with a single sweep timestamp; the next
  sweep sends nothing and the store is unchanged.
- A first run on the dirtier sandbox showed the bundled shape: five
  due shares (three Wifi, Playwright Rent, the test bill) in **one**
  message, each claimed individually — the claim is per entry, the
  delivery is one push per member per sweep.
- **No private data**: no `sensor.homepot*` entities while publishing
  is off; no `£` in any entity state or attribute; the log lines
  appended during the journey contain no money figures, no bill
  details and no failures; HomePot's own change events stay
  area-only (unit-proven).
- Cleanup: both journey bills ended (no future entries), the claimed
  entries kept as history. Sweeps continue but stay silent.
- **Owner phone check: pending** (owner action item) — the push went
  to the `notify.sm_a525f` entity; handset delivery depends on the
  companion app's connection. The owner should also set their own
  reminder target in Settings → Your profile (profile updates are
  caller-only by design).

### What the journey caught (fixed before commit)

1. **`subscribe_events` for `call_service` is admin-only** — HA's
   `SUBSCRIBE_ALLOWLIST` (2026.12 hardening) rejects non-admin
   subscribers; the journey watches through its admin connection.
2. **Two journey assertions assumed a fresh store** — the sandbox
   already held unpaid Phase 7 entries, so the sweep legitimately
   claimed five shares at once; the checks now assert the
   data-independent invariants (only the member's shares claimed, one
   sweep stamp, store unchanged next sweep) instead of an absolute
   count. Re-run: 22/22.

---

## Phase 9 — Hardening and release (2026-12-28)

### Automated (sandbox venv, HA 2026.12.2 test harness)

- `pytest tests/unit tests/integration -q` → **223 passed** (219 from
  phase 8 + 4): erase resets to a fresh install (members gone, sensor
  switch back off), erase is admin-only, the change event carries the
  `all` area, and the erase event tears the sensor entities and their
  states down.
- `tests/unit/test_manifest.py` → the version consistency test passes
  at `1.0.0` (manifest == `frontend/package.json`).
- Domain branch coverage **100%**; ruff check + format and mypy
  strict: clean.

### Frontend (VM node:26-alpine container)

- Vitest: **135 passed** across 14 files — 3 new store-refresh tests
  (a non-member admin and a turned-off member both get the empty view
  with no error banner; a genuine failure still surfaces) and the 2
  erase-UI tests (typed gate, hidden from non-admins).
- tsc --noEmit, ESLint, Prettier: clean. Build: **184,390 B**
  (39,900 gzipped); the committed bundle matches a fresh build byte
  for byte (`cmp`), which is what CI's www check asserts.

### Accessibility audit

- Every `input`, `select` and `checkbox` in the five screens carries a
  `label for` pointing at its id (audited mechanically: 11 ids, one
  label each); icon-only buttons carry `aria-label`.
- Interactive elements are native (`button`, `input`, `select`) with
  `:focus-visible` outlines and 44px minimum targets; dialogs trap
  focus, close on Escape and return focus to their opener.
- Status never travels by colour alone (word badges, `role="img"`
  aria-labels on rings and charts); every chart ships a table
  alternative; light and dark contrast verified in unit tests and by
  eye across the phase 7 review.

### Performance review

- No polling: reminders sweep on a five-minute idempotent timer,
  entries sync at midnight and on change, sensors refresh on store
  events; the panel refetches on subscription events and navigation
  but never on `hass` reassignment (plan §5).
- The store degrades membership errors per fetch group, so one
  rejected listing cannot stall the rest of a refresh.
- Bundle: one ES module, 184,390 B (39,900 gzipped), no CDN, offline
  capable; charts are inline SVG.

### Screenshot journey (real Chromium, real HA) — README material

- 41 shots of the five screens at the plan's four sizes in both
  themes, plus one admin pass, captured with the final build
  (`/tmp/opencode/hp_shot_readme.py`, `arr-playwright:latest`); eight
  reviewed and committed at `docs/images/` for the README. All data
  shown is the sandbox's made-up test data.
- **What the journey caught (fixed before commit)**: the admin
  settings shot rendered only the "You" card — the store's `refresh`
  died on the first member-gated call (`summary/me` and friends are
  `not_member` for an admin who is not a member), so the session
  never resolved and the member management was unreachable. Fixed by
  degrading membership errors to the empty view in `store.ts`, with
  three regression tests; re-shot and reviewed.

### Marketplace upgrade test (definition of done)

- The published `v1.0.0` release was installed over the sandbox copy
  through the Marketplace WebSocket API — the same path as the
  "Install another version" button: `marketplace/warning/accept` (the
  test admin accepts the first-run warning),
  `marketplace/repository/refresh`, then
  `marketplace/repository/install {repository: 1514956419,
  version: "v1.0.0"}`.
- Result: the on-disk manifest reads `1.0.0`; the Marketplace record
  moved from `v0.1.0-beta.1` to `version_installed: "v1.0.0",
  installed_commit: "fa7801b"`; after a restart the panel serves the
  release bundle (the danger-zone marker is present) and the logs stay
  clean apart from the standing custom-integration warning.
- **The upgrade exposed one papercut, fixed post-release**: an
  already-open page re-imports the bundle under the new `?v=` URL
  while the previous evaluation still holds the custom-element
  registry, so `customElements.define` threw ("hp-donut has already
  been used with this registry") and the reconnected panel rode the
  error down. `frontend/src/define-guard.ts` — imported first by the
  panel entry — makes registration idempotent (names already present
  are skipped); 2 Vitest tests; verified in a real browser by
  re-importing under a simulated update URL: no throw, the panel
  renders, zero page errors. The guard lands after the `v1.0.0` tag
  and ships with the next release; a fresh page load never triggers
  it.

### Definition of done (plan §9)

- [x] All eight requirements demonstrated (phases 5–9 journeys and
      this record).
- [x] All tests and both validation actions pass (223 pytest +
      137 Vitest; `Validate` and `Test` workflows green on `main`).
- [x] No errors or warnings from HomePot in the HA logs, apart from
      the standard custom-integration notice (the one update-time
      frontend error is documented above and guarded post-release).
- [x] Clean install and update through the Marketplace verified
      (phase 1 install; the `v1.0.0` upgrade above).
- [ ] Owner has checked it on a phone — **pending owner action**.
- [x] No secrets or real financial data in the repository or its
      history (test credentials live outside the repo; sandbox data
      is made-up).

---

## Feedback round 1 — 2026-12-29

### Automated (sandbox venv, HA 2026.12.2 test harness)

- `pytest tests/unit tests/integration -q` → **242 passed** (223 from
  the 1.0.0 line + 19 new):
  - entries reconcile (unit, 7): anchor move replaces the current
    month's entry; future-anchor edit creates it at once; frequency
    change drops stale unpaid entries; paid, overridden, skipped and
    past entries stay; end date drops later entries; reminder claims
    of removed entries go.
  - member on/off (unit, 3): equal and income splits recalculate among
    the rest and restore on re-activation; percent splits are flagged
    and create no new entries while blocked; nobody-left blocks equal.
  - summary and sensors (unit, 3): a bill anchored later this month
    counts; one that ended this month counts, one ended last month
    does not.
  - API (integration, 6): the owner's scenario — create a bill with a
    future anchor, update the anchor into this month, entry exists
    immediately; end-date cleanup; `bills/list` shares (amount and
    income splits); member-off recalculation + needs-review flag and
    restore; consent change recalculates income-method entries.
- Domain branch coverage **100%**; ruff check/format and mypy strict
  clean.

### Frontend (VM node:26-alpine container)

- Vitest: **144 passed** across 16 files — new `bill-edit.test.ts`
  (monthly bill shows Monthly in Repeats; unchecking One-off defaults
  to monthly and saves that; Saved. status); bills screen (Your share
  shown, omitted when the member is not a participant); my-money
  (income editor shows its own frequency; Saved. after save); goals
  (target is a `type="date"` input; `target_date` sent; Saved.);
  `dateLabel` tests.
- tsc, ESLint, Prettier clean. Build: **186,990 B** (40,440 gzipped).

### Real-browser check (Chromium against the sandbox)

- A throwaway HA user + HomePot member was created for the check and
  erased afterwards; **6/6**:
  1. an existing monthly bill opens with "Monthly" in Repeats (was
     "Weekly") and its first due date shown;
  2. creating a one-off bill shows the "Saved." confirmation;
  3. the throwaway bill deletes cleanly;
  4. the goal editor's target is a native `type="date"` input;
  5. zero console or page errors.
- Household data verified unchanged afterwards (members, bills,
  revisions and entries identical; temporary HA user removed).

### Owner's data after deploy

- My money: recurring bills share **£605.00** (was £0.00), left over
  **£995.00** (was £1,600.00); monthly sensor **£1,115.00** (was £0).
- Bills list shares: Rent etany £545.00 / Partner £450.00;
  Electricity + Gas £60.00 each.

### Marketplace update

- `v1.0.1` was installed over the sandbox through the Marketplace
  WebSocket API (`marketplace/repository/refresh` +
  `marketplace/repository/install` with `version: "v1.0.1"`); after a
  restart the Marketplace record shows `version_installed: "v1.0.1",
  installed_commit: "eb3bf3d"`, the on-disk manifest reads `1.0.1`,
  the served bundle carries the new UI, the panel answers 200, the
  logs stay clean and the household data is intact.

---

## Feedback round 2 — 2026-12-29

### Automated (sandbox venv, HA 2026.12.2 test harness)

- `pytest tests/unit tests/integration -q` → **237 passed**:
  - domain: `should_recompute(due, current, overridden)` (no paid arm).
  - services: bill delete unconditional; recompute leaves past and
    overridden entries; reconcile drops stale non-overridden current-
    month entries and keeps overridden/past; member on/off unchanged.
  - summaries: pot = the month's grand total by category, no paid key;
    skipped tests removed.
  - sensors: `unpaid_this_month` gone; `next_bill_due` ignores paid/skip.
  - reminders: selection by target/time/window only.
  - API: `month/get` entries carry no paid/skipped; the removed
    commands (`entries/set_share_paid`, `entries/skip`) answer
    `unknown_command`; `bills/delete` succeeds with entries present;
    `summary/household` has no `paid` key.
  - store: `(1,4)` → `(1,5)` strips entry `paid`/`skipped`, keeps
    `overridden` and the rest, and persists it.
- Domain branch coverage **100%**; ruff + mypy strict clean.

### Frontend (VM node:26-alpine container)

- Vitest: **154 passed** across 18 files — new `calendar.test.ts`
  (Monday-first grid, padding, grouping/sorting, leap February, month
  total), `calendar-screen.test.ts` (day bills + amounts + month total,
  next/prev month fetch, non-member guard); updated `chart-geometry`
  (pot geometry without a paid band), `overview-screen` (grand-total
  pot, no paid wording/badges), `bills-screen` (no due list; charts and
  bills remain), `my-money-screen` (no paid rows; yearly Sankey scaling;
  This month stays monthly), `router` (calendar path).
- tsc, ESLint, Prettier clean. Build: **188,090 B** (40,600 gzipped).

### Real-browser check (Chromium against the sandbox)

- Temporary HA user + member created and erased afterwards; **19/19**:
  - overview pot = one grand total (£1,335.00) with no paid wording or
    badges, and a Calendar link;
  - Bills has no "— due" section or skip buttons, keeps both charts,
    the bill list and the month switcher;
  - Calendar is a main nav tab, shows Rent £995.00 on its day with the
    month total, Monday-first headers, and moves next/prev month;
  - My money has no Paid so far / Still to pay rows, and the Yearly
    toggle switches the chart caption;
  - zero console or page errors.
- Household data verified unchanged afterwards.

### Sandbox data after deploy

- Store migrated `(1,4)` → `(1,5)`; entries now carry only
  id/bill_id/due_date/name/category/amount/shares/overridden.
- Pot: Rent £995.00 + Tax £190.00 + Utility £150.00 = £1,335.00 total;
  `summary/me` unchanged (£715.00 recurring share, £400.00 goals,
  £885.00 left over).

### Marketplace update

- `v1.1.0` was installed over the sandbox through the Marketplace
  WebSocket API (`marketplace/repository/refresh` +
  `marketplace/repository/install` with `version: "v1.1.0"`); after a
  restart the Marketplace record shows `version_installed: "v1.1.0",
  installed_commit: "6f573de"`, the on-disk manifest reads `1.1.0`, the
  served bundle carries the new UI, the panel answers 200, the logs stay
  clean and the household data (store 1.5, four bills) is intact.

### 1.1.1 follow-up

- Remaining paid wording in the bill editor removed; bundle rebuilt
  (187,960 B, 40,570 gzipped); 154 Vitest / tsc / ESLint / Prettier
  clean; released as `v1.1.1` and updated through the Marketplace.

## Feedback round 3 — 2026-12-29

### Automated (sandbox venv, HA 2026.12.2 test harness)

- Pytest: **237 passed** — `test_summary_service` and
  `test_summary_api` updated for the caller's share per category and in
  total (`household_pot` takes the member id). Ruff and mypy strict
  clean.

### Frontend (VM node:26-alpine container)

- Vitest: **160 passed** across 19 files, including new
  `pot.test.ts` (glass jar renders, per-band titles and bevel colours,
  aria label, empty jar) plus gap/min-height/corner/bevel geometry
  tests and `shadeColor` tests; overview test checks the legend row and
  Category | Total | Your share columns with the Total footer.
- tsc, ESLint, Prettier clean. Build: **192,571 B** (41,077 gzipped).

### Real-browser check (Chromium against the sandbox)

- Temporary HA user + member created and erased afterwards; the round-2
  browser check still passes **19/19** (pot total, no paid wording,
  Bills, Calendar, My money yearly toggle, zero console errors).
- Screenshots reviewed: jar silhouette with lip/mouth/shadow, inset
  gapped bands with bevels and glints, larger total, legend row, table
  view with Your share column and Total row, at desktop (1440) and phone
  (390) widths; also simulated dark card colours.

### Marketplace update

- `v1.2.0` installed over the sandbox through the Marketplace
  WebSocket API (`marketplace/repository/refresh` +
  `marketplace/repository/install` with `version: "v1.2.0"`); after a
  restart the Marketplace record shows `version_installed: "v1.2.0",
  installed_commit: "378b3c7"`, the on-disk manifest reads `1.2.0`, the
  served bundle carries the pot legend, the panel answers 200, logs are
  clean and the household data (store 1.5, etany + Partner, four bills)
  is intact.

### README screenshots refresh

- Captured all screens (light and dark, 360/390/768/1440 widths) via
  `hp_shot_readme.py` against the live v1.2.0 sandbox using a temporary
  demo household; reviewed the 8 README images plus Calendar
  light/dark before copying them into `docs/images/`. The sandbox store
  was backed up first and restored byte-for-byte afterwards (md5
  `0f753663595a1d1ffae80a6baf02f25b`), verified: store 1.5, members
  etany + Partner, four bills/entries, India Trip goal, Marketplace
  record v1.2.0 @ 378b3c7, panel 200, logs clean.

## Feedback round 3 — 2026-12-29

### Automated (sandbox venv, HA 2026.12.2 test harness)

- Pytest: **245 passed** — new `tests/integration/test_personal_bills_api.py`
  (visibility, privacy answers `not_found`, personal creation ownership,
  shared/personal pots and trends), unit tests for shared/personal pots
  and trends, sensor totals/next-due excluding personal bills, reminder
  privacy guard. Ruff + mypy strict clean.

### Frontend (VM node:26-alpine container)

- Vitest: **163 passed** across 19 files — Overview scope toggle
  switching pot/due list/donut/trends, localStorage persistence, no
  due-status badges; Bills search/category/member filters driving both
  charts, filtered heading and no-matching-bills state.
- tsc, ESLint, Prettier clean. Build: **196,260 B** (41,774 gzipped).

### Real-browser check (Chromium against the sandbox)

- Demo household seeded (HP Alex + HP Sam, six shared bills and Alex's
  personal Phone bill); **28/28** checks passed:
  - Overview defaults to Shared (pot £1,397.00, shared bills only, no
    Phone, 6 due rows) with zero due-status badges;
  - Personal shows "Your pot" £828.50, your share per category
    (Phone included in Utility £127.50), 7 due rows, personal table
    Category | Your share, personal donut/trend totals, and survives a
    reload;
  - Bills charts include the owner's Phone; search "Rent", category
    Tax and member HP Sam each drive both charts (member filter shows
    all participants' shares); "· filtered" hint; no-matching-bills
    state;
  - Calendar shows Phone £30.00 and £1,427.00 for Alex;
  - Sam's Overview, Bills and Calendar never show Phone (shared pot
    £1,397.00, personal pot £598.50);
  - zero console or page errors.

### README screenshots refresh

- Recaptured all README images (six screens × four widths × two themes
  plus admin) against v1.3.0 with the demo household; reviewed Overview
  light/dark with the Shared | Personal toggle, Bills, and Calendar.
  Owner store restored byte-for-byte afterwards (md5
  `0f753663595a1d1ffae80a6baf02f25b`).

### Marketplace update

- `v1.3.0` installed over the sandbox through the Marketplace
  WebSocket API (`marketplace/repository/refresh` +
  `marketplace/repository/install` with `version: "v1.3.0"`); after a
  restart the Marketplace record shows `version_installed: "v1.3.0",
  installed_commit: "c76f620"`, the on-disk manifest reads `1.3.0`, the
  served bundle carries the scope toggle, the panel answers 200, logs
  are clean and the household data (store 1.5, etany + Partner, four
  bills/entries, India Trip goal) is intact.
