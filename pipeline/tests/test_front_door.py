"""(T1493 step 5) scripts/front-door.sh, the Makefile's lane verbs, in throwaway repos with a fake `gh`: a fresh or
unmerged lane is never cleaned, a merged clean one is, a merged dirty one is kept, the worktree cap refuses, and
`why-red` prints the failing job, its lines and the local command from canned `gh` answers."""
from __future__ import annotations

import os
import subprocess
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[2] / "scripts" / "front-door.sh"


def _git(cwd: Path, *a: str) -> str:
    env = {k: v for k, v in os.environ.items() if not k.startswith("GIT_")}
    return subprocess.run(["git", "-C", str(cwd), "-c", "user.email=t@t", "-c", "user.name=t", *a],
                          capture_output=True, text=True, check=True, env=env).stdout.strip()


def _repo(tmp: Path) -> Path:
    """origin (bare) + main checkout with scripts/front-door.sh copied in."""
    origin = tmp / "origin.git"
    subprocess.run(["git", "init", "-q", "--bare", "-b", "main", str(origin)], check=True)
    main = tmp / "main"
    subprocess.run(["git", "clone", "-q", str(origin), str(main)], check=True, capture_output=True)
    (main / "scripts").mkdir()
    (main / "scripts" / "front-door.sh").write_text(SCRIPT.read_text())
    _git(main, "add", "-A")
    _git(main, "commit", "-qm", "init")
    _git(main, "push", "-q", "origin", "HEAD:main")
    _git(main, "fetch", "-q")
    return main


def _fake_gh(tmp: Path, merged: dict | None = None, fail_log: str = "") -> dict:
    """A `gh` that answers the calls front-door makes with canned text."""
    bin_ = tmp / "bin"
    bin_.mkdir(exist_ok=True)
    gh = bin_ / "gh"
    merged_cases = "".join(f'  "pr list --state merged --head {b} "*) echo {sha} ;;\n' for b, sha in (merged or {}).items())
    gh.write_text(f"""#!/bin/sh
case "$*" in
{merged_cases}
  "pr checks"*) printf 'app-ci\\tFAILURE\\thttps://github.com/o/r/actions/runs/777/job/1\\tapp-ci\\n' ;;
  "pr view"*) echo 3fb32f6 ;;
  "run view 777 --json"*) echo '  job vitest: step "Run tests" failed' ;;
  "run view 777 --log-failed"*) printf '%s\\n' '{fail_log}' ;;
  *) ;;
esac
""")
    gh.chmod(0o755)
    _fake_procs(tmp)
    # the caller's DRY (make rc DRY=1 exports it to every child) and GIT_* would change what front-door does here
    env = {k: v for k, v in os.environ.items() if k != "DRY" and not k.startswith("GIT_")}
    return {**env, "PATH": f"{bin_}:{os.environ['PATH']}", "TMPDIR": str(tmp / "t")}


def _fake_procs(tmp: Path, *rows: tuple[int, int, str, Path]) -> None:
    """`ps` and `lsof` that know only these (pid, parent pid, command, folder), never this machine's own processes. `lsof`
    always names one process more (the script itself, in the real one): an empty answer means it cannot tell."""
    ps = "".join(f"{pid} {ppid} {os.getuid()} {cmd}\n" for pid, ppid, cmd, _d in rows)
    lsof = "p1\nfcwd\nn/\n" + "".join(f"p{pid}\nfcwd\nn{d}\n" for pid, _pp, _c, d in rows)
    for name, said in (("ps", ps), ("lsof", lsof)):
        (tmp / "bin" / f"{name}.txt").write_text(said)
        (tmp / "bin" / name).write_text(f'#!/bin/sh\ncat "{tmp}/bin/{name}.txt"\n')
        (tmp / "bin" / name).chmod(0o755)


def _run(main: Path, env: dict, *args: str) -> subprocess.CompletedProcess:
    (Path(env["TMPDIR"])).mkdir(exist_ok=True)
    return subprocess.run(["bash", str(main / "scripts" / "front-door.sh"), *args], cwd=main, capture_output=True,
                          text=True, env=env, timeout=60)


def test_clean_keeps_what_is_not_proved_merged_and_removes_what_is(tmp_path):
    main = _repo(tmp_path)
    fresh, merged, dirty = (tmp_path / n for n in ("wt-fresh", "wt-merged", "wt-dirty"))
    for d, b in ((fresh, "chore/fresh"), (merged, "chore/merged"), (dirty, "chore/dirty")):
        _git(main, "worktree", "add", "-q", "-b", b, str(d), "origin/main")
    tips = {b: _git(main, "rev-parse", b) for b in ("chore/merged", "chore/dirty")}   # the same sha as fresh's: only the PR tells them apart
    (dirty / "work.txt").write_text("uncommitted")
    env = _fake_gh(tmp_path, merged=tips)
    out = _run(main, env, "clean")
    assert out.returncode == 0, out.stderr
    assert not merged.exists() and "removed" in out.stdout and "chore/merged" in out.stdout
    assert fresh.exists() and "chore/fresh: not merged" in out.stdout    # a fresh lane is an ancestor of main: still kept
    assert dirty.exists() and "uncommitted or untracked work" in out.stdout
    assert out.stdout.rstrip().splitlines()[-1] == "next: make doctor"


