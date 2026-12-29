"""Service-layer tests: incomes, bills, entries, goals (plan §3/§4 rules).

Pure store-document logic; no Home Assistant. Money is integer pence.
"""

from __future__ import annotations

from datetime import date

import pytest

from custom_components.homepot.services import ConflictError, NotYoursError, PaidError
from custom_components.homepot.services import bills as bill_service
from custom_components.homepot.services import entries as entry_service
from custom_components.homepot.services import goals as goal_service
from custom_components.homepot.services import incomes as income_service
from custom_components.homepot.store import (
    MemberRecord,
    SplitRecord,
    StoreData,
)


def empty_data() -> StoreData:
    return {
        "members": {},
        "incomes": {},
        "bills": {},
        "entries": {},
        "goals": {},
        "contributions": {},
        "reminders_sent": {},
        "settings": {"publish_sensors": False},
    }


def add_member(
    data: StoreData,
    member_id: str,
    *,
    active: bool = True,
    share_income: bool = False,
) -> MemberRecord:
    data["members"][member_id] = {
        "id": member_id,
        "ha_user_id": f"ha-{member_id}",
        "display_name": member_id,
        "colour": "#000000",
        "active": active,
        "share_income_for_splits": share_income,
        "notify_target": None,
        "remind_days_before": 3,
        "remind_time": "09:00",
    }
    return data["members"][member_id]


def equal_split(participants: list[str]) -> SplitRecord:
    return {"method": "equal", "participants": participants, "values": []}


def income_split(participants: list[str]) -> SplitRecord:
    return {"method": "income", "participants": participants, "values": []}


# --- incomes ---------------------------------------------------------------


def test_income_list_is_per_member() -> None:
    data = empty_data()
    income_service.create_income(
        data, "m1", "Salary", 300000, False, "monthly", date(2027, 1, 1)
    )
    income_service.create_income(
        data, "m2", "Other", 100000, False, "monthly", date(2027, 1, 1)
    )
    assert [i["name"] for i in income_service.list_incomes(data, "m1")] == ["Salary"]
    assert len(income_service.list_incomes(data, "m2")) == 1


def test_income_amount_change_ends_old_and_creates_new() -> None:
    """Plan §3: a new amount keeps past months correct."""
    data = empty_data()
    old = income_service.create_income(
        data, "m1", "Salary", 300000, False, "monthly", date(2027, 1, 1)
    )
    new = income_service.update_income(
        data,
        old["id"],
        "m1",
        {"amount": 360000},
        old["revision"],
        today=date(2027, 6, 1),
    )
    assert new["id"] != old["id"]
    assert new["amount"] == 360000
    assert new["anchor_date"] == "2027-06-01"
    assert old["end_date"] == "2027-05-31"  # day before the new anchor
    assert len(income_service.list_incomes(data, "m1")) == 2  # history kept


def test_income_name_change_mutates_in_place() -> None:
    data = empty_data()
    income = income_service.create_income(
        data, "m1", "Salary", 300000, False, "monthly", date(2027, 1, 1)
    )
    old_revision = income["revision"]
    updated = income_service.update_income(
        data, income["id"], "m1", {"name": "Wage"}, old_revision, today=date(2027, 6, 1)
    )
    assert updated["id"] == income["id"]
    assert updated["name"] == "Wage"
    assert updated["revision"] == old_revision + 1
    assert len(income_service.list_incomes(data, "m1")) == 1


def test_income_stale_revision_conflicts() -> None:
    data = empty_data()
    income = income_service.create_income(
        data, "m1", "Salary", 300000, False, "monthly", date(2027, 1, 1)
    )
    with pytest.raises(ConflictError):
        income_service.update_income(
            data, income["id"], "m1", {"name": "X"}, revision=99, today=date(2027, 6, 1)
        )


def test_income_end_and_delete() -> None:
    data = empty_data()
    income = income_service.create_income(
        data, "m1", "Salary", 300000, False, "monthly", date(2027, 1, 1)
    )
    income_service.end_income(data, income["id"], "m1", date(2027, 6, 30))
    assert (
        income_service.get_income(data, income["id"], "m1")["end_date"] == "2027-06-30"
    )
    income_service.delete_income(data, income["id"], "m1")
    assert income_service.list_incomes(data, "m1") == []


