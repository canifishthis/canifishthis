# T1794 — Every link, alert, notice and gauge tap opens the same way

Status: IN PROGRESS — built, in its pull request; goes into 1.1.0

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1794 | Every link, alert, notice and gauge tap opens the same way | IN PROGRESS | — | second review, then its pull request merged |

Release: this release
Affects: both apps

Source: the app structure review of 2026-12-22 (https://claude.ai/artifact/GmE3PFqZu7mnZrBbmcqVat), fix 2 of 6.

## Owner

- [x] 2026-12-22 — Dawson, on the six fixes: "Do all 1-6 and for the gauge program retire it now"
- [x] 2026-12-24 — Dawson, told that fixes 1, 2 and 5 are a risk before the release and that the cutoff may move: "Yes we should add it"
  (they go into 1.1.0)

## Work

1. One description of "what to open", with the place on the river in it.
2. Web links, phone links, alerts, the bell and gauge dots all make that description, and one reader acts on it.
3. One list of test links runs through both the web and the phone.

## Built (2026-12-24)

- [x] 1. `app/packages/ui/src/openAsk.ts`: `OpenAsk`, what to open. A water's ask holds its part, place, gauge, and the parts a notice covers.
- [x] 2. Links, the note a restart leaves, alerts, the bell's notices and a gauge's dot only MAKE an ask (`askOf…`). `openAsked` acts on it; the
  Shell's hands for it are `useOpenAsk.ts`. Where a water's ask lands is one rule for the web and the phone: `place.ts` `landWater`.
- [x] 3. `app/tools/one-open.test.ts`: one list of 41 links, opened as the web and as the phone, on the mini release, compared whole; and the
  alerts, notices and dots against the link that says the same. Its `DIFFERENT` table holds what is meant to differ (one: "you are here").

## Found and fixed on the way (phone only)

1. A link with a place AND a gauge was refused or lost its place. The app writes that address itself, so sharing it to a phone opened nothing.
2. An old link to a lake the book splits opened the lake with no rules on the phone. It opens the list of halves, as on the web (T1703).
3. A link to an unnamed stream on a tab of its page (`tab=gear`) opened on the first tab. It opens on the tab named, as on the web.

What else an angler can see change: a notice opened from the bell frames the map on its water when the water is closed, as a link does; and a
notice or link asks about an unsaved spot first (alerts and links did already, the bell did not).

## Not verified

- No Mac or phone run. Links, alerts and the bell go through real Shell tests in jsdom, not through Android or iOS.
