# T2036 — A visit's weather: only rain is rain, and the box and the table agree

Status: IN PROGRESS — built on fix/T2036-visit-weather

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2036 | A visit's weather: only rain is rain, and the box and the table agree | IN PROGRESS | — | the merge |

Release: this release
Affects: both apps

Source: bug hunt round 111, cards isbug-r111-weather-2, -3 and -5 of the All findings page. Live in 1.0.0. Related: T819, T1317, T2033.

## What was wrong
- A day of snow at -5 °C was "28.8 mm of rain". The app asked the weather service for all precipitation, which is rain and melted snow together.
  The coming days' score counts "Rain in the 3 days before" for much, and snow does not lift a river that day.
- A visit at 8:45 said 26° in the box and 28° in the table: the box took the hour it fell in (8:00), the table the nearest hour (9:00).
- "100% cloud" was cut to "100% clo…" on a narrow phone.

## Owner
- [x] 2026-12-26 — yes, no note, to "Only rain counts as rain." (isbug-r111-weather-2)
- [x] 2026-12-26 — yes, no note, to "The box and the table say the same" (isbug-r111-weather-3)
- [x] 2026-12-26 — yes, no note, to "The words are whole on a narrow phone." (isbug-r111-weather-5)

## What it does now
- `app/packages/data/src/spots/weather.ts` asks for rain alone. The archive's `rain` holds its showers; the forecast sends `rain` and `showers`
  apart, so both are asked and added (the service's own documentation, read 2026-12-26). No rain sent: not known, never 0.
- The sky picture and word still show snow.
- The box's air and wind are the table's own hour, as its pressure and cloud already were. This also mends visits saved before. The
  comparison with the coming days uses the same hour and the same wind.
- The words in the four small boxes were mended by T2033 (two lines); checked here at 360 and 320 wide: "100% cloud" is whole.

## Not covered
- A visit saved before keeps the rain figure it was saved with, snow in it too. A kept record is never asked again. So a
  snowy visit saved before is compared with coming days that count rain alone, until it is out of use.

## Acceptance
- "(T2036)" in `weather.test.ts` and `visitSummary.test.ts`; `likeVisit.test.ts` holds the whole address asked.
- Tried in Chrome with a stand-in for the weather service: a snow day says 0 mm and shows snow. The real service had used up its daily limit for
  this machine's address, so its live answer was not seen; look at one visit on a phone.
