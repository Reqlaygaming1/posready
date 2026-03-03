# POSREADY — Ticket lifecycle

## States
- `open` (active order)
- `closed` (paid / finished)
- `void` (cancelled)

## Typical flow
1. Table selected → open ticket created if none exists
2. Lines added/removed
3. Ticket paid → closed
4. Table returns to idle

## UI status rule-of-thumb (current)
- No open ticket: **idle**
- Open ticket < 20 min: **active**
- 20–45 min: **warning**
- > 45 min: **danger**
