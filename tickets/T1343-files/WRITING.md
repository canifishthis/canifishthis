# How the app writes (T1343; owner 2026-11-30 and 2026-12-04)

The reader is an angler whose first language may not be English, and whose eyes may be poor. "make wording simple
and more ESL friendly. dont sound smart" (owner 2026-11-30).

## The rules
1. **Answer the angler's question first.** The first sentence says what they can do or know. The reason comes after.
2. **One idea per sentence.** Aim for 12 words or fewer. Split a sentence at "and", "so", "where", "which", ";".
3. **Common words.** Use the word a child learning English knows: "about" not "approximately", "use" not "utilize",
   "past years" not "record", "compared with past years" not "ranked".
4. **No figures of speech or idioms.** A gauge does not "speak for" a river; water does not "stand"; a reading is
   not "carried". Say what happens.
5. **Name the thing.** No "it" or "this" whose meaning the reader must find in another sentence. Say "the flow".
6. **No hedging and no passive; "I" or "the app", never "we".** "The app cannot show the flow", not "an estimate could
   not be produced". "I" is the developer acting (reads reports, replies, places a notice on the map, checks data, runs
   "my server"); "the app" is what the screen can or cannot do (owner 2026-12-04, rule line 30). No "we", "our", "us".
7. **Keep every fact.** The numbers, fish, dates, places and limits stay exactly as they are. A line that states a
   rule (open, closed, a limit, a date, a fish) is not rewritten here: it goes to the owner as a question.
8. **No "Kind: text" labels** in new text ("Server wake-ups: ...").
9. **Leave alone:** the book's and DFO's own words (quoted law), licence and attribution names, and the search and
   loading jokes (owner 2026-12-04: "keep jokes make them better", T1401).

## The example the owner rejected, and why
- Today: "No gauge on this water is close enough in size to speak for it."
- Rejected: "No nearby gauge is about the same size as this water. The app cannot estimate it." ("it" is unclear, and
  the reader learns about gauge sizes before learning that there is no answer.)
- Better: "The app cannot show the flow here. No nearby gauge is on a river this size."

The same family, written the same way:
- "The app cannot show the flow here today. The nearby gauges have no reading to compare with past years."
- "The app cannot show the flow here. The only nearby gauges are below dams. They show dam releases, not rain."
- "The app cannot show the flow here. The nearby gauges do not agree."
- "I have not put this change on the map yet. Read the notice before you fish." (the developer acts: "I")

## Every change
- The words live in `core` (`*_WORDS`); the whole finished string is pinned by a test (AGENTS 33). A reworded string
  updates its whole-string test in the same commit.
- Every rewrite is a proposal: it is listed before and after for the owner to strike (`applied-*.md` here).
