# T1492 — A second agent reviews a change only when it is sensitive or large

Status: DONE — aef731f97

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1492 | reviews only for sensitive or large changes (AGENTS W69) | DONE | aef731f97 | — |

Source: owner 2026-12-09, verbatim: "Change out agent code so that reviews for tickets are only ever needed if it
touches sensitive items or if they touch a lot of code. The reviewing is going through a lot of tokens".

Before: every lane got one independent review before merge (owner 2026-11-17, kept by the 11-23 credit rules and the
0.12.0 restart page). After: AGENTS W69 states when a review is needed: sensitive (what an angler is told, secrets,
auth, store/privacy, guards/CI/deploy/release, user-data deletes) or large (over 300 changed lines of non-test,
non-generated code, or over 10 code files). Everything else merges on its self-check and `before_pr.sh` alone.

Done in this PR: AGENTS.md W69; docs/agents/restart/release-0.12.0.md's two review lines point at W69.
