# T1398 — A `ui-change` skill, a `ui` agent type, and the shared Claude files (CLAUDE.md, a deny list) in the repo

Status: IN PROGRESS — written on `docs/T1398-ui-skill-and-tickets`; left: the PR and its review

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1398 | A `ui-change` skill, a `ui` agent type, and the shared Claude files (CLAUDE.md, a deny list) in the repo | IN PROGRESS — on `docs/T1398-ui-skill-and-tickets` | — | the PR and its review; T1395 points the skill at `docs/design/ui-system.md` when it lands |

Source: owner 2026-12-03 (chat): "are there any claude skils that would be worthwhile having? like if we do a ui refactor
or similar that could help keep the ui consistent", then "this chat wnt implement anything only make tickets and add a
skill", then "the agents if starting a subagent should use the ui skill if it is doing ui stuff. it will be for
consistent appearance etc".
Then (same day): "we could add other files that are good to have as part of repo too", and on the list: "yes add both to
the pr. except update hydat is okay to run".

## Work (done in this branch)
1. `.claude/skills/ui-change/SKILL.md`: what to read, the shared parts and tokens to use (never a literal), the owner's
   look rules with their sources, how to ask the owner, and the proof before review. It points at sources; it does not
   copy them.
2. `.claude/agents/ui.md`: an agent type whose `skills:` field loads `ui-change` at start (sub-agents do not get the
   parent chat's skills loaded; Claude Code docs, sub-agents page, the `skills` field).
3. AGENTS rule 34c: UI work loads the skill; a UI sub-agent runs as `ui` or its brief says to load the skill.
4. `.gitignore`: `.claude/` stays local except these paths, so every checkout, worktree and cloud session has them.
5. `CLAUDE.md` is tracked (it was ignored, so worktree lanes and cloud sessions ran without "parser runs are
   human-only"); one line added for sessions without `rtk` or `graphify`.
6. `.claude/settings.json` (shared) denies `*run_parse.sh*`, `*pipeline.regs.parsing.dispatch*` and `*parsing/dispatch.py*`:
   a backstop to the written rule (a renamed or wrapped command still slips past). `settings.local.json` stays personal and ignored.
7. AGENTS rule 64: agents may run `scripts/update-hydat.sh` (owner, above).
Not tracked: `.claude/skills/graphify` (a tool-installed copy), `.rtk/filters.toml` (only the example template).

## Acceptance
The skill and agent are tracked; a fresh worktree lists the `ui-change` skill and the `ui` agent type; check-tickets passes.

Depends: nothing. Size: S. Owner: no. Default: as written; T1395 updates the skill's contract path.
