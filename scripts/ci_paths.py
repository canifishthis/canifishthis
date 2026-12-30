#!/usr/bin/env python3
"""THE BRANCHES AND CI'S AREAS, typed once (T995). Standard library only: GitHub's `changes` jobs run it on a bare
runner (no venv), and `scripts/before_push.py --changed`, `scripts/ci_status.py` and `pipeline/release.py` import it.

    python3 scripts/ci_paths.py github <area>      # CI's `changes` job: run=true|false into $GITHUB_OUTPUT
    python3 scripts/ci_paths.py verdict            # CI's `ok` job: NEEDS (toJSON(needs)) all passed or skipped
    python3 scripts/ci_paths.py areas PATH...      # which areas these paths touch (a check by hand)
    python3 scripts/ci_paths.py docs-only          # (T1281) is this checkout's change docs-only? exit 0 yes / 1 no (+ why) /
                                                   # 3 the diff could not be computed (+ why); scripts/before_pr.sh reads it
    python3 scripts/ci_paths.py docs-app-tests     # (T1281) the vitest files a docs-only before_pr.sh runs (DOCS_APP_TESTS)
    python3 scripts/ci_paths.py trunk              # `main`: the shell scripts read the name here
    python3 scripts/ci_paths.py repo               # owner/name on GitHub (deploy/staging/upload.sh)
    python3 scripts/ci_paths.py release-branch     # the branch a release ships from: release/<app.json's version>, or
                                                   # (T998) the data-only branch checked out (release/data-<date>)

THE TRUNK is `main` (owner 2026-11-21, T995): protected, PRs with required checks, merge commits only. A release is cut
from it as `release/<version>` at scope lock (`python -m pipeline release --cut <version>`).

THE AREAS are what each CI workflow watches. A push to `main` / `release/**` runs a workflow only when its area changed
(the `on: push: paths:` lists, which must equal these: `pipeline/tests/test_workflow_pins.py`). A pull request runs
every workflow (and, T1041, every merge queue group); its first job, `changes`, asks this file whether the PR touched
the area, and the real jobs run only then (`if:`), so a required check never waits on a workflow that did not run: each workflow's last job (`REQUIRED`)
always runs and passes when every job before it passed or was skipped. `before_push.py --changed` reads the same areas,
so the hook and CI agree on what a change has to pass.
"""
from __future__ import annotations

import json
import os
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
#: the app's version lives here (expo.version); the release branch and the `v<version>` tag are named from it
APP_JSON = ROOT / "app" / "apps" / "mobile" / "app.json"

#: the repository on GitHub (owner/name: the workflow starts, the licence links); TypeScript: core/src/repo.ts
REPO = "canifishthis/canifishthis"
#: the protected trunk; the remote every script fetches it from
TRUNK, REMOTE = "main", "origin"
#: a release branch is RELEASE_PREFIX + the app version (app/apps/mobile/app.json expo.version)
RELEASE_PREFIX = "release/"
#: (T998) a DATA-ONLY release's branch: release/data-<YYYY-MM-DD>, cut from main by `release --cut --data-only` (app.json
#: still names the shipped version, whose own release branch is finished)
DATA_BRANCH = re.compile(re.escape(RELEASE_PREFIX) + r"data-\d{4}-\d{2}-\d{2}")

#: the shared setup every workflow's `changes` job uses: a change to it runs every workflow
_SHARED = [".github/actions/changes/**", "scripts/ci_paths.py"]

#: (T1281) the app tests that read a path only the docs area watches (so a docs-only change can break them and no other
#: area's job runs them): docs-ci's four (T1291: the outreach templates' test left, docs/seo/outreach/** is an app input now). A docs-only
#: before_pr.sh runs these through vitest; test_workflow_pins.py fails when another app/tools test reads the docs area.
DOCS_APP_TESTS = ["tools/check-tickets.test.ts", "tools/start-here.test.ts", "tools/ledger.test.ts",
                  "tools/check-size.test.ts"]