def test_income_get_rejects_other_members_record() -> None:
    data = empty_data()
    income = income_service.create_income(
        data, "m1", "Salary", 300000, False, "monthly", date(2027, 1, 1)
    )
    with pytest.raises(KeyError):
        income_service.get_income(data, income["id"], "m2")


# --- bills -----------------------------------------------------------------


def test_bill_create_stamps_created_month() -> None:
    data = empty_data()
    bill = bill_service.create_bill(
        data,
        date(2027, 3, 15),
        "Rent",
        "housing",
        100000,
        False,
        "monthly",
        date(2027, 1, 1),
        equal_split(["m1"]),
    )
    assert bill["created"] == "2027-03-15"
    assert bill["revision"] == 1
    assert bill["needs_review"] is False


def test_bill_update_bumps_revision_and_conflicts() -> None:
    data = empty_data()
    bill = bill_service.create_bill(
        data,
        date(2027, 1, 1),
        "Rent",
        "housing",
        100000,
        False,
        "monthly",
        date(2027, 1, 1),
        equal_split(["m1"]),
    )
    updated = bill_service.update_bill(
        data, bill["id"], {"amount": 110000}, bill["revision"]
    )
    assert updated["amount"] == 110000
    assert updated["revision"] == 2
    with pytest.raises(ConflictError):
        bill_service.update_bill(data, bill["id"], {"amount": 1}, revision=1)


def test_bill_delete_blocked_when_paid() -> None:
    data = empty_data()
    add_member(data, "m1")
    bill = bill_service.create_bill(
        data,
        date(2027, 1, 1),
        "Rent",
        "housing",
        100000,
        False,
        "monthly",
        date(2027, 1, 1),
        equal_split(["m1"]),
    )
    entry_service.sync_all_entries(data, date(2027, 1, 15))
    entry = next(e for e in data["entries"].values() if e["bill_id"] == bill["id"])
    entry_service.set_share_paid(data, entry["id"], "m1", date(2027, 1, 10))
    with pytest.raises(PaidError):
        bill_service.delete_bill(data, bill["id"])
    # Unpaid bill deletes cleanly and removes its entries.
    entry["paid"].clear()
    bill_service.delete_bill(data, bill["id"])
    assert bill["id"] not in data["bills"]
    assert all(e["bill_id"] != bill["id"] for e in data["entries"].values())


def test_bill_end_keeps_history() -> None:
    data = empty_data()
    bill = bill_service.create_bill(
        data,
        date(2027, 1, 1),
        "Rent",
        "housing",
        100000,
        False,
        "monthly",
        date(2027, 1, 1),
        equal_split(["m1"]),
    )
    bill_service.end_bill(data, bill["id"], date(2027, 6, 30))
    assert bill_service.get_bill(data, bill["id"])["end_date"] == "2027-06-30"


# --- entries: sync ---------------------------------------------------------


def test_sync_creates_current_month_entries_idempotently() -> None:
    data = empty_data()
    add_member(data, "m1")
    add_member(data, "m2")
    bill_service.create_bill(
        data,
        date(2027, 1, 1),
        "Rent",
        "housing",
        100000,
        False,
        "monthly",
        date(2027, 1, 1),
        equal_split(["m1", "m2"]),
    )
    first = entry_service.sync_all_entries(data, date(2027, 3, 10))
    assert len(first) == 3  # Jan, Feb, Mar (floor = anchor month)
    second = entry_service.sync_all_entries(data, date(2027, 3, 10))
    assert second == []  # idempotent on (bill_id, due_date)
    assert len(entry_service.month_entries(data, 2027, 3)) == 1


def test_sync_floor_is_created_month_not_anchor() -> None:
    """A bill added late does not backfill before its creation month (§4)."""
    data = empty_data()
    add_member(data, "m1")
    bill_service.create_bill(
        data,
        date(2027, 5, 1),
        "Rent",
        "housing",
        100000,
        False,
        "monthly",
        date(2020, 1, 1),
        equal_split(["m1"]),
    )
    made = entry_service.sync_all_entries(data, date(2027, 5, 15))
    assert len(made) == 1  # only May 2027, not back to 2020
    assert made[0]["due_date"] == "2027-05-01"


