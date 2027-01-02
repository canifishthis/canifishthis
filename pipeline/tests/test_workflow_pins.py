"""The CI workflows' pins (T543, T993, T994): every Python install takes constraints.txt, every job has a timeout, the
app workflows cancel a superseded run and watch the files their tests read, no workflow has a schedule (owner rule:
never a GitHub cron), every workflow declares least privilege and takes no input through shell text.

caught (workflow review 2026-11-09): four installs ignored constraints.txt (T416: a fresh venv got Pillow 13 /
shapely 2.2 and its release differed); app-ci had no timeout; a pipeline-only push ran no worker parity test.
caught (2026-11-21 audit, T993/T994): one failing app-ci step skipped the worker suite and the bundles; docs-only pushes
ran the whole app workflow; no workflow had `permissions:`; a dispatch input was spliced into a shell line.
(T995) `main` is protected with required checks: a check from a path-filtered workflow that did not run stays pending
forever, so every CI workflow runs on every pull request and ends in one always-run `ok` job; the paths live once, in
scripts/ci_paths.py."""
from __future__ import annotations

import fnmatch
import functools
import os
import re
import subprocess
from pathlib import Path, PurePosixPath

import yaml

WF = Path(__file__).resolve().parents[2] / ".github" / "workflows"
ACTIONS = WF.parent / "actions"


