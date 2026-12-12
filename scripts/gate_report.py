#!/usr/bin/env python3
"""(T1493 step 0) THE WEEKLY TABLE: DORA numbers, CI wall, the merge queue, red-then-green and the Mac's gate hours,
from `gh` (runs, PRs, job times), the repo's tags and this Mac's gate-history.tsv / gate-log.jsonl.

    python3 scripts/gate_report.py [--days 7] [--out FILE] [--shard-runs 15]

Each number's definition is in its row (tickets/T1493-files/spec-gate-log.md). Run weekly by hand; never a GitHub
schedule (owner rule). Reads only. Standard library + `gh`."""
from __future__ import annotations

import argparse
import json
import statistics
import subprocess
import sys
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import ci_paths as CP  # noqa: E402  the docs-only rule and the CI workflows' names

ROOT = Path(__file__).resolve().parents[1]
CACHE = Path.home() / ".cache" / "canifishthis"
CI_WORKFLOWS = {"docs", "app", "feeds worker", "pipeline"}
SHARDED = {"pipeline": "tests (", "app": "vitest ("}
ISO = "%Y-%m-%dT%H:%M:%SZ"


def gh_json(*args: str) -> list | dict:
    got = subprocess.run(["gh", *args], cwd=ROOT, capture_output=True, text=True, timeout=300)
    if got.returncode:
        raise SystemExit(f"gate-report: gh {' '.join(args[:3])} … failed rc={got.returncode}: {got.stderr.strip()[-300:]}")
    return json.loads(got.stdout)


def ts(s: str) -> datetime:
    return datetime.strptime(s, ISO).replace(tzinfo=timezone.utc)


def mins(sec: float | None) -> str:
    return "–" if sec is None else f"{sec / 60:.1f} min"


def med(xs: list[float]) -> float | None:
    return statistics.median(xs) if xs else None


def p90(xs: list[float]) -> float | None:
    if not xs:
        return None
    s = sorted(xs)
    return s[min(len(s) - 1, int(round(0.9 * (len(s) - 1))))]


def pct(a: int, b: int) -> str:
    return "–" if not b else f"{100 * a / b:.0f} % ({a}/{b})"


# ---- sources ---------------------------------------------------------------------------------------------------------

def runs_since(since: datetime) -> list[dict]:
    """Every workflow run created since: the API, paged, asked in 6-hour slices (a filtered list stops at 1000 runs,
    about 2.5 days here; `gh run list` too). A slice that comes back with 1000 says so: its numbers are short."""
    runs: dict[int, dict] = {}
    start, end = since, datetime.now(timezone.utc)
    while start < end:
        stop = min(start + timedelta(hours=6), end)
        got = subprocess.run(
            ["gh", "api", "--paginate", f"repos/{CP.REPO}/actions/runs?per_page=100&created={start:{ISO}}..{stop:{ISO}}",
             "--jq", ".workflow_runs[] | {databaseId: .id, workflowName: .name, event, headSha: .head_sha, "
             "headBranch: .head_branch, conclusion, createdAt: .created_at, updatedAt: .updated_at, "
             "attempt: .run_attempt, status}"], cwd=ROOT, capture_output=True, text=True, timeout=900)
        if got.returncode:
            raise SystemExit(f"gate-report: gh api runs failed rc={got.returncode}: {got.stderr.strip()[-300:]}")
        rows = [json.loads(ln) for ln in got.stdout.splitlines() if ln.strip()]
        if len(rows) >= 1000:
            print(f"gate-report: WARNING: {start:{ISO}}..{stop:{ISO}} hit the API's 1000-run cap", file=sys.stderr)
        runs.update((r["databaseId"], r) for r in rows)
        start = stop
    return list(runs.values())


def prs_since(since: datetime) -> list[dict]:
    return gh_json("pr", "list", "--state", "merged", "--limit", "1000", "--search", f"merged:>={since:%Y-%m-%d}",
                   "--json", "number,createdAt,mergedAt,headRefOid,files,baseRefName")


def jobs_of(run_id: int) -> list[dict]:
    return gh_json("api", f"repos/{CP.REPO}/actions/runs/{run_id}/jobs?per_page=100")["jobs"]


def tags_since(since: datetime) -> list[tuple[datetime, str]]:
    out = subprocess.run(["git", "tag", "--list", "--format=%(creatordate:iso-strict) %(refname:short)"], cwd=ROOT,
                         capture_output=True, text=True, check=True).stdout.splitlines()
    got = []
    for ln in out:
        when, name = ln.split(" ", 1)
        d = datetime.fromisoformat(when).astimezone(timezone.utc)
        if d >= since:
            got.append((d, name))
    return sorted(got)


def tsv_since(since: datetime, path: Path) -> list[dict]:
    rows = []
    if not path.exists():
        return rows
    for ln in path.read_text(encoding="utf-8").splitlines():
        f = ln.split("\t")
        if len(f) < 6:
            continue
        d = datetime.strptime(f[0], "%Y-%m-%d %H:%M:%S")   # the Mac's local time, compared by date only
        if d.date() >= since.date():
            rows.append({"t": d, "path": f[1], "branch": f[2], "mode": f[3], "result": f[4], "secs": int(f[5])})
    return rows


