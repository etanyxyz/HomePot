"""Business rules that operate on the store document (plan §2).

One module per record area; the WebSocket API layer calls these, saves
under the write lock and broadcasts change notifications. Money is
integer pence throughout; every service takes an explicit ``today`` so it
is testable with a frozen date.
"""

from __future__ import annotations


class ConflictError(Exception):
    """A write carried a stale ``revision`` (plan §3 conflict)."""


class PaidError(Exception):
    """A bill with a paid share cannot be deleted, only ended (plan §4)."""


class NotYoursError(Exception):
    """A record exists but belongs to a different member (plan §4).

    Used for contributions: only the contributor can delete their own,
    so another member's attempt maps to ``forbidden`` (plan §3).
    """

    def __init__(self, record_id: str) -> None:
        self.record_id = record_id
        super().__init__(record_id)
