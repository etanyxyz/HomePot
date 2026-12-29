# HomePot

A shared household budget for [Home Assistant](https://www.home-assistant.io/):
bills, incomes, splits and joint goals, with a sidebar panel that works on
phone and desktop. Money is integer pence end to end — no floats, no
rounding surprises — and every figure is either household-level (visible to
every member) or private (visible to its owner alone).

| Overview | Bills |
|---|---|
| ![Overview on a phone](docs/images/overview-phone-light.png) | ![Bills on a phone](docs/images/bills-phone-light.png) |

| Calendar (light) | Calendar (dark) |
|---|---|
| ![Calendar on a tablet](docs/images/calendar-light.png) | ![Calendar on a tablet, dark theme](docs/images/calendar-dark.png) |

| My money (light) | My money (dark) |
|---|---|
| ![My money on desktop](docs/images/money-desktop-light.png) | ![My money on desktop, dark theme](docs/images/money-desktop-dark.png) |

| Goals | Settings |
|---|---|
| ![Goals on a phone](docs/images/goals-phone-light.png) | ![Settings on a phone](docs/images/settings-phone-light.png) |

| Admin settings | Overview (dark) |
|---|---|
| ![Admin settings on desktop](docs/images/settings-admin-desktop.png) | ![Overview on a phone, dark theme](docs/images/overview-phone-dark.png) |

All screenshots use made-up test data from a sandbox instance.

## What it does

- **Members** — an admin turns Home Assistant users into members on or off.
  Turned-off members keep their data and disappear from pickers; equal and
  income splits recalculate among the rest.
- **Bills** — recurring (weekly to annual) or one-off, split equally, by
  income share, by percent or by fixed amount. A bill with only you in its
  split is your personal bill, private to you; shared bills are visible to
  the whole household. Entries are generated per month; the Bills tab shows
  two month charts (by category and share per member) that follow the
  search/category/member filters, the list of every bill with your own
  share, and a single month's occurrence can be edited directly. Payment
  state and due-status badges are not tracked.
- **Calendar** — a month grid showing which days bills come out: each day
  lists the bills due with their household amounts, with previous/next
  month and the month's total.
- **Incomes** — each member's own recurring or one-off incomes, used only
  for proportional splits and the private "left over" figures.
- **Goals** — joint goals with progress rings and monthly suggestions, or
  personal goals nobody else can see. Contributions, withdrawals, archive.
- **Overview** — a Shared | Personal toggle (remembered in the browser)
  switches the glass pot jar, due list, category donut and twelve-month
  trends. Shared shows shared bills only (household totals, with your own
  share in the table view); Personal shows your own expenses — your share
  of all bills, including your own personal bills. An income Sankey on My
  money follows the Budget's Monthly/Yearly switch; every chart has a table
  alternative and light/dark themes.
- **Reminders** — each member picks a notify entity and a time; HomePot
  sends one notification per sweep naming the bills due within their window,
  never amounts belonging to anyone else, once per bill.
- **Sensors** — opt-in household sensors (monthly and yearly shared bills
  totals, next shared bill due, one progress sensor per joint goal). Off
  by default; turning it on warns that every Home Assistant user can see
  them. No personal data — including personal bills — is ever published.

## Install

HomePot is on the [Home Assistant Marketplace](https://www.home-assistant.io/integrations/marketplace/):

1. In Home Assistant open **Settings → Devices & Services → Marketplace**.
   The first time, read and accept the warning.
2. Add the repository: **Add repository** (or "Add from link") and enter
   `etanyxyz/HomePot`.
3. On the repository page, **Download** (install) HomePot.
4. **Settings → Devices & Services → Add Integration → HomePot** and follow
   the config flow; the HomePot panel appears in the sidebar.

Updating works the same way: the Marketplace checks the repository (at most
every 48 hours), or use **Install another version** on the repository page
and restart Home Assistant.

Requires Home Assistant 2026.12 or newer.

## First steps

1. Open the HomePot panel. The admin sees **Settings → Members** and turns
   everyone who shares the household on.
2. Each member sets their display name, colour, income-sharing consent and
   reminder target (**Settings → Your profile**).
3. Add bills (with their split), incomes and goals. The Overview then shows
   the pot (this month's grand total), what is due and what still needs
   review; the Calendar shows which days bills come out.
4. Optionally, an admin turns on **Settings → Sensors** to publish the
   household figures to Home Assistant.

## Privacy

HomePot draws a hard line between household and private data:

- **Household-level** (every member sees it): bill names, categories,
  amounts and splits, entry due dates, joint goals and their contributions,
  the pot and the trends.
- **Private** (only the owner sees it): incomes, personal goals, and the
  "left over" figures. Another member's personal goal is invisible — not
  "forbidden", simply absent, so probing cannot tell the difference.
- **Never anywhere else**: no income, personal goal or left-over figure
  reaches an entity state, an event payload, a log line or the diagnostics.
  The published sensors are household figures only, and publishing is off
  until an admin turns it on.

Reminders name a bill, your share of it and its due date — sent only to the
reminded member's own notify target.

## Backup, removal and erasing

- The whole household lives in one file: `.storage/homepot` under your
  Home Assistant config directory. Back it up like any other Home Assistant
  data; it migrates forward safely between versions.
- **Removing the integration keeps the data.** Re-adding it restores
  everything.
- **Erase all data** (admin only, **Settings → Danger zone**, typed
  confirmation) is the only way to delete it. It returns the store to its
  fresh-install state: no members, incomes, bills, entries, goals,
  contributions or reminder history, and the sensors back to off.

## Development

The panel is a Lit bundle committed at
`custom_components/homepot/www/homepot-panel.js`; sources live in
`frontend/`. Tests, toolchain pins and the phase-by-phase record live in
`docs/PLAN.md`, `docs/PROGRESS.md` and `docs/TESTING.md`.

## License

[MIT](LICENSE)