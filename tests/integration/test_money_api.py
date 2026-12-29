"""WebSocket API tests for incomes, bills and entries (plan phase 4).

Drives the real commands over a real WebSocket connection with the clock
frozen at a known date, so entry generation is deterministic.
"""

from __future__ import annotations

from homeassistant.auth import models as auth_models

from .conftest import Household, equal_split, ws_call

# --- incomes ---------------------------------------------------------------


async def test_income_create_list_and_privacy(household: Household) -> None:
    resp = await ws_call(
        household.alex,
        {
            "type": "homepot/incomes/create",
            "name": "Salary",
            "amount": 300000,
            "one_off": False,
            "frequency": "annual",
            "anchor_date": "2027-01-01",
        },
    )
    assert resp["success"], resp
    assert resp["result"]["income"]["amount"] == 300000

    resp = await ws_call(household.alex, {"type": "homepot/incomes/list"})
    assert len(resp["result"]["incomes"]) == 1

    # Sam cannot see Alex's income (plan §1 rule 1).
    resp = await ws_call(household.sam, {"type": "homepot/incomes/list"})
    assert resp["result"]["incomes"] == []


async def test_income_amount_change_keeps_history(household: Household) -> None:
    created = await ws_call(
        household.alex,
        {
            "type": "homepot/incomes/create",
            "name": "Salary",
            "amount": 300000,
            "one_off": False,
            "frequency": "monthly",
            "anchor_date": "2027-01-01",
        },
    )
    income_id = created["result"]["income"]["id"]
    revision = created["result"]["income"]["revision"]

    updated = await ws_call(
        household.alex,
        {
            "type": "homepot/incomes/update",
            "income_id": income_id,
            "revision": revision,
            "amount": 360000,
        },
    )
    assert updated["success"], updated
    new_income = updated["result"]["income"]
    assert new_income["id"] != income_id
    assert new_income["amount"] == 360000

    listed = await ws_call(household.alex, {"type": "homepot/incomes/list"})
    assert len(listed["result"]["incomes"]) == 2  # old ended, new started


async def test_income_stale_revision_conflicts(household: Household) -> None:
    created = await ws_call(
        household.alex,
        {
            "type": "homepot/incomes/create",
            "name": "Salary",
            "amount": 300000,
            "one_off": False,
            "frequency": "monthly",
            "anchor_date": "2027-01-01",
        },
    )
    resp = await ws_call(
        household.alex,
        {
            "type": "homepot/incomes/update",
            "income_id": created["result"]["income"]["id"],
            "revision": 99,
            "name": "Wage",
        },
    )
    assert resp["error"]["code"] == "conflict"


async def test_income_validation(household: Household) -> None:
    resp = await ws_call(
        household.alex,
        {
            "type": "homepot/incomes/create",
            "name": "Salary",
            "amount": 0,
            "one_off": False,
            "frequency": "monthly",
            "anchor_date": "2027-01-01",
        },
    )
    assert resp["error"]["code"] == "invalid"

    resp = await ws_call(
        household.alex,
        {
            "type": "homepot/incomes/create",
            "name": "Salary",
            "amount": 300000,
            "one_off": False,
            "anchor_date": "2027-01-01",
        },
    )
    assert resp["error"]["code"] == "invalid"  # recurring needs a frequency


async def test_income_non_member_rejected(household: Household) -> None:
    resp = await ws_call(household.guest, {"type": "homepot/incomes/list"})
    assert resp["error"]["code"] == "not_member"


# --- bills -----------------------------------------------------------------


async def test_bill_create_syncs_current_month(household: Household) -> None:
    resp = await ws_call(
        household.alex,
        {
            "type": "homepot/bills/create",
            "name": "Rent",
            "category": "housing",
            "amount": 100000,
            "one_off": False,
            "frequency": "monthly",
            "anchor_date": "2027-01-01",
            "split": equal_split(
                [household.member_ids["alex"], household.member_ids["sam"]]
            ),
        },
    )
    assert resp["success"], resp

    month = await ws_call(household.sam, {"type": "homepot/month/get"})
    entries = month["result"]["entries"]
    assert len(entries) == 1  # only the frozen current month (March 2027)
    assert entries[0]["due_date"] == "2027-03-01"
    assert sum(entries[0]["shares"].values()) == 100000


