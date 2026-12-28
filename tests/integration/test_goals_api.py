"""Goal commands over real WebSockets (plan phase 6).

The exit test lives here: **personal goals are invisible to everyone
else — other members and HA admins alike — proven by test** (plan §8).
The clock is frozen at 2027-03-15 like the rest of the money tests, so
projection figures are deterministic.
"""

from __future__ import annotations

from typing import Any

from .conftest import Household, equal_split, ws_call

#: Frozen-clock projection: target Dec 2027 from Mar 2027 is
#: (12 - 3) + 1 = 10 months, so £1,000 needs £100 a month (plan §4).
TARGET_DEC_2027 = "2027-12-01"


async def create_goal(
    client: Any,
    goal_type: str,
    name: str = "Trip",
    target: int = 100000,
    target_date: str = TARGET_DEC_2027,
    **extra: Any,
) -> dict[str, Any]:
    resp = await ws_call(
        client,
        {
            "type": "homepot/goals/create",
            "goal_type": goal_type,
            "name": name,
            "target": target,
            "target_date": target_date,
            **extra,
        },
    )
    assert resp["success"], resp
    goal: dict[str, Any] = resp["result"]["goal"]
    return goal


async def list_goals(client: Any) -> dict[str, Any]:
    resp = await ws_call(client, {"type": "homepot/goals/list"})
    assert resp["success"], resp
    result: dict[str, Any] = resp["result"]
    return result


# --- the exit test ----------------------------------------------------------


async def test_personal_goal_invisible_to_other_member(household: Household) -> None:
    """Alex's personal goal must not leak to Sam — in listings or by id."""
    goal = await create_goal(household.alex, "personal", "Alex's secret trip")

    listed = await list_goals(household.sam)
    assert [g["id"] for g in listed["goals"]] == []
    assert listed["contributions"] == []

    # Probing by id is indistinguishable from a goal that never existed.
    for message in (
        {
            "type": "homepot/goals/update",
            "goal_id": goal["id"],
            "revision": 1,
            "name": "x",
        },
        {"type": "homepot/goals/archive", "goal_id": goal["id"]},
        {"type": "homepot/goals/delete", "goal_id": goal["id"]},
        {
            "type": "homepot/goals/contributions/add",
            "goal_id": goal["id"],
            "amount": 100,
        },
    ):
        resp = await ws_call(household.sam, message)
        assert not resp["success"], message
        assert resp["error"]["code"] == "not_found", message

    # Alex still sees it.
    assert [g["id"] for g in (await list_goals(household.alex))["goals"]] == [
        goal["id"]
    ]


async def test_personal_goal_invisible_to_admin(household: Household) -> None:
    """Plan §1 rule 1: personal goals are private *against admins too*."""
    # Make the HA admin a member so the admin path is really exercised.
    resp = await ws_call(household.admin, {"type": "homepot/members/candidates"})
    assert resp["success"], resp
    admin_candidate = next(
        c for c in resp["result"]["candidates"] if c["name"] == "Admin"
    )
    resp = await ws_call(
        household.admin,
        {
            "type": "homepot/members/set_active",
            "ha_user_id": admin_candidate["ha_user_id"],
            "active": True,
        },
    )
    assert resp["success"], resp

    goal = await create_goal(household.alex, "personal", "Private")
    joint = await create_goal(
        household.alex,
        "joint",
        "Shared",
        split=equal_split([household.member_ids["alex"], household.member_ids["sam"]]),
    )

    listed = await list_goals(household.admin)
    ids = [g["id"] for g in listed["goals"]]
    assert joint["id"] in ids  # joint goals are household-wide
    assert goal["id"] not in ids  # but the personal one stays private

    resp = await ws_call(
        household.admin,
        {"type": "homepot/goals/update", "goal_id": goal["id"], "revision": 1},
    )
    assert resp["error"]["code"] == "not_found"


# --- visibility and projections ---------------------------------------------