#: area -> the paths it watches, in GitHub's glob syntax (`*` stops at `/`, `**` crosses it)
AREAS: dict[str, list[str]] = {
    "docs": ["docs/**", "tickets/**", "AGENTS.md", ".github/copilot-instructions.md",
             "app/tools/check-tickets.mjs", "app/tools/check-tickets.test.ts", "app/tools/start-here.test.ts",
             # (T1041) the guard reads the rows and owner items through the ledger tool
             "app/tools/ledger.mjs", "app/tools/ledger.test.ts",
             # (T1081) the size guard: it reads every markdown file's length and each package's README / manifest
             "app/tools/check-size.mjs", "app/tools/check-size.test.ts", "*.md", "**/*.md", "pipeline/*/__init__.py",
             "app/apps/*/package.json", "app/packages/*/package.json", "app/workers/*/package.json",
             ".github/workflows/docs-ci.yml", ".github/actions/app-setup/**", ".github/actions/py-setup/**", *_SHARED,
             # (T1493 step 10) actionlint + zizmor read every workflow and action
             ".github/workflows/**", ".github/actions/**", ".github/zizmor.yml", ".github/dependabot.yml",
             "scripts/ci-supply-chain.sh"],
    "app": ["app/**", ".github/workflows/app-ci.yml", ".github/actions/app-setup/**",
            "pipeline/deliver/bundle/schema.sql", "pipeline/deliver/bundle/indexes.sql",
            # (T995 review) what app/tools tests read outside app/: derived by test_workflow_pins.py, which fails when
            # one reads a path this list misses
            ".github/workflows/feeds-worker-ci.yml", "data/LICENSE-ODbL.md",
            "deploy/staging/build-apk.sh", "deploy/staging/build-ios-sim.sh", "deploy/staging/build-ios-testflight.sh",
            "deploy/staging/feeds.sh", "deploy/lib/build-links.sh", "scripts/fast-fail.sh", "scripts/heavy.sh",
            "docs/runbooks/release.md",
            "docs/ios/APP-STORE-SUBMISSION.md",   # (T1099) app/tools/privacy-manifest.test.ts compares the manifest with its labels
            # (T1291) the outreach pages (app/tools/seo/outreach.test.ts reads docs/seo/outreach), the App Store creative
            # (app/tools/store-shots/creative.test.ts reads it), the root README.md, and the pipeline pin test that
            # app/tools/regs-recut/pins.test.ts finds by its import of the pin helper
            "docs/seo/outreach/**", "docs/app-integration/store/graphics/store/light/appstore-creative/**", "README.md",
            "pipeline/tests/test_answers_26.py",
            "pipeline/deliver/tiles/basemap.py", "pipeline/deliver/tiles/basemap_grid.py", "pipeline/deliver/tiles/ladder.py", "pipeline/deliver/tiles/layers.py",
            "pipeline/deliver/tiles/tile-contract.json", "pipeline/gauges/consume/panel.py",
            "pipeline/gauges/feed/climatology.py", "pipeline/gauges/feed/policy.py", "scripts/test-full.sh",
            ".githooks/commit-msg",
            *_SHARED],
    "feeds-worker": ["app/workers/feeds/**", "app/packages/core/**", "app/tools/test-tmp.ts", "app/package.json",
                     "app/pnpm-lock.yaml",
                     "pipeline/regs/dfo_salmon/**", "pipeline/gauges/**", "pipeline/tests/fixtures/**",
                     # (T993 review) what the worker's tests import or read outside the worker and core: derived by
                     # pipeline/tests/test_workflow_pins.py, which fails when a test reaches a path this list misses
                     "app/conformance/**", "app/tools/gauge-feed-contract*", "app/tools/seo/**",
                     "app/packages/map/style/**",
                     "data/curated/dfo_salmon/**", "data/source/eccc/hydrometric_stations.json", "scripts/update-hydat.sh",
                     "deploy/**",
                     "requirements.txt", "constraints.txt",
                     ".github/workflows/feeds-worker-ci.yml", ".github/actions/app-setup/**", *_SHARED],
    "pipeline": ["pipeline/**", "data/**", "config.yaml", "project_config.py",
                 "requirements.txt", "constraints.txt",
                 # (T535) the review app's backend tests and the path gate's own dirs live here; fast-fail runs both too
                 "tools/curation-review/**", "scripts/**",
                 # (T995 review) what the pipeline's tests read outside those: every workflow and action
                 # (test_workflow_pins), the hooks, the deploy scripts (test_deploy_gates, the fail-safe tests), the
                 # app (generated copies, fixtures, goldens, the tree scanners), the README, the pytest setup, two
                 # handoff folders. Derived by test_workflow_pins.py, which fails when a test reads a path this misses.
                 ".github/**", ".githooks/**", "deploy/**", "app/**", "README.md", "pytest.ini", "conftest.py",
                 "Makefile",             # (T2130) test_makefile.py reads it: a change to it alone ran no test
                 ".gitignore", "docs/runbooks/**",
                 # (T1291) two pipeline tests rglob every *.py in the repo, so a code file under docs/ or tickets/ is read
                 "docs/**/*.py", "tickets/**/*.py",
                  "docs/app-integration/store/graphics/store/light/**",   # (T1127) test_store_push_pictures reads the committed set
                  # (T1114) test_appstore_page_from_one_source reads the pages that must point at the listing source
                  "docs/ios/APP-STORE-SUBMISSION.md", "docs/ios/store/testflight-external.md", "docs/play/listing.md",
                  *_SHARED],
}