async def test_bill_preview_split(household: Household) -> None:
    resp = await ws_call(
        household.alex,
        {
            "type": "homepot/bills/preview_split",
            "amount": 125000,
            "split": {
                "method": "percent",
                "participants": [
                    household.member_ids["alex"],
                    household.member_ids["sam"],
                ],
                "values": [7000, 3000],
            },
        },
    )
    assert resp["result"]["shares"] == {
        household.member_ids["alex"]: 87500,
        household.member_ids["sam"]: 37500,
    }


async def test_bill_split_validation(household: Household) -> None:
    # Percent split that does not total 10000.
    resp = await ws_call(
        household.alex,
        {
            "type": "homepot/bills/create",
            "name": "Rent",
            "category": "housing",
            "amount": 100000,
            "one_off": False,
            "frequency": "monthly",
            "anchor_date": "2027-01-01",
            "split": {
                "method": "percent",
                "participants": [household.member_ids["alex"]],
                "values": [5000],
            },
        },
    )
    assert resp["error"]["code"] == "invalid"

    # A participant who is not an active member.
    resp = await ws_call(
        household.alex,
        {
            "type": "homepot/bills/create",
            "name": "Rent",
            "category": "housing",
            "amount": 100000,
            "one_off": False,
            "frequency": "monthly",
            "anchor_date": "2027-01-01",
            "split": equal_split(["not-a-member"]),
        },
    )
    assert resp["error"]["code"] == "invalid"


async def test_bill_update_recomputes_from_current_month_only(
    household: Household,
) -> None:
    """An edit recalculates entries from the current month onwards, but
    leaves a directly edited (overridden) entry alone (plan §4)."""
    created = await ws_call(
        household.alex,
        {
            "type": "homepot/bills/create",
            "name": "Rent",
            "category": "housing",
            "amount": 100000,
            "one_off": False,
            "frequency": "fortnightly",
            "anchor_date": "2027-03-01",
            "split": equal_split(
                [household.member_ids["alex"], household.member_ids["sam"]]
            ),
        },
    )
    bill_id = created["result"]["bill"]["id"]
    revision = created["result"]["bill"]["revision"]
    month = await ws_call(household.sam, {"type": "homepot/month/get"})
    entries = {e["due_date"]: e for e in month["result"]["entries"]}
    # Fortnightly from 1 Mar: 1st, 15th and 29th all fall in March.
    assert set(entries) == {"2027-03-01", "2027-03-15", "2027-03-29"}

    edit = await ws_call(
        household.alex,
        {
            "type": "homepot/entries/update",
            "entry_id": entries["2027-03-01"]["id"],
            "amount": 90000,
        },
    )
    assert edit["success"], edit
    updated = await ws_call(
        household.alex,
        {
            "type": "homepot/bills/update",
            "bill_id": bill_id,
            "revision": revision,
            "amount": 200000,
        },
    )
    assert updated["success"], updated
    assert updated["result"]["bill"]["amount"] == 200000

    after = {
        e["due_date"]: e
        for e in (await ws_call(household.sam, {"type": "homepot/month/get"}))[
            "result"
        ]["entries"]
    }
    # The direct edit is history: amount and overridden flag untouched.
    assert after["2027-03-01"]["amount"] == 90000
    assert after["2027-03-01"]["overridden"] is True
    # The other entries recalculated to the new amount.
    assert after["2027-03-15"]["amount"] == 200000
    assert sum(after["2027-03-15"]["shares"].values()) == 200000
    assert after["2027-03-29"]["amount"] == 200000


