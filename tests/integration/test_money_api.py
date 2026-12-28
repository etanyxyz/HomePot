"""WebSocket API tests for incomes, bills and entries (plan phase 4).

Drives the real commands over a real WebSocket connection with the clock
frozen at a known date, so entry generation is deterministic.
"""

from __future__ import annotations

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


async def test_bill_update_recomputes_unpaid_only(household: Household) -> None:
    """Exit test: an edit after payment leaves paid entries alone and
    recalculates the unpaid ones from the current month (plan §4)."""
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

    await ws_call(
        household.alex,
        {
            "type": "homepot/entries/set_share_paid",
            "entry_id": entries["2027-03-01"]["id"],
            "member_id": household.member_ids["alex"],
        },
    )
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
    # The paid entry is history: amount and shares untouched.
    assert after["2027-03-01"]["amount"] == 100000
    assert after["2027-03-01"]["paid"] == {household.member_ids["alex"]: "2027-03-15"}
    # The unpaid entries recalculated to the new amount.
    assert after["2027-03-15"]["amount"] == 200000
    assert sum(after["2027-03-15"]["shares"].values()) == 200000
    assert after["2027-03-29"]["amount"] == 200000


async def test_bill_delete_blocked_when_paid(household: Household) -> None:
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
    entry_id = (await ws_call(household.alex, {"type": "homepot/month/get"}))["result"][
        "entries"
    ][0]["id"]
    await ws_call(
        household.alex,
        {
            "type": "homepot/entries/set_share_paid",
            "entry_id": entry_id,
            "member_id": household.member_ids["alex"],
        },
    )
    resp = await ws_call(
        household.alex, {"type": "homepot/bills/delete", "bill_id": bill_id}
    )
    assert resp["error"]["code"] == "invalid"
    # The bill and its entry survive.
    listed = await ws_call(household.alex, {"type": "homepot/bills/list"})
    assert bill_id in {b["id"] for b in listed["result"]["bills"]}


async def test_bill_non_member_rejected(household: Household) -> None:
    resp = await ws_call(household.guest, {"type": "homepot/bills/list"})
    assert resp["error"]["code"] == "not_member"


# --- entries ---------------------------------------------------------------


async def test_entry_skip_and_month(household: Household) -> None:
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
    entry_id = month["result"]["entries"][0]["id"]

    skipped = await ws_call(
        household.sam, {"type": "homepot/entries/skip", "entry_id": entry_id}
    )
    assert skipped["result"]["entry"]["skipped"] is True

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
