"""Business rules that operate on the store document (plan §2).

One module per record area; the WebSocket API layer calls these, saves
under the write lock and broadcasts change notifications. Nothing here
imports Home Assistant except where user accounts are read.
"""
