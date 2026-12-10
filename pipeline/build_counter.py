"""ONE BUILD NUMBER FOR BOTH STORES, ONLY EVER RISING (T1493 step 8, AGENTS W48; spec tickets/T1493-files/spec-build-counter.md).

    python -m pipeline.build_counter peek  [--floor N]        # the number a claim would hand out; changes nothing
    python -m pipeline.build_counter claim [--floor N]        # hand out the next number (written, then printed)
    python -m pipeline.build_counter check N --platform android|ios [--floor N]   # may a build take N (claimed before)?

The counter is `~/.canifishthis/build-counter`: one integer, the last number handed out. A claim is max(the counter,
app.json's android.versionCode and ios.buildNumber, the last Play and TestFlight uploads (`play-last-version-code`,
`testflight-last-build`, which the build scripts write), `--floor`: what the caller read live, e.g. Play's
`--max-version-code`) + 1, under a lock. One rc build takes ONE number for both stores (`make rc`, pipeline/rc.py).
Refused, never repaired: a counter file that is not one positive integer. A missing one is seeded (said in one line).
"""
from __future__ import annotations

import argparse
import fcntl
import json
import sys
from contextlib import contextmanager
from pathlib import Path

from pipeline.common.curated import REPO_ROOT

APP_JSON = Path(REPO_ROOT) / "app" / "apps" / "mobile" / "app.json"
COUNTER = "build-counter"
#: platform -> the file its build script writes after an upload (deploy/staging/build-apk.sh, build-ios-testflight.sh)
STORE_LAST = {"android": "play-last-version-code", "ios": "testflight-last-build"}


class Refused(Exception):
    """A number that must not be used, or a counter that cannot be read: the build stops, naming why."""


def secrets_dir() -> Path:
    return Path.home() / ".canifishthis"


def _int_file(p: Path, what: str) -> int | None:
    """The one positive integer in `p`, None when `p` does not exist; anything else is refused."""
    if not p.exists():
        return None
    s = p.read_text(encoding="utf-8").strip()
    if not s.isdigit() or int(s) < 1:
        raise Refused(f"{p} ({what}) holds {s!r}, not one positive integer: fix it by hand to the highest number used")
    return int(s)


def sources(secrets: Path, app_json: Path = APP_JSON, floor: int = 0) -> dict[str, int]:
    """Every number a new build must be above, by where it was read (0 when a source has none)."""
    a = json.loads(app_json.read_text(encoding="utf-8"))["expo"]
    out = {"app.json android.versionCode": int(a["android"]["versionCode"]),
           "app.json ios.buildNumber": int(a["ios"]["buildNumber"]), "--floor": floor}
    for plat, name in STORE_LAST.items():
        out[name] = _int_file(secrets / name, f"the last {plat} upload") or 0
    return out


@contextmanager
def _locked(secrets: Path):
    secrets.mkdir(parents=True, exist_ok=True)
    with open(secrets / f"{COUNTER}.lock", "w") as fh:
        fcntl.flock(fh, fcntl.LOCK_EX)
        try:
            yield
        finally:
            fcntl.flock(fh, fcntl.LOCK_UN)


def peek(secrets: Path, app_json: Path = APP_JSON, floor: int = 0) -> tuple[int, str | None]:
    """(the next number, a line saying the counter is new or None). Changes nothing."""
    last = _int_file(secrets / COUNTER, "the build counter")
    src = sources(secrets, app_json, floor)
    note = None if last is not None else (f"build counter: {secrets / COUNTER} is new: seeded above the highest of "
                                          + ", ".join(f"{k} {v}" for k, v in src.items()))
    return max([last or 0, *src.values()]) + 1, note


def claim(secrets: Path, app_json: Path = APP_JSON, floor: int = 0) -> tuple[int, str | None]:
    """Hand out the next number: written to the counter before it is returned, so no two callers get the same one."""
    with _locked(secrets):
        n, note = peek(secrets, app_json, floor)
        tmp = secrets / f"{COUNTER}.tmp"
        tmp.write_text(f"{n}\n", encoding="utf-8")
        tmp.replace(secrets / COUNTER)
    return n, note


def check(n: int, platform: str, secrets: Path, floor: int = 0) -> None:
    """May a `platform` build take `n`, handed out before (by `make rc`)? Refused when it was never claimed or is not
    above that store's last upload or `floor`."""
    last = _int_file(secrets / COUNTER, "the build counter")
    if last is None or n > last:
        raise Refused(f"build number {n} was never claimed (counter {last}): claim one with "
                      "`python -m pipeline.build_counter claim`")
    store = _int_file(secrets / STORE_LAST[platform], f"the last {platform} upload") or 0
    if n <= max(store, floor):
        raise Refused(f"build number {n} is not above {platform}'s last ({STORE_LAST[platform]} {store}, "
                      f"live {floor}): build numbers only go up (W48)")


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(prog="python -m pipeline.build_counter", description=__doc__.split("\n")[0])
    ap.add_argument("verb", choices=["peek", "claim", "check"])
    ap.add_argument("number", nargs="?", type=int, help="check: the number a build was given")
    ap.add_argument("--platform", choices=sorted(STORE_LAST))
    ap.add_argument("--floor", type=int, default=0, help="the highest number the store answered live (0: not asked)")
    a = ap.parse_args(argv)
    sec = secrets_dir()
    try:
        if a.verb == "check":
            if a.number is None or a.platform is None:
                ap.error("check needs a number and --platform")
            check(a.number, a.platform, sec, a.floor)
            print(a.number)
            return 0
        n, note = (claim if a.verb == "claim" else peek)(sec, floor=a.floor)
    except Refused as e:
        print(f"build_counter: refused: {e}", file=sys.stderr)
        return 1
    if note:
        print(note, file=sys.stderr)
    print(n)
    return 0


if __name__ == "__main__":
    sys.exit(main())