#: (T998) area -> the jobs of its workflow that run on EVERY pull request, whatever it touched (no `changes` gate):
#: job -> its `if:`. (T1493 lane O) docs-ci's `ci-fast` also holds, as steps, the Conventional Commits check of the PR's
#: commits and title (app/tools/check-commits.mjs), actionlint + zizmor, and gitleaks: fewer jobs, one runner each. (T1493 A3) docs-ci's `ci-fast` (fast-fail's steps no other CI job runs) runs on the merge group
#: too (G3: two PRs green alone can clash only in the group's tree); `commits` reads the PR's commits and title only
EVERY_PR = {"docs": {"ci-fast": "github.event_name != 'push'"}}
#: (T998) the pull_request event types docs-ci runs on: the defaults, and `edited` (a re-run reads the old title)
PR_TYPES = {"docs": ["opened", "synchronize", "reopened", "edited"]}

#: area -> its workflow file
WORKFLOWS = {"docs": "docs-ci.yml", "app": "app-ci.yml", "feeds-worker": "feeds-worker-ci.yml",
             "pipeline": "pipeline-ci.yml"}
#: area -> the name of its workflow's last job: THE REQUIRED CHECKS on `main` (branch protection names these)
REQUIRED = {"docs": "docs ok", "app": "app ok", "feeds-worker": "feeds worker ok", "pipeline": "pipeline ok"}
#: the job results an `ok` job passes on (a job skipped by its `if:` counts as passed)
PASSING = ("success", "skipped")


def release_branch(version: str) -> str:
    return RELEASE_PREFIX + version


def data_branch(day: str) -> str:
    """(T998) the data-only release branch of that day (YYYY-MM-DD)."""
    return f"{RELEASE_PREFIX}data-{day}"


def shipping_branch(current: str, version: str) -> str:
    """(T998) the branch a release ships from: the data-only branch when one is checked out, else release/<version>."""
    return current if DATA_BRANCH.fullmatch(current) else release_branch(version)


def current_branch() -> str:
    """The branch checked out ("HEAD" when detached); a git failure raises, naming it."""
    return _git("rev-parse", "--abbrev-ref", "HEAD").strip()


def app_version(app_json: Path = APP_JSON) -> str:
    """app.json's expo.version (x.y.z); a file without one raises, naming it."""
    try:
        v = json.loads(app_json.read_text(encoding="utf-8"))["expo"]["version"]
    except (OSError, ValueError, KeyError) as e:
        raise SystemExit(f"ci-paths: cannot read expo.version from {app_json}: {e}") from e
    if not re.fullmatch(r"\d+\.\d+\.\d+", str(v)):
        raise SystemExit(f"ci-paths: {app_json} expo.version {v!r} is not x.y.z")
    return str(v)


