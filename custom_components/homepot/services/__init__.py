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