def jsonl_since(since: datetime, path: Path) -> list[dict]:
    if not path.exists():
        return []
    rows = [json.loads(ln) for ln in path.read_text(encoding="utf-8").splitlines() if ln.strip()]
    return [r for r in rows if ts(r["ts"]) >= since]


# ---- numbers ---------------------------------------------------------------------------------------------------------

def ci_numbers(runs: list[dict], prs: list[dict]) -> list[tuple[str, str, str]]:
    ci = [r for r in runs if r["workflowName"] in CI_WORKFLOWS and r["status"] == "completed"]
    by_sha: dict[str, list[dict]] = defaultdict(list)
    for r in ci:
        if r["event"] == "pull_request":
            by_sha[r["headSha"]].append(r)

    def wall(rs: list[dict]) -> float:
        return (max(ts(r["updatedAt"]) for r in rs) - min(ts(r["createdAt"]) for r in rs)).total_seconds()

    lead, code_w, docs_w = [], [], []
    for p in prs:
        lead.append((ts(p["mergedAt"]) - ts(p["createdAt"])).total_seconds())
        rs = by_sha.get(p["headRefOid"])
        if rs:
            (docs_w if CP.docs_only([f["path"] for f in p["files"]])[0] else code_w).append(wall(rs))
    groups: dict[str, list[dict]] = defaultdict(list)
    for r in ci:
        if r["event"] == "merge_group":
            groups[r["headSha"]].append(r)
    red_groups = sum(1 for rs in groups.values() if any(r["conclusion"] == "failure" for r in rs))
    pr_runs = [r for r in ci if r["event"] == "pull_request"]
    rerun_green = sum(1 for r in pr_runs + [r for rs in groups.values() for r in rs]
                      if r["attempt"] > 1 and r["conclusion"] == "success")
    red_pr = sum(1 for r in pr_runs if r["conclusion"] == "failure")
    # time to restore: a red main push run -> the next green one of that workflow on main
    restore = []
    main = sorted((r for r in ci if r["event"] == "push" and r["headBranch"] == CP.TRUNK), key=lambda r: r["createdAt"])
    for i, r in enumerate(main):
        if r["conclusion"] == "failure":
            nxt = next((x for x in main[i + 1:] if x["workflowName"] == r["workflowName"]
                        and x["conclusion"] == "success"), None)
            if nxt:
                restore.append((ts(nxt["updatedAt"]) - ts(r["updatedAt"])).total_seconds())
    red_main = sum(1 for r in main if r["conclusion"] == "failure")
    return [
        ("PRs merged", str(len(prs)), "gh pr list, merged in the window"),
        ("PR lead time", f"{mins(med(lead))} median, {mins(p90(lead))} p90", "PR opened → merged"),
        ("PR CI wall, code PRs", f"{mins(med(code_w))} median, {mins(p90(code_w))} p90 (n={len(code_w)})",
         "the merged head's pull_request runs, all four CI workflows: first created → last done"),
        ("PR CI wall, docs-only PRs", f"{mins(med(docs_w))} median, {mins(p90(docs_w))} p90 (n={len(docs_w)})",
         "the same, PRs ci_paths.py calls docs-only"),
        ("merge-queue groups", f"{len(groups)}; red {pct(red_groups, len(groups))}; wall "
         f"{mins(med([wall(rs) for rs in groups.values()]))} median", "merge_group runs by head sha"),
        ("red PR runs", pct(red_pr, len(pr_runs)), "pull_request runs that ended failure"),
        ("re-run to green (CI)", pct(rerun_green, len(pr_runs) + sum(len(v) for v in groups.values())),
         "a PR or queue run that passed on attempt > 1: the same code, red then green"),
        ("red main pushes", pct(red_main, len(main)), "push runs on main"),
        ("time to restore", f"{mins(med(restore))} median (n={len(restore)})",
         "a red main push run → the next green run of that workflow on main"),
    ]


def shard_numbers(runs: list[dict], n_runs: int) -> list[tuple[str, str, str]]:
    out = []
    for wf, prefix in SHARDED.items():
        cand = [r for r in runs if r["workflowName"] == wf and r["event"] == "pull_request"
                and r["conclusion"] == "success"]
        spreads, walls, per_shard = [], [], defaultdict(list)
        asked = 0
        for r in sorted(cand, key=lambda r: r["createdAt"], reverse=True):
            if len(walls) >= n_runs or asked >= 4 * n_runs:     # most PR runs skip the suites: ask more, capped
                break
            asked += 1
            legs = {}
            for j in jobs_of(r["databaseId"]):
                if j["name"].startswith(prefix) and j.get("conclusion") == "success" and j.get("started_at"):
                    legs[j["name"]] = (ts(j["completed_at"]) - ts(j["started_at"])).total_seconds()
            if len(legs) >= 2:
                hi, lo = max(legs.values()), min(legs.values())
                spreads.append((hi - lo) / hi)
                walls.append(hi)
                for k, v in legs.items():
                    per_shard[k].append(v)
        legs_txt = ", ".join(f"{k.split('(')[1].rstrip(')')}: {med(v):.0f} s" for k, v in sorted(per_shard.items()))
        out.append((f"{wf} shards", f"spread {100 * (med(spreads) or 0):.0f} % median; slowest leg "
                    f"{mins(med(walls))} median (n={len(walls)}); per leg {legs_txt or '–'}",
                    "(slowest − fastest) / slowest per run; a leg is the job, setup included"))
    return out