def _glob(pattern: str) -> re.Pattern[str]:
    out, i = [], 0
    while i < len(pattern):
        if pattern.startswith("**", i):
            out.append(".*")
            i += 2
        elif pattern[i] == "*":
            out.append("[^/]*")
            i += 1
        elif pattern[i] == "?":
            out.append("[^/]")
            i += 1
        else:
            out.append(re.escape(pattern[i]))
            i += 1
    return re.compile("".join(out) + r"\Z")


def matches(path: str, patterns: list[str]) -> bool:
    """GitHub's path-filter match: `*` stops at `/`, `**` crosses it."""
    return any(_glob(p).match(path) for p in patterns)


def areas_of(paths) -> set[str]:
    """Every area one of these paths is in."""
    return {a for a, pats in AREAS.items() for p in paths if matches(p, pats)}


IMAGE_SUFFIXES = (".png", ".jpg", ".jpeg", ".gif", ".webp")


def is_prose(path: str) -> bool:
    """(T1281) a file kind the docs-only gate takes on trust: markdown, a ticket-number claim (tickets/ids/Tnnn), and
    (owner 2026-12-03, T1390: "png should count as docs") a picture. An image a test reads (the store graphics) sits in
    another area too, so `docs_only` still sends it to the full gate. Everything else under docs/ or tickets/ (a .py,
    .json, .js, .sh, .yml, .csv) can be read or run by a test (two pipeline tests rglob every *.py in the repo), so it
    takes the full gate."""
    return (path.endswith(".md") or path.lower().endswith(IMAGE_SUFFIXES)
            or re.fullmatch(r"tickets/ids/T\d+", path) is not None)


def docs_only(paths) -> tuple[bool, str]:
    """(T1281) (is this change docs-only, why). Docs-only is: at least one path, and every path is prose (`is_prose`)
    in the docs area and in no other (CI's areas, plus the prose rule). STILL STRICTER than CI (T1291): a docs/ or tickets/ file that is neither
    *.md, an image nor tickets/ids/* and is not a .py (a .json, .csv, .js, .sh, .yml, tickets/closed.tsv, a tarball) is
    in the docs area alone, so CI runs only docs-ci for it, while the prose rule sends it to the full local gate. A path no area
    names (a new top-level file) is in none, and any other file kind is not prose: each takes the full gate, the reason
    naming the path."""
    paths = [p for p in paths if p]
    if not paths:
        return False, "the diff is empty: nothing to classify, so the full gate runs"
    for p in paths:
        areas = areas_of([p])
        if areas != {"docs"}:
            what = "in no area" if not areas else "in " + ", ".join(sorted(areas))
            return False, f"{p} is {what}, not docs alone: the full gate runs"
        if not is_prose(p):
            return False, f"{p} is in docs but is not prose (*.md, an image or tickets/ids/): the full gate runs"
    return True, f"all {len(paths)} changed path(s) are prose in the docs area alone"


def change_paths(base: str = f"{REMOTE}/{TRUNK}", root: Path = ROOT) -> list[str]:
    """(T1281) every path this checkout changes against the merge base with `base`: the UNION of its commits (merge
    base to HEAD), the index (merge base to staged) and the working tree (merge base to disk), plus untracked files, so
    a change committed or staged and then reverted on disk still counts. `--no-renames` (a rename lists both paths) and
    `-z` (no quoted names). A git failure raises SystemExit naming it."""
    def git(*args: str) -> str:
        got = subprocess.run(["git", *args], cwd=root, capture_output=True, text=True)
        if got.returncode:
            raise SystemExit(f"ci-paths: git {' '.join(args)} failed (rc={got.returncode}): {got.stderr.strip()[-300:]}")
        return got.stdout
    mb = git("merge-base", base, "HEAD").strip()
    found: set[str] = set()
    for args in (("diff", "--name-only", "--no-renames", "-z", mb, "HEAD"),
                 ("diff", "--cached", "--name-only", "--no-renames", "-z", mb),
                 ("diff", "--name-only", "--no-renames", "-z", mb),
                 ("ls-files", "--others", "--exclude-standard", "-z")):
        found |= {x for x in git(*args).split("\0") if x}
    return sorted(found)