def test_sync_backfills_missed_months_after_restart() -> None:
    """HA off for a while: restart creates the missed months (§4)."""
    data = empty_data()
    add_member(data, "m1")
    bill_service.create_bill(
        data,
        date(2027, 1, 1),
        "Rent",
        "housing",
        100000,
        False,
        "monthly",
        date(2027, 1, 1),
        equal_split(["m1"]),
    )
    entry_service.sync_all_entries(data, date(2027, 1, 15))  # Jan only
    # "Restart" in April: Jan/Feb/Mar/Apr all ensured, no duplicates.
    made = entry_service.sync_all_entries(data, date(2027, 4, 10))
    assert sorted(e["due_date"] for e in made) == [
        "2027-02-01",
        "2027-03-01",
        "2027-04-01",
    ]
    assert len(entry_service.month_entries(data, 2027, 2)) == 1


def test_sync_respects_bill_end_date() -> None:
    data = empty_data()
    add_member(data, "m1")
    bill = bill_service.create_bill(
        data,
        date(2027, 1, 1),
        "Rent",
        "housing",
        100000,
        False,
        "monthly",
        date(2027, 1, 1),
        equal_split(["m1"]),
    )
    bill_service.end_bill(data, bill["id"], date(2027, 2, 1))
    entry_service.sync_all_entries(data, date(2027, 5, 10))
    dues = sorted(e["due_date"] for e in data["entries"].values())
    assert dues == ["2027-01-01", "2027-02-01"]  # nothing after the end date


def test_sync_one_off_creates_single_entry() -> None:
    data = empty_data()
    add_member(data, "m1")
    bill_service.create_bill(
        data,
        date(2027, 1, 1),
        "Concert",
        "leisure",
        5000,
        True,
        None,
        date(2027, 3, 10),
        equal_split(["m1"]),
    )
    entry_service.sync_all_entries(data, date(2027, 6, 1))
    assert [e["due_date"] for e in data["entries"].values()] == ["2027-03-10"]


# --- entries: recompute ----------------------------------------------------


def test_recompute_leaves_paid_and_past_entries() -> None:
    """Edit after payment: paid and past entries never change (§4)."""
    data = empty_data()
    add_member(data, "m1")
    add_member(data, "m2")
    bill = bill_service.create_bill(
        data,
        date(2027, 1, 1),
        "Rent",
        "housing",
        100000,
        False,
        "monthly",
        date(2027, 1, 1),
        equal_split(["m1", "m2"]),
    )
    entry_service.sync_all_entries(data, date(2027, 3, 10))
    jan = next(e for e in data["entries"].values() if e["due_date"] == "2027-01-01")
    mar = next(e for e in data["entries"].values() if e["due_date"] == "2027-03-01")
    entry_service.set_share_paid(data, jan["id"], "m1", date(2027, 1, 5))  # jan paid
    mar_before = dict(mar["shares"])

    bill_service.update_bill(data, bill["id"], {"amount": 200000}, bill["revision"])
    entry_service.recompute_bill_entries(data, bill, date(2027, 3, 10))

    assert jan["amount"] == 100000  # past month untouched
    assert jan["shares"] != {} and sum(jan["shares"].values()) == 100000
    assert mar["amount"] == 200000  # current month recalculated
    assert mar["shares"] != mar_before
    assert sum(mar["shares"].values()) == 200000


def test_recompute_skips_overridden_entries() -> None:
    data = empty_data()
    add_member(data, "m1")
    bill = bill_service.create_bill(
        data,
        date(2027, 1, 1),
        "Rent",
        "housing",
        100000,
        False,
        "monthly",
        date(2027, 1, 1),
        equal_split(["m1"]),
    )
    entry_service.sync_all_entries(data, date(2027, 1, 15))
    entry = next(e for e in data["entries"].values())
    entry_service.update_entry(data, entry["id"], {"amount": 4242})
    assert entry["overridden"] is True

    bill_service.update_bill(data, bill["id"], {"amount": 200000}, bill["revision"])
    entry_service.recompute_bill_entries(data, bill, date(2027, 1, 15))
    assert entry["amount"] == 4242  # overridden entry not recalculated


