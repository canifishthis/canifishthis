# T1191 — tickets merged in 2026-12-15 (T1599)

## Merged in 2026-12-15 (T1599): T1245 — "Eco Reserve" follow-ups from the #312 round 5 review
From tickets/T1245-eco-reserve-follow-ups-from-312.md (full text in the archive after the next archive pass).
1. Picker tails: the picker's " · plus / without <rule what>" tail (`pipeline/deliver/answers/display/part.py:833-838`, `part_labels`) never goes through `eco_reserve`; `cut_words` cuts before `eco_reserve` runs (`part.py:102`, :118). Apply `eco_reserve` to the final output or before `cut_words`; test both.
2. Case: `eco_reserve` (`part.py:250`) does not keep the case (a lowercased "what" gets "the Eco Reserve" mid-sentence; an upper-case identifier gets "X Eco Reserve"). Decide the rule and test it.
3. App fixtures still say "Ecological Reserve" (`app/packages/core/src/ends.parity.json`, `regs/header.test.ts`, `waterNav*.test.ts`, `waterGroup.fixture.test.ts`, `app/fixtures/golden/states.json`): refresh at the next fixture re-cut. Owner ruling 2026-11-26: "it should be "[name] eco reserve" everywhere" (names only; official name stays on area labels and rules' own sentences).
4. The stop message of `builders.untold_side_parts` (`builders.py:416`, :426) should say what to do: "give the channel a `section_join`, or look at it". Tests for 1, 2, 4 fail without their fix. Size S.
