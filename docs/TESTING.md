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