def test_income_change_recomputes_income_bills_only() -> None:
    data = empty_data()
    add_member(data, "m1", share_income=True)
    add_member(data, "m2", share_income=True)
    income_service.create_income(
        data, "m1", "Salary", 300000, False, "monthly", date(2027, 1, 1)
    )
    income_service.create_income(
        data, "m2", "Salary", 300000, False, "monthly", date(2027, 1, 1)
    )
    income_bill = bill_service.create_bill(
        data,
        date(2027, 1, 1),
        "Council",
        "housing",
        100000,
        False,
        "monthly",
        date(2027, 1, 1),
        income_split(["m1", "m2"]),
    )
    equal_bill = bill_service.create_bill(
        data,
        date(2027, 1, 1),
        "Wifi",
        "housing",
        100000,
        False,
        "monthly",
        date(2027, 1, 1),
        equal_split(["m1", "m2"]),
    )
    entry_service.sync_all_entries(data, date(2027, 3, 10))

    # m2's income doubles; the income bill recomputes, the equal bill does not.
    m2_income = income_service.get_income(
        data,
        next(i["id"] for i in data["incomes"].values() if i["member_id"] == "m2"),
        "m2",
    )
    income_service.update_income(
        data,
        m2_income["id"],
        "m2",
        {"amount": 900000},
        m2_income["revision"],
        today=date(2027, 3, 1),
    )
    changed = entry_service.recompute_income_entries(data, date(2027, 3, 10))

    assert changed >= 1
    income_entry = next(
        e
        for e in data["entries"].values()
        if e["bill_id"] == income_bill["id"] and e["due_date"] == "2027-03-01"
    )
    # m1 300k/mo vs m2 900k/mo -> 25%:75% of 100000
    assert income_entry["shares"] == {"m1": 25000, "m2": 75000}
    equal_entry = next(
        e
        for e in data["entries"].values()
        if e["bill_id"] == equal_bill["id"] and e["due_date"] == "2027-03-01"
    )
    assert equal_entry["shares"] == {"m1": 50000, "m2": 50000}


# --- entries: reconcile after a bill change (plan §4) --------------------------


def test_reconcile_moves_the_entry_when_the_anchor_moves() -> None:
    data = empty_data()
    add_member(data, "m1")
    bill = bill_service.create_bill(
        data,
        date(2027, 3, 15),
        "Rent",
        "housing",
        100000,
        False,
        "monthly",
        date(2027, 3, 10),
        equal_split(["m1"]),
    )
    entry_service.sync_bill_entries(data, bill, date(2027, 3, 15))
    assert [e["due_date"] for e in data["entries"].values()] == ["2027-03-10"]

    bill_service.update_bill(
        data, bill["id"], {"anchor_date": "2027-03-25"}, bill["revision"]
    )
    made = entry_service.reconcile_bill_entries(data, bill, date(2027, 3, 15))

    assert [e["due_date"] for e in data["entries"].values()] == ["2027-03-25"]
    assert [e["due_date"] for e in made] == ["2027-03-25"]


def test_reconcile_creates_the_entry_after_an_anchor_edit_from_the_future() -> None:
    """The owner's case: a bill added with a future first due, then moved
    into this month — the entry must appear at once, not at midnight."""
    data = empty_data()
    add_member(data, "m1")
    bill = bill_service.create_bill(
        data,
        date(2027, 3, 15),
        "Rent",
        "housing",
        100000,
        False,
        "monthly",
        date(2027, 6, 1),
        equal_split(["m1"]),
    )
    assert entry_service.sync_bill_entries(data, bill, date(2027, 3, 15)) == []

    bill_service.update_bill(
        data, bill["id"], {"anchor_date": "2027-03-20"}, bill["revision"]
    )
    made = entry_service.reconcile_bill_entries(data, bill, date(2027, 3, 15))

    assert [e["due_date"] for e in made] == ["2027-03-20"]
    assert len(entry_service.month_entries(data, 2027, 3)) == 1


