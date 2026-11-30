# T1328 — Agent pages cleaned: stale facts, history and dead pages out of AGENTS.md and docs/agents
Status: OPEN

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1328 | Agent pages cleaned: stale facts, history and dead pages out of AGENTS.md and docs/agents | OPEN | — | PR #444 (the pages) and the follow-up PR that deletes `docs/agents/RESTART-091-chat.md` with its line in `LEGACY_RESTART` |

Owner 2026-11-29: "do a quick review of the file and try to clena it up please to remove agent poisoning"; asked what
that covers, he picked stale or wrong facts, bloat and history, over-strict wording, contradictions; "Trim in place";
then "yes fix all of those and open a pr . probably remove dead agent files."
No injected or hidden instruction was found in AGENTS.md. What changed:
- AGENTS.md, every rule id kept: rules 57 and 59 named `areas.json`, renamed to `area_closures.json` in T324; A4 no
  longer makes graphify a must before every grep (the graph is a map, confirmed in the source); dates, ticket ids,
  anecdotes and corpus counts that go stale are out of A7, 42, W47, 18, 5, 6, 8, 9, 11, 15, 23, 33, 43; rules 13 and 57
  now say which `outside_items` each means (a rule's own extent; a cut area's definition).
- `docs/agents/STATUS.md`: the 0.10.0 entry on top; the two 2026-11-22 entries cut.
- Deleted: `docs/agents/OWNER-PHONE.md` (phone checks for 0.5.0, T77 done) and the moved-page stub `docs/START-HERE.md`.
- Kept: the other restart pages, whose tickets are still open in the ledger.
Depends: none. Size: S. Owner: none. Default: n/a.