def _ci_paths():
    import importlib.util
    spec = importlib.util.spec_from_file_location("ci_paths", WF.parents[1] / "scripts" / "ci_paths.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


CP = _ci_paths()


def _load(name: str) -> dict:
    return yaml.safe_load((WF / name).read_text())


def _on(doc: dict) -> dict:
    return doc.get("on", doc.get(True))      # YAML 1.1 reads a bare `on` as True


def test_every_pip_install_of_the_project_takes_constraints():
    bad = []
    for f in sorted([*WF.glob("*.yml"), *ACTIONS.glob("*/action.yml")]):
        for n, line in enumerate(f.read_text().splitlines(), 1):
            if re.search(r"pip install\b", line) and not line.lstrip().startswith("#") and "constraints.txt" not in line:
                bad.append(f"{f.name}:{n}: {line.strip()}")
    assert not bad, bad


def test_no_workflow_has_a_schedule():
    assert [f.name for f in WF.glob("*.yml") if "schedule" in _on(_load(f.name))] == []


def test_ci_jobs_have_timeouts_and_the_ci_workflows_cancel_superseded_runs():
    app, pipe = _load("app-ci.yml"), _load("pipeline-ci.yml")
    assert {j: d["timeout-minutes"] for j, d in app["jobs"].items()} == {"changes": 5, "gates": 20, "vitest": 25, "vitest-slow": 25,
                                                                         "bundles": 15, "phone-android": 30, "phone-ios": 45, "ok": 5}
    assert pipe["jobs"]["check"]["timeout-minutes"] == 30
    # the slowest tests are printed, so a slow run names its tests (a 2x slower runner and a slow test look alike)
    assert pipe["jobs"]["tests"]["timeout-minutes"] == 30
    assert any("--durations=" in (st.get("run") or "") for st in pipe["jobs"]["tests"]["steps"])
    # (T1144) the no-data tier on every core, one test FILE per worker: `--dist loadfile` keeps a file's tests in order
    # in one process (its module fixtures made once). `--dist load` splits a file across workers and breaks the
    # order-dependent ones, so a switch is a deliberate change here too. Mutation: drop `-n auto`, or say `--dist load`
    # (or add a second `--dist` after it) -> fails.
    tests = [st["run"] for st in pipe["jobs"]["tests"]["steps"] if st.get("name") == "Tests"]
    assert len(tests) == 1, tests
    assert re.findall(r"(?:^|\s)(?:-n|--numprocesses)[\s=](\S+)", tests[0]) == ["auto"], tests[0]
    assert re.findall(r"--dist[\s=](\S+)", tests[0]) == ["loadfile"], tests[0]
    # (T1493 A3, G7) a superseded PULL REQUEST run is cancelled; a merge group or a main / release push never is, and
    # never waits behind another (its group is its own run id). Mutation: `cancel-in-progress: true`, or a group of
    # `github.ref` alone (main's pushes would queue and cancel each other's pending run) -> fails.
    for name in ("app-ci.yml", "docs-ci.yml", "feeds-worker-ci.yml", "pipeline-ci.yml"):
        conc = _load(name)["concurrency"]
        assert conc["cancel-in-progress"] == "${{ github.event_name == 'pull_request' }}", name
        assert conc["group"].endswith("-${{ github.event_name == 'pull_request' && github.ref || github.run_id }}"), name
    for f in sorted(WF.glob("*.yml")):
        for j, d in _load(f.name)["jobs"].items():
            assert "timeout-minutes" in d, (f.name, j)


def test_ci_paths_cover_what_the_jobs_read():
    for ev in ("push",):                    # (T995) a pull request has no path filter: its `changes` job reads the same
        for name in ("pipeline-ci.yml", "feeds-worker-ci.yml"):
            assert "constraints.txt" in _on(_load(name))[ev]["paths"], (name, ev)
        # (T993) the worker parity tests read the Python: their own workflow watches it (they left app-ci's one job)
        paths = _on(_load("feeds-worker-ci.yml"))[ev]["paths"]
        for p in ("pipeline/regs/dfo_salmon/**", "pipeline/gauges/**", "requirements.txt", "app/workers/feeds/**"):
            assert p in paths, (ev, p)
        # a docs-only push runs the ledger / docs guard alone, never the app's jobs — but for the one runbook an app
        # test reads (no-silent-skips.test.ts, T995 review; privacy-manifest.test.ts, T1099): named files, never a handoff folder
        handoff = [p for p in _on(_load("app-ci.yml"))[ev]["paths"] if p.startswith(("docs", "tickets"))]
        # (the second file is compared by name: a literal path here would make the PIPELINE area claim to read it)
        assert [h for h in handoff if h.endswith("/release.md")] == ["docs/runbooks/release.md"], ev
        # (T1291) plus two folders the app's tests read: the outreach pages and the store creative (named, both `**`)
        assert sorted(h.rsplit("/", 1)[1] for h in handoff) == ["**", "**", "APP-STORE-SUBMISSION.md", "release.md"], ev
        # (compared by part: a literal path here would make the PIPELINE area claim to read it)
        assert [h.split("/")[1:3] for h in handoff if h.endswith("/**")] == [["seo", "outreach"], ["app-integration", "store"]], ev
        assert {"docs/**", "tickets/**"} <= set(_on(_load("docs-ci.yml"))[ev]["paths"]), ev


def test_pnpm_version_is_read_from_package_json_not_typed_here():
    text = (ACTIONS / "app-setup" / "action.yml").read_text()
    assert "package_json_file: app/package.json" in text and "version: 9" not in text
    assert "version:" not in (WF / "app-ci.yml").read_text().replace("python-version", "")


def test_app_ci_is_parallel_jobs_and_no_step_masks_another():
    """(T993) one failing step used to skip the worker suite and the bundles (a red `pnpm check` hid 0.8.5 stop 4 for
    20.9 h): the checks are jobs of their own, and the two bundle steps both run."""
    app = _load("app-ci.yml")["jobs"]
    assert set(app) == {"changes", "gates", "vitest", "vitest-slow", "bundles", "phone-android", "phone-ios", "ok"}
    assert all(d["needs"] == "changes" for j, d in app.items() if j not in ("changes", "ok"))   # no job waits on another
    app = {j: d for j, d in app.items() if j not in ("changes", "ok")}
    runs = {j: [s.get("run", "") for s in d["steps"]] for j, d in app.items()}
    assert "pnpm run check:fast" in runs["gates"]
    native = [s for s in app["bundles"]["steps"] if "expo export" in s.get("run", "")]
    assert native and native[0]["if"] == "${{ !cancelled() }}"
    assert _load("feeds-worker-ci.yml")["jobs"]["worker"]["steps"][-1]["run"] == "npx vitest run --root ."


def test_app_vitest_is_sharded_and_every_file_runs_in_exactly_one_leg():
    """(T866 S1) the app suite on N runners. The shard count is the matrix's length, typed once (`strategy.job-total`
    everywhere else): a `/4` typed beside a 3-leg matrix would leave a quarter of the files unrun with every leg green.
    No leg cancels another (each one's failures are listed); each leg proves the slices partition the file list before
    it runs, and that it ran its slice after (tools/vitest-shards.mjs, whose own tests plant the faults); `app ok` needs
    the job, whose result is every leg's (test_every_ci_workflow_runs_on_every_pr_and_ends_in_one_required_check).
    (T1493 step 2) two jobs: `vitest` runs the fast projects (logic, render), `vitest-slow` the slow tier (the sweeps,
    no 60 s cap) on its own legs; between them every project runs, each file in one leg of one of them."""
    jobs = _load("app-ci.yml")["jobs"]
    for key, projects, title in (("vitest", "--project logic --project render", "vitest"),
                                 ("vitest-slow", "--project slow", "vitest slow")):
        job = jobs[key]
        legs = job["strategy"]["matrix"]["shard"]
        assert legs == list(range(1, len(legs) + 1)) and len(legs) >= 2, legs
        assert job["strategy"]["fail-fast"] is False and set(job["strategy"]) == {"fail-fast", "matrix"}
        assert set(job["strategy"]["matrix"]) == {"shard"}                 # no other axis multiplies the legs
        assert job["name"] == title + " (${{ matrix.shard }}/${{ strategy.job-total }})"
        runs = [s["run"] for s in job["steps"] if "run" in s]
        n = "${{ strategy.job-total }}"
        assert runs == [f"node tools/vitest-shards.mjs {n} {projects}",
                        # (T1493 A item 4) one rerun only for the worker RPC timeout with every test passed (G14)
                        f"node tools/vitest-rpc-rerun.mjs {projects} --shard=${{{{ matrix.shard }}}}/{n} --json-out ../vitest-shard.json",
                        f"node tools/vitest-shards.mjs {n} {projects} --ran ${{{{ matrix.shard }}}} ../vitest-shard.json",
                        # (T1493 step 0) the leg's slowest tests on its summary (measurement only)
                        "python3 ../scripts/gate_log.py slowest ../vitest-shard.json"], runs
        ran = [s for s in job["steps"] if "--ran" in s.get("run", "")]
        assert ran and ran[0]["if"] == "${{ !cancelled() }}"                 # it reports after a red test step too
        assert all(s.get("if") == "${{ !cancelled() }}" for s in job["steps"][job["steps"].index(ran[0]):])
        # (T866 review) a red leg is a red job: `continue-on-error` on the job or a step would make a failed leg
        # "success" in `needs`, and `app ok` would pass over it
        assert "continue-on-error" not in job and not [s for s in job["steps"] if "continue-on-error" in s]
        assert key in jobs["ok"]["needs"]
    # the two jobs' projects are all of vitest.config.ts's (a fourth project would run in neither)
    names = set(re.findall(r'test: \{ name: "(\w+)"', (WF.parents[1] / "app" / "vitest.config.ts").read_text()))
    assert names == {"logic", "render", "slow"}, names


def test_every_workflow_has_least_privilege_and_no_input_is_spliced_into_shell():
    """(T994 6) `permissions:` on every workflow; a dispatch input / event field reaches a `run` only through env."""
    for f in sorted(WF.glob("*.yml")):
        doc = _load(f.name)
        assert doc.get("permissions") == {"contents": "read"}, f.name
        for j, d in doc["jobs"].items():
            for st in d["steps"]:
                assert not re.search(r"\$\{\{\s*(inputs|github\.event|github\.head_ref)", st.get("run", "")), \
                    (f.name, j, st.get("name"))


def test_no_register_only_push_trigger_and_actions_are_off_node_20():
    for name in ("feeds-hydat.yml", "feeds-runtiming.yml", "feeds-synopsis.yml", "feeds-riffle.yml"):
        assert list(_on(_load(name))) == ["workflow_dispatch"], name
    # (T1493 J) a pin is `@<sha> # vX.Y.Z`: the version is read from the trailing comment
    old = re.compile(r"actions/(checkout|setup-node)@\w+ # v[1-4]\b|actions/setup-python@\w+ # v[1-5]\b"
                     r"|upload-artifact@\w+ # v[1-5]\b|pnpm/action-setup@\w+ # v[1-4]\b")
    bad = [f"{p.name}:{n}" for p in [*WF.glob("*.yml"), *ACTIONS.glob("*/action.yml")]
           for n, line in enumerate(p.read_text().splitlines(), 1) if old.search(line) and not line.lstrip().startswith("#")]
    assert not bad, bad


def test_hydat_checks_its_key_before_it_fetches_anything():
    steps = _load("feeds-hydat.yml")["jobs"]["hydat"]["steps"]
    assert "R2 keys are not set" in steps[0]["run"]


def test_the_run_timing_report_upload_cannot_fail_the_run_but_says_so():
    steps = _load("feeds-runtiming.yml")["jobs"]["runtiming"]["steps"]
    up = [s for s in steps if "upload-artifact" in s.get("uses", "")][0]
    assert up["continue-on-error"] is True and up["id"] == "report"
    said = steps[steps.index(up) + 1]
    assert said["if"] == "steps.report.outcome == 'failure'" and "::warning::" in said["run"]


def _covered(path: str, patterns: list[str]) -> bool:
    import fnmatch
    return any(path == p or (p.endswith("/**") and path.startswith(p[:-2])) or fnmatch.fnmatch(path, p) for p in patterns)


def test_feeds_worker_ci_watches_everything_the_worker_tests_import_or_read():
    """(T993 review) a worker test that imports or reads a file outside the workflow's path filter lets a change to it
    through unrun. Derived from the test files themselves: relative imports resolved to repo paths, and quoted repo paths
    (app/ pipeline/ data/ deploy/ scripts/) in the sources."""
    root = WF.parents[1]
    w = root / "app" / "workers" / "feeds"
    paths = CP.AREAS["feeds-worker"]
    assert _on(_load("feeds-worker-ci.yml"))["push"]["paths"] == paths
    miss = set()
    for f in [*(w / "test").rglob("*.ts"), *(w / "parity").rglob("*.ts"), *(w / "src").rglob("*.ts")]:
        text = f.read_text()
        # a relative path in an import, or in any quoted string (a readFileSync / new URL / join of "../../..")
        for m in re.finditer(r"[\"'](\.{1,2}/[^\"'`$]+)[\"']", text):
            # LEXICAL, never .resolve(): a worktree's node_modules / .venv is often a symlink to the main checkout's,
            # and resolving it left the repo (ValueError) before the node_modules filter below could drop it
            target = Path(os.path.normpath(f.parent / m.group(1)))
            rel = target.relative_to(root).as_posix()
            real = any((root / (rel + sfx)).is_file() for sfx in ("", ".ts", ".tsx", ".mjs", ".js", "/index.ts"))
            if real and "node_modules" not in rel and not _covered(rel, paths) and not _covered(rel + ".ts", paths):
                miss.add(f"{f.relative_to(root)} imports {rel}")
        for m in re.finditer(r"[\"']((?:app|pipeline|data|deploy|scripts)/[\w./-]+)[\"']", text):
            if not _covered(m.group(1), paths):
                miss.add(f"{f.relative_to(root)} reads {m.group(1)}")
    assert not miss, "\n" + "\n".join(sorted(miss))


def test_every_ci_workflow_runs_on_every_pr_and_ends_in_one_required_check():
    """(T995) main's required checks are each workflow's `ok` job. Per workflow: a push to main / release/** is
    path-filtered by exactly its scripts/ci_paths.py area; a pull request is not filtered at all; the first job
    (`changes`) asks ci_paths whether the PR touched the area; every real job needs it and runs only on its `run`; the
    last job, named as in `REQUIRED`, always runs, needs every job, and gives the verdict."""
    assert set(CP.WORKFLOWS) == set(CP.AREAS) == set(CP.REQUIRED)
    assert len(set(CP.REQUIRED.values())) == 4                                # four distinct check names
    for area, name in CP.WORKFLOWS.items():
        doc = _load(name)
        on = _on(doc)
        assert on["push"]["branches"] == [CP.TRUNK, CP.RELEASE_PREFIX + "**"], name
        assert on["push"]["paths"] == CP.AREAS[area], name                   # the area, word for word
        # no filter: it always runs ((T998) docs-ci names its event types, the defaults + `edited`: no path filter)
        assert on["pull_request"] == ({"types": CP.PR_TYPES[area]} if area in CP.PR_TYPES else None), name
        # (T1041) a merge queue's group runs it too (no filter: its `changes` job filters it), so the required check
        # reports on the group; a workflow without it would leave the queue waiting forever once one is turned on
        assert "merge_group" in on and on["merge_group"] is None, name
        jobs = doc["jobs"]
        ch = jobs["changes"]
        # (T1430) the workflows with long suites also say whether a merge group's tree already passed them
        long_jobs = {"pipeline": ["tests"], "app": ["vitest", "vitest-slow", "bundles"]}.get(area, [])
        outputs = {"run": "${{ steps.c.outputs.run }}"}
        if long_jobs:
            outputs["suites"] = "${{ steps.c.outputs.suites }}"
            assert ch["permissions"] == {"contents": "read", "actions": "read"}, name
        phone_jobs = ["phone-android", "phone-ios"] if area == "app" else []
        if phone_jobs:                    # (T1791) the phone's own Kotlin and Swift: only when they change
            outputs["phone"] = "${{ steps.c.outputs.phone }}"
        if area == "pipeline":            # (T1493) only its tests are cut for an app-only change
            outputs["scope"] = "${{ steps.c.outputs.scope }}"
        assert "needs" not in ch and "if" not in ch and ch["outputs"] == outputs
        use = [s for s in ch["steps"] if s.get("uses") == "./.github/actions/changes"]
        assert len(use) == 1 and use[0]["id"] == "c" and use[0]["with"] == {"area": area}, name
        assert ch["steps"][0]["with"]["fetch-depth"] == 0, name                # the PR's merge base is in the clone
        real = [j for j in jobs if j not in ("changes", "ok")]
        assert real, name
        every = CP.EVERY_PR.get(area, {})
        for j in real:
            if j in every:                    # (T998) runs on every pull request (or group), whatever it touched
                assert "needs" not in jobs[j] and jobs[j]["if"] == every[j], (name, j)
                continue
            # the guards run whenever the area changed; only the long suites may be skipped for an already-passed tree
            asked = "suites" if j in long_jobs else "phone" if j in phone_jobs else "run"
            assert jobs[j]["needs"] == "changes" and jobs[j]["if"] == f"needs.changes.outputs.{asked} == 'true'", (name, j)
        assert set(every) <= set(real), name
        ok = jobs["ok"]
        assert list(jobs)[-1] == "ok" and ok["name"] == CP.REQUIRED[area], name
        assert ok["if"] == "always()" and ok["needs"] == ["changes", *real], name
        last = ok["steps"][1]             # the verdict right after the checkout; (T1493 step 0) the gate log after it
        if long_jobs:                     # (T1430) the passed tree is left only after the verdict, only by a PR run
            mark, up = ok["steps"][-2:]
            assert mark["if"] == "github.event_name == 'pull_request' && needs.changes.outputs.suites == 'true'", name
            assert "HEAD^{tree}" in mark["run"] and up["if"] == "steps.t.outputs.tree != ''"
            part = "${{ needs.changes.outputs.scope != 'all' && 'app-' || '' }}" if area == "pipeline" else ""   # (T1493)
            assert up["with"]["name"] == f"green-{area}-{part}${{{{ steps.t.outputs.tree }}}}", name
        assert last["run"] == "python3 scripts/ci_paths.py verdict" and last["env"] == {"NEEDS": "${{ toJSON(needs) }}"}


def test_the_changes_action_reads_ci_paths_and_takes_no_event_field_through_shell():
    doc = yaml.safe_load((ACTIONS / "changes" / "action.yml").read_text())
    step = doc["runs"]["steps"][0]
    assert step["run"] == 'python3 scripts/ci_paths.py github "$AREA"'
    # (T1041) a merge queue's group: its own base / head (each expression is empty on the other event)
    assert step["env"]["BASE_SHA"] == "${{ github.event.pull_request.base.sha || github.event.merge_group.base_sha }}"
    # (T1493 step 7) a push to main: its own commit (the queue's run of it is a proof)
    assert step["env"]["HEAD_SHA"] == ("${{ github.event.pull_request.head.sha || github.event.merge_group.head_sha "
                                       "|| github.sha }}")
    assert set(CP.FILTERED) == {"pull_request", "merge_group"}
    assert doc["outputs"]["run"]["value"] == "${{ steps.c.outputs.run }}"
    # no third-party action anywhere in it (T995: plain git diff)
    assert not [s for s in doc["runs"]["steps"] if "uses" in s]


# (T995 review) THE AREAS COVER WHAT THE TESTS READ. A PR touching only a file a test reads, outside the test's area,
# skipped every job and passed all four `ok` checks (feeds-hydat.yml, deploy/staging/upload.sh: false green). Derived
# from the test sources: quoted repo-relative paths, and `ROOT / "a" / "b"` / `join(REPO, "a", "b")` chains, that exist
# in the tree (a file, a folder, or a glob that matches). Only these may stay out, each with why:
_TOP = r"(?:\.github|\.githooks|app|data|deploy|scripts|tools/curation-review|docs|tickets|pipeline)"
_FILES = (r"(?:README\.md|AGENTS\.md|config\.yaml|project_config\.py|requirements\.txt|constraints\.txt|pytest\.ini"
          r"|conftest\.py|\.gitignore)")
_LIT = re.compile(rf"""["']({_TOP}/[\w./*{{}}-]*|{_FILES})["']""")
_CHAIN = re.compile(r"""(?:ROOT|REPO|REPO_ROOT|_ROOT|parents\[\d\])\s*((?:/\s*["'][^"'\n]+["']\s*)+)""")
_JOIN = re.compile(r"""join\(\s*(?:REPO|ROOT)\s*,\s*((?:["'][^"'\n]+["']\s*(?:,\s*)?)+)\)""")
NOT_READ = {
    ("test_before_push.py", "AGENTS.md"): "a made-up changed path (the --changed plan)",
    ("test_before_push.py", "docs/STATUS.md"): "a made-up changed path (the --changed plan)",
    ("test_ci_paths.py", "AGENTS.md"): "a made-up path the glob and the areas are matched against",
    ("test_ci_paths.py", "docs/STATUS.md"): "a made-up path the areas are matched against",
    ("test_release_command.py", "docs/STATUS.md"): "a made-up committed path (the rebuild decision)",
    ("test_curated_paths.py", "docs/archive"): "a folder the output/ sweep skips, never read (it exists since T1493 archives the changelog)",
    ("test_ci_status.py", "docs/STATUS.md"): "a made-up changed path (the --strict area rule)",
    ("test_workflow_pins.py", "docs/**"): "the docs filter's own entry, compared as text",
    ("test_workflow_pins.py", "tickets/**"): "the docs filter's own entry, compared as text",
    ("test_workflow_pins.py", "docs/curation-review/name-variants/mine.py"): "a key of this table",
    ("test_workflow_pins.py", "tickets/archive/closed-2026.tar.gz"): "a key of this table",
    ("test_workflow_pins.py", "tickets/closed.tsv"): "a key of this table",
    ("test_workflow_pins.py", "AGENTS.md"): "a key of this table",
    ("test_workflow_pins.py", "docs/STATUS.md"): "a key of this table",
    ("test_workflow_pins.py", "docs/archive"): "a key of this table",
    ("test_docs_only_gate.py", "docs/curation-review/name-variants/mine.py"): "a made-up changed path (the docs-only classifier)",
    ("test_docs_only_gate.py", "tickets/archive/closed-2026.tar.gz"): "a made-up changed path (the docs-only classifier)",
    ("test_docs_only_gate.py", "tickets/closed.tsv"): "a made-up changed path (the docs-only classifier)",
    ("test_docs_only_gate.py", "AGENTS.md"): "a made-up changed path (the docs-only classifier)",
    ("test_docs_only_gate.py", "docs/agents/STATUS.md"): "a made-up changed path (the docs-only classifier)",
    ("test_docs_only_gate.py", "docs/seo/outreach/tracker.csv"): "a made-up changed path (the docs-only classifier)",
    ("test_workflow_pins.py", "docs/seo/outreach/forum-post.md"): "a key of this table",
    ("test_ci_paths.py", "docs/seo/outreach/tracker.csv"): "a made-up path the areas are matched against",
    ("test_docs_only_gate.py", "docs/seo/outreach/forum-post.md"): "a made-up changed path (the docs-only classifier)",
    ("test_workflow_pins.py", "docs/agents/STATUS.md"): "a key of this table",
    ("test_workflow_pins.py", "docs/seo/outreach/tracker.csv"): "a key of this table",
    ("test_workflow_pins.py", "docs/seo/outreach"): "the scan's own expected read, compared as text",
    ("test_workflow_pins.py", "tickets/ids/T1150"): "the scan's own expected read, compared as text",
    ("check-test-anchors.test.ts", "data/curated/waters/cuts.json"): "the scanner's own input text, never read",
    ("check-size.test.ts", "pipeline/atlas"): "a made-up package folder in the guard's lean fixture tree",
}
#: tests that docs-ci runs too: their reads are covered by the docs area as well as their own
DOCS_RUN = {"check-tickets.test.ts", "start-here.test.ts", "ledger.test.ts", "check-size.test.ts"}


@functools.lru_cache(maxsize=1)
def _tracked() -> tuple[frozenset[str], frozenset[str]]:
    """The TRACKED files and their parent dirs. A path a test reads that git ignores (data/release, the built bundle)
    is machine state: no PR can change it, CI never has it, so no area needs it. Judging by the disk instead made this
    pin pass in a fresh worktree and fail in a checkout holding a release (T995 merge, 2026-11-22)."""
    files = subprocess.run(["git", "ls-files", "-z"], cwd=WF.parents[1], capture_output=True, check=True,
                           text=True).stdout.split("\0")
    files = frozenset(f for f in files if f)
    dirs = frozenset(str(PurePosixPath(f).parents[i]) for f in files for i in range(len(PurePosixPath(f).parents) - 1))
    return files, dirs


def _is_tracked(x: str) -> bool:
    files, dirs = _tracked()
    if "*" in x:
        return any(fnmatch.fnmatch(f, x) for f in files)
    return x in files or x in dirs


def _repo_reads(files: list[Path]) -> set[tuple[str, str]]:
    out = set()
    for f in files:
        text = f.read_text(encoding="utf-8")
        found = {m.group(1) for m in _LIT.finditer(text)}
        for rx in (_CHAIN, _JOIN):
            for m in rx.finditer(text):
                found.add("/".join(re.findall(r"""["']([^"']+)["']""", m.group(1))))
        for x in found:
            x = x.rstrip("/")
            if not re.match(rf"^(?:{_TOP}(?:/|$)|{_FILES}$)", x):
                continue
            if _is_tracked(x):
                out.add((f.name, x))
    return out


def _uncovered(reads: set[tuple[str, str]], patterns_of) -> list[str]:
    miss = []
    for name, x in sorted(reads):
        probe = re.sub(r"\{[^}]*\}", "x", x).replace("**", "x").replace("*", "x")
        if (name, x) in NOT_READ or any(CP.matches(pr, patterns_of(name)) for pr in (probe, probe + "/x")):
            continue
        miss.append(f"{name} reads {x}")
    return miss


def test_the_pipeline_area_covers_what_the_pipeline_tests_read():
    root = WF.parents[1]
    reads = _repo_reads(sorted((root / "pipeline" / "tests").rglob("*.py")))
    assert ("test_deploy_gates.py", "deploy/staging/upload.sh") in reads            # the scan sees a real read
    miss = _uncovered(reads, lambda name: CP.AREAS["pipeline"])
    assert not miss, "add these to scripts/ci_paths.py AREAS['pipeline']:\n" + "\n".join(miss)


def test_the_app_area_covers_what_the_app_tools_tests_read():
    root = WF.parents[1]
    reads = _repo_reads(sorted((root / "app" / "tools").glob("*.test.ts")))
    miss = _uncovered(reads, lambda name: CP.AREAS["app"] + (CP.AREAS["docs"] if name in DOCS_RUN else []))
    assert not miss, "add these to scripts/ci_paths.py AREAS['app']:\n" + "\n".join(miss)


# (T1281) THE DOCS-ONLY GATE RUNS THE TESTS THAT READ THE DOCS TREE. scripts/before_pr.sh skips the two suites for a change
# that is in the docs area alone, so a test reading a docs-only path would go unrun by it. The pipeline side is already
# pinned: a docs-only path is PROSE (*.md, tickets/ids/*) in the docs area alone, and no pipeline test reads one
# (test_no_pipeline_test_reads_a_docs_only_path; a test that rglobs every *.py reads code, which is never docs-only). The
# app side is pinned here: every app test, under every test root, that reads a docs-only path is in
# ci_paths.DOCS_APP_TESTS, which is what the docs-only run hands to vitest.
_REL_DOCS = re.compile(r"""["'](?:\.\./)+((?:docs|tickets)(?:/[\w./-]*)?)["']""")


def _docs_only_reads(files: list[Path]) -> set[tuple[str, str]]:
    root = WF.parents[1]
    _, dirs = _tracked()
    found = set(_repo_reads(files))
    for f in files:
        found |= {(f.name, m.group(1).rstrip("/")) for m in _REL_DOCS.finditer(f.read_text(encoding="utf-8"))}
    return {(n, x) for n, x in found if (n, x) not in NOT_READ
            and CP.docs_only([x + "/x.md" if x in dirs else x])[0]}


def test_every_app_test_that_reads_a_docs_only_path_is_in_the_docs_only_run():
    root = WF.parents[1]
    files = sorted(f for ext in ("*.test.ts", "*.test.tsx", "*.test.mjs") for f in (root / "app").rglob(ext)
                   if "node_modules" not in f.parts)
    assert any("packages" in f.parts for f in files) and any("conformance" in f.parts for f in files)   # every root
    names = {f.relative_to(root / "app").as_posix() for f in files}
    assert set(CP.DOCS_APP_TESTS) <= names, sorted(set(CP.DOCS_APP_TESTS) - names)      # none renamed away
    reads = _docs_only_reads(files)
    assert ("ledger.test.ts", "tickets/ids/T1150") in reads
    assert ("outreach.test.ts", "docs/seo/outreach") not in reads         # (T1291) an app input now: its change takes the full gate
    missing = sorted({f"{n} reads {x}" for n, x in reads if not any(t.rsplit("/", 1)[-1] == n for t in CP.DOCS_APP_TESTS)})
    assert not missing, "add these tests to scripts/ci_paths.py DOCS_APP_TESTS (the docs-only before_pr run):\n" + "\n".join(missing)


def test_no_pipeline_test_reads_a_docs_only_path():
    """Mutation: a pipeline test reading a prose file only the docs area watches, which the docs-only run does not run
    -> named. (Code files under docs/, which two tests rglob, are not docs-only: see test_docs_only_gate.py.)"""
    root = WF.parents[1]
    files = [*sorted((root / "pipeline" / "tests").rglob("*.py")),
             *sorted((root / "pipeline" / "atlas" / "waters" / "added_streams" / "tests").rglob("*.py"))]
    assert not sorted(_docs_only_reads(files)), "a pipeline test reads a path only the docs area watches"


def test_the_area_pin_fails_on_a_read_its_area_misses(tmp_path):
    """Mutation: a test reading deploy/staging/upload.sh, judged against an area without deploy/**, is named."""
    f = tmp_path / "test_x.py"
    f.write_text('S = ROOT / "deploy" / "staging" / "upload.sh"\nW = ".github/workflows/feeds-hydat.yml"\n')
    reads = _repo_reads([f])
    assert reads == {("test_x.py", "deploy/staging/upload.sh"), ("test_x.py", ".github/workflows/feeds-hydat.yml")}
    assert _uncovered(reads, lambda name: ["pipeline/**"]) == [
        "test_x.py reads .github/workflows/feeds-hydat.yml", "test_x.py reads deploy/staging/upload.sh"]
    assert _uncovered(reads, lambda name: CP.AREAS["pipeline"]) == []


def test_every_pr_checks_its_commits_and_title_through_the_hooks_own_check():
    """(T998) docs-ci's `commits` job: every commit of the PR (base..head) and the title as its merge commit, through
    the commit-msg hook's command; the event fields reach it through env only; it reports inside `docs ok`."""
    doc = _load("docs-ci.yml")
    job = doc["jobs"]["ci-fast"]                      # (T1493 lane O) a step of ci-fast, not a job of its own
    assert "ci-fast" in doc["jobs"]["ok"]["needs"] and "commits" not in doc["jobs"]
    assert job["steps"][0]["with"]["fetch-depth"] == 0
    run = [s for s in job["steps"] if "check-commits.mjs" in s.get("run", "")][0]
    assert run["if"] == "${{ !cancelled() && github.event_name == 'pull_request' }}"
    assert run["run"] == ('node tools/check-commits.mjs --range "$BASE_SHA..$HEAD_SHA" --title "$PR_TITLE" '
                          '--number "$PR_NUMBER"')
    assert run["env"] == {"BASE_SHA": "${{ github.event.pull_request.base.sha }}",
                          "HEAD_SHA": "${{ github.event.pull_request.head.sha }}",
                          "PR_TITLE": "${{ github.event.pull_request.title }}",
                          "PR_NUMBER": "${{ github.event.pull_request.number }}"}
    hook = (WF.parents[1] / ".githooks" / "commit-msg").read_text()
    assert 'exec node app/tools/check-commits.mjs --edit "$msg"' in hook
    # (T998 review) the committing worktree's root, not the hook file's (core.hooksPath may be the main checkout's)
    assert "root=$(git rev-parse --show-toplevel)" in hook and "dirname" not in hook
    assert "unset $(git rev-parse --local-env-vars) GIT_QUARANTINE_PATH" in hook
    # git's variables are dropped before the root lookup (a stale GIT_DIR must not pick the checkout)
    assert hook.index("unset $(git rev-parse") < hook.index("root=$(git rev-parse --show-toplevel)")

def test_run_timing_publish_refuses_when_the_release_moved_since_it_bound():
    """(T485 step 3) a run without a `tiles` input re-reads release/manifest.json before step 7 and fails, said, when the
    tiles moved since step 1, so run timing is never published for the old tiles after a release flipped."""
    steps = _load("feeds-runtiming.yml")["jobs"]["runtiming"]["steps"]
    up = [s for s in steps if s.get("name", "").startswith("7/7")][0]
    run = up["run"]
    assert 'if [ -z "$TILES_IN" ]' in run and "release/manifest.json" in run
    assert run.index('"$NOW" != "$TILES"') < run.index("feed.publish")
    assert "exit 1" in run[run.index('"$NOW" != "$TILES"'):run.index("feed.publish")]
    assert "the release moved" in run


def test_the_mutation_jobs_skip_their_setup_when_the_pr_changes_nothing_they_mutate():
    """(T1041 review, 0.9.1) each mutation job asks the script's gate first (right after the checkout, on the runner's
    python3, nothing installed), and every later step waits on its answer, so a docs-only or an app-only PR costs the
    Python job a checkout and a git diff. Mutations: drop an `if:`, move the gate after the setup, or skip on a broken
    gate -> fails."""
    doc = _load("mutation.yml")
    assert list(doc["jobs"]) == ["mutation"]               # (T1493 lane O) one job, two parts: fewer runners per PR
    steps = doc["jobs"]["mutation"]["steps"]
    assert steps[0]["uses"].startswith("actions/checkout@")
    for gate, part in ((steps[1], "py"), (steps[2], "ts")):
        assert gate["id"] == f"gate_{part}" and "uses" not in gate and gate["continue-on-error"] is True
        assert gate["run"] == f'python3 scripts/mutation_report.py {part} --base "$BASE_SHA" --head "$HEAD_SHA" --gate'
    # only a "no" skips: a gate that broke (no output) runs the part as before; each part's steps wait on its own gate
    # (the shared setup on either), and a broken part never stops the other
    for st in steps[3:]:
        assert st["if"] in ("steps.gate_py.outputs.run != 'false'", "steps.gate_ts.outputs.run != 'false'",
                            "steps.gate_py.outputs.run != 'false' || steps.gate_ts.outputs.run != 'false'"), st
        assert st.get("uses") == "./.github/actions/app-setup" or st["continue-on-error"] is True, st
    assert any(st.get("uses") == "./.github/actions/app-setup" for st in steps[3:])


def test_ci_fast_runs_each_named_fast_fail_step_and_only_ci_provable_ones():
    """(T1493 A3, G1/G2) docs-ci's `ci-fast` runs scripts/fast-fail.sh limited to the steps no other CI job runs. Each
    name it lists matches exactly one fast-fail step (a renamed step would silently drop out of CI), none is a
    `data:` step or another machine-state one (G2: they read this Mac), and it runs on every pull request with the
    PR's base. Mutation: rename a step in fast-fail.sh, or add "data: " to the list -> fails."""
    doc = _load("docs-ci.yml")
    pattern = re.compile(doc["env"]["CI_FAST_STEPS"])
    text = (WF.parents[1] / "scripts" / "fast-fail.sh").read_text()
    steps = re.findall(r'^step "([^"]+)"', text, re.M)
    hit = [s for s in steps if pattern.search(s) and not s.startswith("selftest")]
    names = doc["env"]["CI_FAST_STEPS"].strip("^()").split("|")
    assert len(hit) == len(names) == 6, (hit, names)
    machine_state = ("data: ", "heavy.sh shell test", "every curated cut label", "every classified water")
    assert not [s for s in hit if s.startswith(machine_state)], hit
    job = doc["jobs"]["ci-fast"]
    run = [s for s in job["steps"] if s.get("run") == "bash scripts/fast-fail.sh"]
    assert len(run) == 1 and run[0]["env"]["FAST_FAIL_ONLY"] == "${{ env.CI_FAST_STEPS }}"
    # (G3) on the merge group too, its base being the group's
    assert job["if"] == "github.event_name != 'push'"
    assert run[0]["env"]["FAST_FAIL_BASE"] == \
        "${{ github.event.pull_request.base.sha || github.event.merge_group.base_sha }}"
    assert run[0]["env"]["FAST_FAIL_ALL"] == "1"                            # every failure listed, not the first


def test_the_venv_cache_is_one_rule_in_both_setups():
    """(T1493 A3) app-setup and py-setup restore the same `.venv` key and build it with the same line, saving at once
    on a miss (restore + save, never the end-of-job cache: mutation.yml adds its tools to the venv later)."""
    app = yaml.safe_load((ACTIONS / "app-setup" / "action.yml").read_text())["runs"]["steps"]
    py = yaml.safe_load((ACTIONS / "py-setup" / "action.yml").read_text())["runs"]["steps"]

    def rule(steps):
        key = [s["with"]["key"] for s in steps if s.get("uses", "").startswith("actions/cache/restore@")]
        run = [s["run"] for s in steps if "python -m venv .venv" in s.get("run", "")]
        save = [s for s in steps if s.get("uses", "").startswith("actions/cache/save@")]
        assert not [s for s in steps if s.get("uses", "").startswith("actions/cache@")]
        return key, run, len(save)
    assert rule(app) == rule(py) and rule(py)[2] == 1 and "hashFiles('requirements.txt', 'constraints.txt')" in rule(py)[0][0]


def test_the_regen_check_guard_goes_once_the_script_is_on_the_tree():
    """(T1493 A3 review) ci-fast's `[ -f scripts/regen-merge.sh ]` guard only bridges the time before lane C's #739
    lands; once the script is on the tree a guard would pass silently if it were ever removed. Whichever of #739 /
    #743 merges second deletes the guard (this fails on that tree until it does)."""
    steps = _load("docs-ci.yml")["jobs"]["ci-fast"]["steps"]
    regen = [s for s in steps if "regen-merge.sh --check" in s.get("run", "")]
    assert len(regen) == 1
    if (WF.parents[1] / "scripts" / "regen-merge.sh").exists():
        assert "[ -f scripts/regen-merge.sh ]" not in regen[0]["run"], "drop the guard: run it as `bash scripts/regen-merge.sh --check`"


def test_ci_ok_follows_the_four_ci_workflows_and_never_runs_pr_code():
    """(T1493 A3b, spec-ci-ok.md) `ci ok` runs when any of the four CI workflows starts (a re-run at a green commit turns it pending) or finishes, named by their `name:`
    (a renamed workflow would silently drop out and leave `ci ok` pending); only for pull requests and merge groups;
    one evaluation per commit at a time, never cancelling one; it checks out main's two scripts only (a `workflow_run`
    has a write token: never the PR's code) and posts through scripts/ci_ok.py. Mutation: drop a workflow from the
    list, drop `requested`, add `pull_request` to `on`, check out the whole tree, or set cancel-in-progress -> fails."""
    doc = _load("ci-ok.yml")
    on = _on(doc)
    assert list(on) == ["workflow_run"] and on["workflow_run"]["types"] == ["requested", "completed"]
    assert on["workflow_run"]["workflows"] == [_load(f)["name"] for f in CP.WORKFLOWS.values()]
    assert doc["concurrency"] == {"group": "ci-ok-${{ github.event.workflow_run.head_sha }}", "cancel-in-progress": False}
    (job,) = doc["jobs"].values()
    assert job["if"] == ("github.event.workflow_run.event == 'pull_request' || "
                         "github.event.workflow_run.event == 'merge_group'")
    assert job["permissions"] == {"contents": "read", "actions": "read", "statuses": "write"}
    checkout, step = job["steps"]
    assert checkout["with"] == {"sparse-checkout": "scripts/ci_paths.py\nscripts/ci_ok.py", "sparse-checkout-cone-mode": False}
    assert "ref" not in checkout["with"] and step["run"] == "python3 scripts/ci_ok.py"


def _third_party_uses(text: str):
    for n, line in enumerate(text.splitlines(), 1):
        m = re.match(r"\s*(?:-\s+)?uses:\s*(\S+)(.*)", line)
        if m and not m.group(1).startswith("./"):
            yield n, m.group(1), m.group(2)


def _unpinned(text: str) -> list[str]:
    ok = re.compile(r"[\w.-]+/[\w./-]+@[0-9a-f]{40}$")
    return [f"{n}: {ref}" for n, ref, rest in _third_party_uses(text)
            if not ok.match(ref) or not re.match(r"\s*# v\d", rest)]


def test_every_third_party_action_is_pinned_to_a_full_sha_with_its_version_comment():
    """(T1493 J, spec-supply-chain.md) `uses: owner/repo@<40 hex> # vX.Y.Z`; a tag can be moved, a SHA cannot.
    ./.github/actions/* are this repo's own and stay local."""
    bad = [f"{p.name} {b}" for p in [*WF.glob("*.yml"), *ACTIONS.glob("*/action.yml")] for b in _unpinned(p.read_text())]
    assert not bad, bad


def test_the_pin_check_fails_on_a_tag_and_passes_a_sha():
    sha = "a" * 40
    assert _unpinned("- uses: actions/checkout@v5\n")
    assert _unpinned(f"- uses: actions/checkout@{sha}\n")          # no version comment
    assert not _unpinned(f"- uses: actions/checkout@{sha} # v5.1.0\n    uses: ./.github/actions/changes\n")