def test_clean_stops_only_vitest_workers_whose_parent_died(tmp_path):
    main = _repo(tmp_path)
    env = _fake_gh(tmp_path)
    procs = [subprocess.Popen(["sleep", "300"]) for _ in range(6)]
    gone, inside, live, other, elsewhere, stubborn = procs
    stubborn.kill(); stubborn.wait()
    stubborn = procs[5] = subprocess.Popen(["sh", "-c", "trap '' TERM; while :; do sleep 0.1; done"])
    try:
        (tmp_path / "another-project").mkdir()
        _fake_procs(tmp_path,
                    (gone.pid, 1, "node (vitest 1)", tmp_path / "wt-removed" / "app"),
                    (inside.pid, 1, "node (vitest 12)", main / "scripts"),
                    (stubborn.pid, 1, "node (vitest 2)", main),
                    (live.pid, 4242, "node (vitest 1)", main),                 # a running suite's worker
                    (other.pid, 1, "node server.mjs", main),                   # orphaned, but not a test worker
                    (elsewhere.pid, 1, "node (vitest 1)", tmp_path / "another-project"))
        assert "leftover test workers: 3" in _run(main, env, "doctor").stdout
        dry = _run(main, env | {"DRY": "1"}, "clean")
        assert dry.stdout.count("would stop leftover test worker") == 3 and all(p.poll() is None for p in procs)
        out = _run(main, env, "clean")
        assert out.returncode == 0, out.stderr
        assert "clean: 3 leftover test worker(s) stopped" in out.stdout
        assert f"stopped leftover test worker {gone.pid} ({tmp_path / 'wt-removed' / 'app'} (gone))" in out.stdout
        for p in (gone, inside, stubborn):
            assert p.wait(timeout=5) < 0
        assert all(p.poll() is None for p in (live, other, elsewhere))
    finally:
        for p in procs:
            p.kill()
            p.wait()


def test_clean_keeps_a_merged_worktree_a_process_runs_in_and_all_of_them_when_it_cannot_tell(tmp_path):
    main = _repo(tmp_path)
    busy, near = tmp_path / "wt-a", tmp_path / "wt-a2"      # one name starts with the other
    for d, b in ((busy, "chore/a"), (near, "chore/a2")):
        _git(main, "worktree", "add", "-q", "-b", b, str(d), "origin/main")
    env = _fake_gh(tmp_path, merged={b: _git(main, "rev-parse", b) for b in ("chore/a", "chore/a2")})
    (tmp_path / "bin" / "lsof.txt").write_text("")
    out = _run(main, env, "clean")
    assert busy.exists() and near.exists() and "WARNING: lsof does not say" in out.stdout
    _fake_procs(tmp_path, (999999, 4242, "node (vitest)", busy.resolve() / "app"))
    out = _run(main, env, "clean")
    assert busy.exists() and "a process runs in it: pid 999999)" in out.stdout
    assert not near.exists()


def test_lane_refuses_at_the_worktree_cap_and_bad_arguments(tmp_path):
    main = _repo(tmp_path)
    env = _fake_gh(tmp_path) | {"WORKTREE_CAP": "0"}
    out = _run(main, env, "lane", "x", "T1500")
    assert out.returncode == 1 and "cap 0" in out.stderr and "make clean" in out.stderr
    assert _run(main, env, "lane", "x", "1500").returncode == 2
    assert _run(main, env, "lane", "", "T1500").returncode == 2
    assert _run(main, env, "no-such-verb").returncode == 2


def test_why_red_names_the_job_the_lines_and_the_local_command(tmp_path):
    main = _repo(tmp_path)
    env = _fake_gh(tmp_path, fail_log="job\\tstep\\tFAIL src/a.test.ts > it works\\nAssertionError: expected 1 to be 2")
    out = _run(main, env, "why-red", "735")
    assert out.returncode == 0, out.stderr
    assert "why-red #735: 1 failing check(s); head 3fb32f6" in out.stdout
    assert 'job vitest: step "Run tests" failed' in out.stdout
    assert "AssertionError: expected 1 to be 2" in out.stdout
    assert 'run locally: make test-app ARGS=' in out.stdout
    assert out.stdout.rstrip().splitlines()[-1].startswith("next: fix, git commit, git push, then make pr")
    assert _run(main, env, "why-red", "abc").returncode == 2


def test_doctor_prints_each_line_and_the_next_command(tmp_path):
    out = _run(_repo(tmp_path), _fake_gh(tmp_path), "doctor")
    assert out.returncode == 0, out.stderr
    for head in ("disk:", "$TMPDIR:", "worktrees: 0 (cap 20)"):
        assert head in out.stdout
    assert out.stdout.rstrip().splitlines()[-1].startswith("next: ")


def test_pr_opens_a_new_one_when_the_branchs_old_one_is_merged_or_closed(tmp_path):
    """(T1715) `gh pr view` names the branch's last pull request when none is open: `make pr` said it exists, pushed, and
    stopped at "PR #5 is MERGED, not OPEN", the same way each time."""
    main = _repo(tmp_path)
    env = _fake_gh(tmp_path)
    (main / "scripts" / "before_pr.sh").write_text("exit 0\n")
    _git(main, "checkout", "-q", "-b", "feat/x")
    _git(main, "add", "-A")
    _git(main, "commit", "-qm", "fix(T1): x")
    log = tmp_path / "gh.log"
    for state, creates, base in (("OPEN", False, "main"), ("MERGED", True, "main"), ("CLOSED", True, "release/1.1"),
                                 ("", True, "main")):       # the old one's base is kept
        view = f'echo "5 {base} {state}"' if state else "exit 1"
        (tmp_path / "bin" / "gh").write_text(f'#!/bin/sh\necho "$*" >> "{log}"\ncase "$*" in "pr view"*) {view} ;; esac\n')
        log.write_text("")
        r = _run(main, env, "pr")
        assert r.returncode == 0, r.stderr
        assert (f"pr create --base {base} --head feat/x" in log.read_text()) is creates, state
        assert ("pr: PR #5 exists (base main)" in r.stdout) is (state == "OPEN")
        assert (f"pr: PR #5 is {state} already: a new one is opened" in r.stdout) is (state in ("MERGED", "CLOSED"))
