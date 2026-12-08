"""(T1226) A deliver step's refusal reads AFTER the output that came before it in the build's log: stdout is flushed
before the SystemExit leaves (a file's stdout is block-buffered; stderr is not, so the words landed above it)."""
import subprocess
import sys

CODE = ("import pipeline.deliver.__main__ as D\n"
        "def main(): print('step output'); raise SystemExit('access: refused')\n"
        "D.main = main\n"
        "raise SystemExit(D.entry())\n")


def test_a_refusal_comes_after_the_stdout_before_it(tmp_path):
    log = tmp_path / "deliver.log"
    with open(log, "w") as fh:
        rc = subprocess.run([sys.executable, "-c", CODE], stdout=fh, stderr=subprocess.STDOUT).returncode
    assert rc == 1
    assert log.read_text().splitlines() == ["step output", "access: refused"]