async def test_joint_goal_visible_and_contributable(household: Household) -> None:
    goal = await create_goal(
        household.alex,
        "joint",
        "Car",
        split=equal_split([household.member_ids["alex"], household.member_ids["sam"]]),
    )
    assert goal["suggested_monthly"] == 10000  # £1,000 over 10 months
    assert goal["overdue"] is False
    assert goal["saved"] == 0
    # Equal split of the suggestion: £50 each.
    assert goal["suggested_shares"] == {
        household.member_ids["alex"]: 5000,
        household.member_ids["sam"]: 5000,
    }

    resp = await ws_call(
        household.sam,
        {
            "type": "homepot/goals/contributions/add",
            "goal_id": goal["id"],
            "amount": 40000,
            "note": "first instalment",
        },
    )
    assert resp["success"], resp

    listed = await list_goals(household.alex)
    refreshed = next(g for g in listed["goals"] if g["id"] == goal["id"])
    assert refreshed["saved"] == 40000
    # £600 left over 10 months → £60 a month.
    assert refreshed["suggested_monthly"] == 6000
    # Sam sees the joint goal and Alex's contribution to it.
    sam_listed = await list_goals(household.sam)
    assert [g["id"] for g in sam_listed["goals"]] == [goal["id"]]
    contributions = sam_listed["contributions"]
    assert len(contributions) == 1
    assert contributions[0]["member_id"] == household.member_ids["sam"]


async def test_overdue_and_reached_goals(household: Household) -> None:
    overdue = await create_goal(
        household.alex, "personal", "Late", target=50000, target_date="2027-01-01"
    )
    assert overdue["overdue"] is True
    assert overdue["suggested_monthly"] == 0

    reached = await create_goal(household.alex, "personal", "Done", target=10000)
    await ws_call(
        household.alex,
        {
            "type": "homepot/goals/contributions/add",
            "goal_id": reached["id"],
            "amount": 20000,
        },
    )
    listed = await list_goals(household.alex)
    done = next(g for g in listed["goals"] if g["id"] == reached["id"])
    assert done["saved"] == 20000
    assert done["suggested_monthly"] == 0
    assert done["overdue"] is False


async def test_withdrawal_lowers_saved(household: Household) -> None:
    goal = await create_goal(household.alex, "personal", "Trip")
    await ws_call(
        household.alex,
        {
            "type": "homepot/goals/contributions/add",
            "goal_id": goal["id"],
            "amount": 30000,
        },
    )
    resp = await ws_call(
        household.alex,
        {
            "type": "homepot/goals/contributions/add",
            "goal_id": goal["id"],
            "amount": -10000,
            "note": "refund",
        },
    )
    assert resp["success"], resp
    listed = await list_goals(household.alex)
    trip = next(g for g in listed["goals"] if g["id"] == goal["id"])
    assert trip["saved"] == 20000


# --- validation and conflicts ------------------------------------------------


async def test_goal_validation(household: Household) -> None:
    bad_type = await ws_call(
        household.alex,
        {
            "type": "homepot/goals/create",
            "goal_type": "family",
            "name": "x",
            "target": 1000,
            "target_date": TARGET_DEC_2027,
        },
    )
    assert bad_type["error"]["code"] == "invalid"

    zero_target = await ws_call(
        household.alex,
        {
            "type": "homepot/goals/create",
            "goal_type": "personal",
            "name": "x",
            "target": 0,
            "target_date": TARGET_DEC_2027,
        },
    )
    assert zero_target["error"]["code"] == "invalid"

    bad_date = await ws_call(
        household.alex,
        {
            "type": "homepot/goals/create",
            "goal_type": "personal",
            "name": "x",
            "target": 1000,
            "target_date": "next tuesday",
        },
    )
    assert bad_date["error"]["code"] == "invalid"

    joint_no_split = await ws_call(
        household.alex,
        {
            "type": "homepot/goals/create",
            "goal_type": "joint",
            "name": "x",
            "target": 1000,
            "target_date": TARGET_DEC_2027,
        },
    )
    assert joint_no_split["error"]["code"] == "invalid"

    percent_bad = await ws_call(
        household.alex,
        {
            "type": "homepot/goals/create",
            "goal_type": "joint",
            "name": "x",
            "target": 1000,
            "target_date": TARGET_DEC_2027,
            "split": {
                "method": "percent",
                "participants": [household.member_ids["alex"]],
                "values": [4000],
            },
        },
    )
    assert percent_bad["error"]["code"] == "invalid"

    amount_no_plan = await ws_call(
        household.alex,
        {
            "type": "homepot/goals/create",
            "goal_type": "joint",
            "name": "x",
            "target": 1000,
            "target_date": TARGET_DEC_2027,
            "split": {
                "method": "amount",
                "participants": [household.member_ids["alex"]],
                "values": [5000],
            },
        },
    )
    assert amount_no_plan["error"]["code"] == "invalid"

    negative_plan = await ws_call(
        household.alex,
        {
            "type": "homepot/goals/create",
            "goal_type": "personal",
            "name": "x",
            "target": 1000,
            "target_date": TARGET_DEC_2027,
            "planned_monthly": -5,
        },
    )
    assert negative_plan["error"]["code"] == "invalid"


