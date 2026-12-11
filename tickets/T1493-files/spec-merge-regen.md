# Spec (G18): the `merge=regen` driver — generated files are never hand-merged

Why: a generated file (`*.generated.ts|json`, the fixtures the emitters write, `NOTICE`) conflicts when two PRs change
its source. A person resolving it by hand either keeps one side (stale) or edits what a program writes. The right merge
is "run the generator on the merged sources".

## Pieces

1. `.gitattributes`: each generated path carries `merge=regen` (the list is the emitters' own, from
   `pipeline/tools/emit/__init__.py`).
2. `scripts/regen-merge.sh <ancestor> <ours> <theirs> <path>`, installed per clone by `make setup` as
   `git config merge.regen.driver "bash scripts/regen-merge.sh %O %A %B %P"`. It keeps OURS (leaves `%A` as is, exit 0:
   no conflict markers) and appends `<path>` to `$(git rev-parse --git-dir)/regen-pending`. Git runs the driver
   mid-merge, when the other files are not merged yet, so it cannot generate: it only defers.
3. `scripts/regen-merge.sh --apply` runs once the merge or rebase has finished: `make sync` calls it, and so do the
   post-merge and post-rewrite hooks (`.githooks/lib/regen-apply.sh`: a no-op when nothing is pending, always exit 0). If `regen-pending` exists it runs `python -m pipeline.tools.emit`
   (writes every generated file), deletes the pending file, and prints the files that changed ("regenerated, review and
   commit"). It stages nothing.
4. CI (lane A): GitHub's merge queue never runs a custom driver, so CI is the authority: a step
   `bash scripts/regen-merge.sh --check` (it runs `python -m pipeline.tools.emit --check`, which fails on any stale
   generated file). Snippet for lane A's `ci-fast` job: `- run: bash scripts/regen-merge.sh --check` with `PIPELINE_PY: python`.

## Failure modes

- No `.venv` (a fresh clone before `make setup`): `--apply` says "run make setup", keeps the pending file, exit 1.
- A driver that is not installed (a clone that skipped `make setup`): git falls back to the text merge and may leave
  markers; `make check` and CI still catch a stale or marked file. Nothing is silently wrong.
- Test: a temp repo with the driver installed, two branches changing one generated file's source, a merge: no markers,
  `regen-pending` holds the path, `--apply` with a stub generator clears it.
