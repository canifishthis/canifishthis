# T2165 — River conditions can get better by feed alone, after 1.1.0 is out

Status: IN PROGRESS — the pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2165 | River conditions can get better by feed alone, after 1.1.0 is out | IN PROGRESS | | The merge of its pull request; a look on a phone in the next release candidate that nothing changed |

Release: this release
Affects: both apps

Source: the owner, 2026-12-31: "We could make 1.1.0 capable of handling new data so we could update conditions quality with only feed changes".

## Owner
- [x] 2026-12-31 — Add a hidden "river conditions" file to 1.1.0, so feeds can improve it later? The card was answered "No, after 1.1.0"; after an explanation, seconds later, he typed "Okay then yes add it."
- [ ] 2026-12-31 — Before any file is published: his yes to what it shows, with its words and credits. Nothing may show from it until then.

## What changed
The gauge feed's `index.json` may name a file, `rivers`. For a stretch of river it says which gauges answer its Flow and with what shares, up to which forecast day, how far off that is, what
it rests on, and which computer model's places count beside the gauges. It takes the place of the release's nearby gauges (T2143) for the stretches it names.

- **No file, no change.** Nothing writes one. The app then asks for nothing more and reads the release's own lists.
- Used from the next start, never in the middle of a session: the map and the sheet read one answer. The first visit to the website reads none.
- Bound to the release's section handles. One for another cut is not fetched. A broken one is reported and never kept.
- A model never answers alone: it counts only beside a gauge that reports, and only with its credit.
- An empty list says nothing for a stretch, so a bad estimate can also be taken away.
- Flow only. Level still comes from the stretch's own gauges.

Still needs an app update: more than 10 forecast days, a new look, a row on the Data sources page.

## Test
`packages/core/src/riverLists.test.ts`, `packages/data/src/feed/rivers.test.ts`. Release pass, on a phone: Conditions, Flow, today and two days ahead, on a river with its own gauge and a creek
without one: the same as the release candidate before.
