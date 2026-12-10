# T1410 — Faster atlas and deliver: deliver keyed per output, the slow atlas steps on more cores
Status: DROPPED — folded into T1493 step 13 (owner 2026-12-09: "fold it in"; "ci/cd first then the data build right after then 0.12.1"); its open work is in tickets/T1493-files/audit2.md.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1410 | Faster atlas and deliver: deliver keyed per output, the slow atlas steps on more cores | DROPPED | — | folded into T1493 step 13 (T1493-files/audit2.md) |

Source: owner 2026-12-04: "the atlas build and stuff was super slow before too"; answer "File both, do easy now"
(the easy wins are T1409; this one needs a design look first because it can change output).

What the 2026-12-04 logs show (two full builds, `python -m pipeline build --atlas --promote --hold-latest`):
- Full build 91-108 min wall: atlas 43-47, tiles 23-35, deliver 22 (reach 13-16 beside tiles).
- Atlas steps: curated splits ~475 s, T1242 creek-less braid loops ~400-420 s (added 2026-11-27, 9b584b875),
  blk-chains + graph + geometry ~310 s, load fids + lakes 210-295 s, length cap splits ~280 s, coast cuts 175-195 s,
  item pins 170-190 s. Nearly all one Python process, 1-9 GB of a 48 GB limit, 18 cores.
- On a loaded day (other lanes running) the same steps take 40-70 % longer.
- `release --dry-run --build` re-ran deliver for 35 min on "inputs changed: code" while every other stage was current:
  deliver keys on all its ~270 code files.

## Work
1. Design look, read only: (a) which deliver sub-steps take the time and which code each really reads, so each output
   keys on its own inputs; (b) whether curated splits, the braid loops and length caps are independent per region or
   per watershed group, so a process pool could run them; (c) whether load fids / blk-chains could reuse their
   pickles keyed on input hashes. One short page `T1410-files/design.md`: each idea, minutes it saves, the parity risk.
2. Owner picks which to build.
3. Build each picked one beside the live atlas (AGENTS 17) and prove it with `build_parity.py`: byte-identical output.

## Acceptance
Every change is proved byte-identical by build parity on a full build; before/after stage times in Done.
Size: M-L. Owner: the pick after step 1.