def _git(*args: str) -> str:
    got = subprocess.run(["git", *args], capture_output=True, text=True)
    if got.returncode:
        raise SystemExit(f"ci-paths: git {' '.join(args)} failed (rc={got.returncode}): {got.stderr.strip()[-300:]}")
    return got.stdout


def pr_paths(base: str, head: str) -> list[str]:
    """The paths a pull request changes: its head against the merge base with its base (`base...head`). `--no-renames`:
    a rename lists BOTH paths (git's default names only the new one: a file moved out of an area skipped its jobs)."""
    return [x for x in _git("diff", "--name-only", "--no-renames", f"{base}...{head}").splitlines() if x]


#: (T1041) the events whose jobs run only when the change touched the area: event -> what the change is called. A
#: MERGE QUEUE's group (`merge_group`: the trunk + the queued pull requests, base_sha = the trunk's tip) is filtered as
#: its pull requests were, so a required `ok` check reports on it as on the PR. The event exists only once a ruleset
#: turns a merge queue on (post-0.9.0, after the move to an organisation): until then nothing sends it.
FILTERED = {"pull_request": "pull request", "merge_group": "merge group"}


def github(area: str, env=os.environ, paths_of=pr_paths) -> tuple[bool, str]:
    """(does the area's workflow run its jobs, why). A push (or a manual run) was already chosen by the workflow's own
    path filter: everything runs. A pull request (or (T1041) a merge queue's group) runs its jobs only when it touched
    the area."""
    if area not in AREAS:
        raise SystemExit(f"ci-paths: no area {area!r} (one of {', '.join(AREAS)})")
    event = env.get("EVENT_NAME", "")
    if event not in FILTERED:
        return True, f"{event or 'no event'}: the workflow's own trigger chose this run, every job runs"
    what = FILTERED[event]
    base, head = env.get("BASE_SHA", ""), env.get("HEAD_SHA", "")
    if not base or not head:
        raise SystemExit(f"ci-paths: a {event} run needs BASE_SHA and HEAD_SHA (the {what}'s base and head commits)")
    paths = paths_of(base, head)
    hit = [p for p in paths if matches(p, AREAS[area])]
    if not hit:
        return False, f"the {what} changes {len(paths)} path(s), none in {area}: its jobs are skipped (a pass)"
    return True, f"{len(hit)} of the {what}'s {len(paths)} path(s) are in {area}: " + ", ".join(hit[:12]) \
        + (" …" if len(hit) > 12 else "")


#: (T1430) the artifact a green pull request run leaves: `green-<area>-<tree>`, the tree it checked out and passed
def green_artifact(area: str, tree: str) -> str:
    return f"green-{area}-{tree}"


def gh_api(path: str, **fields) -> dict:
    """`gh api` as JSON (the job's token, actions: read); a failure raises RuntimeError."""
    got = subprocess.run(["gh", "api", "-X", "GET", path, *[x for k, v in fields.items() for x in ("-f", f"{k}={v}")]],
                         capture_output=True, text=True, timeout=60)
    if got.returncode:
        raise RuntimeError(f"gh api rc={got.returncode}: {got.stderr.strip()[-300:]}")
    return json.loads(got.stdout)


def list_artifacts(repo: str, name: str) -> list[dict]:
    return gh_api(f"repos/{repo}/actions/artifacts", name=name, per_page=100)["artifacts"]


#: (T1493 step 7, G4) a proof is good for a day: the code is the same by construction, the installed packages may not be
PROOF_MAX_AGE_S = 24 * 3600


