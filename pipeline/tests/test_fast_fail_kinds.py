"""(T1493 step 6, G2) EVERY FAST-FAIL STEP IS TAGGED CI-provable or machine-state. A machine-state step reads this Mac
(its data, LATEST, the corpus on disk, macOS tools): no CI proof of a tree may ever skip it. This pins the machine-state
list, so a step moves between the two kinds only by a change that says so here."""
from __future__ import annotations

import os
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SCRIPT = ROOT / "scripts" / "fast-fail.sh"
#: the machine-state steps that carry no `data: ` prefix (fast-fail.sh MACHINE_STATE)
MACHINE_NOT_DATA = {
    "heavy.sh shell test (heavy.sh changed)",
    "every curated cut label names a place",
    "every classified water the book prints is in the corpus as printed",
}


def _kinds(tmp_path: Path) -> dict[str, str]:
    log = tmp_path / "gate-log.jsonl"
    got = subprocess.run(["bash", str(SCRIPT)], cwd=ROOT, capture_output=True, text=True, timeout=120,
                         env={**os.environ, "FAST_FAIL_KINDS": "1", "FAST_FAIL_BASE": "HEAD", "GATE_LOG": str(log)})
    assert got.returncode == 3, got.stdout + got.stderr          # never a pass: nothing ran
    assert "no step ran" in got.stderr and "── " not in got.stdout and "   ok (" not in got.stdout
    assert not log.exists(), "listing the kinds ran a gate: it wrote a gate-log line"
    rows = [ln.split("\t", 1) for ln in got.stdout.splitlines() if "\t" in ln]
    assert all(k in ("ci", "machine") for k, _ in rows), rows
    return {name: kind for kind, name in rows}


def test_every_step_has_a_kind_and_none_runs(tmp_path):
    kinds = _kinds(tmp_path)
    steps = re.findall(r'(?m)^step "([^"]+)"', SCRIPT.read_text(encoding="utf-8"))
    assert steps and sorted(kinds) == sorted(steps)


def test_the_machine_state_steps_are_the_data_steps_and_the_named_ones(tmp_path):
    kinds = _kinds(tmp_path)
    machine = {n for n, k in kinds.items() if k == "machine"}
    data = {n for n in kinds if n.startswith("data: ")}
    assert data and data <= machine
    assert machine - data == MACHINE_NOT_DATA
    assert kinds["no conflict markers"] == "ci" and kinds["changed Python compiles"] == "ci"
