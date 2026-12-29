"""Personal vs shared bills (feedback round 3).

A bill whose split has one participant is that member's personal bill:
private to the owner in listings, the month view, summaries, trends and
entry edits, and excluded from the shared pot. A shared bill (2+
participants) stays visible to every active member.
"""

from __future__ import annotations

from typing import Any

from .conftest import Household, equal_split, ws_call


async def call(client: Any, message: dict[str, Any]) -> dict[str, Any]:
    resp = await ws_call(client, message)
    assert resp["success"], resp
    result: dict[str, Any] = resp["result"]
    return result


async def create_bill(
    household: Household,
    *,
    name: str,
    category: str,
    amount: int,
    participants: list[str],
    anchor_date: str = "2027-03-10",
) -> dict[str, Any]:
    bill = await call(
        household.alex,
        {
            "type": "homepot/bills/create",
            "name": name,
            "category": category,
            "amount": amount,
            "one_off": False,
            "frequency": "monthly",
            "anchor_date": anchor_date,
            "split": equal_split(participants),
        },
    )
    created: dict[str, Any] = bill["bill"]
    return created


async def test_personal_bill_is_private_to_its_owner(household: Household) -> None:
    alex = household.member_ids["alex"]
    sam = household.member_ids["sam"]
    phone = await create_bill(
        household,
        name="Phone",
        category="utility",
        amount=30000,
        participants=[alex],
    )
    shared = await create_bill(
        household,
        name="Rent",
        category="housing",
        amount=100000,
        participants=[alex, sam],
    )

    # Listings: the owner sees both, Sam sees the shared bill only.
    alex_bills = [
        b["name"]
        for b in (await call(household.alex, {"type": "homepot/bills/list"}))["bills"]
    ]
    sam_bills = [
        b["name"]
        for b in (await call(household.sam, {"type": "homepot/bills/list"}))["bills"]
    ]
    assert alex_bills == ["Phone", "Rent"]
    assert sam_bills == ["Rent"]

    # Month entries follow the same visibility.
    alex_entries = (await call(household.alex, {"type": "homepot/month/get"}))[
        "entries"
    ]
    sam_entries = (await call(household.sam, {"type": "homepot/month/get"}))["entries"]
    assert sorted(e["name"] for e in alex_entries) == ["Phone", "Rent"]
    assert [e["name"] for e in sam_entries] == ["Rent"]

    # Another member's personal bill answers like a missing record.
    for message in (
        {
            "type": "homepot/bills/update",
            "bill_id": phone["id"],
            "revision": 1,
            "name": "Hack",
        },
        {"type": "homepot/bills/end", "bill_id": phone["id"], "end_date": "2027-03-31"},
        {"type": "homepot/bills/delete", "bill_id": phone["id"]},
    ):
        resp = await ws_call(household.sam, message)
        assert not resp["success"], message
        assert resp["error"]["code"] == "not_found", message

    phone_entry = next(e for e in alex_entries if e["name"] == "Phone")
    resp = await ws_call(
        household.sam,
        {"type": "homepot/entries/update", "entry_id": phone_entry["id"], "amount": 1},
    )
    assert not resp["success"]
    assert resp["error"]["code"] == "not_found"

    # A member cannot create a personal bill for someone else.
    resp = await ws_call(
        household.sam,
        {
            "type": "homepot/bills/create",
            "name": "For Alex",
            "category": "utility",
            "amount": 1000,
            "one_off": False,
            "frequency": "monthly",
            "anchor_date": "2027-03-10",
            "split": equal_split([alex]),
        },
    )
    assert not resp["success"]
    assert resp["error"]["code"] == "invalid"

    # Summaries and trends: shared excludes the personal bill; personal
    # carries the caller's own share of all bills they can see.
    alex_pot = await call(household.alex, {"type": "homepot/summary/household"})
    assert alex_pot["categories"] == [
        {"category": "housing", "total": 100000, "share": 50000}
    ]
    assert alex_pot["total"] == 100000
    assert alex_pot["share"] == 50000
    assert alex_pot["personal"] == {
        "categories": [
            {"category": "housing", "total": 50000},
            {"category": "utility", "total": 30000},
        ],
        "total": 80000,
        "needs_review": [],
    }
    sam_pot = await call(household.sam, {"type": "homepot/summary/household"})
    assert sam_pot["categories"] == [
        {"category": "housing", "total": 100000, "share": 50000}
    ]
    assert sam_pot["total"] == 100000
    assert sam_pot["share"] == 50000
    assert sam_pot["personal"] == {
        "categories": [{"category": "housing", "total": 50000}],
        "total": 50000,
        "needs_review": [],
    }

    alex_trends = (await call(household.alex, {"type": "homepot/summary/trends"}))[
        "months"
    ][-1]
    assert alex_trends["total"] == 100000
    assert alex_trends["by_category"] == {"housing": 100000}
    assert alex_trends["personal"] == {
        "total": 80000,
        "by_category": {"housing": 50000, "utility": 30000},
    }
    sam_trends = (await call(household.sam, {"type": "homepot/summary/trends"}))[
        "months"
    ][-1]
    assert sam_trends["total"] == 100000
    assert sam_trends["personal"] == {
        "total": 50000,
        "by_category": {"housing": 50000},
    }

    # The shared bill's entry can be edited by Sam; the personal bill
    # cannot be turned over to someone else.
    shared_entry = next(e for e in alex_entries if e["name"] == "Rent")
    await call(
        household.sam,
        {
            "type": "homepot/entries/update",
            "entry_id": shared_entry["id"],
            "amount": 100000,
        },
    )
    resp = await ws_call(
        household.sam,
        {
            "type": "homepot/bills/update",
            "bill_id": shared["id"],
            "revision": shared["revision"],
            "split": equal_split([alex]),
        },
    )
    assert not resp["success"]
    assert resp["error"]["code"] == "invalid"


async def test_owner_can_manage_personal_bill(household: Household) -> None:
    alex = household.member_ids["alex"]
    phone = await create_bill(
        household,
        name="Phone",
        category="utility",
        amount=30000,
        participants=[alex],
    )
    updated = await call(
        household.alex,
        {
            "type": "homepot/bills/update",
            "bill_id": phone["id"],
            "revision": phone["revision"],
            "name": "Mobile",
            "amount": 35000,
        },
    )
    assert updated["bill"]["name"] == "Mobile"
    assert updated["bill"]["amount"] == 35000
    await call(household.alex, {"type": "homepot/bills/delete", "bill_id": phone["id"]})
    listed = await call(household.alex, {"type": "homepot/bills/list"})
    assert listed["bills"] == []
