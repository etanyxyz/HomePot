# HomePot — progress log

One section per session. Read at the start of every session (plan rule 5).
Record: what was tested, results, decisions, and anything the owner must do.
Never record tokens, passwords or secret URLs here (plan rule 2).

---

## Phase 0 — Foundations (done 2026-12-28)

### Sandbox instance identity (confirmed — plan Phase 0 check 1)

- Host: `agent-sandbox` VM, **192.168.1.11**, user `etany` (SSH key `Agent-Sandbox`, passwordless sudo).
- Container: `ha-test`, image **pinned** to `ghcr.io/home-assistant/home-assistant:2026.12.2`,
  config `/srv/ha-test-config` → `/config`, published ports **8123** (HA) and **9584** (ha-mcp direct),
  restart policy `unless-stopped`, `TZ=Europe/Berlin`.
- HA instance: `http://192.168.1.11:8123`, version **2026.12.2**, location name "Home",
  timezone Europe/Berlin, state RUNNING.
- The production HA at 192.168.1.10 was **not** modified at any point (read-only probes only,
  before the misconnection was discovered).

Why this section exists: at session start, `ha-mcp` was found to point at the **production**
instance (it reported HA 2026.12.2 with 338 sensors and production devices — Katie's iPhone,
Sonarr/Immich, radiators — while the sandbox registry had 270 different entities on HA 2026.12.0).
The owner chose "run ha-mcp on the sandbox"; everything below follows from that choice.

### Phase 0 checks — results

