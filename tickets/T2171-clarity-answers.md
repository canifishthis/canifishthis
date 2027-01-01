# T2171 — A reader at a river can say how clear the water is

Status: IN PROGRESS — the look of the question in the app

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2171 | A reader at a river can say how clear the water is | IN PROGRESS | | The question in the app, in the look picked for the whole Conditions tab; the privacy page with it; the store forms; the feeds worker's deploy before the app's release; a look on a phone in the next release candidate |

Release: this release
Affects: both apps

Source: the owner, 2027-01-01: "Also we want to add our clarity model to 1.1 too with option for people to leave observations etc".

## Owner
- [ ] 2027-01-01 — The look of the question: picked as "A: question open on the page" on a card, then "the clarity questions seemed a little janky". It waits
  for the new look of the Conditions tab and card.
- [x] 2027-01-01 — The privacy text, and how long answers are kept: "Yes, keep while the map is in use".
- [ ] 2027-01-01 — Before the store release: add the clarity answer to the store forms, as `docs/play/data-safety.md` row 11 and `privacy-labels-draft.md` say.

## What changed
- The feeds worker takes an answer at `POST /clarity` and keeps it at `private/clarity/<day>/<id>.json`; `GET /clarity/list` (run token) lists them,
  500 a page, an id stored twice once (`src/clarity.ts`). No app sends one yet.
- An answer (`core/src/clarityAnswer.ts`) holds the river, the stretch tapped with its data release, the time, one of five answers, a white card's depth or a
  meter's reading if typed, and the app version. No name, install id, address or coordinates. No photos: the privacy page says that they never leave the phone.
- To come with the app's part: an outbox of its own, so an answer made with no signal waits on the device; the privacy page's new part.

- The nightly backup copies the answers last, each again about once a week, and never monthly: they can not crowd out the reports or the state (`src/backup.ts`).

## Limits
- An answer sent again two days or more after it first came is stored twice; the list shows it once.
- The stretch is known only when the river was tapped on the map. Opened by its name, the river goes alone.
- An app newer than the worker gets a 404 and keeps the answer, so the worker is deployed first.

## Test
`core/src/clarityAnswer.test.ts`, `workers/feeds/test/clarity.test.ts`, `workers/feeds/test/backup.incremental.test.ts`.
Release pass, on a phone: answer in airplane mode, close the app, open it with signal, and see the answer in `GET /clarity/list`.
