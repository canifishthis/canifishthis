# T1359 — Williston zone A's rule reaches tributaries in MU 7-29, outside its 7-30/37/38 scope

Status: OPEN — after 0.11.0 (owner 2026-12-01, T1351's binding diff: "Accept, go to staging"; this point as a follow-up).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1359 | Williston zone A's rule reaches tributaries in MU 7-29, outside its 7-30/37/38 scope | OPEN | — | find why the tributary walk crosses into 7-29 (Philip Creek drainage); the owner rules whether zone A tributaries stop at its MUs |

Release: future
Affects: data

Found by the independent check of the 0.11.0 binding diff (T1351, 2026-12-01). Williston zone A r4 is scoped to MUs
7-30/37/38, yet in 0.10.0 it already binds as tributaries 359316697:0 below Robinson Lake and dozens of its sibling
streams in 7-29. 0.11.0 adds two more there (359316697:989 and 359494909:0, the Robinson streams of #462). Not new in
0.11.0; an older scoping question.

## Owner
- [ ] 2026-12-01 — Should a zone A tributary stop at zone A's management units (7-30/37/38), or follow the stream into 7-29? Pictures of the 7-29 streams it binds first.