def test_reconcile_frequency_change_drops_stale_unpaid_entries() -> None:
    data = empty_data()
    add_member(data, "m1")
    bill = bill_service.create_bill(
        data,
        date(2027, 3, 15),
        "Rent",
        "housing",
        100000,
        False,
        "fortnightly",
        date(2027, 3, 1),
        equal_split(["m1"]),
    )
    entry_service.sync_bill_entries(data, bill, date(2027, 3, 15))
    assert sorted(e["due_date"] for e in data["entries"].values()) == [
        "2027-03-01",
        "2027-03-15",
        "2027-03-29",
    ]

    bill_service.update_bill(
        data, bill["id"], {"frequency": "monthly"}, bill["revision"]
    )
    entry_service.reconcile_bill_entries(data, bill, date(2027, 3, 15))

    assert [e["due_date"] for e in data["entries"].values()] == ["2027-03-01"]


def test_reconcile_keeps_paid_overridden_skipped_and_past() -> None:
    data = empty_data()
    add_member(data, "m1")
    bill = bill_service.create_bill(
        data,
        date(2027, 1, 15),
        "Rent",
        "housing",
        100000,
        False,
        "monthly",
        date(2027, 1, 10),
        equal_split(["m1"]),
    )
    entry_service.sync_bill_entries(data, bill, date(2027, 3, 15))
    by_due = {e["due_date"]: e for e in data["entries"].values()}
    # Jan is history; Feb is paid; the current month's entry is skipped.
    entry_service.set_share_paid(
        data, by_due["2027-02-10"]["id"], "m1", date(2027, 2, 10)
    )
    entry_service.skip_entry(data, by_due["2027-03-10"]["id"])

    bill_service.update_bill(
        data, bill["id"], {"anchor_date": "2027-03-25"}, bill["revision"]
    )
    entry_service.reconcile_bill_entries(data, bill, date(2027, 3, 15))

    dues = sorted(e["due_date"] for e in data["entries"].values())
    assert dues == ["2027-01-10", "2027-02-10", "2027-03-10", "2027-03-25"]


def test_reconcile_keeps_overridden_entries() -> None:
    data = empty_data()
    add_member(data, "m1")
    bill = bill_service.create_bill(
        data,
        date(2027, 3, 15),
        "Rent",
        "housing",
        100000,
        False,
        "monthly",
        date(2027, 3, 10),
        equal_split(["m1"]),
    )
    entry_service.sync_bill_entries(data, bill, date(2027, 3, 15))
    entry = next(iter(data["entries"].values()))
    entry_service.update_entry(data, entry["id"], {"amount": 4242})

    bill_service.update_bill(
        data, bill["id"], {"anchor_date": "2027-03-25"}, bill["revision"]
    )
    entry_service.reconcile_bill_entries(data, bill, date(2027, 3, 15))

    dues = sorted(e["due_date"] for e in data["entries"].values())
    assert dues == ["2027-03-10", "2027-03-25"]  # the overridden edit stays


def test_reconcile_after_end_drops_entries_after_the_end_date() -> None:
    data = empty_data()
    add_member(data, "m1")
    bill = bill_service.create_bill(
        data,
        date(2027, 3, 15),
        "Rent",
        "housing",
        100000,
        False,
        "fortnightly",
        date(2027, 3, 1),
        equal_split(["m1"]),
    )
    entry_service.sync_bill_entries(data, bill, date(2027, 3, 15))

    bill_service.end_bill(data, bill["id"], date(2027, 3, 15))
    entry_service.reconcile_bill_entries(data, bill, date(2027, 3, 15))

    assert sorted(e["due_date"] for e in data["entries"].values()) == [
        "2027-03-01",
        "2027-03-15",
    ]


def test_reconcile_drops_reminder_claims_of_removed_entries() -> None:
    data = empty_data()
    add_member(data, "m1")
    bill = bill_service.create_bill(
        data,
        date(2027, 3, 15),
        "Rent",
        "housing",
        100000,
        False,
        "monthly",
        date(2027, 3, 10),
        equal_split(["m1"]),
    )
    entry_service.sync_bill_entries(data, bill, date(2027, 3, 15))
    entry = next(iter(data["entries"].values()))
    data["reminders_sent"][f"{entry['id']}:m1"] = "2027-03-15T09:00:00+00:00"

    bill_service.update_bill(
        data, bill["id"], {"anchor_date": "2027-03-25"}, bill["revision"]
    )
    entry_service.reconcile_bill_entries(data, bill, date(2027, 3, 15))

    assert data["reminders_sent"] == {}