async def test_bill_delete_removes_bill_and_entries(household: Household) -> None:
    """No payment state is tracked, so deleting is never blocked (§4)."""
    created = await ws_call(
        household.alex,
        {
            "type": "homepot/bills/create",
            "name": "Rent",
            "category": "housing",
            "amount": 100000,
            "one_off": False,
            "frequency": "monthly",
            "anchor_date": "2027-01-01",
            "split": equal_split([household.member_ids["alex"]]),
        },
    )
    bill_id = created["result"]["bill"]["id"]
    resp = await ws_call(
        household.alex, {"type": "homepot/bills/delete", "bill_id": bill_id}
    )
    assert resp["success"], resp
    listed = await ws_call(household.alex, {"type": "homepot/bills/list"})
    assert bill_id not in {b["id"] for b in listed["result"]["bills"]}
    month = await ws_call(household.alex, {"type": "homepot/month/get"})
    assert month["result"]["entries"] == []


async def test_bill_non_member_rejected(household: Household) -> None:
    resp = await ws_call(household.guest, {"type": "homepot/bills/list"})
    assert resp["error"]["code"] == "not_member"


# --- entries ---------------------------------------------------------------


async def test_month_get_lists_the_month_and_unknown_months_are_empty(
    household: Household,
) -> None:
    await ws_call(
        household.alex,
        {
            "type": "homepot/bills/create",
            "name": "Wifi",
            "category": "housing",
            "amount": 4000,
            "one_off": False,
            "frequency": "monthly",
            "anchor_date": "2027-01-01",
            "split": equal_split(
                [household.member_ids["alex"], household.member_ids["sam"]]
            ),
        },
    )
    month = await ws_call(household.sam, {"type": "homepot/month/get"})
    assert len(month["result"]["entries"]) == 1
    assert set(month["result"]["entries"][0]) == {
        "id",
        "bill_id",
        "due_date",
        "name",
        "category",
        "amount",
        "shares",
        "overridden",
    }

    # An unknown month is empty.
    empty = await ws_call(
        household.sam, {"type": "homepot/month/get", "year": 2027, "month": 6}
    )
    assert empty["result"]["entries"] == []


async def test_entry_update_marks_overridden(household: Household) -> None:
    await ws_call(
        household.alex,
        {
            "type": "homepot/bills/create",
            "name": "Wifi",
            "category": "housing",
            "amount": 4000,
            "one_off": False,
            "frequency": "monthly",
            "anchor_date": "2027-01-01",
            "split": equal_split([household.member_ids["alex"]]),
        },
    )
    entry_id = (await ws_call(household.alex, {"type": "homepot/month/get"}))["result"][
        "entries"
    ][0]["id"]
    resp = await ws_call(
        household.alex,
        {"type": "homepot/entries/update", "entry_id": entry_id, "amount": 5555},
    )
    assert resp["result"]["entry"]["overridden"] is True
    assert resp["result"]["entry"]["amount"] == 5555


async def test_entry_commands_need_member(household: Household) -> None:
    resp = await ws_call(household.guest, {"type": "homepot/month/get"})
    assert resp["error"]["code"] == "not_member"


async def test_paid_and_skip_commands_are_gone(household: Household) -> None:
    """Feedback round 2 removed payment tracking: the commands no longer exist."""
    for message in (
        {
            "type": "homepot/entries/set_share_paid",
            "entry_id": "e1",
            "member_id": household.member_ids["alex"],
        },
        {"type": "homepot/entries/skip", "entry_id": "e1"},
    ):
        resp = await ws_call(household.alex, message)
        assert not resp["success"], message
        assert resp["error"]["code"] == "unknown_command", message


# --- bills: schedule edits re-sync entries (feedback fix) --------------------


