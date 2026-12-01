"""python -m pipeline.tools.emit [--check]: every generator in one run (see `__init__`). Exit 1 if any is stale."""
from __future__ import annotations

import sys

from pipeline.deliver.answers import model as answers_model
from pipeline.tools.emit import calendar, closure_oracle, depth_fine, dfo_vectors, feed_formats, gauge_policy, \
    gear_words, notice, pack, sources, trout_vectors, water_facts, access_vectors

GENERATORS = (("gauge policy", gauge_policy), ("calendar", calendar), ("pack", pack),
              ("answers model", answers_model), ("feed formats", feed_formats), ("DFO parity vectors", dfo_vectors),
              ("DFO closed-area oracle", closure_oracle), ("trout table vectors", trout_vectors),
              ("gear words", gear_words), ("water facts", water_facts), ("notices", notice),
              ("app sources", sources), ("depth fine steps", depth_fine), ("access tags vectors", access_vectors))


def main(argv=None) -> int:
    argv = list(sys.argv[1:] if argv is None else argv)
    if argv not in ([], ["--check"]):
        print("usage: python -m pipeline.tools.emit [--check]", file=sys.stderr)
        return 2
    failed = [name for name, mod in GENERATORS if mod.main(list(argv))]
    if failed:
        print(f"pipeline.tools.emit: stale — {', '.join(failed)}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