# --- entries: member turned on / off (plan §4 members) --------------------------


def test_member_off_recalculates_equal_and_income_splits() -> None:
    data = empty_data()
    add_member(data, "m1", share_income=True)
    add_member(data, "m2", share_income=True)
    income_service.create_income(
        data, "m1", "Salary", 300000, False, "monthly", date(2027, 1, 1)
    )
    income_service.create_income(
        data, "m2", "Salary", 300000, False, "monthly", date(2027, 1, 1)
    )
    equal = bill_service.create_bill(
        data,
        date(2027, 3, 1),
        "Wifi",
        "utility",
        60000,
        False,
        "monthly",
        date(2027, 3, 1),
        equal_split(["m1", "m2"]),
    )
    income_bill = bill_service.create_bill(
        data,
        date(2027, 3, 1),
        "Tax",
        "housing",
        90000,
        False,
        "monthly",
        date(2027, 3, 1),
        income_split(["m1", "m2"]),
    )
    entry_service.sync_all_entries(data, date(2027, 3, 15))

    data["members"]["m2"]["active"] = False
    changed = entry_service.recalc_on_member_change(data, date(2027, 3, 15))

    assert changed >= 2
    equal_entry = next(
        e for e in data["entries"].values() if e["bill_id"] == equal["id"]
    )
    tax_entry = next(
        e for e in data["entries"].values() if e["bill_id"] == income_bill["id"]
    )
    assert equal_entry["shares"] == {"m1": 60000}
    assert tax_entry["shares"] == {"m1": 90000}
    assert equal["needs_review"] is False
    assert income_bill["needs_review"] is False

    # Turning the member back on recalculates them in again.
    data["members"]["m2"]["active"] = True
    entry_service.recalc_on_member_change(data, date(2027, 3, 15))
    assert equal_entry["shares"] == {"m1": 30000, "m2": 30000}
    assert tax_entry["shares"] == {"m1": 45000, "m2": 45000}


def test_member_off_blocks_percent_and_amount_splits() -> None:
    data = empty_data()
    add_member(data, "m1")
    add_member(data, "m2")
    percent_bill = bill_service.create_bill(
        data,
        date(2027, 3, 1),
        "Council",
        "housing",
        100000,
        False,
        "monthly",
        date(2027, 3, 1),
        {"method": "percent", "participants": ["m1", "m2"], "values": [6000, 4000]},
    )
    entry_service.sync_bill_entries(data, percent_bill, date(2027, 3, 15))
    assert percent_bill["needs_review"] is False
    entry = next(iter(data["entries"].values()))
    assert entry["shares"] == {"m1": 60000, "m2": 40000}

    data["members"]["m2"]["active"] = False
    entry_service.recalc_on_member_change(data, date(2027, 3, 15))
    assert percent_bill["needs_review"] is True
    # The flagged bill keeps its stored shares and creates no new entries.
    assert entry["shares"] == {"m1": 60000, "m2": 40000}
    assert entry_service.sync_bill_entries(data, percent_bill, date(2027, 4, 1)) == []
    assert percent_bill["needs_review"] is True

    # Turning the member back on clears the flag and entries resume.
    data["members"]["m2"]["active"] = True
    entry_service.recalc_on_member_change(data, date(2027, 4, 1))
    assert percent_bill["needs_review"] is False
    made = entry_service.sync_bill_entries(data, percent_bill, date(2027, 4, 1))
    assert [e["due_date"] for e in made] == ["2027-04-01"]


def test_member_off_with_everyone_off_blocks_equal_splits() -> None:
    data = empty_data()
    add_member(data, "m1")
    bill = bill_service.create_bill(
        data,
        date(2027, 3, 1),
        "Rent",
        "housing",
        100000,
        False,
        "monthly",
        date(2027, 3, 1),
        equal_split(["m1"]),
    )
    entry_service.sync_bill_entries(data, bill, date(2027, 3, 15))

    data["members"]["m1"]["active"] = False
    entry_service.recalc_on_member_change(data, date(2027, 3, 15))

    assert bill["needs_review"] is True
    assert entry_service.sync_bill_entries(data, bill, date(2027, 4, 1)) == []


