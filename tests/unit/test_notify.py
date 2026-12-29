"""Unit tests for the reminder selection logic (plan §6).

``find_due_reminders`` is pure store-document logic, so these tests need
no Home Assistant. The frozen clock is a plain argument.
"""

from __future__ import annotations

from datetime import UTC, date, datetime

from custom_components.homepot.notify import (
    find_due_reminders,
    format_pence,
    reminder_key,
)
from custom_components.homepot.store import (
    BillRecord,
    EntryRecord,
    MemberRecord,
    SplitRecord,
    StoreData,
)

NOW = datetime(2027, 3, 15, 12, 0, tzinfo=UTC)
TODAY = date(2027, 3, 15)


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
    notify_target: str | None = "notify.test",
    remind_days: int = 3,
    remind_time: str = "09:00",
) -> MemberRecord:
    data["members"][member_id] = {
        "id": member_id,
        "ha_user_id": f"ha-{member_id}",
        "display_name": member_id,
        "colour": "#000000",
        "active": active,
        "share_income_for_splits": False,
        "notify_target": notify_target,
        "remind_days_before": remind_days,
        "remind_time": remind_time,
    }
    return data["members"][member_id]


def add_entry(
    data: StoreData,
    entry_id: str,
    member_id: str,
    due: date,
    *,
    amount: int = 10000,
) -> EntryRecord:
    entry: EntryRecord = {
        "id": entry_id,
        "bill_id": f"bill-{entry_id}",
        "due_date": due.isoformat(),
        "name": f"Bill {entry_id}",
        "category": "housing",
        "amount": amount,
        "shares": {member_id: amount},
        "overridden": False,
    }
    data["entries"][entry_id] = entry
    return entry


def due_ids(data: StoreData) -> list[tuple[str, list[str]]]:
    """The (member, [entry ids]) pairs the finder returns, for assertions."""
    return [
        (member["id"], sorted(entry["id"] for entry in entries))
        for member, entries in find_due_reminders(data, NOW, TODAY)
    ]


# --- selection -----------------------------------------------------------------


def test_due_when_target_set_time_passed_and_in_window() -> None:
    data = empty_data()
    add_member(data, "alex")
    add_entry(data, "e1", "alex", date(2027, 3, 16))
    assert due_ids(data) == [("alex", ["e1"])]


def test_no_target_means_no_reminder() -> None:
    data = empty_data()
    add_member(data, "alex", notify_target=None)
    add_entry(data, "e1", "alex", date(2027, 3, 16))
    assert due_ids(data) == []


def test_inactive_member_is_skipped() -> None:
    data = empty_data()
    add_member(data, "alex", active=False)
    add_entry(data, "e1", "alex", date(2027, 3, 16))
    assert due_ids(data) == []


def test_before_chosen_time_is_skipped() -> None:
    data = empty_data()
    add_member(data, "alex", remind_time="13:00")  # NOW is 12:00
    add_entry(data, "e1", "alex", date(2027, 3, 16))
    assert due_ids(data) == []


def test_entry_outside_window_is_skipped() -> None:
    data = empty_data()
    add_member(data, "alex", remind_days=3)
    add_entry(data, "e1", "alex", date(2027, 3, 16))  # within 3 days
    add_entry(data, "e2", "alex", date(2027, 3, 30))  # outside
    assert due_ids(data) == [("alex", ["e1"])]


def test_already_reminded_entry_is_not_repeated() -> None:
    data = empty_data()
    add_member(data, "alex")
    add_entry(data, "e1", "alex", date(2027, 3, 16))
    add_entry(data, "e2", "alex", date(2027, 3, 16))
    data["reminders_sent"][reminder_key("e1", "alex")] = NOW.isoformat()
    assert due_ids(data) == [("alex", ["e2"])]


def test_overdue_entry_is_still_chased() -> None:
    data = empty_data()
    add_member(data, "alex")
    add_entry(data, "old", "alex", date(2027, 3, 1))  # past due
    assert due_ids(data) == [("alex", ["old"])]


def add_bill(
    data: StoreData,
    bill_id: str,
    participants: list[str],
) -> BillRecord:
    split: SplitRecord = {"method": "equal", "participants": participants, "values": []}
    bill: BillRecord = {
        "id": bill_id,
        "name": "Bill",
        "category": "housing",
        "amount": 10000,
        "one_off": False,
        "frequency": "monthly",
        "anchor_date": "2027-01-01",
        "end_date": None,
        "split": split,
        "needs_review": False,
        "notes": "",
        "created": "2027-01-01",
        "revision": 1,
    }
    data["bills"][bill_id] = bill
    return bill


def test_personal_bill_reminder_is_private_to_its_owner() -> None:
    """A personal bill's reminder only reaches its owner (feedback
    round 3), even if an overridden entry lists someone else."""
    data = empty_data()
    add_member(data, "alex")
    add_member(data, "sam")
    add_bill(data, "phone", ["alex"])
    entry = add_entry(data, "e1", "alex", date(2027, 3, 16))
    entry["bill_id"] = "phone"
    entry["shares"] = {"alex": 10000, "sam": 10000}
    assert due_ids(data) == [("alex", ["e1"])]


def test_member_not_in_shares_is_not_chased() -> None:
    data = empty_data()
    add_member(data, "alex")  # has a notify target …
    add_member(data, "sam", notify_target=None)  # … but owes nothing here
    add_entry(data, "e1", "sam", date(2027, 3, 16))  # shares = {"sam": …}
    # alex has a target but is not in the shares; sam is in the shares
    # but has no target. Neither is chased.
    assert due_ids(data) == []


def test_several_members_are_each_listed() -> None:
    data = empty_data()
    add_member(data, "alex")
    add_member(data, "sam")
    add_entry(data, "e1", "alex", date(2027, 3, 16))
    add_entry(data, "e2", "sam", date(2027, 3, 17))
    assert due_ids(data) == [("alex", ["e1"]), ("sam", ["e2"])]


# --- helpers -------------------------------------------------------------------


def test_reminder_key_is_stable() -> None:
    assert reminder_key("e1", "m1") == "e1:m1"


def test_format_pence_renders_pounds() -> None:
    assert format_pence(12345) == "£123.45"
    assert format_pence(0) == "£0.00"
    assert format_pence(5) == "£0.05"
    assert format_pence(-500) == "-£5.00"
