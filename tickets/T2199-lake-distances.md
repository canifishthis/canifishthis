# T2199 — A lake's line shows a far distance in km, not in metres

Status: IN PROGRESS — the pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2199 | A lake's line shows a far distance in km, not in metres | IN PROGRESS | | The merge of its pull request; whether 1.1.0 takes it is the owner's call |

Release: next release
Affects: both apps

Source: the owner's pick, 2027-01-02, on the card "Fix the lake distances shown in metres, and how?": "A: 128.07 km".

## Owner
- [x] 2027-01-02 — Fix the lake distances shown in metres, and how? → "A: 128.07 km" (2027-01-02)

## What changed
Lakes of one name are told apart by how far each lies from a town. Where a tenth of a km reads alike, the line goes finer (ten metres, then the metre). It did so in metres at any distance ("128070 m W of Lower Post").
From 1 km on the same fineness is written in km ("128.07 km"), so the lines stay apart (`core/src/searchIndex.ts` `distanceWords`). On staging's r-320ad7c78d1a: 306 lines held such metres, now none, and no two waters of
one name read alike.

Not done: these lines stay metric when Imperial is chosen.

## Test
`core/src/searchIndex.test.ts`, "lines too alike for a tenth of a km read finer still in km".
