# Read `AGENTS.md` first: it holds every rule established for this repo.

# Parser runs are human-only

Claude does not run the LLM parser or anything that dispatches batches to the `claude` CLI: it spends the owner's
credits, and he watches the run in his own terminal. That covers `pipeline/regs/parsing/run_parse.sh`,
`python -m pipeline.regs.parsing.dispatch` (any flags), and anything else that spawns `claude -p` workers.

- Give the command for the owner to run; do not execute it, in the foreground or the background.
- "Run it", "try again" or "we have more credits" mean the owner will run it.
- Fine for Claude: editing the parser code, exporting batches (`batch_exporter`), ingest dry-runs, tests.

# rtk

Prefix shell commands with `rtk`, in `&&` chains too (`rtk git add . && rtk git commit -m "msg"`). It filters output
where it has a filter and passes the command through where it has none. A run that gates a decision (a suite you will
report as green, a commit you will cite) runs unfiltered with `rtk proxy <cmd>`: the filter has hidden failures.

If `rtk` or `graphify` is not installed (a cloud session, a fresh machine), run the command plain and skip graphify.

# graphify

`graphify-out/` holds a knowledge graph of the code. It is a map, as old as its last `graphify update .`, never
evidence: confirm what it says in the source.

- For a broad question about the codebase, try `graphify query "<question>"` first (`graphify path "<A>" "<B>"` for a
  relationship, `graphify explain "<concept>"` for one concept). A known file or symbol is read or grepped directly.
- `graphify-out/GRAPH_REPORT.md` is large: read it only for an architecture review.
- Keep it current: run `graphify update .` (AST only, no API cost) after a change that adds, moves or renames code,
  and before querying when `graphify-out/graph.json` is older than the newest commit on your branch.
