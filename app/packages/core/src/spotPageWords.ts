/**
 * (T1317, owner 2026-11-30: "A: spot + visit pages") THE WORDS OF THE SPOT PAGE AND A VISIT'S PAGE, and the sentences they
 * compose. The spot page holds what does not change (name, folder, Rules / Map / Parking / Share, the next days, About, the visit
 * cards newest first); a visit's page holds that day (stars, clarity, the summary, notes, photos, the one table, the two
 * folds last). The older words of the spot screen stay in `spotWords.ts`; only what these two pages add is here.
 */
import { bcFields, pad2, spotDay, spotIsoDay } from "./day";
import { monthAbbr } from "./flow";
import { SPOT_WORDS } from "./spotWords";
import { CLARITY, RATING } from "./spotVisits";
import { PART_WORDS } from "./answers";
import { dotted } from "./format";

export const SPOT_PAGE_WORDS = {
  /** the header's ⋯ button, said aloud */
  more: "More about this spot",
  moreVisit: "More about this visit",
  /** (T2098, owner 2026-12-28 "B: Rules + today") under the name: what the rules say of the spot's water today (`spotTodayAt`) */
  today: { open: "Open today", noon: PART_WORDS.noon, closed: "Closed today" },
  /** the buttons under the name; Rules opens the water's rules, Parking is there when a parking place is saved */
  rules: "Rules",
  rulesLabel: (water: string | null): string => (water ? `Rules, ${water}` : "Rules"),
  map: "Map", parking: "Parking", share: "Share",
  mapLabel: SPOT_WORDS.showOnMap,
  parkingLabel: "Directions to the parking, in your maps app",
  shareLabel: "Share this spot",
  /** under the buttons: what a press said (the share's own `SHARE_WORDS` lines) */
  /** the section over the coming days */
  nextDays: "The next few days",
  /** beside it: what the tiles' colours mean */
  /** (T1572) Share on a spot sends a link that holds the spot's place, name, note and day (`spotLink.ts`); its photos and visits stay on the phone */
  /** the Share button pressed where the app has no way to share (no share port): said, never silent */
  shareUnavailable: "Sharing is not available here.",
  nextDaysKey: "Colours show how similar each day is to your best visits",
  /** the sentence under the tiles when no day can be compared */
  nextDaysNone: "No day ahead can be compared with your visits yet.",
  /** the sentence over the tiles: "Thu looks most like your best days here: Flow 20% lower." (`lead`: the day's biggest difference, core `likeBiggest`) */
  bestLine: (day: string, predicted: boolean, lead: string | null): string =>
    `${day} looks most like ${predicted ? "your best days here" : "your visit"}${lead ? `: ${lead.replace(/[.]$/, "")}` : ""}.`,
  about: "About this spot",
  aboutNone: "Nothing written about this spot yet.",
  /** "Visits · 3" */
  visits: (n: number): string => `Visits · ${n}`,
  /** (T1317 E) under "Visits · 0": a spot saved with no visit, or whose last visit was removed */
  visitsNone: "No visit is saved for this spot yet.",
  addVisit: "Add a visit",
  addVisitLabel: "Add a visit to this spot",
  /** (T2098) over the cards, right after a visit was added */
  visitSaved: "Visit saved",
  /** "Vedder River · Steelhead · 3 visits": the water, its folder when it is in one, the number of visits */
  subtitle: (water: string | null, folder: string | null, visits: number): string =>
    [water, folder, visits === 1 ? "1 visit" : `${visits} visits`].filter((x): x is string => !!x).join(" · "),
  /** the menu */
  menu: {
    move: "Move to folder",
    share: "Share this spot",
    removeVisit: "Remove this visit",
    report: "Report a problem",
    reportDetail: "Sends only the spot's ID, never its place",
    delete: "Delete spot",
    deleteDetail: (visits: number): string =>
      (visits === 0 ? "It has no visits or photos" : `With its ${visits === 1 ? "1 visit" : `${visits} visits`} and photos`),
    close: "Close the menu",
  },
  /** the folder picker opened by Move to folder */
  folderPick: { title: "Move to folder", cancel: "Cancel",
                failed: "The folders could not be read, so this spot was not moved." },
  /** what the share sends: said under the buttons when the water has no page */
  /** the visit card */
  card: {
    open: "Open this visit",
    /** the card said whole, for a screen reader: "Thu 28 Nov: 4 of 5 stars, water 3 of 5 (Stained), flow low and falling." */
    label: (day: string, stars: number | null, clarity: number | null, flow: string | null): string =>
      [`${day}`,
       stars === null ? "day not rated" : `day ${stars} of ${RATING.max} stars`,
       clarity === null ? "clarity not said" : `water ${clarity} of ${CLARITY.max} (${CLARITY.words[clarity - 1]})`,
       flow].filter((x): x is string => !!x).join(", ") + ".",
  },
  /** a visit's page */
  visit: {
    /** "Vedder River · visit 3 of 3" */
    subtitle: (water: string | null, n: number, of: number): string =>
      [water, `visit ${n} of ${of}`].filter((x): x is string => !!x).join(" · "),
    day: "The day", clarity: "Clarity",
    dayLabel: (n: number | null): string => (n === null ? "Day not rated" : `Day ${n} of ${RATING.max}: ${RATING.words[n - 1]}`),
    dayClear: (n: number): string => `Day ${n} of ${RATING.max}, ${RATING.words[n - 1]}. Press to clear it`,
    /** a press on a lit star clears it (the rating block's own words stay `VISIT_WORDS`) */
    clarityLabel: (n: number): string => `Water clarity ${n} of ${CLARITY.max}: ${CLARITY.words[n - 1]}`,
    clarityClear: (n: number): string => `Clarity ${n} of ${CLARITY.max}, ${CLARITY.words[n - 1]}. Press to clear it`,
    clarityNone: "Not said",
    notes: "Notes", notesHint: "What happened, what you used, what the water looked like", noNotes: "No notes for this visit.",
    editVisit: "Edit visit", editDay: "Day", earlierDay: "Earlier day", laterDay: "Later day",
    saveChanges: "Save changes",
    tableHead: "That day, hour by hour and the week before",
    tableLabel: "That day, hour by hour, and the week before it",
    tableFoot: { before: "◂ the week before", after: "the hour before · at · after" },
    foldGauges: "Gauges behind the estimate", foldSource: "Source and notes",
    /** the flow card */
    flow: "Flow", flowNone: "No flow was recorded for this visit.",
    flowOf: (figure: string, unit: string): string => `Flow ${figure} ${unit}`,
    /** "normal for late Nov": the band is the middle half of past years, for this time of year */
    normalFor: (ms: number): string => {
      const f = bcFields(ms);
      return `normal for ${f.day <= 10 ? "early" : f.day <= 20 ? "mid" : "late"} ${monthAbbr(f.month - 1)}`;
    },
    /** the table's rows: name and unit */
    rows: { flow: { label: "Flow", unit: "m³/s" }, air: { label: "Air", unit: "°C" }, rain: { label: "Rain", unit: "mm" },
            wind: { label: "Wind", unit: "km/h" }, cloud: { label: "Cloud", unit: "%" },
            pressure: { label: "Pressure", unit: "hPa" } },
    /** the record on the page is of another day than the visit's (its day was changed and the readings could not be read again) */
    staleDay: (day: string, now?: number): string =>
      `The readings below are for ${spotIsoDay(day, now)}, not for this visit's day. The app could not load the readings again. The app does not show the hours or the summary.`,
    readAgain: "Read the day again",
    blank: "—",
    notRecorded: "not recorded",
  },
} as const;

/** "Thu 28 Nov, 7:30": a visit's page title, the B.C. clock in 24 hours as the design has it. */
export function visitTitle(visitedAt: number, now: number): string {
  const f = bcFields(visitedAt);
  return `${spotDay(visitedAt, now)}, ${f.hour}:${pad2(f.minute)}`;
}

/** The flow pill on a visit card: "Normal · rising"; the word or the trend alone. */
export const visitPillLine = (pill: { readonly word?: string | null; readonly trend?: string | null }): string =>
  dotted([pill.word, pill.trend]);
