# T2171 — A reader at a river can say how clear the water is

Status: IN PROGRESS — the store forms and the look on a phone

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2171 | A reader at a river can say how clear the water is | IN PROGRESS | | The store forms; the feeds worker's deploy before the app's release; a look on a phone in the next release candidate |

Release: this release
Affects: both apps

Source: the owner, 2027-01-01: "Also we want to add our clarity model to 1.1 too with option for people to leave observations etc".

## Owner
- [x] 2027-01-02 — A photo: "maybe a way to add photo too? that we compress then send?"; the release: "Hold 1.1.0 for photos".
- [x] 2027-01-02 — The day: "we should make sure use puts date of observation to avoid bad inputs", then "3: today, unless changed".
- [x] 2027-01-02 — The place, and one size: "need to be able to say where too? these still look sugly too sizes changing with photos added etc".
- [x] 2027-01-02 — The look, on the drops with their boxes on the page: "this is good but it should open menu after user selects the clarity". It replaces
  the earlier "3: five steps, then Send".
- [x] 2027-01-02 — Spots: "also we should add this to spots too if someone saves a visit or whatever they could send clarity to us."
- [x] 2027-01-02 — The menu: "1: map in the menu" (against four boxes of which Where opens the map).
- [x] 2027-01-02 — Which river can be tapped on the menu's map: "1: outlined, others grey", as on the Facts page.
- [x] 2027-01-02 — The new words: the question's (`CLARITY_ASK_WORDS`), the camera and photo permissions, the privacy page's. The permissions, the privacy page and the store drafts: "Yes, use them".
- [x] 2027-01-01 — The privacy text, and how long answers are kept: "Yes, keep while the map is in use".
- [x] 2027-01-02 — Settings' text on error reports ended "Nothing else is sent", which reads as if no answer were sent either: "Yes, fix all six". The sentence is taken out.
- [ ] 2027-01-01 — Before the store release: add the clarity answer to the store forms (to decide: whether a river, its stretch and the time also count as location), as `docs/play/data-safety.md` row 11 and `privacy-labels-draft.md` say.

## What changed
- The feeds worker takes an answer at `POST /clarity` and keeps it at `private/clarity/<day>/<id>.json`; `GET /clarity/list` (run token) lists them,
  500 a page, an id stored twice once (`src/clarity.ts`).
- An answer (`core/src/clarityAnswer.ts`) holds the river, the stretch tapped with its data release, the place if it was marked on the map (three decimals, about 100 m; the
  worker refuses a closer one), the time, the day the water was seen, one of five answers, a white card's depth or a meter's reading if typed, a photo if added, and the app version.
  No name, install id or address. The place is where the reader stood only if it is a saved spot pinned there; an × takes it off.
- The photo is drawn anew and made small on the phone (1280 px WebP, at most 300 kB), so it carries no place, time or camera; the worker refuses one that does. It is kept beside its
  answer, is not in the backup, and is read at `GET /clarity/photo/<day>/<id>` (run token). At most 200 a day from everyone. The website offers none.
- The question is a card on a river's or creek's Conditions page, after the next days (`ui-native/src/clarity/ClarityAsk.tsx`): five drops, Gin clear to Blown out. A press opens
  the menu (`ClarityMenu.tsx`): the river's map to tap the place on (this river only), Day (today, or one of the seven before), Photo, See down to, and Send. Neither changes size as it is filled in.
  A lake, a gauge's own page and a build with no report address do not ask.
- A saved visit of the last seven days to a river has "Tell us" under its clarity (`ClarityTell.tsx`): the same menu with the visit's day and the spot's place. Notes, stars and the
  visit's photos never go.
- An outbox of its own (`data/src/report/outbox.ts`): an answer made with no signal waits on the device and goes with the problem reports' retry. One with a photo goes after the
  rest and has two minutes to arrive; at most ten photos wait, past that the oldest answer goes without its photo.
- The privacy page says what an answer holds, and how long it is kept.

- The nightly backup copies the answers last, each again about once a week, and never monthly: they can not crowd out the reports or the state (`src/backup.ts`).

## Limits
- A visit told once is offered again after the app restarts, so it can be sent twice.
- An answer sent again two days or more after it first came is stored twice; the list shows it once.
- The stretch is known only when the river was tapped on the map, or the place was marked in the menu. Opened by its name or at a gauge, the river goes alone. A shared link to a point counts as a tap there.
- An answer that the worker refuses for good after it waited on the device is only in the log: no screen says so. An update's restart waits for a filled-in answer.
- An app with the day, the place or a photo and a worker without them: the worker refuses the answer for good, so the worker is deployed first.

## Test
`core/src/clarityAnswer.test.ts`, `workers/feeds/test/clarity.test.ts`, `workers/feeds/test/backup.incremental.test.ts`.
Release pass, on a phone: answer in airplane mode, close the app, open it with signal, and see the answer in `GET /clarity/list`.