def release_numbers(tags: list[tuple[datetime, str]], days: int) -> list[tuple[str, str, str]]:
    rc = [n for _, n in tags if n.startswith("v") and "-rc." in n]
    prod = [n for _, n in tags if n.startswith("v") and "-rc." not in n]
    data = [n for _, n in tags if n.startswith("data/")]
    by_ver: dict[str, list[int]] = defaultdict(list)
    for n in rc:
        v, k = n.split("-rc.")
        by_ver[v].append(int(k))
    redo = sum(len(ks) - 1 for ks in by_ver.values())
    weeks = days / 7
    return [("deploys a week", f"{len(rc) / weeks:.1f} rc (staging + internal), {len(prod) / weeks:.1f} prod, "
             f"{len(data) / weeks:.1f} data", f"tags in the window: {', '.join(n for _, n in tags) or 'none'}"),
            ("change failure rate", pct(redo, len(rc)), "rc tags superseded by a later rc of the same version")]


def mac_numbers(hist: list[dict], log: list[dict], days: int) -> list[tuple[str, str, str]]:
    full = [r for r in hist if r["mode"] == "full"]
    docs = [r for r in hist if r["mode"] == "docs"]
    fails = [r for r in full if r["result"] == "FAIL"]
    rtg = 0
    for r in fails:
        if any(x["branch"] == r["branch"] and x["result"] == "PASS" and x["mode"] == "full"
               and timedelta(0) < x["t"] - r["t"] <= timedelta(minutes=60) for x in full):
            rtg += 1
    per_day: dict[str, int] = defaultdict(int)
    for r in hist:
        per_day[r["t"].strftime("%m-%d")] += r["secs"]
    rows = [("Mac full gates", f"{len(full)}; mean {mins(statistics.mean([r['secs'] for r in full]) if full else None)};"
             f" FAIL {pct(len(fails), len(full))}", "gate-history.tsv (before_pr.sh)"),
            ("Mac docs-only gates", f"{len(docs)}; mean {statistics.mean([r['secs'] for r in docs]) if docs else 0:.0f} s",
             "gate-history.tsv"),
            ("Mac red-then-green", pct(rtg, len(fails)), "a full FAIL then PASS on the same branch within 60 min"),
            ("Mac gate hours a day", ", ".join(f"{d} {s / 3600:.1f} h" for d, s in sorted(per_day.items())) or "–",
             "gate-history.tsv seconds summed per day")]
    if log:
        stages: dict[str, list[dict]] = defaultdict(list)
        for r in log:
            if r.get("where") == "mac":
                stages[r["stage"]].append(r)
        for st, rs in sorted(stages.items()):
            rows.append((f"gate log: {st}", f"{len(rs)} runs, {mins(med([r['seconds'] for r in rs]))} median, "
                         f"reruns {sum(1 for r in rs if r['rerun'])}, last free {rs[-1].get('free_gb')} GB, "
                         f"$TMPDIR {rs[-1].get('tmpdir_gb')} GB", "gate-log.jsonl"))
    else:
        rows.append(("gate log", "no lines yet", "gate-log.jsonl starts with step 0"))
    return rows


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--days", type=int, default=7)
    ap.add_argument("--out")
    ap.add_argument("--shard-runs", type=int, default=15)
    a = ap.parse_args(argv)
    now = datetime.now(timezone.utc).replace(microsecond=0)
    since = now - timedelta(days=a.days)
    runs = runs_since(since)
    rows = (ci_numbers(runs, prs_since(since)) + shard_numbers(runs, a.shard_runs)
            + release_numbers(tags_since(since), a.days)
            + mac_numbers(tsv_since(since, CACHE / "gate-history.tsv"), jsonl_since(since, CACHE / "gate-log.jsonl"),
                          a.days))
    md = (f"Window: {since:%Y-%m-%d %H:%M} → {now:%Y-%m-%d %H:%M} UTC ({a.days} days); "
          f"`python3 scripts/gate_report.py --days {a.days}`.\n\n| number | value | definition / source |\n|---|---|---|\n"
          + "".join(f"| {k} | {v} | {d} |\n" for k, v, d in rows))
    if a.out:
        Path(a.out).write_text(md, encoding="utf-8")
    print(md)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
