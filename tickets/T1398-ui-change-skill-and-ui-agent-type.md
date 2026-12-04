# T1398 — A `ui-change` skill and a `ui` agent type, so every chat and sub-agent builds the same look

Status: IN PROGRESS — written on `docs/T1398-ui-skill-and-tickets`; left: the PR and its review

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1398 | A `ui-change` skill and a `ui` agent type, so every chat and sub-agent builds the same look | IN PROGRESS — on `docs/T1398-ui-skill-and-tickets` | — | the PR and its review; T1395 points the skill at `docs/design/ui-system.md` when it lands |

Source: owner 2026-12-03 (chat): "are there any claude skils that would be worthwhile having? like if we do a ui refactor
or similar that could help keep the ui consistent", then "this chat wnt implement anything only make tickets and add a
skill", then "the agents if starting a subagent should use the ui skill if it is doing ui stuff. it will be for
consistent appearance etc".

## Work (done in this branch)
1. `.claude/skills/ui-change/SKILL.md`: what to read, the shared parts and tokens to use (never a literal), the owner's
   look rules with their sources, how to ask the owner, and the proof before review. It points at sources; it does not
   copy them.
2. `.claude/agents/ui.md`: an agent type whose `skills:` field loads `ui-change` at start (sub-agents do not get the
   parent chat's skills loaded; Claude Code docs, sub-agents page, the `skills` field).
3. AGENTS rule 34c: UI work loads the skill; a UI sub-agent runs as `ui` or its brief says to load the skill.
4. `.gitignore`: `.claude/` stays local except these two paths, so every checkout, worktree and cloud session has them.

## Acceptance
The skill and agent are tracked; a fresh worktree lists the `ui-change` skill and the `ui` agent type; check-tickets passes.

Depends: nothing. Size: S. Owner: no. Default: as written; T1395 updates the skill's contract path.