# --- entries: pay / skip / month ------------------------------------------


def test_set_share_paid_and_skip() -> None:
    data = empty_data()
    add_member(data, "m1")
    add_member(data, "m2")
    bill_service.create_bill(
        data,
        date(2027, 1, 1),
        "Rent",
        "housing",
        100000,
        False,
        "monthly",
        date(2027, 1, 1),
        equal_split(["m1", "m2"]),
    )
    entry_service.sync_all_entries(data, date(2027, 1, 15))
    entry = next(e for e in data["entries"].values())
    entry_service.set_share_paid(data, entry["id"], "m1", date(2027, 1, 5))
    assert entry["paid"] == {"m1": "2027-01-05"}
    with pytest.raises(KeyError):
        entry_service.set_share_paid(
            data, entry["id"], "m3", date(2027, 1, 5)
        )  # not a participant
    entry_service.skip_entry(data, entry["id"])
    assert entry["skipped"] is True


def test_month_entries_filters_by_month() -> None:
    data = empty_data()
    add_member(data, "m1")
    bill_service.create_bill(
        data,
        date(2027, 1, 1),
        "Rent",
        "housing",
        100000,
        False,
        "monthly",
        date(2027, 1, 1),
        equal_split(["m1"]),
    )
    entry_service.sync_all_entries(data, date(2027, 3, 10))
    assert len(entry_service.month_entries(data, 2027, 2)) == 1
    assert entry_service.month_entries(data, 2027, 4) == []


def test_income_by_member_respects_consent() -> None:
    """Plan §1 rule 3: income is only used with consent."""
    data = empty_data()
    add_member(data, "m1", share_income=True)
    add_member(data, "m2", share_income=False)
    income_service.create_income(
        data, "m1", "Salary", 300000, False, "annual", date(2027, 1, 1)
    )
    income_service.create_income(
        data, "m2", "Salary", 600000, False, "monthly", date(2027, 1, 1)
    )
    incomes = entry_service.income_by_member(data, ["m1", "m2"], date(2027, 6, 1))
    # m1 consented on: £3000/yr -> 25000/mo. m2 consented off -> 0.
    assert incomes == {"m1": 25000, "m2": 0}


# --- goals: visibility, saved totals, contributions ------------------------


def make_goal(
    data: StoreData,
    goal_id: str,
    owner: str,
    goal_type: str = "joint",
    *,
    target: int = 100000,
    target_date: str = "2027-12-01",
    archived: bool = False,
) -> None:
    data["goals"][goal_id] = {
        "id": goal_id,
        "type": goal_type,
        "owner_id": owner,
        "name": goal_id,
        "target": target,
        "target_date": target_date,
        "planned_monthly": None,
        "split": equal_split([owner]),
        "archived": archived,
        "revision": 1,
    }


def add_contribution(
    data: StoreData,
    contribution_id: str,
    goal_id: str,
    member_id: str,
    amount: int,
    on: str = "2027-03-01",
) -> None:
    data["contributions"][contribution_id] = {
        "id": contribution_id,
        "goal_id": goal_id,
        "member_id": member_id,
        "amount": amount,
        "date": on,
        "note": "",
    }


def test_list_goals_shows_joint_plus_own_personal() -> None:
    """Plan §1: joint goals are household-wide; personal goals are private."""
    data = empty_data()
    add_member(data, "m1")
    add_member(data, "m2")
    make_goal(data, "joint1", "m1", "joint")
    make_goal(data, "p1", "m1", "personal")
    make_goal(data, "p2", "m2", "personal")

    m1_view = {g["id"] for g in goal_service.list_goals(data, "m1")}
    m2_view = {g["id"] for g in goal_service.list_goals(data, "m2")}

    assert m1_view == {"joint1", "p1"}  # joint + own personal, not p2
    assert m2_view == {"joint1", "p2"}


def test_visible_goal_hides_other_members_personal() -> None:
    """A personal goal of another member is unreachable, not just hidden."""
    data = empty_data()
    add_member(data, "m1")
    add_member(data, "m2")
    make_goal(data, "p1", "m1", "personal")
    make_goal(data, "joint1", "m1", "joint")

    # Own personal and any joint are visible.
    assert goal_service.visible_goal(data, "p1", "m1")["id"] == "p1"
    assert goal_service.visible_goal(data, "joint1", "m2")["id"] == "joint1"
    # Another member's personal goal raises KeyError (-> not_found).
    with pytest.raises(KeyError):
        goal_service.visible_goal(data, "p1", "m2")