async def test_personal_goal_split_is_fixed_to_owner(household: Household) -> None:
    """A personal goal's split cannot be steered at another member."""
    goal = await create_goal(
        household.alex,
        "personal",
        "Solo",
        split=equal_split([household.member_ids["sam"]]),
    )
    assert goal["split"] == {
        "method": "equal",
        "participants": [household.member_ids["alex"]],
        "values": [],
    }
    # And an update cannot change it either.
    resp = await ws_call(
        household.alex,
        {
            "type": "homepot/goals/update",
            "goal_id": goal["id"],
            "revision": goal["revision"],
            "split": equal_split([household.member_ids["sam"]]),
        },
    )
    assert resp["success"], resp
    assert resp["result"]["goal"]["split"]["participants"] == [
        household.member_ids["alex"]
    ]


async def test_goal_update_conflict(household: Household) -> None:
    goal = await create_goal(household.alex, "personal", "Trip")
    resp = await ws_call(
        household.alex,
        {
            "type": "homepot/goals/update",
            "goal_id": goal["id"],
            "revision": 99,
            "name": "Later",
        },
    )
    assert resp["error"]["code"] == "conflict"
    resp = await ws_call(
        household.alex,
        {
            "type": "homepot/goals/update",
            "goal_id": goal["id"],
            "revision": goal["revision"],
            "name": "Later",
        },
    )
    assert resp["success"], resp
    assert resp["result"]["goal"]["name"] == "Later"
    assert resp["result"]["goal"]["revision"] == goal["revision"] + 1


async def test_amount_split_shares_are_the_values(household: Household) -> None:
    goal = await create_goal(
        household.alex,
        "joint",
        "Fixed",
        planned_monthly=10000,
        split={
            "method": "amount",
            "participants": [household.member_ids["alex"], household.member_ids["sam"]],
            "values": [6000, 4000],
        },
    )
    # Suggestion happens to be £100/month = the planned figure; the
    # amount method's shares are its values.
    assert goal["suggested_monthly"] == 10000
    assert goal["suggested_shares"] == {
        household.member_ids["alex"]: 6000,
        household.member_ids["sam"]: 4000,
    }


async def test_income_split_shares_follow_consent(household: Household) -> None:
    alex_id = household.member_ids["alex"]
    sam_id = household.member_ids["sam"]
    for name, amount in (("alex", 300000), ("sam", 240000)):
        client = household.alex if name == "alex" else household.sam
        resp = await ws_call(
            client,
            {
                "type": "homepot/incomes/create",
                "name": "Salary",
                "amount": amount,
                "one_off": False,
                "frequency": "annual",
                "anchor_date": "2027-01-01",
            },
        )
        assert resp["success"], resp
        resp = await ws_call(
            client,
            {"type": "homepot/profile/update", "share_income_for_splits": True},
        )
        assert resp["success"], resp

    goal = await create_goal(
        household.alex,
        "joint",
        "Weighted",
        split={"method": "income", "participants": [alex_id, sam_id], "values": []},
    )
    # £25,000 vs £20,000 monthly → 5556/4444 of the £100 suggestion.
    assert goal["suggested_shares"] == {alex_id: 5556, sam_id: 4444}


# --- archive, delete, contributions rules ------------------------------------


async def test_archive_restore_and_delete(household: Household) -> None:
    goal = await create_goal(household.alex, "personal", "Trip")
    await ws_call(
        household.alex,
        {
            "type": "homepot/goals/contributions/add",
            "goal_id": goal["id"],
            "amount": 1000,
        },
    )

    resp = await ws_call(
        household.alex, {"type": "homepot/goals/archive", "goal_id": goal["id"]}
    )
    assert resp["success"], resp
    assert resp["result"]["goal"]["archived"] is True

    resp = await ws_call(
        household.alex,
        {
            "type": "homepot/goals/update",
            "goal_id": goal["id"],
            "revision": resp["result"]["goal"]["revision"],
            "archived": False,
        },
    )
    assert resp["success"], resp
    assert resp["result"]["goal"]["archived"] is False

    resp = await ws_call(
        household.alex, {"type": "homepot/goals/delete", "goal_id": goal["id"]}
    )
    assert resp["success"], resp
    assert (await list_goals(household.alex))["goals"] == []
    # The contribution went with the goal.
    assert (await list_goals(household.alex))["contributions"] == []


