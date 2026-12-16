#!/usr/bin/env python3
"""(T1493 step 0) ONE JSONL LINE PER GATE OR CI JOB: how long it took, what it said, on which tree. Measurement only:
nothing reads a line as a proof, and a line that cannot be written never changes the gate's verdict.

    python3 scripts/gate_log.py line --stage before-pr:full --seconds 640 --result PASS [--detail "app=0 tier=0"]
                                     [--timings FILE ...]     # a Mac gate's line (before_pr.sh, the hook, fast-fail.sh)
    python3 scripts/gate_log.py ci-run <area>                   # CI: the `ok` job's last step, one line per job
    python3 scripts/gate_log.py slowest <junit.xml | vitest.json> [--top 15]   # a shard's slowest tests, as markdown

The line's fields and where it goes: tickets/T1493-files/spec-gate-log.md. Standard library only (CI runs it bare)."""
from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CACHE = Path.home() / ".cache" / "canifishthis"
ENV = "GATE_LOG"
DU_CAP_S = 20
RESULTS = {"success": "PASS", "failure": "FAIL", "cancelled": "CANCELLED", "skipped": "SKIPPED",
           "timed_out": "FAIL", "neutral": "PASS", "action_required": "FAIL", "startup_failure": "FAIL"}


def log_path(env=os.environ) -> Path | None:
    """The JSONL file; None when GATE_LOG is set empty (the tests' stand-ins)."""
    if ENV in env:
        return Path(env[ENV]) if env[ENV] else None
    if env.get("GITHUB_ACTIONS") == "true":
        return Path(env.get("RUNNER_TEMP") or "/tmp") / "gate-log.jsonl"
    return CACHE / "gate-log.jsonl"


def _git(*args: str) -> str:
    return subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True, check=True).stdout.strip()


def tree_now() -> tuple[str, str, str]:
    """(tree, sha, branch); the tree is prefixed `dirty:` when anything is modified, staged or untracked."""
    tree = _git("rev-parse", "HEAD^{tree}")
    return ("dirty:" + tree if _git("status", "--porcelain") else tree), _git("rev-parse", "HEAD"), \
        _git("rev-parse", "--abbrev-ref", "HEAD")


def free_gb(path: Path = ROOT) -> float:
    return round(shutil.disk_usage(path).free / 1e9, 1)


def tmpdir_gb(env=os.environ) -> float | None:
    """`du -sk $TMPDIR`, capped at DU_CAP_S seconds (None past it or on an error: the line says so with a null)."""
    tmp = env.get("TMPDIR") or "/tmp"
    try:
        got = subprocess.run(["du", "-sk", tmp], capture_output=True, text=True, timeout=DU_CAP_S)
        return round(int(got.stdout.split()[0]) * 1024 / 1e9, 1)
    except (subprocess.TimeoutExpired, ValueError, IndexError, OSError):
        return None


def is_rerun(path: Path, stage: str, tree: str) -> bool:
    """An earlier line of this stage on this very (clean) tree: the gate is being run again on the same code."""
    if tree.startswith("dirty:") or not path.exists():
        return False
    for raw in path.read_text(encoding="utf-8").splitlines():
        try:
            row = json.loads(raw)
        except ValueError:
            continue
        if row.get("stage") == stage and row.get("tree") == tree:
            return True
    return False


def keep_timings(files: list[str], stage: str, ts: str) -> list[str]:
    """Copy each existing timing file next to the log, named by the line's time and stage; returns the kept paths."""
    kept = []
    out = CACHE / "gate-timings"
    for f in files:
        p = Path(f)
        if not p.is_file():
            continue
        out.mkdir(parents=True, exist_ok=True)
        dst = out / f"{ts.replace(':', '')}-{stage.replace(':', '-')}-{p.name}"
        shutil.copyfile(p, dst)
        kept.append(str(dst))
    return kept