def test_saved_sums_contributions_including_withdrawals() -> None:
    """Plan §4: saved = sum(contributions); negatives withdraw."""
    data = empty_data()
    add_member(data, "m1")
    make_goal(data, "g1", "m1", "personal")
    add_contribution(data, "c1", "g1", "m1", 50000)
    add_contribution(data, "c2", "g1", "m1", 25000)
    add_contribution(data, "c3", "g1", "m1", -10000)

    assert goal_service.saved_for(data, "g1") == 65000


def test_create_personal_goal_forces_owner_only_split() -> None:
    data = empty_data()
    add_member(data, "m1")
    add_member(data, "m2")
    goal = goal_service.create_goal(
        data,
        "m1",
        "personal",
        "Holiday",
        100000,
        date(2027, 12, 1),
        None,
        equal_split(["m1", "m2"]),
    )
    # The caller's split is overridden: a personal goal belongs to its owner.
    assert goal["split"] == equal_split(["m1"])
    assert goal["owner_id"] == "m1"
    assert goal["revision"] == 1


def test_update_goal_bumps_revision_and_conflicts_on_stale() -> None:
    data = empty_data()
    add_member(data, "m1")
    make_goal(data, "g1", "m1", "personal")
    updated = goal_service.update_goal(data, "g1", "m1", {"name": "New"}, 1)
    assert updated["name"] == "New"
    assert updated["revision"] == 2
    with pytest.raises(ConflictError):
        goal_service.update_goal(data, "g1", "m1", {"name": "X"}, 1)


def test_archive_goal_sets_flag_and_keeps_history() -> None:
    data = empty_data()
    add_member(data, "m1")
    make_goal(data, "g1", "m1", "personal")
    add_contribution(data, "c1", "g1", "m1", 5000)
    archived = goal_service.archive_goal(data, "g1", "m1")
    assert archived["archived"] is True
    # The contribution survives archiving.
    assert goal_service.saved_for(data, "g1") == 5000


def test_delete_goal_removes_its_contributions() -> None:
    data = empty_data()
    add_member(data, "m1")
    make_goal(data, "g1", "m1", "personal")
    make_goal(data, "g2", "m1", "personal")
    add_contribution(data, "c1", "g1", "m1", 5000)
    add_contribution(data, "c2", "g2", "m1", 7000)
    goal_service.delete_goal(data, "g1")
    assert "g1" not in data["goals"]
    assert "c1" not in data["contributions"]
    assert "c2" in data["contributions"]  # the other goal is untouched


def test_delete_contribution_only_by_contributor() -> None:
    """Plan §4: only the contributor can delete their own contribution."""
    data = empty_data()
    add_member(data, "m1")
    add_member(data, "m2")
    make_goal(data, "g1", "m1", "joint")
    add_contribution(data, "c1", "g1", "m1", 5000)
    # m2 cannot delete m1's contribution.
    with pytest.raises(NotYoursError):
        goal_service.delete_contribution(data, "c1", "m2")
    assert "c1" in data["contributions"]
    # m1 can.
    goal_service.delete_contribution(data, "c1", "m1")
    assert "c1" not in data["contributions"]


def test_erase_member_goals_drops_personal_keeps_joint_contributions() -> None:
    """Erasing a member removes their personal goals but joint history stays."""
    data = empty_data()
    add_member(data, "m1")
    add_member(data, "m2")
    make_goal(data, "p1", "m1", "personal")
    make_goal(data, "joint1", "m2", "joint")
    add_contribution(data, "c1", "p1", "m1", 5000)
    add_contribution(data, "c2", "joint1", "m1", 3000)

    goal_service.erase_member_goals(data, "m1")

    assert "p1" not in data["goals"]  # personal goal gone
    assert "c1" not in data["contributions"]  # its contributions gone
    assert "joint1" in data["goals"]  # joint goal stays
    assert "c2" in data["contributions"]  # joint contribution history stays
