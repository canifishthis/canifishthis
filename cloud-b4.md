# cloud-b4 restart page (T1125 one-bank closures), 2026-12-17

Second thread (CanIFishThis environment). Branch `claude/project-thread-06hzcj`, PR #1059, OPEN and UNARMED (W69: needs one
independent review; the Mac or the owner arms it).

- Item 3: done (fc07f2944, from the first thread).
- Item 1: read on staging. The Nakina bank place is placed (`bk`) but dormant (`d: 1`). Drawn anyway, it would paint
  closed (wrong). 3d9ff2d5e pins today's behaviour (nothing shown; the feed brings it back). The owner was asked A (as
  is, recommended) or B (card line "No DFO rules for this bank today"). B's prototype patch is not committed. If he picks
  B: build it in core `undrawnChains` / `releaseOnly` / the feed's `unmapped` filter + words in SALMON_WORDS, and never
  paint the half.
- Left for the Mac: item 4 (device walk), item 6 (only when the bundle log prints `polygon_reach`).
- T1614: this session started with .venv and node_modules ready. before_push.py --no-tier passed. pnpm -C app check was not run.
