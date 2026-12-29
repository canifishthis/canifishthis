# T1105 — Sources "Technical detail" should show the effective value when an inherited closure yields to a nearer row

Status: IN PROGRESS — the top line is built, app only, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1105 | Sources "Technical detail" should show the effective value when an inherited closure yields to a nearer row | IN PROGRESS | — | a look on a phone; the nearer-row case and the "own row" line below |

Release: next release
Affects: both apps

Source: 0.9.1 chat 2026-11-24 ~23:55, a proposal left unbuilt by T1053 (draft PR #166): with the head-lake walk and
the "own row wins" rule (`read.ladder.ALL_YEAR_INHERITED_CLOSURE_YIELDS`), an inherited all-year "No Fishing" can
give way to the stream's own row or a nearer tributary row. The Sources sheet's Technical detail still lists the
inherited rule as it is bound, with nothing saying it yielded here or which row won. It needs an app change, so it
was left out of T1053 (a data-only release).

## Work
1. The pipeline already knows which rule yielded and to what (the ladder step): carry that in the bundle per part
   (resolved in Python, `cascade-resolved-in-python`; the app computes nothing).
2. Technical detail shows, for a yielded rule: "Does not apply here: <the winning row> is nearer" (words to the
   owner with a picture, light and dark, on Dove Creek above Anderson Lake and on Frosst Creek).
3. Tests: bundle contract for the new field; the sheet renders it; an old bundle without the field shows today's
   text (not an error).

## Acceptance
On a water where a closure yields, Technical detail names the yielded rule, the winning row and why; the owner
picked the words.

Depends: T1053 merged and shipped. Severity: low (the answer is right; the explanation is incomplete). Release:
0.9.2 (app + data). Model: Opus (pipeline contract), Sonnet for the sheet. Size: S–M. Owner: yes (the words).

## Found (hardening lane, 2026-11-26, b468d5356; carried over by T1385; nothing built)
Stopped at investigation: the fix the ticket asks for is a new per-part bundle field, which reaches the app only through
a data build, and its words are the owner's; the lane's brief excludes both.
- "Technical detail" is the fold on a RULE's own sheet (`app/packages/core/src/regs/sheets.ts` `ruleSheet`: the rule key
  and `export.fields` as JSON). A Sources row opens it. It is built from the rule alone (`RuleView`), with no part, day
  or fish, so it cannot say "does not apply here" from what it is given today.
- The yield itself already reaches the app: step 3c (`read/ladder.py` `_step3c_all_year_inherited_closure_yields`)
  records `why[k] = (own_row | nearer_row, winner)`, `trace=True` lists the yielded closure as a loser
  (`_answer`: `state` "displaced", `reason`, `by`), and the bundle's verdict frames carry it in `lost`
  (`answers/encode.py` `VERDICT_LISTS`; app `VerdictWire.lost`). A row's own Sources sheet (`src:rN`, `srcSheet`) shows
  it in the "Overruled" fold as "Beaten by “<the winning row's words>”". Words exist per reason in
  `answers/display/decided.py` `REASON_WORDS` ("Replaced by {by}: its water is nearer this stream.").
- The yield is per FISH, not per part: with `ALL_YEAR_INHERITED_CLOSURE_YIELDS = "retention"` it yields only where the
  winning row has a retention limit that speaks for that fish. A per-part "yielded" fact on the rule sheet must say for
  which fish (or the sheet must be opened from a row, which already has it).
- Two ways, for the planning chat: (A) as the ticket says, a per-part field on the rule's facts (`RuleFacts`, emitted
  to `answers.generated.ts`, rule 40; the export codec, rule 58), proved by Python unit tests and a data build; (B) no
  new field: the rule sheet opened FROM a row's Sources sheet takes that row's `lost` entry (reason + winner) and the
  existing reason words. (B) is app-only and needs no data build; both need the owner's words and pictures on Dove
  Creek and Frosst Creek.

## 2026-12-03 pictures (T1385)
Of the live bundle's all-year closures that yield, only one changes the answer: **Frosst Creek**, where Sweltzer River's
inherited "No Fishing" (p.26) gives way to Frosst Creek's own row "No Fishing Oct 15-Apr 15" (own_row, every fish). The
nearer_row cases (Comox Creek: Puntledge's closure gives way to Cruickshank River) lose to another all-year closure, so
the answer is the same. Dove Creek above Anderson Lake has no yield in this bundle. A `rule:<key>` sheet also opens from
the ladder and flow steps, "Source ›" links, possession, share and multi sheets and the `?sheet=` link, none of which
carries a row, and the yield is per fish: only way A (a bundle field) reaches every way in. Also seen: the yielded
sheet says "This water's own row … Sweltzer River" while it is opened on Frosst Creek; check that line when building.

## Owner

- [x] 2026-12-03 — Which words the yielded rule's sheet shows (pictures of Frosst Creek on Jul 15: today, the ticket's
  words in Technical detail, other words, the row's Overruled fold) → "Top line, plain (Recommended)": at the top of the
  sheet, under its title: "This rule does not apply here. Frosst Creek's own rule replaces it." (2026-12-03)
- [x] 2026-12-03 — When to build it (only a bundle field reaches every way in) → "With next data release (Recommended)":
  the bundle field and the sheet line, shipped with the next data release and app build (2026-12-03)

## Built (2026-12-29), without a new bundle field
- The sheet does not need a row: every way in builds it from the page's inputs (`SheetCtx`), which hold the day's ladder frame of this part.
  That frame already says, per fish, that step 3c took the closure out (`lost`, reason `own_row`). A closure carries that reason for nothing
  else, and the yield is the same every day. So `sheets.ts` `replacedByOwnRow` reads it, and no data build or release size is spent.
- Said only for an inherited closure lost to this water's own row for every fish the frame names. Seen on staging's data: Frosst Creek says it
  first, under the title; Sweltzer River's own page does not.
- Not said where the water's own rule is "No Fishing" all year too (11 waters on staging: Still Creek, Cruickshank River and more): "does not
  apply here" could read as open there. Nor for a nearer river's row (Comox Creek): his words name the water's OWN rule. So today it is said on
  Frosst Creek only, the one water he was shown.

## His to say
- The same sheet still says "This water's own row … Sweltzer River" while it is opened on Frosst Creek. It is the rule's stored line; changing it
  needs his words.