async def test_bill_update_creates_entries_after_a_schedule_change(
    household: Household,
) -> None:
    """A schedule edit (first due / frequency) moves the current month's
    entries at once — plan §4: entries are created after any bill change."""
    created = await ws_call(
        household.alex,
        {
            "type": "homepot/bills/create",
            "name": "Rent",
            "category": "housing",
            "amount": 99500,
            "one_off": False,
            "frequency": "monthly",
            "anchor_date": "2027-06-01",  # not started yet: no March entry
            "split": equal_split([household.member_ids["alex"]]),
        },
    )
    bill_id = created["result"]["bill"]["id"]
    revision = created["result"]["bill"]["revision"]
    month = (await ws_call(household.alex, {"type": "homepot/month/get"}))["result"]
    assert month["entries"] == []

    updated = await ws_call(
        household.alex,
        {
            "type": "homepot/bills/update",
            "bill_id": bill_id,
            "revision": revision,
            "anchor_date": "2027-03-20",
        },
    )
    assert updated["success"], updated
    month = (await ws_call(household.alex, {"type": "homepot/month/get"}))["result"]
    assert [e["due_date"] for e in month["entries"]] == ["2027-03-20"]

    # Moving the date again within the month moves the entry, no duplicate.
    updated = await ws_call(
        household.alex,
        {
            "type": "homepot/bills/update",
            "bill_id": bill_id,
            "revision": updated["result"]["bill"]["revision"],
            "anchor_date": "2027-03-25",
        },
    )
    assert updated["success"], updated
    month = (await ws_call(household.alex, {"type": "homepot/month/get"}))["result"]
    assert [e["due_date"] for e in month["entries"]] == ["2027-03-25"]


async def test_bill_end_drops_entries_after_the_end_date(
    household: Household,
) -> None:
    created = await ws_call(
        household.alex,
        {
            "type": "homepot/bills/create",
            "name": "Gym",
            "category": "leisure",
            "amount": 3000,
            "one_off": False,
            "frequency": "fortnightly",
            "anchor_date": "2027-03-01",
            "split": equal_split([household.member_ids["alex"]]),
        },
    )
    bill_id = created["result"]["bill"]["id"]
    month = (await ws_call(household.alex, {"type": "homepot/month/get"}))["result"]
    assert sorted(e["due_date"] for e in month["entries"]) == [
        "2027-03-01",
        "2027-03-15",
        "2027-03-29",
    ]

    resp = await ws_call(
        household.alex,
        {"type": "homepot/bills/end", "bill_id": bill_id, "end_date": "2027-03-15"},
    )
    assert resp["success"], resp
    month = (await ws_call(household.alex, {"type": "homepot/month/get"}))["result"]
    assert sorted(e["due_date"] for e in month["entries"]) == [
        "2027-03-01",
        "2027-03-15",
    ]


async def test_bills_carry_each_participants_share(household: Household) -> None:
    """The Bills list shows the member's own share beside the total."""
    created = await ws_call(
        household.alex,
        {
            "type": "homepot/bills/create",
            "name": "Rent",
            "category": "housing",
            "amount": 99500,
            "one_off": False,
            "frequency": "monthly",
            "anchor_date": "2027-03-01",
            "split": {
                "method": "amount",
                "participants": [
                    household.member_ids["alex"],
                    household.member_ids["sam"],
                ],
                "values": [54500, 45000],
            },
        },
    )
    expected = {
        household.member_ids["alex"]: 54500,
        household.member_ids["sam"]: 45000,
    }
    assert created["result"]["bill"]["shares"] == expected

    listed = await ws_call(household.sam, {"type": "homepot/bills/list"})
    assert listed["result"]["bills"][0]["shares"] == expected


async def test_income_split_bill_shares_use_consented_incomes(
    household: Household,
) -> None:
    for client, amount in ((household.alex, 300000), (household.sam, 100000)):
        resp = await ws_call(
            client,
            {"type": "homepot/profile/update", "share_income_for_splits": True},
        )
        assert resp["success"], resp
        resp = await ws_call(
            client,
            {
                "type": "homepot/incomes/create",
                "name": "Salary",
                "amount": amount,
                "one_off": False,
                "frequency": "monthly",
                "anchor_date": "2027-01-01",
            },
        )
        assert resp["success"], resp

    created = await ws_call(
        household.alex,
        {
            "type": "homepot/bills/create",
            "name": "Tax",
            "category": "housing",
            "amount": 40000,
            "one_off": False,
            "frequency": "monthly",
            "anchor_date": "2027-03-01",
            "split": {
                "method": "income",
                "participants": [
                    household.member_ids["alex"],
                    household.member_ids["sam"],
                ],
                "values": [],
            },
        },
    )
    assert created["result"]["bill"]["shares"] == {
        household.member_ids["alex"]: 30000,
        household.member_ids["sam"]: 10000,
    }


# --- members: turn-off recalculation and consent (plan §4) -------------------