def _age(stamp: str, now: float | None = None) -> float:
    import time
    from datetime import datetime, timezone
    then = datetime.strptime(stamp, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc).timestamp()
    return (time.time() if now is None else now) - then


def run_proof(repo: str, area: str, sha: str, events: tuple[str, ...], api=gh_api, now: float | None = None) -> dict | None:
    """(T1493 step 7, G4/G5) a finished GREEN run of the area's own workflow AT this commit, of one of `events`, of this
    repository, under PROOF_MAX_AGE_S old: {"workflow", "run", "event", "age_s"}. None when there is none. A read that
    fails raises: the caller runs the suites."""
    wf = WORKFLOWS[area]
    for r in api(f"repos/{repo}/actions/workflows/{wf}/runs", head_sha=sha, status="success", per_page=30)["workflow_runs"]:
        age = _age(r["created_at"], now)
        if (r["head_sha"] == sha and r["event"] in events and r["conclusion"] == "success" and r["path"] == f".github/workflows/{wf}"
                and r["head_repository"]["id"] == r["repository"]["id"] and 0 <= age < PROOF_MAX_AGE_S):
            return {"workflow": wf, "run": r["id"], "event": r["event"], "age_s": int(age)}
    return None


def tree_proof(repo: str, area: str, tree: str, artifacts=list_artifacts, api=gh_api, now: float | None = None,
               part: str = "") -> dict | None:
    """(T1430, T1493 step 7, G4) the pull request run that passed this very tree: its `green-<area>-<tree>` artifact (this
    repository's, unexpired), and the run behind it re-read: the area's own workflow, a `pull_request`, green, under
    PROOF_MAX_AGE_S old. None when there is none (a fork's artifact, another workflow's run, an old one)."""
    wf, name = WORKFLOWS[area], green_artifact(area, part + tree)
    for a in artifacts(repo, name):
        if a["name"] != name or a["expired"] or a["workflow_run"]["head_repository_id"] != a["workflow_run"]["repository_id"]:
            continue
        r = api(f"repos/{repo}/actions/runs/{a['workflow_run']['id']}")
        age = _age(r["created_at"], now)
        if (r["event"] == "pull_request" and r["conclusion"] == "success" and r["path"] == f".github/workflows/{wf}"
                and r["head_repository"]["id"] == r["repository"]["id"] and 0 <= age < PROOF_MAX_AGE_S):
            return {"workflow": wf, "run": r["id"], "event": "pull_request", "age_s": int(age)}
    return None


def said(p: dict) -> str:
    return f"{p['workflow']} run {p['run']} ({p['event']}, {p['age_s'] // 60} min old)"


def suites(area: str, env=os.environ, tree_of=None, artifacts=list_artifacts, api=gh_api, now: float | None = None,
           paths_of=pr_paths) -> tuple[bool, str]:
    """(T1430, owner 2026-12-04; T1493 step 7) (do the long suites run, why), asked once the area's jobs run at all.
    Only two runs can answer no, each only on a tree already proved (G3, G4): a MERGE QUEUE group whose tree, file for
    file, a pull request run of this repository passed; a PUSH TO MAIN (the queue's own commit) whose tree such a run
    passed, or whose very commit a green merge-queue run passed (G5). A `release/**` push never skips (G7): its tree
    is a cherry-pick no pull request saw. Anything else, an unanswered question or an old, foreign or missing proof
    included, runs them (G4). (T1493) A run cut to the app-only tests (`scope`) leaves a proof of its own name,
    `green-<area>-app-<tree>`: it stands only for a merge group that is itself app-only against its own base, never for a
    push, or a pull request stacked on an unproved pipeline change would vouch for that change."""
    event = env.get("EVENT_NAME", "")
    if event == "merge_group":
        queue = False
    elif event == "push" and env.get("GITHUB_REF", "") == f"refs/heads/{TRUNK}":
        queue = True
    else:
        return True, f"{event or 'no event'} on {env.get('GITHUB_REF', '') or 'no ref'}: the suites run"
    repo = env.get("GITHUB_REPOSITORY", "")
    try:
        sha = env["HEAD_SHA"]
        tree = (tree_of or (lambda sha: _git("rev-parse", f"{sha}^{{tree}}").strip()))(sha)
        proof = tree_proof(repo, area, tree, artifacts, api, now)
        if proof is None and not queue and scope(area, env, paths_of)[0] == "app":
            proof = tree_proof(repo, area, tree, artifacts, api, now, part="app-")
        proof = proof or (
            run_proof(repo, area, sha, ("merge_group",), api, now) if queue else None)
    except (KeyError, TypeError, ValueError, OSError, RuntimeError, SystemExit, subprocess.SubprocessError) as e:
        print(f"::warning title=Suites run::could not ask whether this tree already passed: {e!r}")
        return True, "the question could not be answered (the warning above): the suites run"
    if proof is None:
        return True, (f"no fresh, same-repository green run proves this tree ({tree[:12]}) or commit: main moved, the "
                      "group holds more, or the proof is over a day old: the suites run")
    return False, f"{said(proof)} proved this very tree ({tree[:12]}): the guards run, the long suites are not run again"


