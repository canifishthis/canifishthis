# T2215 — The Conditions map's card stays when a tablet is turned

Status: IN PROGRESS — the pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2215 | The Conditions map's card stays when a tablet is turned | IN PROGRESS | | The pull request and the merge |

Release: this release
Affects: both apps

Source: the screens audit of 2027-01-02, card `hunt3-screens-tablet-turn`, its first point. The second point (a lake's depth chart goes after a turn) is not answered.

## Owner
- [x] 2027-01-02 — "Fix the crash", on the crash of the Conditions map's key when a tablet is turned

## What changed
- `ConditionsFoot` asked for the text size only under 1280 px of width, so React met another number of hooks when the width passed it, and "The map key hit a problem and could not be drawn" stood in place of the days and the key. It asks on every width now.
