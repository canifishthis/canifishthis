# T1565 — Paused map card is cut off on a water's Facts tab (phone)

Status: IN PROGRESS — fix and test done; phone proof on n1_pixel_b NOT yet shot: five runs failed, the emulator is shared with the T1563 lane and the Mac was at load 13-22

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1565 | Paused map card is cut off on a water's Facts tab (phone) | IN PROGRESS | fix/T1565-paused-card-clipped | phone proof (Facts, light and dark, text 1 and 1.3), step back to 0 |

Source: found in T1386 phone proof 2026-12-13 (`tickets/T1386-files/paused-facts-{light,dark}.png`, PR #893).

## What is wrong
With the phone map paused (T1386 step 2 or 3), a water's Facts tab showed the paused card cut off: the title and the first line
of the reason, the rest hidden under the Facts content. The Map tab and the water's Map view showed the whole card.

## Cause
Not `MiniMap`: it already draws the compact card (title only, T1537). On a phone the Facts tab's map is a WINDOW onto the kept
browse map (T1506, `shell/useFactsWindowSlot.ts`): the card draws no map of its own, so the browse map's FULL card (three lines,
centred in the whole screen) was the one cut by the Facts content over it.

## Fix
`useFactsWindowSlot` asks for no window while the map is held (`useHeldStep`). The card then draws its own small map (`MiniMap`),
whose paused card is the existing compact one: pause icon and the title line, nothing cut. No new look and no new words (the
owner's card and its three lines, T1386 `## Owner`, are unchanged).

## Proof
- Test `app/packages/ui-native/src/shell/useFactsWindowSlot.held.test.tsx` (W46): held (step 3, step 2 with no map) = no window;
  not held = window. Mutation-proved: dropping the held guard fails it.
- `rtk proxy pnpm -C app check`: see the PR.
- Phone pictures on `n1_pixel_b` (scenario `paused-map`, staging step 3, Facts light/dark at text 1 and 1.3, then back to 0): NOT shot yet. Staging step was left at 0 and read back as 0 after every run. Next: one clean run when `n1_pixel_b` is free: `TESTBED_AVD=n1_pixel_b TESTBED_PORT=5584 scripts/heavy.sh testbed 30 -- bash app/tools/testbed/session.sh --build -- node app/tools/testbed/run.mjs install paused-map`.
