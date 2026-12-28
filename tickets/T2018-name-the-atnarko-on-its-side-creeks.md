# T2018 — The Atnarko's boat rule names the river on its side creeks

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2018 | The Atnarko's boat rule names the river on its side creeks | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: bug hunt round 119, r119-mended-1. The part of r42-along-1 (T1882) that was left out.

## Why
Mosher Creek and 11 more side creeks of the Atnarko said "No powered boats — downstream of the Goat Creek confluence". Goat Creek does not flow into
them, so the place made no sense. T1882 left them out because the book's row holds two rivers ("Atnarko/Bella Coola Rivers") and is stored as "Bella
Coola River". The rule's own words do name the river: "No powered boats on Atnarko River, from Goat Creek to the confluence with Talchako River".

## Built
The line says "No powered boats: Atnarko River’s side creeks, downstream of the Goat Creek confluence" (`sideCreek.ts`, `saidRiver`). Where the row's
name can not say the river, it is read from the rule's own words: the river it is "on", if that is the only river of the row that the words name.
Otherwise the words stay as they were.

## Checked
- All 2,047 rule sets of the release on July 18: of 209 different side creek lines, only this one is newly named.
- The curated rows of every region: this is the only rule that takes its river from its words (second review). The review also found that a rule "on A
  River and B River" would have named only A; no such rule reaches a creek today, and it now keeps its words, with a test.
- The web app on staging data: Mosher Creek at 320 and 390 px, Methods, "Boats".
- Not checked: a phone.

## Not changed
The rule itself and its own sheet. No data build is needed.

## Owner
- [x] 2026-12-24 — r42-along-1, is this a bug: yes (no note)