#: (T1493) app/ files that EVERY pipeline test run reads (the quarantine plugin of the root conftest.py): not "app alone"
READ_BY_EVERY_RUN = ("app/tools/quarantine-refused.json",)


def scope(area: str, env=os.environ, paths_of=pr_paths) -> tuple[str, str]:
    """(T1493) ("app" | "all", why): which of the area's long tests the change can move. "app": a pull request or merge group
    whose paths in the pipeline area are all under app/, so only the tests that may read app/ run
    (pipeline/tests/app_only.py holds that list to the truth on every other run). A push (`release/**`, main), a manual
    run and any other path: "all"."""
    event = env.get("EVENT_NAME", "")
    if area != "pipeline" or event not in FILTERED:
        return "all", f"{area}, {event or 'no event'}: every test"
    hit = [p for p in paths_of(env["BASE_SHA"], env["HEAD_SHA"]) if matches(p, AREAS[area])]
    other = [p for p in hit if not p.startswith("app/") or p in READ_BY_EVERY_RUN]
    if not hit or other:
        return "all", "every test: " + (", ".join(other[:5]) if other else "no path of the area")
    return "app", f"the {FILTERED[event]}'s {len(hit)} path(s) in the area are all under app/: only the tests that may read it"


#: (T1791) what the phone's own Kotlin, Swift and C is compiled from: the modules, the config plugins that shape the generated
#: project, and the lockfile (an Expo or React Native upgrade changes what they are compiled against)
#: The last lines are the jobs themselves: a change to them is tried on the pull request that makes it.
PHONE_CODE = ["app/apps/mobile/modules/**", "app/apps/mobile/plugins/**", "app/pnpm-lock.yaml", "app/patches/**",
              "app/apps/mobile/app.json", "app/apps/mobile/app.config.js", "app/apps/mobile/mapbox-token.js",
              "app/apps/mobile/package.json", "app/packages/core/src/mapApps.json",
              "app/tools/phone-code.sh", ".github/workflows/app-ci.yml", ".github/actions/app-setup/**", "app/.nvmrc", "scripts/ci_paths.py"]


def phone(suites_run: bool, env=os.environ, paths_of=pr_paths) -> tuple[bool, str]:
    """(T1791) (is the phone's own code compiled, why): a pull request or merge group when it touches PHONE_CODE (a Mac
    runner and about ten minutes otherwise spent on nothing); a push when its suites run (`suites_run`: `release/**`, or a
    commit on main nothing proved). A MERGE GROUP IS ASKED WHATEVER `suites` SAID: a green run of its tree can be a pull
    request stacked on an unmerged phone change, which touched no phone code itself and so compiled none."""
    event = env.get("EVENT_NAME", "")
    if event not in FILTERED:
        return suites_run, f"{event or 'no event'}: " + ("compiled" if suites_run else "a green run proved this commit")
    hit = [p for p in paths_of(env["BASE_SHA"], env["HEAD_SHA"]) if matches(p, PHONE_CODE)]
    return bool(hit), f"the {FILTERED[event]} changes " + (", ".join(hit[:5]) if hit else "no Kotlin, Swift or what they are built with")


