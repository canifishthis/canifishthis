#!/usr/bin/env python3
"""THE ONE REQUIRED CHECK, `ci ok` (T1493 A3b; spec: tickets/T1493-files/spec-ci-ok.md). Standard library only: the
`ci ok` workflow (.github/workflows/ci-ok.yml) runs it on a bare runner each time one of the four CI workflows starts
or finishes.

    SHA=<commit> EVENT=pull_request|merge_group GH_TOKEN=… python3 scripts/ci_ok.py

It reads the four workflows' newest runs at that commit for that event (scripts/ci_paths.py WORKFLOWS) and posts ONE
commit status, context `ci ok`, to the commit: `failure` when one finished red (it names them; the link is the first
red run), `pending` while one has not finished or has not started, `success` when all four finished green. Any other
event posts nothing. It exits 1 when it cannot read the runs or post the status (it then tries to post `pending`, so an older green
does not stand; no status at all is a block too: the ruleset waits), else 0: the verdict is the status, not this exit code.
"""
from __future__ import annotations

import json
import os
import subprocess
import sys
from pathlib import Path, PurePosixPath

sys.path.insert(0, str(Path(__file__).resolve().parent))
import ci_paths as CP  # noqa: E402

#: the status context the `main` ruleset requires (the owner's switch: spec-ci-ok.md)
CONTEXT = "ci ok"
#: the events whose commits a ruleset or a merge queue reads; a push to main or a release branch gets no `ci ok`
EVENTS = ("pull_request", "merge_group")
#: GitHub cuts a status description at 140 characters
MAX_DESCRIPTION = 140


def _file(run: dict) -> str:
    """The workflow file a run came from (`path` is `.github/workflows/<file>`, sometimes with `@<ref>`)."""
    return PurePosixPath(str(run.get("path", "")).split("@")[0]).name


def decide(runs: list[dict], sha: str, event: str) -> tuple[str, str, str]:
    """(state, description, target url or "") from the repo's runs: per area, the NEWEST run (highest id) of its
    workflow at `sha` for `event`. A red one fails it whatever the others do; else one not finished or not started
    keeps it pending; else it passes. Only `success` is green (cancelled, timed out, neutral, skipped are red)."""
    red, waiting = [], []
    url = ""
    for area, wf in CP.WORKFLOWS.items():
        mine = [r for r in runs if _file(r) == wf and r.get("head_sha") == sha and r.get("event") == event]
        if not mine:
            waiting.append(f"{area} not started")
            continue
        run = max(mine, key=lambda r: r.get("id", 0))
        if run.get("status") != "completed":
            waiting.append(f"{area} {run.get('status')}")
        elif run.get("conclusion") != "success":
            red.append(f"{area} {run.get('conclusion')}")
            url = url or run.get("html_url", "")
    if red:
        return "failure", _cut("red: " + ", ".join(red) + (f"; waiting: {', '.join(waiting)}" if waiting else "")), url
    if waiting:
        return "pending", _cut("waiting: " + ", ".join(waiting)), ""
    return "success", _cut("all four green: " + ", ".join(CP.WORKFLOWS)), ""


def _cut(text: str) -> str:
    return text if len(text) <= MAX_DESCRIPTION else text[:MAX_DESCRIPTION - 1] + "…"


def _gh(args: list[str]) -> str:
    got = subprocess.run(["gh", *args], capture_output=True, text=True, timeout=60)
    if got.returncode:
        raise RuntimeError(f"gh {' '.join(args[:3])} … rc={got.returncode}: {got.stderr.strip()[-300:]}")
    return got.stdout


def read_runs(repo: str, sha: str, event: str) -> list[dict]:
    """The repo's workflow runs at this commit for this event (one page of 100: four workflows and their re-runs)."""
    return json.loads(_gh(["api", f"repos/{repo}/actions/runs?head_sha={sha}&event={event}&per_page=100"]))["workflow_runs"]


def post(repo: str, sha: str, state: str, description: str, url: str) -> None:
    args = ["api", "-X", "POST", f"repos/{repo}/statuses/{sha}", "-f", f"state={state}", "-f", f"context={CONTEXT}",
            "-f", f"description={description}"]
    if url:
        args += ["-f", f"target_url={url}"]
    _gh(args)


def main(env=os.environ) -> int:
    sha, event = env.get("SHA", ""), env.get("EVENT", "")
    if event not in EVENTS:
        print(f"ci-ok: a {event or 'no'} event: no `{CONTEXT}` status (only {' and '.join(EVENTS)})")
        return 0
    if not sha:
        print("ci-ok: SHA is not set", file=sys.stderr)
        return 1
    repo = env.get("GITHUB_REPOSITORY") or CP.REPO
    try:
        state, description, url = decide(read_runs(repo, sha, event), sha, event)
        post(repo, sha, state, description, url or env.get("RUN_URL", ""))
    except (RuntimeError, OSError, ValueError, KeyError, subprocess.SubprocessError) as e:
        print(f"::error title=ci ok::could not read the runs or post the status on {sha[:12]}: {e}")
        # (W69 review) an older green must not outlive an evaluation that failed: try to leave it pending
        try:
            post(repo, sha, "pending", "ci ok could not read the runs: re-run the ci ok workflow", env.get("RUN_URL", ""))
        except (RuntimeError, OSError, subprocess.SubprocessError) as again:
            print(f"ci-ok: and could not post pending either: {again}", file=sys.stderr)
        return 1
    print(f"ci-ok: {sha[:12]} ({event}): {state} — {description}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