async def test_joint_goal_manageable_by_any_member(household: Household) -> None:
    """Joint goals are household objects, like bills (decision, PROGRESS.md)."""
    goal = await create_goal(
        household.alex,
        "joint",
        "Car",
        split=equal_split([household.member_ids["alex"], household.member_ids["sam"]]),
    )
    resp = await ws_call(
        household.sam,
        {
            "type": "homepot/goals/update",
            "goal_id": goal["id"],
            "revision": goal["revision"],
            "name": "Car (updated by Sam)",
        },
    )
    assert resp["success"], resp
    assert resp["result"]["goal"]["name"] == "Car (updated by Sam)"


async def test_contribution_delete_rules(household: Household) -> None:
    goal = await create_goal(
        household.alex,
        "joint",
        "Car",
        split=equal_split([household.member_ids["alex"], household.member_ids["sam"]]),
    )
    alex_resp = await ws_call(
        household.alex,
        {
            "type": "homepot/goals/contributions/add",
            "goal_id": goal["id"],
            "amount": 50000,
        },
    )
    sam_resp = await ws_call(
        household.sam,
        {
            "type": "homepot/goals/contributions/add",
            "goal_id": goal["id"],
            "amount": 30000,
        },
    )
    alex_contribution = alex_resp["result"]["contribution"]
    sam_contribution = sam_resp["result"]["contribution"]

    # Sam cannot delete Alex's contribution.
    resp = await ws_call(
        household.sam,
        {
            "type": "homepot/goals/contributions/delete",
            "contribution_id": alex_contribution["id"],
        },
    )
    assert resp["error"]["code"] == "forbidden"

    # Each can delete their own.
    resp = await ws_call(
        household.sam,
        {
            "type": "homepot/goals/contributions/delete",
            "contribution_id": sam_contribution["id"],
        },
    )
    assert resp["success"], resp

    # Unknown ids are not_found.
    resp = await ws_call(
        household.alex,
        {
            "type": "homepot/goals/contributions/delete",
            "contribution_id": "00000000-0000-0000-0000-000000000000",
        },
    )
    assert resp["error"]["code"] == "not_found"

    listed = await list_goals(household.alex)
    trip = next(g for g in listed["goals"] if g["id"] == goal["id"])
    assert trip["saved"] == 50000


async def test_zero_amount_contribution_rejected(household: Household) -> None:
    goal = await create_goal(household.alex, "personal", "Trip")
    resp = await ws_call(
        household.alex,
        {
            "type": "homepot/goals/contributions/add",
            "goal_id": goal["id"],
            "amount": 0,
        },
    )
    assert resp["error"]["code"] == "invalid"


# --- permission matrix --------------------------------------------------------


async def test_goals_require_active_member(household: Household) -> None:
    messages: list[dict[str, Any]] = [
        {"type": "homepot/goals/list"},
        {
            "type": "homepot/goals/create",
            "goal_type": "personal",
            "name": "x",
            "target": 1000,
            "target_date": TARGET_DEC_2027,
        },
        {"type": "homepot/goals/archive", "goal_id": "x"},
        {"type": "homepot/goals/delete", "goal_id": "x"},
        {
            "type": "homepot/goals/contributions/add",
            "goal_id": "x",
            "amount": 100,
        },
        {
            "type": "homepot/goals/contributions/delete",
            "contribution_id": "x",
        },
    ]
    for message in messages:
        resp = await ws_call(household.guest, message)
        assert not resp["success"], message
        assert resp["error"]["code"] == "not_member", message


async def test_goals_forbidden_when_turned_off(household: Household) -> None:
    """A turned-off member keeps their data but loses access (plan §4)."""
    # household.member_ids holds member ids, not ha_user ids — look up
    # the ha_user_id from the admin-only members list first.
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
    resp = await ws_call(household.sam, {"type": "homepot/goals/list"})
    assert resp["error"]["code"] == "forbidden"


async def test_erase_member_removes_personal_goals(household: Household) -> None:
    """Erasing a member drops their private goals; joint history stays."""
    goal = await create_goal(household.alex, "personal", "Gone tomorrow")
    joint = await create_goal(
        household.alex,
        "joint",
        "Car",
        split=equal_split([household.member_ids["alex"], household.member_ids["sam"]]),
    )
    await ws_call(
        household.alex,
        {
            "type": "homepot/goals/contributions/add",
            "goal_id": joint["id"],
            "amount": 2000,
        },
    )
    resp = await ws_call(
        household.admin,
        {"type": "homepot/members/erase", "member_id": household.member_ids["alex"]},
    )
    assert resp["success"], resp

    listed = await list_goals(household.sam)
    ids = [g["id"] for g in listed["goals"]]
    assert goal["id"] not in ids  # the erased member's personal goal is gone
    assert joint["id"] in ids  # household history stays
    assert any(c["goal_id"] == joint["id"] for c in listed["contributions"])
