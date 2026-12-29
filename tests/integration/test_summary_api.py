"""Dashboard summary commands over real WebSockets (plan phase 7).

The clock is frozen at 2027-03-15 like the rest of the money tests, so
every figure is deterministic: a bill created now with a January anchor
has exactly one entry (March — the creation month is the backfill floor).
"""

from __future__ import annotations

from typing import Any

from .conftest import Household, equal_split, ws_call


async def call(client: Any, message: dict[str, Any]) -> dict[str, Any]:
    resp = await ws_call(client, message)
    assert resp["success"], resp
    result: dict[str, Any] = resp["result"]
    return result


async def create_rent(household: Household, amount: int = 100000) -> None:
    resp = await ws_call(
        household.alex,
        {
            "type": "homepot/bills/create",
            "name": "Rent",
            "category": "housing",
            "amount": amount,
            "one_off": False,
            "frequency": "monthly",
            "anchor_date": "2027-01-01",
            "split": equal_split(
                [household.member_ids["alex"], household.member_ids["sam"]]
            ),
        },
    )
    assert resp["success"], resp


# --- permissions -----------------------------------------------------------------


async def test_summary_commands_need_active_member(household: Household) -> None:
    messages = [
        {"type": "homepot/summary/household"},
        {"type": "homepot/summary/me"},
        {"type": "homepot/summary/trends"},
    ]
    for message in messages:
        resp = await ws_call(household.guest, message)
        assert not resp["success"], message
        assert resp["error"]["code"] == "not_member", message


async def test_summary_forbidden_when_turned_off(household: Household) -> None:
    resp = await ws_call(household.admin, {"type": "homepot/members/list"})
    assert resp["success"], resp
    sam = next(
        m for m in resp["result"]["members"] if m["id"] == household.member_ids["sam"]
    )
    resp = await ws_call(
        household.admin,
        {
            "type": "homepot/members/set_active",
            "ha_user_id": sam["ha_user_id"],
            "active": False,
        },
    )
    assert resp["success"], resp
    for message in (
        {"type": "homepot/summary/household"},
        {"type": "homepot/summary/me"},
        {"type": "homepot/summary/trends"},
    ):
        resp = await ws_call(household.sam, message)
        assert not resp["success"], message
        assert resp["error"]["code"] == "forbidden", message


# --- summary/household -------------------------------------------------------------


async def test_summary_household_pot(household: Household) -> None:
    """The pot is the month's grand total of bills by category — no paid
    state is tracked (feedback round 2)."""
    await create_rent(household)

    pot = await call(household.alex, {"type": "homepot/summary/household"})

    assert pot["year"] == 2027 and pot["month"] == 3
    assert pot["categories"] == [
        {"category": "housing", "total": 100000, "share": 50000}
    ]
    assert pot["total"] == 100000
    assert pot["share"] == 50000  # Alex's own share of the shared pot
    assert "paid" not in pot
    assert pot["needs_review"] == []
    assert pot["personal"] == {
        "categories": [{"category": "housing", "total": 50000}],
        "total": 50000,
        "needs_review": [],
    }
    # Equal split: every member's own share is the same, so the whole
    # response matches.
    assert (await call(household.sam, {"type": "homepot/summary/household"})) == pot


async def test_summary_household_month_params_and_validation(
    household: Household,
) -> None:
    await create_rent(household)

    # February has no entries: the creation month is the backfill floor.
    empty = await call(
        household.alex, {"type": "homepot/summary/household", "year": 2027, "month": 2}
    )
    assert empty["categories"] == []
    assert empty["total"] == 0
    assert empty["personal"] == {
        "categories": [],
        "total": 0,
        "needs_review": [],
    }

    resp = await ws_call(
        household.alex, {"type": "homepot/summary/household", "month": 13}
    )
    assert not resp["success"]
    assert resp["error"]["code"] == "invalid"


async def test_summary_household_needs_review(household: Household) -> None:
    """The review list carries flagged bills; the flag is raised by the
    income-split fallback (nobody's income → equal split, plan §4)."""
    resp = await ws_call(
        household.alex,
        {
            "type": "homepot/bills/create",
            "name": "Weighted",
            "category": "housing",
            "amount": 40000,
            "one_off": False,
            "frequency": "monthly",
            "anchor_date": "2027-01-01",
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
    assert resp["success"], resp

    pot = await call(household.alex, {"type": "homepot/summary/household"})
    assert [row["name"] for row in pot["needs_review"]] == ["Weighted"]


# --- summary/me ----------------------------------------------------------------------


async def test_summary_me_own_figures(household: Household) -> None:
    resp = await ws_call(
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
    assert resp["success"], resp
    await create_rent(household, amount=120000)

    me = await call(household.alex, {"type": "homepot/summary/me"})

    assert me["year"] == 2027 and me["month"] == 3
    assert me["income_monthly"] == 300000
    assert me["recurring_bill_share"] == 60000
    assert me["planned_goals"] == 0
    assert me["leftover_monthly"] == 240000
    assert me["one_off_income"] == 0
    assert me["one_off_bill_share"] == 0
    assert me["leftover_this_month"] == 240000


async def test_summary_me_is_per_caller(household: Household) -> None:
    """Own view only: sam's figures never include alex's income."""
    resp = await ws_call(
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
    assert resp["success"], resp
    await create_rent(household, amount=120000)

    sam = await call(household.sam, {"type": "homepot/summary/me"})

    assert sam["income_monthly"] == 0  # sam has no income
    assert sam["recurring_bill_share"] == 60000  # same bill, same half
    assert sam["leftover_monthly"] == -60000


async def test_summary_me_planned_goals(household: Household) -> None:
    resp = await ws_call(
        household.alex,
        {
            "type": "homepot/goals/create",
            "goal_type": "personal",
            "name": "Solo",
            "target": 100000,
            "target_date": "2027-12-01",
            "planned_monthly": 10000,
        },
    )
    assert resp["success"], resp

    me = await call(household.alex, {"type": "homepot/summary/me"})

    assert me["planned_goals"] == 10000
    assert me["leftover_monthly"] == -10000  # no income, just the plan


# --- summary/trends ---------------------------------------------------------------


async def test_summary_trends_window(household: Household) -> None:
    await create_rent(household)

    trends = await call(household.alex, {"type": "homepot/summary/trends"})
    months = trends["months"]

    assert len(months) == 12
    assert (months[0]["year"], months[0]["month"]) == (2026, 4)
    assert (months[-1]["year"], months[-1]["month"]) == (2027, 3)
    assert months[0]["total"] == 0
    assert months[-1]["total"] == 100000
    assert months[-1]["by_category"] == {"housing": 100000}
    assert months[-1]["personal"] == {
        "total": 50000,
        "by_category": {"housing": 50000},
    }
