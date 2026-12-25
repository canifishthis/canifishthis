# T2006 — VoiceOver reaches the river chart and the Runs slider, and hears what Change shows

Status: IN PROGRESS — on `fix/T2005-lost-files-ask-again`

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2006 | VoiceOver reaches the river chart and the Runs slider, and hears what Change shows | IN PROGRESS | — | merge; somebody listens on an iPhone |

Release: this release
Affects: both apps

Source: bug hunt r84-said-1, r83-heard-3, r85-ruled-3.

## Owner

- [x] 2026-12-25 — isbug-r84-said-1, on the findings page: "The bar, the slider and the chart become parts that the phone can reach. Nothing on the screen
  changes." → **"Yes, fix it"**
- [x] 2026-12-25 — isbug-r83-heard-3: "It says: “Change: how much the flow is expected to rise or fall in the next 10 days”. Nothing on the screen changes."
  → **"Yes, fix it"**
- [x] 2026-12-25 — isbug-r85-ruled-3: "Runs: when fish come in from the sea", also for the dot on the slider → **"Yes, fix it"**, note: "Also the
  selector between runs / depth and similar on other pages I think we could stulised better " (the look of the selector: T2007)

## What changed
- `INFO_PICKER` and the slider's peak dot: Runs says "when fish come in from the sea", as the key does since T1861.
- The chart's date handle, the chart's picture and the Runs slider are marked `accessible`: VoiceOver stops at nothing else that is drawn.
- `tools/ios-slider-reach.test.ts` reads the source: a slider drawn as a `View` without the mark fails.
- `CONDITIONS_PICKER`: the words of Change, as he agreed them.

## Checked
The rule fails without the marks. **Not heard on an iPhone**: the cloud has none, so the fix stands on React Native's own code until the Mac line is done.

## Test on the Mac
Line 43 of `T1600-files/cloud-mac-checks.md` (an iPhone with VoiceOver).