async def test_member_off_recalculates_splits_and_flags_fixed_ones(
    household: Household, users: dict[str, auth_models.User]
) -> None:
    equal = await ws_call(
        household.alex,
        {
            "type": "homepot/bills/create",
            "name": "Wifi",
            "category": "utility",
            "amount": 60000,
            "one_off": False,
            "frequency": "monthly",
            "anchor_date": "2027-03-01",
            "split": equal_split(
                [household.member_ids["alex"], household.member_ids["sam"]]
            ),
        },
    )
    assert equal["success"], equal
    percent = await ws_call(
        household.alex,
        {
            "type": "homepot/bills/create",
            "name": "Council",
            "category": "housing",
            "amount": 100000,
            "one_off": False,
            "frequency": "monthly",
            "anchor_date": "2027-03-01",
            "split": {
                "method": "percent",
                "participants": [
                    household.member_ids["alex"],
                    household.member_ids["sam"],
                ],
                "values": [6000, 4000],
            },
        },
    )
    assert percent["success"], percent

    # The admin turns Sam off: the equal split recalculates among the
    # rest; the percent split is flagged and left alone.
    resp = await ws_call(
        household.admin,
        {
            "type": "homepot/members/set_active",
            "ha_user_id": users["sam"].id,
            "active": False,
        },
    )
    assert resp["success"], resp

    month = (await ws_call(household.alex, {"type": "homepot/month/get"}))["result"]
    by_name = {e["name"]: e for e in month["entries"]}
    assert by_name["Wifi"]["shares"] == {household.member_ids["alex"]: 60000}
    assert by_name["Council"]["shares"] == {
        household.member_ids["alex"]: 60000,
        household.member_ids["sam"]: 40000,
    }
    pot = (await ws_call(household.alex, {"type": "homepot/summary/household"}))[
        "result"
    ]
    assert [row["name"] for row in pot["needs_review"]] == ["Council"]

    # Turning Sam back on restores the equal split and clears the flag.
    resp = await ws_call(
        household.admin,
        {
            "type": "homepot/members/set_active",
            "ha_user_id": users["sam"].id,
            "active": True,
        },
    )
    assert resp["success"], resp
    month = (await ws_call(household.alex, {"type": "homepot/month/get"}))["result"]
    by_name = {e["name"]: e for e in month["entries"]}
    assert by_name["Wifi"]["shares"] == {
        household.member_ids["alex"]: 30000,
        household.member_ids["sam"]: 30000,
    }
    pot = (await ws_call(household.alex, {"type": "homepot/summary/household"}))[
        "result"
    ]
    assert pot["needs_review"] == []


async def test_consent_change_recomputes_income_entries(household: Household) -> None:
    for client, amount in ((household.alex, 300000), (household.sam, 100000)):
        await ws_call(
            client, {"type": "homepot/profile/update", "share_income_for_splits": True}
        )
        await ws_call(
            client,
            {
                "type": "homepot/incomes/create",
                "name": "Salary",
                "amount": amount,
                "one_off": False,
                "frequency": "monthly",
                "anchor_date": "2027-01-01",
            },
        )
    created = await ws_call(
        household.alex,
        {
            "type": "homepot/bills/create",
            "name": "Tax",
            "category": "housing",
            "amount": 40000,
            "one_off": False,
            "frequency": "monthly",
            "anchor_date": "2027-03-01",
            "split": {
                "method": "income",
                "participants": [
                    household.member_ids["alex"],
                    household.member_ids["sam"],
                ],
                "values": [],
            },
        },
    )
    assert created["result"]["bill"]["shares"] == {
        household.member_ids["alex"]: 30000,
        household.member_ids["sam"]: 10000,
    }

    # Sam withdraws consent: the entry recalculates without his income.
    resp = await ws_call(
        household.sam,
        {"type": "homepot/profile/update", "share_income_for_splits": False},
    )
    assert resp["success"], resp
    month = (await ws_call(household.alex, {"type": "homepot/month/get"}))["result"]
    assert month["entries"][0]["shares"] == {
        household.member_ids["alex"]: 40000,
        household.member_ids["sam"]: 0,
    }