1. **ha-mcp → sandbox**: server side complete and verified (below). **Decision (owner, 2026-12-28,
   after the misconnection was fixed): ha-mcp is NOT required for agent testing.** The agent's
   control channel is SSH + Docker + the HA REST/WS API with a sandbox long-lived token; browser
   tests will use Playwright on the VM. PLAN.md Phase 0 check 1 and §9 were amended accordingly.
   The ha-mcp server stays installed and verified on the sandbox for the owner's own assistant;
   updating the OpenCode config is now optional (owner's discretion, not a blocker).
2. **HA version** (check 2): sandbox was 2026.12.0 → updated to **2026.12.2**.
   - Chose 2026.12.2 over 2026.12.3 (9 days old at the time): rule 6 skips releases < 14 days old;
     2026.12.2 is 18 days old, is what production runs alongside ha-mcp, and satisfies
     ha-mcp's ≥ 2026.12.1 requirement.
   - Backup taken **before** the update: `/srv/ha-test-config-backup-2026-12-28.tar.gz` (28.8 MB).
     (Previous backup on the VM: 2026-12-05.)
   - Procedure: `docker pull` → `docker stop` → tar backup → `docker rm` → `docker run` with the
     pinned tag and the extra `-p 9584:9584`. HA came up clean; the recorder logged one
     "could not validate … shutdown cleanly / ended unfinished session" warning after `docker stop`
     (it auto-recovers; API, integrations and data verified healthy afterwards).
3. **Repo push + container restart** (check 3): push to `etanyxyz/HomePot` verified
   (commit `8fdc9d1`, docs/PLAN.md). Container restarted twice (upgrade, and a restart test
   after installing ha-mcp).
4. **Toolchain** (check 4): sandbox Python **3.14.4** (≥ 3.14.2 ✓). Node is not on the host;
   the current LTS is **v26.15.1 "Lithium"** — frontend tooling will run in a `node:26`
   container on the VM (the VM's existing `node:22-alpine` image is too old; pull 26 when needed).
5. **pytest-homeassistant** (check 5): exists on PyPI; we pin **2026.12.2** (same version as the
   sandbox HA). `pytest-homeassistant-custom-component` must NOT be installed. Actual install
   happens when the test suite is scaffolded.
6. **Pinning** (check 6): every dependency pinned; releases < 14 days old skipped.
   Documented deviation: **ha-mcp v10.0.0** (1 day old at install) — it is the version the
   Marketplace catalog offers, and the previous stable v9.5.0 has no installable artifact
   (no release ZIP). ha-mcp is development infrastructure, not a repo dependency.
   Fallback if the owner objects: pin an older catalog version or hand-install a ≥ 14-day ZIP.
7. **Test users** `hp_admin`, `hp_alex`, `hp_sam`, `hp_guest` (check 7): **not yet created**.
   Need to settle the supported user-creation path first (no public REST/WS user-creation API
   found yet). Passwords stay outside the repo.

### ha-mcp server on the sandbox (what was built and tested)

- Installed the **HA-MCP integration v10.0.0** (domain `ha_mcp_tools`) through the Marketplace
  WebSocket API (`marketplace/repository/install`, catalog repository id `1056618941`).
  The Marketplace first-run warning and GitHub connection were **already done on 2026-12-05**
  (`marketplace/info`: `warning_accepted=true`, `github_connected=true`) — no owner action needed.
- Created the **"HA-MCP Server"** config entry through the REST config-flow API:
  `bind_host=0.0.0.0` (LAN), remote access/webhook **disabled** (direct port only), entry state
  `loaded`, no HA errors or exceptions in the log before/after.
- Server credential: a proper long-lived access token created with the official
  `auth/long_lived_access_token` WebSocket command (the same one the profile UI uses),
  lifespan 365 days, client name "ha-mcp server (HomePot sandbox)", for user `etany` (admin).
  The token lives only in the config entry data — never in the repo.
- Connect URL: `http://192.168.1.11:9584/private_<secret>` — the secret (`secret_path`) is stored
  in the config entry and in the owner's OpenCode config; deliberately not recorded here.
  Verified **stable across an HA restart**.
- Tests run:
  - MCP `initialize` handshake from the dev host over LAN: HTTP 200, SSE stream,
    `serverInfo {"name":"ha-mcp","version":"10.0.0"}`, protocol 2025-06-18. ✓ (twice: before
    and after an HA restart)
  - Port 9584 answers within ~20 s of container start. ✓
  - `GET /api/` and `/api/config` with the exchanged JWT: 200. ✓ (version 2026.12.2 confirmed via API)
- Note: `marketplace/repositories/list` over WS drops the connection (observed twice, no HA log
  error). Not needed for anything in this plan; catalog data was read from `data-v2.hacs.xyz`
  instead. Worth remembering if Marketplace tooling is ever scripted.

### Auth findings (apply to all sandbox API work)

- In HA 2026.12 a "long-lived access token" **is a JWT**: signed per refresh-token entry with
  `exp = lifespan (days)`. Raw legacy hex LLAT strings are **not** accepted as Bearer tokens —
  they only work as `refresh_token` in `POST /auth/token` (exchange yields a 30-min JWT for the
  `tasks-dev` entry; `access_token_expiration=1800`).
- The previous session's `tests_tasks/.token` (`tasks-dev`, raw LLAT for user `etany`) still works
  via that exchange and was left in place (reversible per its own docstring).
- `/api/config` works; `/api/config/` (trailing slash) 404s on 2026.12.

### Remaining Phase 0 work — DONE 2026-12-28 (same session), details in docs/TESTING.md

- [x] Repo skeleton per plan §2 (pyproject.toml, hacs.json, `custom_components/homepot/`
      package, `frontend/` scaffold, `tests/`, `.github/workflows/`)
- [x] CI: `validate.yml` (hassfest + hacs action), `test.yml` (lint/type/pytest/vitest +
      www build check), `release.yml` (tag must match manifest version)
- [x] `homepot` manifest + config flow (single_config_entry) + panel/static-path
      registration per §3 — verified against the 2026.12.2 source:
      `panel_custom.async_register_panel`, `frontend.async_remove_panel`,
      `StaticPathConfig(url_path, path, cache_headers)` all match the plan
- [x] Empty Lit panel built to committed `www/homepot-panel.js` (20.68 kB, 7.08 kB gzip);
      brand icon — original pot artwork (`brand/icon.svg` source + 256/512 PNGs)
- [x] Test users `hp_admin`, `hp_alex`, `hp_sam`, `hp_guest` created via the supported
      `config/auth/create` WS command (local-only; passwords outside the repo)
- [x] **Exit test part 1: panel opens in the sandbox** — proven with Playwright/Chromium
      on the VM (login as hp_admin → /homepot renders; sidebar entry present);
      screenshots in `docs/screenshots/`
- [x] **Exit test part 2: CI green** — `Test` workflow fully green (ruff, format, mypy,
      pytest, eslint, prettier, tsc, vitest, www-build-diff). `Validate`: **hassfest
      green**; the HACS check was blocked only on the repo-level description/topics
      (PAT gets 403). **Resolved 2026-12-28:** the owner set the description and
      topics in the GitHub UI, and `Validate` (hassfest + HACS) is now fully green.

## Phase 2 — Domain maths (done 2026-12-28)

- `custom_components/homepot/domain/` written test-first: `models.py` (frequencies,
  split methods, Share/SplitResult/GoalSuggestion), `money.py` (integer pence,
  round-half-up, monthly averages), `recurrence.py` (anchor-based due dates with
  month-end clamping), `splits.py` (largest-remainder division, validation,
  income fallback + needs-review flag), `goals.py` (projection), `summary.py`
  (left-over figures). Nothing in `domain/` imports Home Assistant (plan §2).
- `tests/unit/test_domain_*.py`: every required case from plan §4 plus the
  property test that shares always sum to the total. **45 tests pass.**
- **Exit test met: 100% branch coverage of `domain/`** (coverage 7.18.0,
  `fail_under = 100` in pyproject; CI enforces it).
- Toolchain notes:
  - `pytest-cov` was installed then **removed**: its `--cov` plugin path breaks the
    pytest-homeassistant plugin import in this venv (dbus_fast/bleak annotation
    clash); `coverage run -m pytest` + `coverage report` works and is what CI uses.
  - `coverage==7.18.0` pinned (7.18.1 is 0 days old, rule 6).
  - mypy needed `explicit_package_bases = true` + `mypy_path = "."` because
    `custom_components/` is intentionally not a package (HA convention).
  - ruff: tests ignore PLR2004 (literal figures are the point); docstrings use
    ASCII maths (RUF002).

## Phase 1 — Walking skeleton release (done 2026-12-28)

- Manifest + package version bumped to **0.1.0-beta.1**; CHANGELOG section added;
  `test_versions_are_consistent` no longer pins a literal version.
- `release.yml` now publishes a **full GitHub release** on tag push (plan §7):
  verifies tag == manifest version, extracts release notes from CHANGELOG,
  marks beta/alpha/rc tags as pre-releases. First release `v0.1.0-beta.1`
  published as a pre-release (no ZIP asset needed: the built panel bundle is
  committed in the repo, so the Marketplace installs from repository files).
  - Note: the first release's notes fell back to a generic string (the CHANGELOG
    regex missed the `- date` suffix in the section header); the workflow regex is
    fixed and the published release body was patched via the API.
- **Marketplace install test (exit test):** hand-copied `custom_components/homepot`
  removed from the sandbox config first (plan §7 dev loop). Repo added as a custom
  repository through `marketplace/repositories/add` (the same backend command the
  "Add from link" UI calls), then installed with
  `marketplace/repository/install` at version `v0.1.0-beta.1`.
  - The installed folder carries manifest version 0.1.0-beta.1; after restart the
    config entry is `loaded` from the Marketplace copy; `/homepot_static/homepot-panel.js`
    serves 200; Playwright re-check passes; HA logs clean.
- Marketplace mechanics learned (recorded for later phases):
  - Custom repository ids in the Marketplace are the **numeric GitHub repo id**
    (`1514956419` here); `repository/info` lookups by `owner/repo` are case-sensitive.
  - WebSocket message ids must **increase monotonically** per connection; reusing an
    in-flight id is rejected with `id_reuse`.
  - With only a pre-release published, `available_version` falls back to the default
    branch commit hash; installing a pre-release requires passing `version`
    explicitly (the UI equivalent is the version picker / "Include pre-releases").

## Phase 3 — Storage, members, API security (done 2026-12-28)

- **`store.py`**: one private `Store` file (`.storage/homepot`, mode 600 verified
  on the sandbox), schema version 1 / minor 1, `TypedDict` records
  (`MemberRecord`, `SettingsRecord`, `StoreData`), colour palette, and a
  migration function that raises `NotImplementedError` for unknown versions.
  Load or migration failure **raises and files a repair issue**
  (`homepot.storage_load_failed`, critical, not fixable) — never a silent reset
  (plan §3). Corrupt files are handled by HA core's `Store` itself: it moves the
  file aside as `.corrupt.*`, files its own repair issue and returns `None`; the
  wrapper then starts fresh, so no data is ever silently lost.
- **`services/members.py`**: member rules — candidates (active, non-system,
  non-members), create/enable (`set_active` creates on first activation — the
  plan's "admin enables members" flow), turn off (keeps all data), erase,
  profile update; all pure logic over the store document.
- **`api/`**: `auth.py` (the plan's six error codes, `ApiError`,
  `require_runtime`, the allow-list `member_view`, and the `api_command`
  decorator mapping `ApiError` → `send_error`); `session.py` (`session/get`,
  `subscribe` sending only `{"changed": "<area>"}`); `members.py` (four admin
  commands behind `require_admin`); `profile.py` (`profile/update` — identity
  from the connection only, validated palette/reminder fields). Commands are
  registered at domain setup and answer `not_loaded` when the entry is
  unloaded. All writes serialise behind the runtime `asyncio.Lock`.
- **Exit test met — permission matrix** (12 integration tests + a 17-step
  sandbox journey over real WebSocket): admin, active member, other member,
  turned-off member and non-member all behave per plan §3; extra keys in a
  message are rejected (`invalid_format`), so identity cannot be smuggled in.
- **Findings recorded for later phases** (all verified against 2026.12.2
  source, not memory):
  - The `pytest-homeassistant` `hass` fixture **mocks storage I/O in memory**
    (`mock_storage`); store tests assert against the `hass_storage` dict, and
    the corruption test restores the real `_FileStoreIO` captured at collection
    time. Writes that fail are swallowed by `Store` (logged only).
  - **Event listeners that are not `@callback` run in an executor thread**
    (`async_run_hass_job`), so a listener touching the websocket loop must be
    decorated `@callback` — this hung a subscribe listener mid-phase until found.
  - `hass.bus.async_fire_internal` is documented core-only; integrations use
    `hass.bus.async_fire`.
  - `require_admin` raises `Unauthorized` → error code `unauthorized`; probatio
    rejects extra message keys with `invalid_format`.
  - The test venv has no `hass_frontend`; an autouse stub (`where() → tmp`)
    lets the `frontend` dependency set up without the bundle.
  - Script logins on the sandbox use the supported flow:
    `POST /auth/login_flow` (client_id = request origin) →
    `POST /auth/login_flow/<id>` (client_id + username + password) →
    `POST /auth/token` (`grant_type=authorization_code`).
  - The Marketplace-installed folder is root-owned; dev-loop copies need sudo.
- **Sandbox**: dev-loop copy deployed, entry `loaded` after restart,
  `.storage/homepot` written (version 1, two members), panel still serves 200,
  logs clean (the two ERROR lines are the journey's own rejected-login and
  expected-unauthorized checks). Journey result in `docs/TESTING.md`.

### Pins and deviations recorded this session

| Thing | Pinned | Why |
|---|---|---|
| HA (sandbox) | 2026.12.2 | latest ≥14 days old; matches production; ≥ ha-mcp floor |
| pytest-homeassistant | 2026.12.2 | same version as sandbox HA (plan check 5) |
| habluetooth | 7.2.1 | loose transitive dep; newer removes an attribute the plugin fixture patches — pinned to the HA runtime's version |
| pytest | 9.2.0 | ≥14 days |
| ruff / mypy | 0.17.7 / 2.4.1 | ≥14 days |
| lit / vite / vitest | 3.3.3 / 8.4.2 / 5.1.2 | ≥14 days (vite 8.4.6 is 3 days old) |
| typescript | 6.0.3 | TS7 not supported by typescript-eslint 8.75.0 (`<6.1.0`); plan says use newest supported |
| eslint / @eslint/js | 9.39.5 / 9.39.5 | paired release ≥14 days (eslint 10's @eslint/js companion is <14 days) |
| typescript-eslint / prettier | 8.75.0 / 3.10.2 | ≥14 days |
| CI actions | checkout v7.0.1, setup-python v7.1.0, setup-node v7.2.0, hassfest 2026.11.0, hacs/action 22.5.0 | ≥14 days (hacs/action's newest stable) |
| ha-mcp (sandbox) | v10.0.0 | documented deviation above — it is the only version the Marketplace catalog can install |

### Pending owner items (non-blocking)

- ~~Repo metadata~~ — **resolved 2026-12-28**: the owner set the repo description
  ("Personal finance tracker for your home, through Home Assistant") and topics in
  the GitHub UI; the HACS validation check now passes and `Validate` is green.

### Owner actions needed

- ~~Update the `ha-mcp` endpoint in `~/.config/opencode/opencode.jsonc`~~ — **no longer needed for
  agent work** (owner decision above). Optional: if the owner wants ha-mcp in their own assistant
  sessions, the sandbox URL is in the config entry data (`secret_path`) and was provided in chat.
- Veto window on the two version choices recorded above (HA 2026.12.2, ha-mcp v10.0.0).
---

## Phase 4 — Income and bills (done 2026-12-28)

### What was built

- **Store v2** (`store.py`): minor_version 1 → 2 adds `incomes`, `bills` and
  `entries` collections; a strict `(1,1) → (1,2)` migration plus an
  `_ensure_schema` safety net at load. The real sandbox store (written by
  the Phase 3 build) migrated to v2 in place on first restart with the new
  code — members intact, no data loss.
- **Domain** (`domain/entries.py`, `models.py`, `money.py`): `sync_months`
  (backfill floor = later of anchor month and creation month),
  `should_recompute` (paid/overridden/past entries are history),
  `compute_shares`, `active_recurring_income_pence`; `IncomeInput`,
  `FREQUENCY_NAMES`, `frequency_from_name` (frequency enum values are ints —
  occurrences/year; the store and API carry lowercase names),
  `recurring_monthly_average_pence`.
- **Services**: `incomes.py` (a figure change ends the old record and
  creates a new one — history kept), `bills.py` (delete guard: `PaidError`
  when any share was ever paid), `entries.py` (sync/recompute, pay, skip,
  direct update marks overridden, `income_by_member` filtered by
  `share_income_for_splits` consent).
- **API**: `api/incomes.py`, `api/bills.py`, `api/entries.py` — the plan §3
  command table minus goals/summary (Phase 5+). Field validators
  (`positive_pence`, `frequency_name`, `iso_date`) in `api/auth.py`;
  `service_errors()` maps service exceptions to the plan's error codes;
  every write takes the runtime lock, saves, and fires `EVENT_CHANGED`.
  Bill splits are validated **before** any mutation.
- **Scheduler** (`scheduler.py`): sync at setup, then each local midnight
  via `async_track_time_change`; creation is idempotent on
  `(bill_id, due_date)`; cancelled on unload.

### Decisions and deviations recorded this session

- **Income-split consent escalation deferred**: the plan's "any consent off →
  the whole bill becomes equal" escalation is *not* implemented in Phase 4.
  Current behaviour: a member with `share_income_for_splits` off contributes
  0; if all participants' incomes are 0 the split falls back to equal with
  `needs_review`. The escalation lands with the consent-integration pass.
- `set_active` creates the member record on first activation (matches the
  plan's "admin enables members" wording).
- ruff `max-args = 12` in `[tool.ruff.lint.pylint]` for the record
  constructors (PLR0913/PLR0917).

### Test results (this session)

- Unit + integration: **126 passed** (`tests/unit` + `tests/integration`),
  domain branch coverage **100%** (TOTAL 100%, 201 statements / 58 branches).
- ruff check + format: clean. mypy strict: clean (41 files).
- New integration tests: `test_money_api.py` (14: incomes CRUD + privacy +
  conflict, bills CRUD + split validation + preview, entries pay/skip/update,
  permission matrix) and `test_entry_lifecycle.py` (4: restart does not
  duplicate, future anchor never backfills, midnight rollover creates the
  next month exactly once, unload cancels the timer).
- Sandbox journey (real HA 2026.12.2, real WebSocket, real files): 21/21
  pre-restart checks and 6/6 post-restart checks — detail in
  `docs/TESTING.md`. Journey script: `/tmp/opencode/hp_phase4_journey.py`
  (run inside the `ha-test` container; never committed).

### Sandbox state after this session

- Phase 4 build deployed to `/srv/ha-test-config/custom_components/homepot`
  (sudo tar — the Marketplace folder is root-owned), container restarted.
- `.storage/homepot` is at minor_version 2: 2 members (alex, sam active),
  incomes/bills/entries from the journey remain (intended demo data).
- HA logs clean; zero ERROR lines in the 10 minutes after the journey.

## Phase 5 — Core UI (done 2026-12-28)

### What was built

- **Frontend toolchain** (`frontend/`): Vite + Lit 3 + TypeScript strict,
  built to a single ES-module bundle `www/homepot-panel.js` (115,547 bytes,
  25,851 bytes gzipped — plan budget 250 KB). Vitest for unit tests, ESLint
  + Prettier. The toolchain runs only on the sandbox VM (node:26-alpine
  container); built artefacts are copied back into the repo before commit.
- **App shell** (`frontend/src/homepot-panel.ts`): registered panel
  `homepot-panel` with `hass`/`narrow`/`route`/`panel` properties. Header
  (back button, title, options menu), wide side rail + narrow bottom bar
  (Overview, Bills, Goals, My money; Settings in the header menu on narrow
  per plan §5). Routing through the panel `route` property, `pushState`
  and HA's `location-changed`; deep links land on the right screen.
- **Dialog/back protocol**: the panel owns a `dialogStack`; `openDialog`
  pushes a history entry, Back/popstate closes the top dialog first
  (closer callback clears the screen's own state); with an empty stack,
  Back navigates. A deep link with no history falls back to the parent
  screen.
- **Store** (`frontend/src/store.ts`): one `callWS` snapshot per area
  (session, roster, bills, entries, incomes), area-based `refresh`,
  subscription-driven invalidation only — a `hass` reassignment never
  triggers refetches (refresh on navigation + WS messages only, per plan).
- **Screens**: Bills (list, entry cards with share chips, pay tick, skip),
  Bill edit (add/edit, conflict handling, delete/end guards), My money
  (income CRUD with history wording, shares table + left-over — the text
  alternative the plan requires until the Sankey phase), Settings
  (profile, income-sharing consent with the exact plan §1 rule 3 wording,
  reminder days/time; admin members management + potential members).
  Overview and Goals
  render a placeholder ("arrives in phase 7/6") so every route is
  reachable.
- **Components**: `hp-money-input` (`inputmode="decimal"`, strict
  `parseMoney` — strips £$€ and spaces, requires proper thousands
  grouping, rejects negatives/trailing commas), `hp-split-editor`
  (equal/percent/amount, live shares, income-weighted preview via an
  injected `previewIncome` hook → `bills/preview_split`; Save blocked
  until totals match), `hp-dialog` (hidden unless `[open]`).
- **Backend**: `members/roster` command (`api/members.py`).

### Decisions and deviations recorded this session

- **`members/roster` added** (plan §3 command table extension):
  `members/list` is admin-only, but every active member needs the roster
  for split pickers and share labels. Returns only `{id, display_name,
  colour, active}` — never `ha_user_id` or personal settings — sorted by
  display name, turned-off members included flagged `active:false`.
  Allowed for active members or HA admins; non-members get `not_member`.
- **Paid ticks are one-way**: the API marks a share paid and never
  unmarks it; paid chips show the date and are inert (plan §4).
- **Income-split privacy**: the editor's live preview calls
  `bills/preview_split` through an injected hook, so other members'
  incomes never cross the wire to the client.
- **Settings placement**: bottom bar holds the four plan nav items;
  Settings lives in the header options menu on narrow layouts (plan
  §5 lists Settings under the shell menu).
- **Overview/Goals placeholders** rather than hidden routes: every nav
  target must be reachable (exit-test requirement), content arrives in
  phases 7/6.

### Test results (this session)

- Pytest: **127 passed** (126 from Phase 4 + `test_roster_is_public_fields_for_members`),
  domain branch coverage still 100%. ruff + mypy strict clean.
- Vitest: **46 passed** across 5 files (money parsing/formatting, split
  maths mirroring `domain/splits.py`, router path building, split-editor
  behaviour, panel shell routing/dialog stack) — plan §9 coverage.
  ESLint, Prettier, tsc strict: clean.
- Sandbox browser journey (real Chromium, real HA, real WebSocket):
  **38/38 checks** — phone journey (add bill with equal split, live
  shares £600/£600, pay tick, edit-after-payment keeps the paid entry at
  £1,200.00 and the tick), desktop journey (income add, percent split
  50/50, unpaid edit recalculates £100→£120, pay, settings), 4-size
  sweep (360×740, 390×844, 768×1024, 1440×900 × 5 screens: no sideways
  scroll), zero console/page errors. Detail in `docs/TESTING.md`.
  Journey script: `/tmp/opencode/hp_phase5_journey.py` (never committed).
- Exit test (plan phase 5): add, edit, split and pay work on phone and
  desktop sizes — **passed**.

### Sandbox state after this session

- Phase 5 build deployed to `/srv/ha-test-config/custom_components/homepot`
  (sudo tar, chown 1000:1000), container restarted; bundle served at
  `/homepot_static/homepot-panel.js`.
- Journey data accumulated in the store under run-tagged "Playwright …"
  names (paid bills cannot be deleted by design); intended demo data.
- HA logs clean.

## Phase 6 — Goals: backend and UI (done 2026-12-28)

### What was built

- **Store v3** (`store.py`): `GoalRecord` + `ContributionRecord`
  collections, `STORE_MINOR_VERSION = 3`, migration accepts `(1,1)` and
  `(1,2)` (additive fill-in). **Fix found during deploy**: HA's `Store`
  only runs migrations through an overridden `_async_migrate_func` —
  the module-level `async_migrate` was never wired in, so a `(1,2)`
  file got the new envelope stamp while keeping the *old* data (the
  in-memory `_ensure_schema` safety net masked it). Added
  `_HomePotStore(Store[StoreData])` delegating to `async_migrate`, and
  the migration tests now assert the *persisted* envelope, not just
  `runtime.data`. Sandbox store rewound to `(1,2)` and re-migrated in
  place to prove the real path: envelope `(1,3)`, Phase 4/5 records
  intact, `goals`/`contributions` empty.
- **Domain** (`domain/goals.py`): added `total_saved_pence`
  (sums contributions, negatives withdraw); Phase 2 projection maths
  (`months_until`, `suggest_monthly`) unchanged.
- **Services** (`services/goals.py`): `list_goals` (joint + own
  personal, sorted `(archived, name)`), `visible_goal` (the privacy
  gate — another member's personal goal raises `KeyError` →
  `not_found`), `saved_for`, `create_goal` (personal goals force
  owner-only equal split), `update_goal` (revision conflict),
  `archive_goal`, `delete_goal` (cascades contributions),
  `add_contribution`, `delete_contribution` (`NotYoursError` →
  `forbidden`), `erase_member_goals`. `erase_member` now also erases
  the member's personal goals + their contributions; contributions to
  *joint* goals stay as household history (mirrors bill history).
- **API** (`api/goals.py`): 7 commands — `goals/list` (views +
  `saved`/`suggested_monthly`/`overdue`/`suggested_shares` per goal,
  plus all visible contributions), `goals/create`, `goals/update`,
  `goals/archive`, `goals/delete`, `goals/contributions/add`,
  `goals/contributions/delete`; every mutation fires
  `EVENT_CHANGED {"area": "goals"}`. Joint `amount`-method splits
  require `planned_monthly` and values summing to it; percent totals
  10000 bps; participants must be active members.
- **UI** (`frontend/src`): `types.ts` Goal/Contribution; `api.ts`
  seven goal methods; `store.ts` goals + contributions state,
  `refresh("goals")` (roster included — share labels need names);
  `goals.ts` pure helpers (projection mirror, `goalSplitProblem`);
  new `screens/goals.ts` — goal cards (type badge as words, progress
  bar + `role="img"` aria-label, suggested monthly / Overdue / Target
  reached, planned monthly, per-member share chips), Add money dialog
  with a Withdraw toggle sending a negative amount, contribution
  history with delete-own-only, editor reusing `hp-split-editor`
  (joint only; type never offered as changeable), archive/restore/
  delete with confirms, empty/error states. Placeholder is now
  overview-only.

### Decisions and deviations recorded this session

- **Wire field `goal_type`**: the probatio schema's own `"type"` key
  is the command name, so `goals/create` carries the goal's type as
  `goal_type`; the stored record and response views keep the plan's
  `type`.
- **Goal type is immutable** after creation (flipping personal→joint
  would publish its history household-wide); recorded in the
  `goals_update` docstring and enforced by the UI (no type control
  when editing).
- **Personal goals force owner-only equal split** at create; split
  updates are silently dropped for them (the service owns the rule).
- **Privacy against admins** (plan §1 rule 1): `visible_goal` is the
  single gate — an invisible id returns `not_found`, never
  `forbidden`, so probing is indistinguishable from a goal that never
  existed. Proven by test at API level (incl. an activated HA admin)
  and through the real UI (journey).
- **Joint `amount` splits total `planned_monthly`**, not the target:
  the suggestion moves as money comes in, so it cannot be a static
  total. Client mirror in `goalSplitProblem`.
- **`suggested_shares`** (joint goals, suggestion > 0): `amount`
  values pass through as shares; equal/percent/income divide the
  suggestion with the same consent-filtered incomes bills use.
- **Contributions**: non-zero int, negative withdraws (no saved-floor
  invented — over-withdrawn goes negative and the suggestion maths
  clamps); only the contributor deletes their own; contributions to
  archived goals are allowed (no invented rule).
- **My-money "left over" deferral**: subtracting own planned goal
  contributions (plan §4 formula) lands with the summary/visuals
  phase; `domain/summary.py` already exists unused by the UI.

### Test results (this session)

- Pytest: **155 passed** (127 from Phase 5 + 9 goals service unit
  tests + 19 goals API integration tests + store v3 updates), domain
  branch coverage still **100%**. ruff + mypy strict clean.
- Vitest: **73 passed** across 7 files (46 from Phase 5 + 17 goal
  helper tests incl. the plan's £1,000→£100 case + 10 goals-screen
  component tests: withdrawal sends negative pence, delete-own-only,
  joint-only split editor, nameless-goal block). ESLint, Prettier,
  tsc strict: clean. Bundle 140,913 B (30,460 gzipped).
- Sandbox browser journey (real Chromium, real HA, real WebSocket):
  **32/32 checks** — phone journey (personal goal projection £100→£75
  →£80 as money moves, withdrawal, history, joint goal with £60/£60
  equal shares, archive/restore), Sam's desktop pass (**the exit
  test**: joint goal visible, Alex's personal goal invisible — no
  card, no trace of its name anywhere; Sam contributes, sees Alex's
  joint contribution, can delete only his own), 4-size sweep of Goals
  + Overview, zero console/page errors. Detail in `docs/TESTING.md`.
  Journey script: `/tmp/opencode/hp_phase6_journey.py` (never
  committed).
- Exit test (plan phase 6): personal goals invisible to others,
  proven by test — **passed** (API test with an activated admin +
  journey through the UI).

### Sandbox state after this session

- Phase 6 build deployed to `/srv/ha-test-config/custom_components/homepot`
  (sudo tar, chown 1000:1000), container restarted; store migrated
  `(1,2)` → `(1,3)` in place with all Phase 4/5 data intact.
- Journey data accumulated under run-tagged "Playwright …" goal names.
- HA logs clean (only the standing custom-integration warning).

## Phase 7 — Visuals: pot, charts, dark theme (done 2026-12-28)

### What landed

- **Backend (7a)**: the three read-only dashboard commands (plan §3):
  `summary/household` — the pot: per-category totals with paid/unpaid
  for a month plus the bills flagged "Needs review"; `summary/me` —
  the caller's own plan §4 left-over figures (recurring income, own
  share of recurring bills — an `amount` split scales to its monthly
  share via own annual ÷ 12 — own planned goal contributions, and the
  this-month view adding one-off income and one-off bill shares);
  `summary/trends` — the last twelve months per category. All
  `require_active_member`, no store schema change, no writes.
  `services/entries.py` now raises a bill's `needs_review` flag when
  an income split falls back to equal because nobody has income
  (plan §4) and re-evaluates it on recalculation, so it clears once
  income exists. 13 unit + 9 integration tests.
- **Chart module (7b)**: `charts/palette.ts` (plan §5 tokens plus
  3:1-contrast fills for both HA card backgrounds — raw honey fails on
  white — contrast asserted in tests), `charts/geometry.ts` (pure
  maths: pot layers, donut, stacked bars, member bars, Sankey
  ribbons, projection line), `charts/pot.ts` (the jar) and
  `charts/charts.ts` (donut, stacked bars, member bars, Sankey, ring,
  projection). `screens/overview.ts` replaces the placeholder: pot +
  figures + table view, due list with word badges, needs-review card,
  goal rings, category donut, twelve-month trends with table view.
  The store refetches the three summaries on every refresh (the pot
  stays current wherever a paid tick lands) and Overview navigation
  resets the month switcher to the current month.
- **Screen charts (7c)**: My money gains the two labelled left-over
  views (Budget with a Monthly/Yearly switch; This month with the
  one-offs) from `summary/me` plus the Sankey — the client-side
  left-over maths is gone and the server figures are authoritative;
  Bills gains the month-at-a-glance donut and member-share bars
  (skipped excluded, erased members shown as "Former member"); Goals
  gains the progress ring and the projection line at the suggested
  rate. `formatMoney` renders negatives as `-£500.00`, not `£-500.00`.

### Decisions and deviations recorded this session

- **No chart library** (plan deviation): hand-rolled SVG. The pot is
  "own SVG" per plan §5 anyway, and six static charts do not justify
  a dependency in the panel bundle. Every chart ships a `<details>`
  table alternative plus `aria-label`/`<title>`; user-typed names go
  through Lit text bindings only, never into markup.
- **Fixed `viewBox` instead of `ResizeObserver`** (plan §5 deviation):
  the geometry is resolution-independent, so there is nothing to
  re-measure and the SVG scales with its element. The charts are
  static drawings — no motion at all — so `prefers-reduced-motion` is
  satisfied by construction.
- **lit-html namespaces**: nested `html` templates parse in the HTML
  context, so `<g>`/`<rect>` inside a `.map()` fragment became XHTML
  unknown elements and rendered invisible (the jar was empty; probed
  via `namespaceURI`). SVG fragments must use lit's `svg` tagged
  template. happy-dom did not surface the bug — the browser journey
  did.
- **SVG `url(#id)` references do not cross shadow boundaries**: the
  jar's clip path never resolved inside the shadow root. The final
  design drops clipping entirely — the cavity is a rectangle that sits
  inside the body outline, so the layer bands need no clip path (and
  no light-DOM holder remains).
- **Dark theme**: no theme-detection code. Chart fills are fixed hex
  verified against both card backgrounds (grepped from the 2026.12.2
  `hass_frontend` bundle: light `--card-background-color: #fff`, dark
  `#1c1c1c`), text uses HA theme variables, so light, dark and custom
  themes all work. The journey emulates the colour scheme and confirms
  the frontend flips (`#fafafa` → `#111`).
- **Member turn-off recalculation and the affected-lists confirm
  dialog (plan §4 members) deferred**: bigger behaviour than a
  phase-7 exit item; the `needs_review` wiring above is the part the
  Overview needs. Recorded so phase 9's hardening pass picks it up or
  a later session schedules it.
- **Left over resolved**: `domain/summary.py` (`leftover_monthly`,
  `leftover_this_month`) is now wired through `summary/me` and shown
  on My money; the deferral from phase 4 is closed.

### Test results (this session)

- Pytest: **177 passed** (155 from phase 6 + 13 summary service unit
  tests + 9 summary API integration tests), domain branch coverage
  still **100%**. ruff + mypy strict clean.
- Vitest: **124 passed** across 12 files (73 + 51 new: palette
  contrast, chart geometry, overview/my-money/bills/goals screens);
  ESLint, Prettier, tsc strict clean. Bundle 178,031 B (38,178
  gzipped).
- Sandbox browser journey (real Chromium, real HA, real WebSocket):
  **27/27 checks** — the pot drawn and rising by exactly £50.00 on a
  paid tick, the second-device pot update via subscribe with no
  reload, due-list badges by word, rings and projection wording, the
  Sankey including its shortfall flow, zero console/page errors.
  Screenshot exit test: 46 images (5 screens × 4 sizes × 2 themes +
  6 detail shots), all reviewed — detail in `docs/TESTING.md`.
  Journey script: `/tmp/opencode/hp_phase7_journey.py` (never
  committed).

### Sandbox state after this session

- Phase 7 build deployed to `/srv/ha-test-config/custom_components/homepot`
  (sudo tar, chown 1000:1000), container restarted; HA logs clean.
- Journey data accumulated under run-tagged "Playwright …" bill and
  goal names; the screenshots' month (December 2026) holds the
  resulting entries.

## Phase 8 — Reminders and sensors (done 2026-12-28)

### What was built

- **Store v4** (`store.py`): `reminders_sent` collection mapping
  `"<entry_id>:<member_id>"` → the ISO timestamp of the sweep that
  claimed it; `STORE_MINOR_VERSION = 4`, migration accepts `(1,1)`,
  `(1,2)` and `(1,3)` (additive fill-in, same pass as before);
  `HomePotRuntime` grew a `cancel_reminders` callback field.
- **Reminders** (`notify.py`): `find_due_reminders` (pure) — active
  members with a notify target whose chosen local time has passed, for
  unpaid non-skipped shares due within `remind_days_before` (overdue
  included) and not yet claimed; `async_check_reminders` — claims the
  due entries in `reminders_sent` under `runtime.lock` and saves
  *before* sending (a repeated sweep can never double-send), releases
  the claim when the target is unavailable or the send fails, logging
  a warning **without amounts**; sends via the `notify.send_message`
  entity service with the title "HomePot — bills due"; `async_start`
  runs an immediate check, then sweeps at :00/:05/…/:55 via
  `async_track_time_change`.
- **Sensors** (`sensor.py`, `services/sensors.py`): the platform is
  always forwarded at entry setup; a `_SensorManager` (captured via
  `async_get_current_platform()`) adds and removes entities as
  `publish_sensors` and the joint-goal set change, driven by one
  `EVENT_CHANGED` listener registered with the entry's unload. Four
  fixed household sensors — monthly bills total, yearly bills total,
  unpaid this month, next bill due (the bill's name rides along as an
  attribute) — plus one progress sensor per active joint goal
  (saved/target/percent). Removal clears the registry entry, the
  platform entity *and* the state, so switching off leaves no trace.
  All figures are integer pence computed from household-level data
  only: no income, personal goals or left-over ever reach a state.
- **Settings API** (`api/settings.py`): admin-only `settings/get` and
  `settings/update` (fires `{"area": "settings"}`); `notify/targets`
  for any active member — the instance's notify platform entities read
  live from the state machine (id + friendly name, sorted), so a
  member picks their own target from what actually exists.
- **Wiring** (`__init__.py`): `PLATFORMS = [Platform.SENSOR]`, forward
  and unload; the reminder scheduler starts after setup and its cancel
  runs on unload.
- **UI** (`frontend/src`): `types.ts` `SettingsInfo`/`NotifyTarget`;
  `api.ts` `settingsGet`/`settingsUpdate`/`notifyTargets` and
  `notify_target` in the profile update; `screens/settings.ts` a
  reminder-target picker ("No reminders" plus the live notify
  entities — a saved target whose entity is gone stays visible as
  "no longer available" rather than silently changing) and an
  admin-only Sensors section with the plan's visibility warning and an
  optimistic toggle that reverts on failure.

### Decisions and deviations recorded this session

- **Notify mechanism**: HA 2026.12 delivers through the
  `notify.send_message` *entity* service on notify platform entities
  (verified against the 2026.12.2 source); a member's `notify_target`
  stores an entity id, and `notify/targets` discovers what the
  instance offers rather than hard-coding platforms.
- **One message per member per sweep** bundling every due share, with
  the claim recorded per entry: the plan's "once per entry per member"
  is enforced by `reminders_sent`; the batching is a UX choice (one
  push, not five). The journey shows both shapes — five shares in one
  message on a dirty sandbox, one share on a clean one.
- **Claim-before-send**: claims are saved under the lock before any
  send; a failure releases them so the next sweep retries. A crash
  mid-send can at worst lose one reminder, never send two.
- **Overdue shares are included**: a bill due yesterday still needs
  chasing, once.
- **Sensor removal is exhaustive**: registry entry + platform entity +
  state — `async_remove_entity` alone leaves an unavailable+RESTORED
  trace, which the plan's "turning it off removes the entities" forbids.
- **Admins vs members**: `publish_sensors` is household policy
  (admin-only commands); picking a reminder target is personal
  (`notify/targets` is member-level; profile updates stay caller-only,
  so an admin cannot set another member's target).
- **Sweep cadence**: a five-minute idempotent sweep on the local wall
  clock beats per-member timers — cheap, DST-safe, and restart-proof.
- **`except ValueError, AttributeError` in `find_due_reminders`**: the
  paren-less tuple is PEP 758 syntax — valid on the project's pinned
  Python 3.14 toolchain, and ruff's py314 formatter normalises it that
  way (it strips the parentheses); the AST is the same two-exception
  tuple either way.

### Test results (this session)

- Pytest: **219 passed** (177 from Phase 7 + 41 new: 12 reminder
  unit, 10 sensor-figure unit, 7 settings API, 8 sensor platform, 4
  reminder integration — plus the `(1,3)`→v4 migration test), domain
  branch coverage still **100%**. ruff + mypy strict clean.
- Vitest: **130 passed** across 13 files (124 + 6 settings-screen
  tests: the target picker, the stale-target option, save wiring, the
  admin toggle, revert-on-failure, hidden from non-admins). ESLint,
  Prettier, tsc strict: clean. Bundle 181,122 B (39,260 gzipped).
- Sandbox journey (real HA 2026.12.2, real WebSocket, real notify
  platform): **22/22 checks, JOURNEY PASSED** — the owner added as a
  member, the reminder **received once** (observed as a `call_service`
  event on `notify.send_message` to the Samsung phone entity, naming
  the bill, the member's own share and the due date), every claim
  stamped by a single sweep, the next sweep silent and the store
  unchanged, no sensor entities while publishing is off, no money
  figures in any state or in the appended log lines. Detail in
  `docs/TESTING.md`. Journey script:
  `/tmp/opencode/hp_phase8_journey.py` (never committed).
- Exit test (plan phase 8): reminder received once; no private data in
  states or logs — **passed**.

### Sandbox state after this session

- Phase 8 build deployed to `/srv/ha-test-config/custom_components/
  homepot`; store migrated `(1,3)` → `(1,4)` in place with all Phase
  4–7 records intact; HA logs clean apart from the standing
  custom-integration warning.
- **The owner (etany) is now an active HomePot member.** HP Alex has
  `notify_target = notify.sm_a525f` (the Samsung phone); HP Sam has
  none. Two ended "Journey test council tax" bills remain as history
  with their December entries claimed.
- The reminder sweeps keep running every five minutes but stay silent:
  every due share is claimed and the test bills are ended.
- Owner action items (non-blocking): check the phone for the
  "HomePot — bills due" push (delivery depends on the companion app
  connection), and set their own reminder target in Settings → Your
  profile — profile updates are caller-only by design.

## Phase 9 — Hardening and release (done 2026-12-28)

### What was built

- **Erase all data** (`api/settings.py`, `screens/settings.ts`):
  `homepot/settings/erase_all` (admin only) returns the store to its
  fresh-install state — the only delete path, because removing the
  integration keeps the data (plan §7). It fires the `all` area change
  event so every client refetches and the sensor manager tears its
  entities down. The UI gates it behind a typed `ERASE` confirmation
  (the confirm button stays disabled until the phrase matches) and
  shows a success banner afterwards.
- **The panel now loads for admins who are not members** (`store.ts`):
  `refresh` degrades membership errors (`not_member` / `forbidden`) to
  the empty view instead of failing the whole load. Found by the
  README screenshot journey: an HA admin who is not a HomePot member
  saw a panel whose session never resolved — the member management an
  admin needs was unreachable. Turned-off members get the same
  treatment (their session, and its turned-off flag, survives).
- **README rewritten** (plan §7): what it does, eight reviewed
  screenshots with made-up data (`docs/images/`), Marketplace install
  steps, first steps, the privacy line, backup/removal/erase, license.
- **Accessibility pass**: every input, select and checkbox carries a
  `label for` (audited mechanically); interactive elements are native
  with `:focus-visible` outlines and 44px targets; dialogs trap focus
  and close on Escape; badges never signal by colour alone; every
  chart ships a table alternative; contrast verified in both themes
  (unit-tested since phase 7).
- **Performance pass**: no polling anywhere — the reminder sweep is a
  five-minute idempotent timer and the entry sync is midnight-plus-on-
  change; sensor entities refresh on store events, not timers; the
  panel refetches on subscription events and navigation but never on
  `hass` reassignment; the bundle is one ES module, 184,390 B
  (39,900 gzipped), no CDN, works offline.
- **Version 1.0.0**: manifest, `frontend/package.json` (+ lockfile)
  and `pyproject.toml` bumped together (the consistency test pins
  manifest == package.json); CHANGELOG `[1.0.0]`; tag `v1.0.0` triggers
  the full-release workflow.

### Decisions and deviations recorded this session

- **Membership errors degrade, genuine errors surface**: `degraded()`
  in the store catches only `not_member` / `forbidden` and substitutes
  the empty view; anything else still reaches the error banner. A
  regression test covers all three shapes.
- **The erase event uses the `all` area**: the sensor manager listens
  to any change event, and clients refetch everything — the cheapest
  way to make "gone" visible everywhere at once (unit-tested: the
  entities and their states are removed).
- **Typed confirmation phrase is `ERASE`**, case-sensitive, checked in
  the UI before the command is sent; the command itself stays admin-
  gated server-side (the UI gate is UX, not security).
- **Screenshots re-captured with the final build** rather than reusing
  the phase 7 set: the Settings screen gained the reminder picker, the
  sensors section and the danger zone, and one admin shot documents
  them. The phase 7 shots stay in `docs/TESTING.md` history.

### Test results (this session)

- Pytest: **223 passed** (219 from phase 8 + 4 erase tests: reset to
  fresh install, admin-only, `all`-area event, sensor teardown),
  domain branch coverage still **100%**. ruff + mypy strict clean.
- Vitest: **135 passed** across 14 files (132 + 3 store-refresh tests:
  non-member admin, turned-off member, genuine failure). ESLint,
  Prettier, tsc strict: clean. The committed bundle matches a fresh
  build byte for byte (the CI check).
- Screenshot journey (real Chromium against the sandbox): 41 shots at
  the plan's sizes in both themes plus one admin pass; the admin shot
  is what caught the non-member-admin load failure above. Detail in
  `docs/TESTING.md`.

### Sandbox state after this session

- Phase 9 build deployed to `/srv/ha-test-config/custom_components/
  homepot`; container restarted; HA logs clean apart from the standing
  custom-integration warning.
- Owner (etany) remains an active member; the journey bills stay ended.
- Marketplace upgrade to `v1.0.0` verified after the tag — recorded in
  `docs/TESTING.md`.

### Owner action items (non-blocking)

- Check the Samsung phone for the "HomePot — bills due" reminder push
  (delivery depends on the companion app connection).
- Set their own reminder target in Settings → Your profile (profile
  updates are caller-only by design).

### Post-release hardening (after the v1.0.0 tag)

- **Marketplace upgrade verified**: the published `v1.0.0` was
  installed over the sandbox through the Marketplace API (warning
  accepted for the test admin, refresh, install); the record moved to
  `v1.0.0 @ fa7801b`; after a restart the release bundle serves and
  the logs stay clean. Detail in `docs/TESTING.md`.
- **The upgrade exposed one papercut, fixed**: an open page re-imports
  the bundle under the new `?v=` URL while the previous evaluation
  still holds the custom-element registry, so `customElements.define`
  threw. `frontend/src/define-guard.ts` — imported first by the panel
  entry — makes registration idempotent; 2 tests; verified in a real
  browser by re-importing under a simulated update URL (no throw,
  zero page errors). It lands after the tag, so it ships with the
  next release; a fresh page load never triggers it.
- **The dev loop now needs sudo**: the Marketplace-managed component
  folder is root-owned (the plan anticipated this); dev copies use
  `sudo rsync` and keep it root-owned.

## Feedback round 1 — 2026-12-29 (release 1.0.1)

The owner's first real-use session produced five items (`docs/FEEDBACK.md`);
investigating them turned up two plan §4 gaps as well.

### What was fixed

- **Feedback 1a — schedule edits never re-synced entries** (`api/bills.py`,
  `services/entries.py`; plan §4: entries are created "after any bill
  change"). `bills/update` only recalculated existing entries and
  `bills/end` did nothing to them, so moving a bill's first due date
  into December left December with no entries until the midnight sync —
  Overview and My money showed nothing in the meantime. New
  `reconcile_bill_entries`: drops the current month's unpaid,
  non-overridden, non-skipped entries the new schedule no longer
  produces (with their reminder claims) and creates the missing ones;
  `bills_update` and `bills_end` call it (then recompute).
- **Feedback 1b — a bill due later this month was ignored** by the
  Budget view. `_active_recurring_bills` (duplicated in
  `services/summary.py` and `services/sensors.py`) required
  `anchor_date <= today`, so bills anchored 31 Dec were invisible on
  29 Dec: My money recurring share £0.00 (should be £605.00), left over
  £1,600 instead of £995, monthly/yearly sensors £0. One shared
  `services/bills.py::active_recurring_bills` now uses a month-overlap
  rule: a month counts a bill when its anchor month is on or before it
  and its end month is not before it.
- **Feedback 2 — Repeats reset to Weekly when editing** (also the
  income editor's frequency, the goal type, the Bills filters and the
  reminder-target picker). Lit commits a select's `.value` before its
  `<option>` children exist, so a real browser keeps the first option;
  happy-dom masked it. `frontend/src/forms.ts::syncSelect()` sets the
  select's value in `updated()`, once the options exist — deterministic
  everywhere and testable. Unchecking "One-off" now defaults the
  frequency to monthly (it was left null → "frequency is required").
- **Feedback 3 — no feedback on Save.** The bill editor shows the
  Settings-style `Saved.` banner (`role="status"`, cleared on the next
  edit); My money and Goals show it after a dialog save.
- **Feedback 4 — own share on the Bills list.** Bill payloads now
  include `shares` (computed by `compute_entry_shares`, the same
  calculator entries use); the Bills list renders "Your share £545.00"
  under the total when the caller is in the split.
- **Feedback 5 — goal target was free text.** `<input type="month">`
  is unsupported in Firefox; the goal editor now uses `<input
  type="date">` labelled "Target date", stores the chosen date as
  `target_date` (the plan's projection maths uses its month), and the
  goal card shows "by 15 March 2027" (`dateLabel`).
- **Optional (plan §4 gaps)**: `profile/update` with
  `share_income_for_splits` recalculates unpaid income-method entries;
  turning a member off (or erasing them) recalculates equal and income
  splits among the remaining active participants and flags percent and
  amount splits "Needs review" (blocked: no new entries, entries left
  untouched; reactivating reverses it). The member-off confirm dialog
  also lists affected joint goals, and the Overview's needs-review
  note covers both causes.

### Decisions recorded this session

- **Blocked split** = no active participant left, or a percent/amount
  split with a turned-off participant. `split_blocked()` gates
  `sync_bill_entries` and `recompute_bill_entries`; `bill_needs_review`
  combines it with the income fallback flag.
- **Reconcile keeps history**: paid, overridden and skipped entries
  and past months are never removed by a schedule change.
- **`syncSelect` in `updated()`** rather than `?selected` on options:
  happy-dom ignores `selected` on options inserted with the attribute
  (selects index 1); the lifecycle sync is deterministic in browsers
  and tests. `?selected` was dropped from the touched pickers.
- **Goal target date**: any ISO date is stored and displayed; the
  plan's month-based projection and Overdue rule are unchanged.

### Test results (this session)

- Pytest: **242 passed** (+19: reconcile unit tests, member on/off
  recalculation and blocked splits, month-overlap summary/sensor
  cases, API tests for the anchor-edit scenario, end-date cleanup,
  bill shares, income-method shares, member-off recalculation and
  consent recompute); domain branch coverage **100%**; ruff + mypy
  strict clean.
- Vitest: **144 passed** across 16 files (new `bill-edit.test.ts`;
  `Your share` bills-screen cases; income frequency + Saved.;
  goal date picker + Saved.; `dateLabel`); tsc/eslint/prettier clean.
  Bundle 186,990 B (40,440 gzipped).
- Real-browser check (temporary HA user + member, cleaned up after):
  **6/6** — existing bill shows "Monthly", save shows "Saved.",
  throwaway bill deleted, goal target is a `type="date"` input, no
  console/page errors. Detail in `docs/TESTING.md`.
- Sandbox data check after deploy: My money recurring share £605.00
  (was £0.00), left over £995.00 (was £1,600.00), monthly sensor
  £1,115.00 (was £0); bills' shares Rent {etany 54500, Partner 45000},
  Electricity + Gas {6000, 6000}.

### Sandbox state after this session

- Build deployed to the sandbox; Marketplace update to `v1.0.1`
  verified after the tag (record `v1.0.1 @ eb3bf3d`; detail in
  `docs/TESTING.md`).
- Household data unchanged (etany + Partner, two bills, two entries,
  India Trip goal); the throwaway check user was erased; logs clean
  apart from the standing custom-integration warning.

## Feedback round 2 — 2026-12-29 (release 1.1.0)

The owner's second feedback round removed payment tracking, reshaped the
Bills tab, added a Calendar tab and fixed the My money chart switch. The
scope was confirmed up front with clarifying questions (nine answers:
paid + skip removed, per-entry editing kept; the pot = this month's
grand total; keep the jar fully filled; keep the Overview due list
without paid badges; Calendar as a fifth main tab; bill names + amounts
per day; keep the Bills month switcher and filters; drop the unpaid
sensor; remove the stored paid/skip data and commands completely).

### What changed

- **No payment tracking**: removed the per-share paid ticks and paid
  dates, "Skip this one", the `entries/set_share_paid` and
  `entries/skip` commands, the `paid`/`skipped` entry fields and the
  "Unpaid this month" sensor. Store minor 5 (`(1,1)`–`(1,4)` migrate)
  strips the fields from stored entries; `overridden` stays (direct
  edits of a single occurrence remain). `should_recompute` lost its
  paid flag; `reconcile_bill_entries` keeps only overridden and past
  entries; deleting a bill is never blocked; reminders go by due date
  only and the reminder text no longer says "unpaid".
- **The pot**: `household_pot` returns the month's grand total by
  category (`{category, total}`, `total`) with no paid state; `hp-pot`
  draws every category band full height and the card shows one big
  total + "total bills this month"; the table view lists Category |
  Total. The Overview due list keeps Overdue / Due soon badges and its
  link now opens the Calendar.
- **Bills tab**: the due list, its entry actions and status badges are
  gone — the tab is the two charts (at a glance), the bill list (with
  "Your share"), the month switcher, and the search/category/member
  filters, which now filter the bill list only.
- **Calendar tab**: a fifth main tab (`/homepot/calendar`) in the
  bottom bar and rail. `calendar.ts` builds the Monday-first month grid
  from the month's entries (`month/get`; the calendar keeps its own
  month); each day cell lists bill names + household amounts, the
  header has prev/next month and the month's grand total, and today is
  marked (`aria-current="date"`). A weekday table header (Mon–Sun) and
  one `<td>` per day keep it screen-reader friendly.
- **My money**: the Budget's Monthly/Yearly switch scales the Sankey
  (`.income` and flows ×12, caption "Where the yearly income goes");
  the This month table's deductions were fixed to stay monthly (they
  used the scaled helper before), and the table shows "Your shares due"
  only (no Paid so far / Still to pay).
- **Consistency**: settings' sensor description no longer mentions the
  unpaid sensor; README features/privacy updated.

### Decisions recorded this session

- **Kept per-entry editing** (`entries/update` → `overridden`): it is
  planning (a bill bigger this month), not payment tracking — the owner
  chose "Paid + Skip" over removing all three.
- **Calendar fetches its own month** via `month/get` rather than
  hijacking the store's `month` (which drives the Bills charts and the
  Overview due list); it refreshes on store events.
- **Pot "total"** = sum of the month's entries' shares (= bill amounts).

### Test results (this session)

- Pytest: **237 passed** (reworked the paid/skip/paid-delete tests:
  bill delete is unconditional, recompute skips overridden only,
  reconcile keeps overridden and past months; new store v4→v5 migration
  test; pot shape without paid; sensors list without unpaid; removed
  commands answered `unknown_command`), domain branch coverage 100%,
  ruff + mypy strict clean.
- Vitest: **154 passed** across 18 files (new `calendar.test.ts` and
  `calendar-screen.test.ts`; updated overview, bills, my-money,
  chart-geometry and router tests; new bills "no due list" test;
  my-money yearly-Sankey test). tsc/eslint/prettier clean; bundle
  188,090 B (40,600 gzipped).
- Real-browser check (temp HA user + member, cleaned up): **19/19** —
  pot grand total, no paid wording/badges, bills has no due list and
  keeps both charts, Calendar tab with Monday-first grid, bills and
  amounts, month total, next/prev month, My money no paid rows and the
  yearly caption, zero console errors. Detail in `docs/TESTING.md`.
- Sandbox store migrated (1,4)→(1,5) in place; entries lost paid/skipped;
  owner's household intact (etany, Partner, four bills).

### Sandbox state after this session

- Build deployed; Marketplace update to `v1.1.0` verified after the tag
  (record `v1.1.0 @ 6f573de`; detail in `docs/TESTING.md`).
- Household data intact (etany + Partner; Rent, Electricity + Gas,
  Council Tax, Internet; entries for 31 Dec); temporary check user
  erased; logs clean apart from the standing custom-integration warning.

### Post-release follow-up (1.1.1)

- The bill editor's delete and end-bill dialogs (and the delete error
  fallback) still mentioned paid shares; reworded and the bundle
  rebuilt; released as `v1.1.1`.

## Feedback round 3 — 2026-12-29 (release 1.2.0)

The owner asked for the pot to look as good as possible (it is the main
focus of the app) and for each member's own share in the table view. A
redesign plan was presented and approved first (compact legend row:
yes; polished flat-glass direction; minimum band height for tiny
categories; nothing extra beyond this for now).

### What changed

- **Backend**: `household_pot(data, year, month, member_id)` now also
  returns the caller's own share per category (``share``) and in total
  (``share``); ``summary/household`` passes the active member's id.
  Docstrings updated.
- **Pot geometry** (`charts/geometry.ts`): heights are water-filled
  across the bands with a 6-unit minimum so a tiny category stays
  visible, a 3-unit gap sits between bands, the lowest band rounds its
  base corners and the highest its top, and each layer carries
  ``path``, ``highlightPath`` (top bevel / liquid surface) and
  ``shadePath`` (bottom bevel); `potBandPath` builds the rounded paths.
- **Palette** (`charts/palette.ts`): `shadeColor(hex, amount)` mixes a
  category fill toward white/black for the bevels — solid strips, no
  SVG gradients/clip paths (which do not resolve inside a shadow root).
- **Pot component** (`charts/pot.ts`): redrawn as a glass jar — neck,
  shoulders, rounded base, lip ring, open mouth, ground shadow, glass
  tint, inset bands with bevels and highlights, and two vertical glass
  glints over the layers; fixed 220x280 viewBox, max-width 260px;
  same ``role="img"`` label and per-band ``<title>``s.
- **Overview** (`screens/overview.ts`): the total is bigger (2rem,
  tabular figures), a compact legend row under it pairs each category
  swatch with its name and amount, and the table view gains a **Your
  share** column plus a **Total** footer row (Category | Total | Your
  share). Empty state unchanged (empty jar + "Add a bill").
- **Types** (`types.ts`): `PotCategory.share`, `HouseholdPot.share`.
- README feature bullet updated.

### Test results (this session)

- Pytest: **237 passed** (summary service/integration tests updated for
  the caller id and share fields), ruff + mypy strict clean.
- Vitest: **160 passed** across 19 files (new `pot.test.ts` for the jar
  render, band titles/colours and empty state; `chart-geometry` tests
  for gaps, water-filled minimum heights, corner counts and bevel
  paths; `shadeColor` palette tests; overview legend/table test).
  tsc/ESLint/Prettier clean; bundle **192,571 B** (41,077 gzipped).
- Real-browser check (temp HA user + member, cleaned up): the existing
  19/19 round-2 checks still pass; screenshots reviewed in light and
  simulated dark themes at desktop and phone width — jar silhouette,
  layered fill, glints, legend row, table with Your share column, zero
  console errors. The temp member's share reads £0.00 because entries
  predate them (owner's own share is £715.00).
- README screenshots refreshed after the 1.2.0 release (see next
  section).

### README screenshots refresh (post-1.2.0)

- Recaptured every README image against v1.2.0 with a seeded demo
  household (HP Alex / HP Sam; Rent, Electricity + Gas, Water, Council
  Tax, Internet, Streaming; salaries; joint House deposit + personal
  Emergency fund goals), then restored the sandbox store from an exact
  backup (md5 verified; etany + Partner, four bills, entries and India
  Trip intact).
- Updated the 8 existing images plus added Calendar (light/dark,
  tablet width). Admin settings now shows the round-2 sensor
  description; Overview/Bills/Goals/Settings show the new navigation
  and pot.

### Sandbox state after this session

- Marketplace update to `v1.2.0` verified: record `v1.2.0 @ 378b3c7`,
  on-disk manifest 1.2.0, panel 200, logs clean, store 1.5 and the
  household (etany + Partner; four bills) intact; temporary check user
  erased.

## Feedback round 3 — 2026-12-29 (release 1.3.0)

The owner asked to remove the bill due-status system, split the Overview
into Shared and Personal pots (with every Overview chart following),
and make the Bills filters drive the charts. Fifteen clarifying
questions were answered first: remove all due-list badges; keep goals'
Overdue and reminders; classify a bill as personal when its split has
one participant (shared when 2+); the personal pot shows your share of
all bills (shared + own personal), the shared pot keeps household totals
of shared bills; personal bills are private to their owner; the toggle
remembers the last choice; pot, due list, donut and trends follow it;
Bills/Calendar stay otherwise unchanged; all three filters drive both
charts (member filter matches participants, shows all shares); search
matches bill names; empty results say "No matching bills."; the
heading shows "· filtered".

### What changed

- **No bill due-status badges**: Overview due rows show name, date and
  amount only; the overdue/due-soon logic and styles are gone. Goals keep
  their overdue badge and date-only reminders are unchanged.
- **Personal bills (automatic + private)**: `services/bills.personal_owner`
  / `bill_visible_to` / `visible_bills`; one-participant splits belong
  to that member and are hidden from everyone else in `bills/list`,
  `month/get`, `entries/update` and mutations (answered `not_found`),
  and cannot be created/assigned for someone else (`invalid`).
- **Shared and personal pots** (`summary/household`): top-level fields
  remain the shared pot (shared bills only, household totals + caller's
  share); new `personal` block carries the caller's share of all visible
  bills by category and total. Needs-review lists are scoped to visible
  bills. `summary/trends` adds a per-month `personal` series beside the
  shared series.
- **Sensors/notify**: household sensors exclude personal bills (totals
  and next-bill-due); reminders still reach only the owner.
- **Overview toggle** (`screens/overview.ts`): Shared | Personal buttons
  persisted in `localStorage` (`homepot.overview.scope`, default
  Shared). Pot title/caption/legend/table, due list, category donut,
  trends chart/table and needs-review follow the scope; `hp-pot` gained a
  `name` property for "Your pot" accessible labels.
- **Bills filters drive charts** (`screens/bills.ts`): search, category
  and member filters filter the month's entries for both charts and
  their tables; heading shows "· filtered"; zero matches show "No
  matching bills.".
- README feature bullets updated.

### Test results (this session)

- Pytest: **245 passed** (new personal-bill API/privacy tests, sensors
  personal exclusion, notify privacy, summary/trends dual series), ruff +
  mypy strict clean.
- Vitest: **163 passed** across 19 files (new Overview scope toggle/
  persistence/due-list tests, Bills filter-driven charts/empty-state
  tests); tsc/ESLint/Prettier clean; bundle **196,260 B** (41,774
  gzipped).
- Real-browser check (28/28) against a seeded demo household (shared
  bills + Alex's personal Phone): default shared pot/due list/charts,
  no badges, personal pot £828.50 with Phone, reload persistence,
  filters drive both charts/empty state, Calendar totals, and Sam never
  sees Phone in Overview, Bills or Calendar; zero console errors.
- README screenshots refreshed for 1.3.0 (toggle and "shared bills this
  month" caption visible; personal Phone appears for its owner in
  Bills/Calendar); sandbox store restored byte-for-byte after the demo
  (md5 `0f753663595a1d1ffae80a6baf02f25b`).

### Sandbox state after this session

- Marketplace update to `v1.3.0` verified: record `v1.3.0 @ c76f620`,
  on-disk manifest 1.3.0, served bundle has the scope toggle, panel 200,
  store 1.5 and the owner household (etany + Partner; four bills, four
  entries, India Trip goal) intact; logs clean apart from the standing
  custom-integration warning.
