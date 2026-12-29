# T1178 — The Nation Arm closure reaches up the Nation River to the Nation River Bridge

Status: OPEN — one owner question (## Owner), then a build with the next data build

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1178 | The Nation Arm closure reaches up the Nation River to the Nation River Bridge | OPEN — one owner question | — | owner: which part of the river is closed; then bind the Apr 1-Jun 30 closure and the bull trout release, answers diff |

Release: next release
Affects: data

Source: the owner, 2026-11-26, on the P10 note (`P10-out-of-unit-bindings`): "yes this is the nation river bridge (... 16 km up
the river from Williston Lake ...) we marked it in the lake split." The bridge is the FINLAY-NATION road crossing at **55.3727 N
123.6897 W, MU 7-29** (owner-confirmed; marked in the lake split). The Nation Arm row (7-30) prints "No Fishing west of a line
between two fishing boundary signs approximately 500 m downstream (east) of the Nation River Bridge on the Finlay Forest
Service Road, Apr 1-June 30" plus a bull trout release west of the line. The row "NATION RIVER 7-30 See Nation Arm" points to it.
Today the rule binds only the lake piece (lake-splitter piece `-16`), not the river.

## Owner
- [ ] 2026-12-29 — Is the closed water the 500 m at the bridge, the 16 km below it, or all of the river upstream? Asked on 2026-12-29 with a list; he said the work
  "can go after 1.1.0", so the question is still open and is asked again then.

## Work
1. Read how the rule and the line sit in the lake split; find the line's position against the bridge.
2. Bind the closure (and the release) to the river from the line up to the bridge's reach, as the book's words say, by an
   extent, not a special case; the rows keep their dates.
3. Answers diff and binding diff; a picture of the river part for him.

## Acceptance
The river between the line and the bridge answers the Nation Arm's closure Apr 1-Jun 30; nothing else moves. Severity:
medium (a closure missing on 16 km of river). Model: Opus. Size: S-M. Depends: T1177's build (one data build).