def verdict(needs: dict) -> tuple[bool, list[str]]:
    """(the `ok` job passes, one line per job). Passes only when every needed job passed or was skipped; a failed or
    cancelled one (or none at all) fails it."""
    lines = [f"{job}: {(d or {}).get('result')}" for job, d in sorted(needs.items())]
    ok = bool(needs) and all((d or {}).get("result") in PASSING for d in needs.values())
    return ok, lines


def main(argv: list[str] | None = None) -> int:
    argv = sys.argv[1:] if argv is None else argv
    if argv[:1] == ["github"] and len(argv) == 2:
        run, why = github(argv[1])
        print(f"ci-paths: {argv[1]}: run={'true' if run else 'false'} — {why}")
        long_run, what, native = False, "all", False
        if run:
            long_run, long_why = suites(argv[1])
            print(f"ci-paths: {argv[1]}: suites={'true' if long_run else 'false'} — {long_why}")
            what, scope_why = scope(argv[1])
            print(f"ci-paths: {argv[1]}: scope={what} — {scope_why}")
            if argv[1] == "app":
                native, native_why = phone(long_run)
                print(f"ci-paths: app: phone={'true' if native else 'false'} — {native_why}")
        out = os.environ.get("GITHUB_OUTPUT")
        if out:
            with open(out, "a", encoding="utf-8") as f:
                f.write(f"run={'true' if run else 'false'}\nsuites={'true' if long_run else 'false'}\nscope={what}\n"
                        f"phone={'true' if native else 'false'}\n")
        return 0
    if argv == ["verdict"]:
        raw = os.environ.get("NEEDS")
        if not raw:
            print("ci-paths: verdict needs NEEDS (the workflow's toJSON(needs))", file=sys.stderr)
            return 2
        ok, lines = verdict(json.loads(raw))
        for ln in lines:
            print(f"  {ln}")
        print("ci-paths: every job passed or was skipped" if ok else
              "ci-paths: FAILED: a job above failed or was cancelled (or none ran)")
        return 0 if ok else 1
    if argv == ["trunk"]:
        print(TRUNK)
        return 0
    if argv == ["repo"]:
        print(REPO)
        return 0
    if argv == ["release-branch"]:
        print(shipping_branch(current_branch(), app_version()))
        return 0
    if argv == ["docs-only"]:
        # (T1281) BEFORE_PR_PATHS (newline-separated) stands in for the diff: only pipeline/tests/test_before_pr.py sets it
        try:
            stand_in = os.environ.get("BEFORE_PR_PATHS")
            paths = stand_in.split("\n") if stand_in is not None else change_paths(os.environ.get("BEFORE_PR_BASE", f"{REMOTE}/{TRUNK}"))
        except SystemExit as e:
            print(f"the diff against {os.environ.get('BEFORE_PR_BASE', f'{REMOTE}/{TRUNK}')} could not be computed ({e}): the full gate runs", file=sys.stderr)
            return 3
        ok, why = docs_only(paths)
        said = [f"BEFORE_PR_PATHS stand-in ({len(paths)} path(s))"] if os.environ.get("BEFORE_PR_PATHS") is not None else []
        if "BEFORE_PR_BASE" in os.environ:
            said.append(f"base={os.environ['BEFORE_PR_BASE']}")
        print(why + (f" [{'; '.join(said)}]" if said else ""))
        return 0 if ok else 1
    if argv == ["docs-app-tests"]:
        print(*DOCS_APP_TESTS)
        return 0
    if argv[:1] == ["areas"]:
        print(" ".join(sorted(areas_of(argv[1:]))) or "(none)")
        return 0
    print(__doc__.split("\n\n")[1], file=sys.stderr)
    return 2


if __name__ == "__main__":
    raise SystemExit(main())