def append(path: Path, rows: list[dict]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("a", encoding="utf-8") as f:
        for r in rows:
            f.write(json.dumps(r, sort_keys=True) + "\n")


def now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def local_line(stage: str, seconds: int, result: str, detail: str, timings: list[str], env=os.environ) -> dict:
    path = log_path(env)
    tree, sha, branch = tree_now()
    ts = now_iso()
    return {"ts": ts, "stage": stage, "where": "mac", "tree": tree, "sha": sha, "branch": branch,
            "seconds": seconds, "result": result, "rerun": bool(path and is_rerun(path, stage, tree)),
            "free_gb": free_gb(), "tmpdir_gb": tmpdir_gb(env), "detail": detail,
            "timings": keep_timings(timings, stage, ts) if path else []}


# ---- CI --------------------------------------------------------------------------------------------------------------

def _gh_api(route: str) -> dict:
    got = subprocess.run(["gh", "api", route], capture_output=True, text=True, timeout=60)
    if got.returncode:
        raise RuntimeError(f"gh api {route} rc={got.returncode}: {got.stderr.strip()[-300:]}")
    return json.loads(got.stdout)


def _secs(a: str | None, b: str | None) -> int | None:
    if not a or not b:
        return None
    f = "%Y-%m-%dT%H:%M:%SZ"
    return int((datetime.strptime(b, f) - datetime.strptime(a, f)).total_seconds())


def ci_rows(area: str, env, run: dict, jobs: list[dict], now: str) -> list[dict]:
    """One row per finished job of this attempt (the running `ok` job itself is left out), then the run's wall."""
    attempt = int(env.get("GITHUB_RUN_ATTEMPT", "1"))
    base = {"where": "ci", "sha": env.get("GATE_SHA") or env.get("GITHUB_SHA", ""), "branch": env.get("GATE_REF") or env.get("GITHUB_REF", ""),
            "event": env.get("GITHUB_EVENT_NAME", ""), "run_id": int(env.get("GITHUB_RUN_ID", "0")),
            "attempt": attempt, "rerun": attempt > 1, "free_gb": None, "tmpdir_gb": None,
            "tree": env.get("GATE_TREE", "")}
    rows = []
    for j in jobs:
        if j.get("status") != "completed":
            continue
        name = j.get("name", "?")
        shard = name.split("(", 1)[1].split("/", 1)[0] if "(" in name and "/" in name else ""
        timings = f"timings-{area}-{shard}-{base['run_id']}" if shard else ""
        rows.append({**base, "ts": j.get("completed_at") or now, "stage": f"ci:{area}:{name}",
                     "seconds": _secs(j.get("started_at"), j.get("completed_at")),
                     "queued_s": _secs(j.get("created_at"), j.get("started_at")),
                     "result": RESULTS.get(j.get("conclusion") or "", (j.get("conclusion") or "?").upper()),
                     "detail": "", "timings": [timings] if timings else []})
    bad = [r for r in rows if r["result"] in ("FAIL", "CANCELLED")]
    rows.append({**base, "ts": now, "stage": f"ci:{area}:run", "seconds": _secs(run.get("created_at"), now),
                 "queued_s": None, "result": "FAIL" if bad else "PASS",
                 "detail": f"{len(rows)} job(s); red: {', '.join(r['stage'] for r in bad) or 'none'}", "timings": []})
    return rows


def summary_table(rows: list[dict]) -> str:
    out = ["| job | result | s | queued s |", "|---|---|---:|---:|"]
    for r in rows:
        out.append(f"| {r['stage']} | {r['result']} | {r['seconds'] if r['seconds'] is not None else '?'} | "
                   f"{r.get('queued_s') if r.get('queued_s') is not None else ''} |")
    return "\n".join(out) + "\n"


def ci_run(area: str, env=os.environ) -> int:
    repo, run_id = env["GITHUB_REPOSITORY"], env["GITHUB_RUN_ID"]
    attempt = env.get("GITHUB_RUN_ATTEMPT", "1")
    run = _gh_api(f"repos/{repo}/actions/runs/{run_id}")
    jobs = _gh_api(f"repos/{repo}/actions/runs/{run_id}/attempts/{attempt}/jobs?per_page=100")["jobs"]
    rows = ci_rows(area, env, run, jobs, now_iso())
    path = log_path(env)
    if path:
        append(path, rows)
    table = f"### Gate log ({area}, attempt {attempt})\n\n" + summary_table(rows)
    print(table)
    if env.get("GITHUB_STEP_SUMMARY"):
        with open(env["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as f:
            f.write(table)
    return 0


# ---- slowest tests ---------------------------------------------------------------------------------------------------

def slowest(path: Path, top: int = 15) -> list[tuple[float, str]]:
    """(seconds, test) of a JUnit XML (pytest --junitxml) or a vitest JSON report, slowest first."""
    got: list[tuple[float, str]] = []
    if path.suffix == ".xml":
        for case in ET.parse(path).getroot().iter("testcase"):
            got.append((float(case.get("time") or 0), f"{case.get('classname')}::{case.get('name')}"))
    else:
        doc = json.loads(path.read_text(encoding="utf-8"))
        for f in doc.get("testResults", []):
            name = os.path.relpath(f.get("name", "?"), ROOT) if f.get("name") else "?"
            for t in f.get("assertionResults", []):
                got.append(((t.get("duration") or 0) / 1000, f"{name} > {t.get('fullName') or t.get('title')}"))
    return sorted(got, reverse=True)[:top]


def slowest_md(path: Path, top: int) -> str:
    rows = slowest(path, top)
    return (f"### {len(rows)} slowest tests ({path.name})\n\n| s | test |\n|---:|---|\n"
            + "".join(f"| {s:.1f} | `{n[:160]}` |\n" for s, n in rows))


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    sub = ap.add_subparsers(dest="cmd", required=True)
    ln = sub.add_parser("line")
    ln.add_argument("--stage", required=True)
    ln.add_argument("--seconds", type=int, required=True)
    ln.add_argument("--result", required=True, choices=["PASS", "FAIL", "PARTIAL"])
    ln.add_argument("--detail", default="")
    ln.add_argument("--timings", nargs="*", default=[])
    ci = sub.add_parser("ci-run")
    ci.add_argument("area")
    sl = sub.add_parser("slowest")
    sl.add_argument("file")
    sl.add_argument("--top", type=int, default=15)
    a = ap.parse_args(argv)
    try:
        if a.cmd == "line":
            path = log_path()
            if path is None:
                return 0
            append(path, [local_line(a.stage, a.seconds, a.result, a.detail, a.timings)])
            return 0
        if a.cmd == "ci-run":
            return ci_run(a.area)
        md = slowest_md(Path(a.file), a.top)
        print(md)
        if os.environ.get("GITHUB_STEP_SUMMARY"):
            with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as f:
                f.write(md)
        return 0
    except (OSError, ValueError, KeyError, RuntimeError, subprocess.SubprocessError, ET.ParseError) as e:
        # measurement only: said (a CI annotation too), and the gate's own verdict stands
        msg = f"gate-log: WARNING: {a.cmd} kept no line: {e!r}"
        print(f"::warning title=Gate log::{msg}" if os.environ.get("GITHUB_ACTIONS") == "true" else msg,
              file=sys.stderr)
        return 0


if __name__ == "__main__":
    sys.exit(main())
