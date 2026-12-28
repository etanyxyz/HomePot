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