/**
 * THE CONDITIONS SENTENCES — what the donor panel and the gauge reading under it say.
 *
 * These were composed inline in `DonorPanel` and `ConditionsPanel` (P12a), which put the
 * wording where only a fragment of it could be tested, and a fragment you interpolated
 * yourself cannot fail (AGENTS 33). Every sentence is finished here and pinned whole in
 * `conditions.test.ts`; the components draw the strings and decide nothing (AGENTS 25).
 *
 * NO DATA TYPES FROM `@app/data` — core sits below it. A donor row is taken structurally
 * (`DonorFacts`), which `DonorRow` satisfies as it stands.
 */
import { ICE_LINE } from "./ice";
import type { Units } from "./units";
import { catchmentLabel, confidenceSentence, nearbyGauges, seasonPhrase, standing } from "./flow";
import { figureIn, inTen, daysNear, daysRange, standingHeadline, standingLong, standingReads } from "./standing";
import { BELOW_DAM } from "./damWords";
import { interval, type Estimate, type NoEstimate } from "./trust";
import { bcClockWords, bcDayWords, bcFields, bcMidnight, isIsoDay, localStamp, shortDay, shortMoment, shortStamp } from "./day";
import { fullDay, monthAbbr, weekdayAbbr, type Standing } from "./flow";
import { FORECAST_DAYS } from "./gauge-policy.generated";
import { byWeekdays } from "./staleness";
import { aboutWord } from "./trace";
import { READING_MAX_AGE_MS, readingCurrentNow } from "./freshness";
import { comparedDay, CHANGE_EXPLAINER, CHANGE_EXPLAINER_SHORT, CHANGE_MARK, CHANGE_POLICY, changeHeadline, changeRange, changeRatio, changeReads,
         changeSentence } from "./change";
import { now as clockNow } from "./clock";

/* ------------------------------------------------------------------- horizons ---- */

/**
 * How far ahead the map and the sheet are looking. 0 is now.
 *
 * The values are the days the publisher ranks a forecast for — see HORIZONS in
 * `pipeline/gauges/feed/policy.py`. Beyond about five the model's own bounds are wide
 * enough that the answer is often "normal for the season"; TEN DAYS is there because the
 * owner wants it for planning (2026-10-20), and where no run reaches it the panel says
 * `no-forecast` and the map draws no reading — never the +5 value. In core so the words
 * for each day can be derived from the one list; `@app/data` re-exports both.
 *
 * KEYED BY DAY, NEVER BY POSITION. The feed's `ahead` block is `{"1": …, "10": …}` and is
 * read by `String(day)`; nothing indexes a horizon by its place in this list.
 *
 * AND ONE THAT IS NO DAY: "change" (T52, owner 2026-10-22: "a last option next to +10 … about expected change"), the
 * largest move each gauge's forecast expects over the next ten days, read day by day (`./change`). It is "ahead" like
 * the days — a forecast, refused as `no-forecast` — but it has no date, so ask `isAhead` / `aheadDays`, never `> 0`.
 */
export type Horizon = 0 | (typeof FORECAST_DAYS)[number] | "change";
/** Now, the publisher's forecast days (`FORECAST_DAYS`, generated from policy.py HORIZONS, T125 item 6), Change. */
export const HORIZONS: readonly Horizon[] = [0, ...FORECAST_DAYS, "change"];

/** The horizons that are a DAY (Now and +1/+3/+5/+10): everything but Change. The one list for code that needs a date
 *  per horizon (a spot's coming days, T51), so none re-derives it with its own `typeof h === "number"`. */
export type DayHorizon = Exclude<Horizon, "change">;
export const DAY_HORIZONS: readonly DayHorizon[] = HORIZONS.filter((h): h is DayHorizon => typeof h === "number");

/** A forecast rather than now: every horizon but 0, the Change view included. */
export const isAhead = (h: Horizon): boolean => h !== 0;

/** How many days ahead the answer is FOR — 0 for now and for Change, whose answer spans the window, not one day. */
export const aheadDays = (h: Horizon): number => (typeof h === "number" ? h : 0);

export interface HorizonLabel {
  /** The chip: "Now", "+3d". */
  chip: string;
  /** The panel's one-line heading. */
  heading: string;
  /** The chip's screen-reader name. */
  accessible: string;
}

const days = (d: number) => (d === 1 ? "day" : "days");

function horizonLabel(d: Horizon): HorizonLabel {
  if (d === "change")
    return { chip: "Change", heading: `EXPECTED CHANGE · NEXT ${CHANGE_POLICY.days} DAYS`,
             accessible: `Expected change over the next ${CHANGE_POLICY.days} days` };
  if (d === 0)
    return { chip: "Now", heading: "ESTIMATE FOR THIS SPOT", accessible: "Conditions now" };
  return { chip: `+${d}d`, heading: `FORECAST · ${d} ${days(d).toUpperCase()} AHEAD`,
           accessible: `Forecast ${d} ${days(d)} ahead` };
}

/** Every horizon's words, derived from HORIZONS so a new day cannot ship unnamed. */
export const HORIZON_LABELS: Readonly<Record<Horizon, HorizonLabel>> =
  Object.fromEntries(HORIZONS.map((d) => [d, horizonLabel(d)])) as Record<Horizon, HorizonLabel>;

/** The chip's screen-reader name, saying which one is on. (T2125) A day ahead says its day and date first: "Friday, January 1, forecast 4 days ahead". */
export function horizonChipLabel(d: "change", on: boolean): string;
export function horizonChipLabel(d: Horizon, on: boolean, now: Date): string;
export function horizonChipLabel(d: Horizon, on: boolean, now?: Date): string {
  const said = HORIZON_LABELS[d].accessible;
  const words = typeof d === "number" && d > 0 && now ? `${fullDay(horizonDay(now, d))}, ${said.charAt(0).toLowerCase()}${said.slice(1)}` : said;
  return words + (on ? ", showing" : "");
}

/** (T1938) THE DAY PICKER'S NAME, for a screen reader: Now and the seven days stand in one row on the card. */
export const HORIZON_PICK = { list: "Forecast days" } as const;

/** (T1189) The local date `d` days after `now` (noon, so a clock change never moves the day): the one date maths of the chips. */
export const horizonDay = (now: Date, d: number): Date => new Date(now.getFullYear(), now.getMonth(), now.getDate() + d, 12);

/**
 * (T367, owner 2026-11-03: "more control … to show more days") A DAY'S CHIP BY ITS DATE: "Wed 5", never "+1d" — the
 * reader plans by the day, and the strip can grow to every day the publisher forecasts without its words changing.
 * Now and Change keep their words; the screen-reader name says the whole date and how far ahead it is (`horizonChipLabel`).
 */
export function horizonDateChip(d: Horizon, now: Date): string {
  if (typeof d !== "number" || d === 0) return HORIZON_LABELS[d].chip;
  const at = horizonDay(now, d);
  return `${weekdayAbbr(at.getDay())} ${at.getDate()}`;
}

/**
 * (T567, owner 2026-11-09: "forecast days still need to show current day on the chart") ON A FORECAST DAY THE CARD HAS TWO
 * FIGURES, each saying whose it is: the gauge's reading as of today, and the forecast for the day asked. The chart
 * keeps today in view and marks both days.
 */
export const FORECAST_DAY_WORDS = {
  /** over the card's measured figure on a forecast day: it is today's, not the day asked's */
  today: "Today's reading",
} as const;

/** The day asked, by its date: "Wed 12 Nov" (the chip's day and month; local, as `horizonDateChip`). Null for Now and Change. */
export function forecastDayName(now: Date, d: Horizon): string | null {
  if (typeof d !== "number" || d === 0) return null;
  const at = horizonDay(now, d);
  return `${weekdayAbbr(at.getDay())} ${at.getDate()} ${monthAbbr(at.getMonth())}`;
}

/** The lead gauge's own forecast for the day asked, under today's reading: "Wed 12 Nov, forecast: Reads …". */
export function forecastFigureLine(dayName: string, reads: string): string {
  return `${dayName}, forecast: ${reads}`;
}

/**
 * (T567, owner 2026-11-10) THE LEAD GAUGE IS CHOSEN IN FLOW; under Level, on a day when it has no level forecast, the card
 * says so in the figure's place and never swaps to another gauge.
 */
export function leadGapLine(dayName: string): string {
  return `${dayName}: this gauge forecasts flow, not water level. Choose Flow to see the flow forecast.`;
}

/** (T567) The water reports level only today, so its lead gauge was chosen on level. */
export const LEVEL_ONLY_LEAD = "No gauge here reports flow today. The app picked this gauge by its water level.";

/** (T2103, owner 2026-12-28 "A: Answer first") THE TOP BOX OF A LAKE READ AT ITS OWN GAUGE: the answer, as a river's page starts, never "No estimate". */
export const OWN_LAKE_WORDS = {
  heading: "READING FROM THIS LAKE",
  level: "Water level now",
  from: "From", gauge: "this lake\u2019s own gauge",
} as const;

/** (T817) The line at the top of a level-only water's Conditions view. */
export const LEVEL_ONLY_WATER = "Water level only. No gauge here measures flow.";

/** (T817) Where a water's Conditions view opens, the line it opens with (null: none), and what its switch offers. */
export interface ConditionsOpening {
  quantity: "discharge" | "level";
  note: string | null;
  /**
   * The Flow / Level switch's choices: every quantity a gauge that speaks for the water measures, Flow first — the same
   * whichever is shown, so a pick never takes a choice away (owner 2026-11-16 on the Chehalis: "when you click level …
   * you can never go back to flow"). Null where nothing is known (the card offers what its gauge has, as before).
   */
  offer: readonly ("discharge" | "level")[] | null;
}

/**
 * (T817, owner 2026-11-16 on Harrison Lake: "if only level data exists it should show level data. just mention at top it
 * is level data") WHERE A WATER'S CONDITIONS VIEW OPENS, AND WHAT IT OFFERS — the one decision. `measured` is what each
 * gauge that speaks for the water has a record of (the bundle's `gauge_clim`, per station: the quantities the card can
 * chart); null while it is being read. Flow leads wherever any of those gauges measures flow (owner 2026-11-10: the view
 * opens on `opening`, Flow); only where none does and one measures level does it open on Level, saying so. A water no
 * gauge measures in either opens as asked: the card's own refusal speaks for it. The lead gauge is never chosen here
 * (`leadOver`, in Flow): a quantity is a view of the same gauge.
 */
export function conditionsOpening(measured: readonly (readonly string[])[] | null,
                                  opening: "discharge" | "level" = "discharge"): ConditionsOpening {
  const any = (q: string) => measured?.some((m) => m.includes(q)) ?? false;
  const offered = (["discharge", "level"] as const).filter(any);
  const offer = offered.length ? offered : null;
  return !any("discharge") && any("level") ? { quantity: "level", note: LEVEL_ONLY_WATER, offer }
    : { quantity: opening, note: null, offer };
}

/** The chart's mark for the day asked: "Wed 12 Nov" (T604: as the text line above the chart says it). */
export function forecastDayMark(dayName: string): string {
  return dayName;
}

/**
 * (T567) A READING IN THE QUANTITY THE CHART SHOWS, where the station reports it but its standing was ranked in the other:
 * the percentile is about `declared`, so the line says which (never the standing of one quantity under the figure of
 * the other, unlabelled).
 */
export function standingRankedIn(standing: string, declared: "discharge" | "level"): string {
  return `${standing} ${rankedOnWords(declared)}`;
}

/**
 * (T567) "(ranked on flow)" / "(ranked on water level)": the words that say which quantity a standing was ranked in, once.
 * (T1043, owner 2026-11-23: "add ranked on flow at top") the estimate box says them at its top while the card shows the
 * other quantity (the estimate is the lead's, in Flow: T971).
 */
export function rankedOnWords(declared: "discharge" | "level"): string {
  return `(compared by ${declared === "level" ? "water level" : "flow"})`;
}

/**
 * (T585 F8, F14) THE GAUGE CARD'S STANDING LINE, whichever reading it holds. The rank the rows, the dots and the map
 * show is the INDEX's, and it belongs to one reading. When the card's figure is that reading, the line is its standing
 * (`standingLong`). When it is ANOTHER reading — the station file is a publisher run ahead of or behind the index, or
 * offline a newer kept row is the reading now — the figure has no rank of its own (`percentile` null, `rankedAt` given):
 * the line says which reading was ranked and which this is, never "no record to compare it against" (the record exists;
 * it ranked the other reading). `rankedAt` undefined: the reading IS the ranked one, so a null percentile really is a
 * station with no record. Times are said the screen's one way (`localStamp`); one that is missing or malformed is left out.
 */
export const UNRANKED_WORDS = {
  both: (ranked: string, reading: string) => `The app compared the reading from ${ranked} with past years. This number is from ${reading}.`,
  rankedOnly: (ranked: string) => `The app compared the reading from ${ranked} with past years. This number is from another time.`,
  none: "The app has not compared this reading with past years yet.",
} as const;
export function readingStanding(r: { percentile: number | null; standing?: Standing | null; rankedAt?: string | null;
                                     observedAt?: string | null }, zone?: string, now: number = clockNow()): string {
  if (readingRanked(r)) return standingLong(r.percentile, r.standing ?? null);
  // (T1688) the publisher takes the rank off a reading past its age limit: said as its age, never as a missing record
  const late = r.rankedAt === undefined && readingCurrentNow(r.observedAt, now) ? lateReading(r.observedAt, { now }) : null;
  if (r.rankedAt === undefined) return late ?? standingLong(r.percentile, r.standing ?? null);
  const stamp = (iso: string | null | undefined) => {
    const t = iso ? Date.parse(iso) : NaN;
    return Number.isFinite(t) ? localStamp(t, zone) : null;
  };
  const ranked = stamp(r.rankedAt), reading = stamp(r.observedAt);
  return ranked === null ? UNRANKED_WORDS.none : reading === null ? UNRANKED_WORDS.rankedOnly(ranked) : UNRANKED_WORDS.both(ranked, reading);
}

/**
 * (T176) WHAT THE CONDITIONS MAP'S LEGEND COUNTS — said as what it is. Its histogram is of the REACHES on screen that
 * carry a standing (`useConditionsColour`'s `marks`: one per visible section with a value, the sentinels left out), not
 * of gauges: on Nicomen Slough it read "13 gauges in view" over 13 coloured reaches (T168 review, 2026-10-24). The map
 * holds no station count for what is in view (its dots are a GeoJSON layer it never reports on), and the browse map has
 * no "this water" to split the stations by (T168's `gaugeSide` is relative to a section), so the count is relabelled
 * to what it counts rather than counting something else. Nothing (zero, or a count not yet known) says nothing.
 */
export function legendCount(n: number | null | undefined): string | null {
  if (n === null || n === undefined || !Number.isFinite(n) || n <= 0) return null;
  return `${n} ${n === 1 ? "reach" : "reaches"} coloured`;
}

/** (T176) One histogram tick's screen-reader name: how many coloured reaches stand there, and where on the scale. */
export function legendTickLabel(count: number, where: string): string {
  return `${count} ${count === 1 ? "reach" : "reaches"} ${where}`;
}

/* ------------------------------------------------------------------ the words ---- */

/** Fixed words on the conditions surfaces, in one table rather than spelled in JSX. */
/**
 * (T60) THE CONDITIONS MAP'S RAMP LEGEND (the Shell's `LegendRamp`): the quantity shown, named in the title, and the
 * ramp's three words. Typed in the Shell before the data-vs-UI audit; the change legend beside it (`CHANGE_LEGEND`) was
 * already core's.
 */
export const FLOW_LEGEND = {
  title: { discharge: "Flow compared with past years on this date", level: "Water level compared with past years on this date" },
  low: "Low", mid: "Normal", high: "High",
  /** (T180) a histogram tick's place on the scale, aloud (a percentile, 0–1) */
  near: (percentile: number) => daysNear(percentile),
  /** (T180) the ramp bar's name aloud: the title, its two ends and the bracket's word */
  scale: (title: string, low: string, high: string, mid: string) =>
    `${title}: colours from ${low.toLowerCase()} to ${high.toLowerCase()}; ${mid.toLowerCase()} is the middle half of `
    + "past years",
} as const;

/** (T398; a const of its own for the gauge page, T908) the legend entry that turns the forecast off */
export const REALTIME_ONLY = "Real-time only";
/** the model switches' group name, aloud */
export const FORECAST_MODEL_CONTROL = "Forecast model";

export const CONDITIONS_WORDS = {
  /** after a forecast run past `STALE_AFTER.forecast` — the Data block's "Likely out of date", in a line */
  runOld: "likely out of date",
  noEstimate: "NO ESTIMATE",
  /** (T1937, Dawson 2026-12-25, q-words-104) under Level, a coming day: only flow is forecast; the button shows the same day under Flow */
  noLevelForecast: { headline: "No level forecast", line: "The forecast here is for flow, not water level.", flow: "See the flow forecast" },
  /**
   * (T1950, Dawson 2026-12-25, isbug-r57-eve-2) The phone has had no signal since its saved readings, and they are too old to be today's:
   * never "not reporting", which says it of the gauge. `short` is a gauge's word on its dot and in the gauge list.
   */
  noSignal: { since: (at: string) => `No signal since ${at}.`, cannotTell: (what: string) => `The app cannot tell the ${what} now.`, short: "no signal" },
  donorList: "Gauges used for this estimate",
  /** (T2143, owner 2026-12-29 "A: A clear line") under the colour bar, where no gauge stands on the water and other rivers answer */
  nearbyRivers: "This river has no gauge. The app uses nearby rivers.",
  /** (T2143, owner 2026-12-29 "Both texts") the same line where the river has a gauge elsewhere, but none of a like size speaks here */
  nearbyRiversUnfit: "No gauge here fits this part of the river. The app uses nearby rivers.",
  /**
   * (T920, a tester via the owner 2026-11-19: most people do not need it, so fold it away) the gauge legend's fold, closed by default: how many gauges stand behind the estimate
   */
  gaugesFold: (n: number) => `${n} ${n === 1 ? "gauge" : "gauges"} used for this estimate`,
  youAreHere: "you are here",
  byThen: "by then",
  readingWater: "Reading the water",
  /** The one fold under the donor list (P16): the working's working and the credits. */
  fold: "Sources and notes",
  /** (T300) the model's own information under the chart, shut until asked for */
  aboutForecast: "About this forecast",
  /** (T300) said when the one model drawn is ELF because it is the only one with a forecast here */
  onlyModel: (model: string) => `Only ${model} forecasts this gauge.`,
  loadingRecord: "Loading the record",
  /** (T256) the chart drawn from the feed before the release's climatology (its normal-range band) has landed */
  envelopeLoading: "Loading the range of past years for this time of year",
  /** (T315) the chart drawn from the readings kept on the device, offline or (T1688) while the feed cannot be read: as of when they were last fetched */
  keptAsOf: (fetchedAt: number | null) => (fetchedAt !== null && Number.isFinite(fetchedAt)
    ? `The app could not get new readings. The line shows readings saved on this device on ${localStamp(fetchedAt)}.`
    : "The app could not get new readings. The line shows readings saved on this device. The app does not know when the readings were saved."),
  controls: { quantity: "Quantity", span: "Span", model: FORECAST_MODEL_CONTROL, gauge: "Gauge" },
  /** The gauge switcher's kicker, right above the chart it switches (owner 2026-10-21). */
  chartGauge: "CHART THIS GAUGE",
  /** The chart's zoom controls (owner 2026-10-21: "look at data better"). */
  zoom: { in: "Zoom in", out: "Zoom out", fit: "Whole chart", group: "Chart zoom" },
  /**
   * How to work the chart, one short faint line in the read-out's place over the plot until a value is read — touch and
   * pointer each in their own words. (T920: the long paragraph under the plot went; drag and double-tap still work.)
   */
  /** (T985 #4) the date bar's handle and the axis strip: their spoken names and the strip's words */
  scrub: { handle: "Date bar", earlier: "Earlier", later: "Later", axis: "Move along the chart", axisHint: "Drag to move along the chart" },
  /** (T1511) the hint sits on its own line under the chart (owner: "own line under chart"), whole at any text size */
  zoomHint: {
    touch: "Pinch to zoom. Tap or drag the bar to read values.",
    pointer: "Ctrl and scroll to zoom. Point to read a value.",
  },
  quantity: { discharge: "Flow", level: "Level" },
  /** (T1206, owner 2026-11-26: "3 time periods 72 hrs 1 week and 1 year") the chart's three spans */
  span: { "72h": "Last 72 hours", week: "Last 7 days", year: "This year" },
  /** (T367) the span's word on the gauge card's compact toggle (the full words are its spoken name) */
  spanShort: { "72h": "72 h", week: "1 week", year: "Year" },
  /** (T1511, owner 2026-12-10: '"72 h + forecast"') the 72 h chip when the chart also draws the forecast days, and its spoken name */
  span72Forecast: { short: "72 h + forecast", spoken: "Last 72 hours and the forecast" },
  /** (T1206, proposal) the week chip's spoken name when the chart also draws the forecast days */
  spanWeekForecast: { spoken: "Last 7 days and the forecast" },
  /**
   * (T1206, proposal) THE WEEK'S COARSER DAYS, SAID: the feed keeps 30-minute readings for about the last 3 days only, so the
   * days before them are one average a day. Said under the chart, never mixed in silently. `day` as the axis writes it ("14 Dec").
   */
  weekDaily: (day: string) => `Before ${day} the line shows one average a day.`,
  /** (T1206, proposal) a week with no 30-minute readings in the feed: every point is a day's average */
  weekAllDaily: "The line shows one average a day.",
  /** (T60) The chart's key: the four things that share its frame (Hydrograph `Key` rows); (T920) the middle half of past years;
   *  (T1511, owner 2026-12-10) the two range shades say their years plainly, "normal range" and "10th–90th" are gone;
   *  (T1684) the wide one is the 10th to the 90th: 8 years in 10, not the 9 it said */
  key: { reading: "reading", middleHalf: "half of years", band: "8 in 10 years", median: "middle level",
         /** (T367) the legend's one note where the record is too short for a normal range */
         noEnvelope: "no past-years range (too few years of data)",
         /** (T367) a model's legend entry: tap to draw it */
         model: (label: string, on: boolean) => `${label} forecast${on ? ", shown. Tap to hide it" : ". Tap to show it"}`,
         /** (T398) the legend entry that turns the forecast off: the measured line alone */
         realtime: REALTIME_ONLY,
         realtimeLabel: (on: boolean) => (on ? "Real-time only, no forecast shown" : "Real-time only. Tap to hide the forecast") },
  /** (T367) the gauge card: its title opens the list of gauges */
  card: { pick: (name: string) => `${name}. Choose another gauge`, list: "Gauges used for this estimate",
          // (T920) the picker's count, beside the charted gauge's name
          count: (n: number) => (n === 1 ? "1 gauge" : `${n} gauges`) },
  /** (T180) the hydrograph's name aloud; (T367) its caption is gone, the legend says what each mark is */
  hydrograph: { label: "River flow compared with normal" },
  /** (T2144) under a gauge's line that it reports only its level: opens Level */
  seeLevel: "See the water level",
  /** The ONE place the app decides what a quantity is measured in. */
  unit: { discharge: "m³/s", level: "m" },
  /** The marked day under a model's line: its peak, or its lowest day when the run falls. */
  changeMark: CHANGE_MARK,
  /** Under Change, when no run for the charted gauge can say (T52). */
  /** (T1903) the heading where the forecasts stop before the ten days `HORIZON_LABELS` names */
  changeShort: "EXPECTED CHANGE",
  changeNone: "There is no forecast for this gauge now.",
  /** (T2082, owner 2026-12-28 "Say it plainly") a forecast runs, and it can't tell the way: said of a water, a river or a lake */
  changeUnknown: "The app cannot tell from the forecast if the water will rise or fall now.",
  /** (T2152, owner 2026-12-29) the same, said of one gauge: the water's own answer can rest on another */
  changeUnknownGauge: "The app cannot tell from this gauge's forecast if the water will rise or fall now.",
  /** Under Change (T52): what the figure is, and that the gauges behind it may peak on different days. */
  changeExplainer: CHANGE_EXPLAINER,
  changeExplainerShort: CHANGE_EXPLAINER_SHORT,
  explainer: "This estimate comes from nearby gauges. A gauge counts more if its "
    + "river is about the size of this one. A gauge also counts more if it is upstream, or if it has many years of "
    + "data. The % beside each gauge shows how much of the estimate comes from that gauge.",
  /** (T2143, owner 2026-12-29 "Both texts") the same for gauges nearby: there nearness counts, not upstream or years */
  explainerNearby: "Nearby gauges give this estimate. Closer gauges, on rivers of about this size, count more. "
    + "The % beside each gauge shows how much of the estimate comes from that gauge.",
} as const;

export type ChartSpan = keyof typeof CONDITIONS_WORDS.span;


/* --------------------------------------------------------------- no estimate ---- */

/**
 * `t` is the quantity asked, in words ("flow" or "water level"): the refusal shows under Level as well as Flow
 * (`donorView`), and "We cannot show the flow" under Level would be wrong (T1343 review).
 */
const WHY: Record<NoEstimate, (t: string, noun: string) => string> = {
  "no-station": (t) => `The app cannot show the ${t} here. No nearby gauge is on a river this size.`,
  // Every gauge in the panel quiet in the asked quantity, or reporting with no record to rank against (owner
  // 2026-10-22, "chosen live": the panel holds every station that could speak here; the feed says which do today).
  "no-record": (t) => `The app cannot show the ${t} here today. The nearby gauges have no reading to compare `
             + "with past years.",
  "regulated": (t) => `The app cannot show the ${t} here. The only nearby gauges are below dams. `
             + "They show dam releases, not rain.",
  "below-dam": () => BELOW_DAM,
  "too-uncertain": (t) => `The app cannot show the ${t} here. The nearby gauges do not agree.`,
  // (T1851, owner 2026-12-24) one gauge cannot disagree with itself: its river is too unlike this one
  "poor-match": (t) => `The app cannot show the ${t} here. The nearby gauges are not a good enough match.`,
  "offline": (t) => `The app cannot show the ${t} here now. The app could not get the live readings.`,
  // (T1950) the panel says since when (`noSignalSentence`)
  "no-signal": (t) => `No signal. ${CONDITIONS_WORDS.noSignal.cannotTell(t)}`,
  // A GAUGED LAKE (T105 review): its own station reads it, under this line; nothing is carried to it from other water.
  // Not "no-station" ("no gauge on this water"), which its own reading would contradict.
  "own-gauge": () => "This lake has its own gauge. The app shows the gauge's real reading. Nothing is estimated.",
  // A day ahead past every forecast run for these gauges — the +10 day often is, and every
  // forecast day is out of season. Not "no gauge close enough", which would be false.
  "no-forecast": (t) => `The app cannot show the ${t} for this day. The gauges here have no forecast that far ahead.`,
  // (T1952, owner 2026-12-25, q-words-117) only the expected change says it
  "flood-late": () => "The app cannot show an expected change now. The flood forecast is late or missing.",
  "change-unknown": () => CONDITIONS_WORDS.changeUnknown,
  // (T2022, Dawson 2026-12-25, q-words-138) an old forecast: the days it told of are past
  "forecast-old": () => "The app cannot show an expected change now. The forecast is too old.",
  // (T1866, owner 2026-12-24) the only forecasts here are of small waters that flow into this one: each stands under its own name
  "forecast-elsewhere": (_t, noun) => `No forecast for this ${noun}. The gauges with a forecast measure only a small part of its land.`,
  // UNDER LEVEL, A DAY THE FEED RANKS ONLY IN FLOW (T143, owner 2026-10-23: "it says no forecast for gauges here even
  // tho there definitely is"). A flow never stands in for a level; the words say which quantity is ranked and where to
  // find it. Not "the forecast is of flow, not level" (the first T143 wording): until the per-quantity feed is
  // republished, ELF's stage forecast for these days exists — the Level chart draws it — and is only not RANKED.
  "flow-forecast-only": () => "The app cannot show the water level for this day. The gauges here have no level forecast "
                            + "to compare with past years. Choose Flow to see their flow forecast.",
  // A DAY AHEAD THE RUNS FORECAST AND NOTHING RANKS (T157; 07FC008, 08FB012 on the 2026-10-23 feed): new roster stations
  // with a fresh run and an expected Change but no HYDAT record, so no day ahead has a percentile. "No forecast …
  // reaches" was false: the forecast is there, and Change answers from it.
  "forecast-unranked": (t) => `The app cannot show the ${t} for this day. The gauges here have a forecast, but no past `
                            + "years to compare with.",
  // TODAY, THE GAUGES REPORT THE OTHER QUANTITY ONLY (T567, owner 2026-11-09: "the fraser at mission gauge has no
  // current readings (but the gauge page for it does)"). 08MH024 reports a level and no flow; under Flow the sheet said
  // "no reading today that can be ranked", which reads as a dead gauge. A level never stands in for a flow (one
  // quantity for the whole map); the words say which the gauge reports and where to see it.
  // (T1845) TODAY, ICE CAN LIFT THE WATER AT A GAUGE HERE and none of the others answers: the rank is left out, never "high water".
  "ice": (t) => `Ice can make the gauges here read too high. So the app does not say if the ${t} is high or low today.`,
  "level-only": () => "The app cannot show the flow here today. The gauges here report only water level today. "
                    + "Choose Level to see their readings.",
  "flow-only": () => "The app cannot show the water level here today. The gauges here report only flow today. "
                   + "Choose Flow to see their readings.",
};

/**
 * THE REFUSALS THAT ARE ABOUT THE CHOSEN DAY: another horizon could answer, so the sheet keeps its horizon chips to
 * step back with. The one list; the donor view asks it.
 */
export function refusalIsAboutTheDay(why: NoEstimate): boolean {
  return why === "no-forecast" || why === "flow-forecast-only" || why === "forecast-unranked" || why === "forecast-elsewhere" || why === "ice" || why === "no-signal" || why === "flood-late" || why === "change-unknown" || why === "forecast-old";
}

/**
 * Under Change, no gauge here has a forecast RUNNING (T52): the models are seasonal, so this is the normal out-of-season
 * answer — never "steady", which would be a forecast nobody made.
 */
const NO_CHANGE_FORECAST = "The app cannot show an expected change now. The gauges here have no forecast running.";
const CENTRE_MONTHS = " The River Forecast Centre makes forecasts only in some months.";

/** Why there is no answer, in words a reader can act on — at the horizon asked about. `noun`: what the water is called ("river", "lake"), where known. */
export function donorReason(why: NoEstimate, horizon: Horizon = 0, quantity: "discharge" | "level" = "discharge", noun = "water",
                            /** (T2169) the forecast picked is one model's: why the Province has none is not the reason */ model?: string): string {
  return why === "no-forecast" && horizon === "change" ? NO_CHANGE_FORECAST + (model === undefined ? CENTRE_MONTHS : "")
    : WHY[why](quantity === "level" ? "water level" : "flow", noun);
}

/** (T1950) "No signal since 24 Dec, 21:20." `since`: when the readings the phone holds were written (ISO); `ref`: now, for the year. */
export function noSignalSince(since: string, ref: number, zone?: string): string {
  return CONDITIONS_WORDS.noSignal.since(shortMoment(Date.parse(since), ref, zone));
}
/** (T1950) "No signal since 24 Dec, 21:20. The app cannot tell the flow now." */
export function noSignalSentence(since: string, ref: number, quantity: "discharge" | "level" = "discharge", zone?: string): string {
  return `${noSignalSince(since, ref, zone)} ${CONDITIONS_WORDS.noSignal.cannotTell(quantity === "level" ? "water level" : "flow")}`;
}

/* -------------------------------------------------------------- a donor row ---- */

/** What a donor row must carry to be described. `DonorRow` in `@app/data` satisfies it. */
export interface DonorFacts {
  station: string;
  role: "up" | "down";
  percentile: number | null;
  weight: number;
  areaRatio: number;
  areaKm2: number;
  years: number;
  regulated: boolean;
  factors: { share: number; role: number; record: number };
  /** (T2143) A gauge nearby, on another river or far along this one (`DonorRow.near`): it is not said to be upstream or downstream. */
  near?: number;
  /** `tidal`: the tide or a tidal river's backwater moves this station's level (`PanelRoute.tidal`, T78). */
  /** `backwater`: a lake below backs water up onto this station (`PanelRoute.backwater`, T160). */
  /** `diversion`: this station stands on a diversion canal (`PanelRoute.diversion`, T696). */
  /** `throughLake` / `lakeName` / `lakeSide`: the path to this gauge crosses a lake (`PanelRoute.throughLake`, T296). */
  /** `landKm2`: the published area of land that drains to this station (`PanelRoute.landKm2`, T1843); absent where none is published. */
  /** `alongM`: metres along the river from here to this station (`PanelRoute.alongM`, T252); absent when not known. */
  route?: { path: readonly unknown[]; alongM?: number; landKm2?: number; name?: string | null; tidal?: boolean; backwater?: boolean; diversion?: boolean;
            throughLake?: boolean; lakeName?: string; lakeSide?: "below" | "above" } | undefined;
  /** When the station last reported, from the feed's index (ISO), where the feed says. */
  observedAt?: string | null;
  /**
   * `false`: ECCC does not list this station as real-time on the feed's last run (the index's `listed`), so it is
   * "not a real-time gauge", not "not reporting". Absent (or true) where it is listed, or the index carries no list.
   */
  realtime?: boolean;
  /**
   * `true`: the station's own file was read and holds no data at all (`withLastReports`), so it "has never reported"
   * in the live feed. Absent where nobody asked, or the file said when — then the last report is `observedAt`.
   */
  noData?: boolean;
  /**
   * WHY A MEMBER HAS NO PERCENTILE ON A DAY AHEAD, as the panel read it from the feed (T157, @app/data `aheadWhy`):
   * `flow-only`, asked Level and the feed ranks this day in flow only; `no-record`, the runs forecast the day but the
   * station has no record to rank it against. Absent: no run reaches the day, or the question is not a day ahead.
   * `change-unknown` (T2082), asked for the change: a forecast runs and can't tell the way (the index's `changeUnknown`).
   */
  aheadWhy?: AheadWhy;
  /**
   * TODAY, THE MEMBER REPORTS THE OTHER QUANTITY ONLY (T567, @app/data `otherOnly`): which one it has a reading of,
   * when it has none of the quantity asked. Absent: it reads the asked quantity, it reads neither, or the question is
   * a day ahead.
   */
  otherOnly?: "discharge" | "level";
  /**
   * (T1950) THE PHONE HAS NO SIGNAL, and this member's reading was today's when the readings it holds were written (this instant,
   * ISO) and is too old now: nobody asked the gauge since. Absent: the phone can ask, or the gauge was already quiet then.
   */
  noSignal?: string;
  /** (T1956) Under Change, a forecast kept since an earlier day: the day it compares with (`comparedDay`). Absent while that is today. */
  changeFrom?: string;
  /** (T1845) TODAY, ICE CAN MAKE THIS MEMBER READ TOO HIGH, so the feed ranks nothing of it (the index's `ice`). */
  ice?: true;
}

/** See `DonorFacts.aheadWhy`. */
export type AheadWhy = "flow-only" | "no-record" | "change-unknown";

const ROLE: Record<"up" | "down", string> = { up: "upstream", down: "downstream" };

/** "155 times different in size" reads better than a ratio nobody converts in their head. */
export function sizeApart(ratio: number): string {
  if (!Number.isFinite(ratio)) return "—";
  if (ratio < 1.5) return "same size";
  return `${ratio < 10 ? ratio.toFixed(1) : Math.round(ratio)} times different in size`;
}

/* ------------------------------------------------------------ a donor's state ---- */

/** What a donor row must carry for its state to be known. `DonorFacts` (and `DonorRow`) satisfy it. */
export type DonorReading = Pick<DonorFacts, "percentile" | "realtime" | "observedAt" | "aheadWhy" | "otherOnly" | "ice" | "noSignal" | "changeFrom">;

/** The instant (`ref`) and horizon the answer is for. */
/** `now`: the real instant (clock.ts) freshness is judged at (T1205); `ref` is the instant the answer is FOR (the picked day).
 *  Absent, `ref` stands in (a caller asking for today). */
/** `alone` (T1866): there is no estimate that a gauge could have a share of; its forecast is said as its own. */
export interface DonorAsk { ref?: number; now?: number; horizon?: Horizon; alone?: boolean }

/**
 * WHAT STATE A DONOR IS IN, at the horizon asked about (T123). The one place a donor's reading fields
 * (`percentile`, `realtime`, `observedAt`) are tested; every word about a donor — its row's reading, its weight line,
 * its screen-reader label, its pin, its map key, the silent line — is a `switch` over this, so the Conditions lines
 * and the map cannot read one gauge two ways (`tools/one-donor-state.test.ts`).
 *
 *   reads         it has a percentile at this horizon (a reading today, a forecast ahead): it counts.
 *   not-realtime  ECCC does not list it as real-time: it never speaks live, on any day asked about.
 *   flow-only     a day ahead under Level whose forecast is ranked in flow only (T157): what the sheet's refusal says
 *                 ("a flow forecast this far ahead, but no level forecast ranked").
 *   forecast-unranked  a day ahead its runs forecast, with no record to rank it against (T157).
 *   change-unknown  Change, and its forecast can't tell the way the river goes (T2082): it speaks, and does not count.
 *   no-forecast   a day ahead (or Change) and no forecast run reaches it — a missing FORECAST, not a quiet gauge.
 *   other-quantity  today, a reading of the OTHER quantity only (`has`; T567: a level gauge asked for flow): it
 *                 speaks, and its words say which quantity to show.
 *   no-signal     today, the phone could not ask since the readings it holds, too old now (T1950): nothing is said of the gauge.
 *   ice           today, it reports, and ice can make the reading too high (T1845): not ranked, not counted.
 *   unranked      today, a report within `READING_BY_CLOCK_MS` of `now` (T1205) that cannot be ranked against its record.
 *   quiet         today, and nothing that recent: not reporting (T550: an older reading is never ranked — data `reading`).
 *
 * The order is the ruling: a reading wins; "not real-time" is true at every horizon; a horizon's missing forecast
 * comes before anything about today's reports.
 */
export type DonorState =
  | { kind: "reads"; percentile: number }
  | { kind: "not-realtime" }
  | { kind: "flow-only" }
  | { kind: "forecast-unranked" }
  | { kind: "change-unknown" }
  | { kind: "no-forecast" }
  | { kind: "other-quantity"; has: "discharge" | "level" }
  | { kind: "no-signal"; since: string }
  | { kind: "ice" }
  | { kind: "unranked" }
  | { kind: "quiet" };

export function donorState(r: DonorReading, o: DonorAsk = {}): DonorState {
  if (r.percentile !== null) return { kind: "reads", percentile: r.percentile };
  if (r.realtime === false) return { kind: "not-realtime" };
  if (o.horizon) return r.aheadWhy === "flow-only" ? { kind: "flow-only" }
    : r.aheadWhy === "no-record" ? { kind: "forecast-unranked" }
    : r.aheadWhy === "change-unknown" ? { kind: "change-unknown" } : { kind: "no-forecast" };
  if (r.noSignal) return { kind: "no-signal", since: r.noSignal };
  if (r.ice) return { kind: "ice" };
  if (r.otherOnly) return { kind: "other-quantity", has: r.otherOnly };
  // (T550) "a report that cannot be ranked" only while it is still today's reading (`readingCurrentNow`); older, the gauge is quiet and says when it last reported — the same line that keeps an old reading unranked
  // (T1205) by the clock (`o.now`), not the picked day: freshness is about the real now
  const t = r.observedAt ? Date.parse(r.observedAt) : NaN;
  if (o.ref !== undefined && Number.isFinite(t) && readingCurrentNow(r.observedAt, o.now ?? o.ref)) return { kind: "unranked" };
  return { kind: "quiet" };
}

/**
 * (T585) HAS THIS READING BEEN RANKED? — `donorState`'s own first rule, asked of any reading that carries a percentile
 * (the gauge card's figure, `readingStanding`). Not a second test of `percentile`: it asks `donorState` with nothing
 * but the percentile, so "ranked" here is exactly "reads" there (`tools/one-donor-state.test.ts`).
 */
export function readingRanked(r: { percentile?: number | null }): boolean {
  return donorState({ percentile: r.percentile ?? null }).kind === "reads";
}

/** (T830) The gauge card's line under a quantity the station reads live with no band to rank it: Python's words. */
export { NO_RECORD_LINE } from "./gauge-policy.generated";

/** (T567) A member that reports the other quantity only, said three ways: its row, its dot, a screen reader. */
export const OTHER_QUANTITY_WORDS = {
  level: { reads: "Reports water level only today, not flow. Choose Level to see the reading.", map: "level only",
           label: "reports level only, no flow" },
  discharge: { reads: "Reports flow only today, not water level. Choose Flow to see the reading.", map: "flow only",
               label: "reports flow only, no level" },
} as const;

/** (T1313) The map key's one line for the ring on a gauge dot: it follows one fact, in Flow and in Level alike. */
export const LEVEL_RING_KEY = "Ring: gauge reports level";

/** (T2001) The grey of the Conditions map, in its key and in Help: a water or a gauge with no answer for what is shown. */
export const NO_ESTIMATE_KEY = "No estimate";

/** Does this donor count in the estimate — a reading at the horizon (`donorState`'s `reads`)? */
export const donorCounted = (r: DonorReading): boolean => donorState(r).kind === "reads";

/**
 * Does this donor VOTE in the answer shown: counted (a reading at the horizon) AND carrying a share of it. A reserve
 * member that stood back (core `answering`) reads and weighs nothing, so a note about what the answer rests on (a short
 * record, ELF alone) never names it (T157 review: the low-water note did).
 */
export const donorVotes = (r: DonorReading & Pick<DonorFacts, "weight">): boolean => donorCounted(r) && r.weight > 0;

/** A `switch` that forgot a state does not compile. */
function unreachable(s: never): never {
  throw new Error(`unknown donor state ${JSON.stringify(s)}`);
}

/**
 * What a donor contributed, in words.
 *
 * A station that is not reporting says so rather than showing 0%: it IS in the panel, and
 * "0%" reads as "not in the panel". A real but tiny share reads "<1%" for the same reason.
 */
export function donorShare(r: Pick<DonorFacts, "weight"> & DonorReading): string {
  if (!donorCounted(r)) return "quiet";
  const pc = r.weight * 100;
  return pc > 0 && pc < 1 ? "<1%" : `${Math.round(pc)}%`;
}

/** The labelled line beside the weight bar. */
/** (T920) The gauge legend's second line: what the gauge reads (its full stop dropped where more follows), when a quiet
 *  one last spoke, and its facts — one line, composed here so a test pins it whole (AGENTS 33). */
export function donorDetailLine(reads: string, lastReport: string | null, facts: string | null): string {
  const rest = [lastReport, facts].filter(Boolean) as string[];
  return [rest.length ? reads.replace(/\.$/, "") : reads, ...rest].join(" · ");
}

export function donorWeightLine(r: DonorFacts): string {
  return donorCounted(r) ? `${donorShare(r)} of the estimate comes from this gauge` : "not counted today";
}

/** (T1688) how many whole hours old a reading is once it is past the age a rank is given for; null while it is not */
export function lateHours(observedAt: string | null | undefined, o: DonorAsk): number | null {
  const ref = o.now ?? o.ref, t = observedAt ? Date.parse(observedAt) : NaN;
  return ref !== undefined && Number.isFinite(t) && ref - t > READING_MAX_AGE_MS ? Math.floor((ref - t) / 3_600_000) : null;
}
/** "The last reading is 7 hours old." */
function lateReading(observedAt: string | null | undefined, o: DonorAsk): string | null {
  const h = lateHours(observedAt, o);
  return h === null ? null : `The last reading is ${h} hours old.`;
}

/**
 * What the gauge itself reads, in the headline's words — `donorState`, said.
 *
 * A gauge with no percentile is not always silent: the feed may hold a reading from today that cannot be ranked (no
 * record in the quantity asked for). Calling that "not reporting" beside "last reported this evening" contradicts
 * itself, so with `ref` (the day the answer is for) a report within a day of it is said as what it is. A day ahead
 * with no forecast is a missing FORECAST, not a quiet gauge.
 */
export function donorReads(r: DonorReading, o: DonorAsk = {}): string {
  const s = donorState(r, o);
  switch (s.kind) {
    case "reads":
      return o.horizon === "change" ? changeReads(changeRatio(s.percentile), comparedDay(r.changeFrom)) : standingReads(s.percentile);
    case "not-realtime": return "This gauge does not give live readings.";
    case "flow-only":
      return "This gauge has a flow forecast for this day. This gauge has no level forecast to compare with past years.";
    case "forecast-unranked": return "This gauge has a forecast for this day. There are no past years to compare the forecast with.";
    case "change-unknown": return CONDITIONS_WORDS.changeUnknownGauge;
    case "no-forecast":
      return o.horizon === "change" ? "There is no forecast for this gauge now."
        : "There is no forecast for this gauge for this day.";
    case "other-quantity": return OTHER_QUANTITY_WORDS[s.has].reads;
    case "no-signal": return noSignalSince(s.since, o.now ?? o.ref ?? clockNow());
    case "ice": return `${ICE_LINE} The app does not use it.`;
    // (T1688) the publisher takes the rank off a reading past `READING_MAX_AGE_MS`: that is its age, never a missing record
    case "unranked": return lateReading(r.observedAt, o) ?? "This gauge reports today. The app cannot compare the gauge's reading with past years.";
    case "quiet": return "Not reporting today.";
    default: return unreachable(s);
  }
}

/**
 * A SILENT MEMBER: no reading at the horizon asked about (owner 2026-10-22). Not on the real-time list, no forecast
 * that far ahead, or not reporting — every state but `reads` and `unranked`, which is a gauge that speaks today and
 * stays a row. A silent member is not drawn as a row or a pin; `silentLine` names it instead.
 */
export function donorSilent(r: DonorReading, o: DonorAsk = {}): boolean {
  const s = donorState(r, o);
  switch (s.kind) {
    case "reads": case "no-signal": case "ice": case "unranked": case "other-quantity": case "change-unknown": return false;
    case "not-realtime": case "flow-only": case "forecast-unranked": case "no-forecast": case "quiet": return true;
    default: return unreachable(s);
  }
}

/**
 * When a station last had data, SHORT, for inside a line: "14 Oct, 09:00 PDT", local and labelled (P16); a day-only
 * report (a daily mean) is that calendar day, "14 Oct"; a year other than `ref`'s is named. Null when it is not known.
 */
export function lastDataStamp(observedAt: string | null | undefined, ref: number, zone?: string): string | null {
  if (!observedAt || !Number.isFinite(Date.parse(observedAt))) return null;
  return isIsoDay(observedAt) ? shortDay(observedAt, ref, zone) : shortStamp(Date.parse(observedAt), ref, zone);
}

/** One silent member, as the line says it: its name (its station id when the name is not in yet) and when. */
function silentMember(r: DonorFacts, o: DonorAsk & { ref: number; zone?: string }, counted = false): string {
  const name = r.route?.name || r.station;
  const at = lastDataStamp(r.observedAt, o.ref, o.zone);
  const last = at ? `last ${at}` : r.noData ? "has never reported" : "last report date unknown";
  switch (donorState(r, o).kind) {
    case "not-realtime": return `${name} (no live readings${at ? `; ${last}` : ""})`;
    // (T157) a forecast IS there: the member says why it is not counted, never when it last reported
    case "flow-only": return `${name} (flow forecast only)`;
    case "forecast-unranked": return `${name} (no past years to compare with)`;
    // (T157 review) under "Not counted this far ahead" the kicker no longer says why: a member no run reaches says it
    case "no-forecast": return counted ? `${name} (no forecast; ${last})` : `${name} (${last})`;
    default: return `${name} (${last})`;
  }
}

/**
 * THE SILENT MEMBERS, IN ONE LINE under the gauge table (owner 2026-10-22: "hidden but mentioned with a last data
 * time"): "Not reporting: Liard River at Upper Crossing (last 14 Oct, 09:00 PDT) · Coal River (not a real-time
 * gauge)". On a day ahead the members are silent because no forecast reaches it, and the line says that instead.
 * Null when every member speaks. `ref` is the instant the answer is for; `zone` is for tests.
 */
export function silentLine(rows: readonly DonorFacts[],
                           o: { ref: number; horizon?: Horizon; zone?: string }): string | null {
  const silent = rows.filter((r) => donorSilent(r, o));
  if (!silent.length) return null;
  // (T157) a day ahead where a silent member HAS a forecast (flow only, or nothing to rank it against) is not "no
  // forecast": the members are named with why they are not counted
  const has = silent.some((r) => { const k = donorState(r, o).kind; return k === "flow-only" || k === "forecast-unranked"; });
  const kicker = o.horizon === "change" ? "No forecast now"
    : o.horizon ? (has ? "Not used for this day" : "No forecast for this day") : "Not reporting";
  return `${kicker}: ${silent.map((r) => silentMember(r, o, has)).join(" · ")}`;
}

/** a day further back than this is said with its year */
const YEAR_SAID_MS = 180 * 86_400_000;

/**
 * WHEN A QUIET GAUGE LAST SPOKE (owner 2026-10-21), local and labelled like every other time on the screen (P16).
 * Unknown is said, never left blank: a blank reads as "never".
 */
export function donorLastReport(observedAt: string | null | undefined, now: number = clockNow()): string {
  // (T2196) the year only where the day alone could be this year's or another's
  const year = (ms: number) => (now - ms > YEAR_SAID_MS ? `, ${bcFields(ms).year}` : "");
  // A DAY WITH NO CLOCK (the feed's daily mean, when nothing finer survives) names that calendar day: parsed as an
  // instant it is UTC midnight, which a Pacific reader would be told was the evening before.
  if (isIsoDay(observedAt)) {
    const noon = bcMidnight(observedAt) + 12 * 3_600_000;
    return `Last reported on ${bcDayWords(noon)}${year(noon)}.`;
  }
  const t = observedAt ? Date.parse(observedAt) : NaN;
  return Number.isFinite(t) ? `Last reported ${bcDayWords(t)}${year(t)}, ${bcClockWords(t)}.`
    : "The app does not know when this gauge last reported.";
}

/**
 * "upstream · 120 km² of land drains to this gauge · 2.4 times different in size · dam-controlled · about 7.0 km along
 * the river". (T1343, owner 2026-12-04: "could it use distance instead?") never a count of reaches: the distance along the
 * river where the route carries one (`PanelRoute.alongM`), "on this water" where the gauge is on the spot's own reach.
 * (T1843) The land is the gauge's PUBLISHED area (`PanelRoute.landKm2`), left out where none is published: the weights' own `areaKm2` is a
 * model that says 60,356 km² for the Fraser at Hope, which has 216,600.
 */
export function donorFacts(r: DonorFacts, units?: Units): string {
  const land = r.route?.landKm2;
  const bits = [...(r.near === undefined ? [ROLE[r.role]] : []), ...(land != null ? [`${catchmentLabel(land, units)} of land drains to this gauge`] : []), sizeApart(r.areaRatio)];
  if (r.regulated) bits.push("dam-controlled");
  const n = r.route?.path.length ?? 0;
  const along = n > 0 && r.route?.alongM != null ? `${aboutWord(r.route.alongM)} along the river` : null;
  if (n === 1) bits.push(along ? `on this water, ${along}` : "on this water");
  else if (along) bits.push(along);
  return bits.join(" · ");
}

/**
 * WHY THIS DONOR WEIGHS WHAT IT WEIGHS — the model's three factors (`weightFactors`, the
 * function the estimate used), so this restates the arithmetic without being able to
 * disagree with it.
 */
export function donorBecause(r: DonorFacts): string {
  // "How informative, against the best possible donor" — said as a comparison, because a
  // bare percentage of an abstract quantity is not something a reader can check.
  // share >= 0.99 needs the same river and almost the same land (`weightFactors`: another river quarters the weight)
  const bits = [r.factors.share >= 0.99
    ? "Almost the same land drains to this gauge as to this spot."
    : `This gauge is ${Math.round(r.factors.share * 100)}% as useful as a gauge right on this water.`];
  if (r.factors.role < 1) bits.push("This gauge is downstream. The river there has more water than at this spot.");
  // A short record is coarse, not wrong; saying the discount is what makes it checkable. The % is of a full record's
  // weight, never of the estimate (the row beside it says that share).
  if (r.factors.record < 1)
    bits.push(`This gauge has only ${r.years} ${r.years === 1 ? "year" : "years"} of data. The app counts this gauge only `
              + `${Math.round(r.factors.record * 100)}% as much as a gauge with many years of data.`);
  return `This gauge counts this much for these reasons. ${bits.join(" ")}`;
}

/** The row's screen-reader name; the weight is drawn as a bar, invisible to a reader. */
export function donorRowLabel(r: DonorFacts, pickable: boolean, on: boolean,
                              o: DonorAsk = {}): string {
  const s = donorState(r, o);
  const nothing = (why: string) => `${why}, so it counts for nothing`;
  const said = ((): string => {
    switch (s.kind) {
      case "reads": return `${Math.round(r.weight * 100)}% of the estimate`;
      case "not-realtime": return nothing("no live readings");
      case "flow-only": return nothing("a flow forecast only, no level to compare");
      case "forecast-unranked": return nothing("no past years to compare its forecast with");
      case "change-unknown": return nothing(CONDITIONS_WORDS.changeUnknownGauge.slice(0, -1));
      case "no-forecast": return nothing("no forecast for this gauge");
      case "other-quantity": return nothing(OTHER_QUANTITY_WORDS[s.has].label);
      case "no-signal": return nothing(CONDITIONS_WORDS.noSignal.short);
      case "ice": return nothing("ice can make this reading too high");
      case "unranked": { const h = lateHours(r.observedAt, o); return nothing(h === null ? "reporting, but no past years to compare today" : `the last reading is ${h} hours old`); }
      case "quiet": return nothing("not reporting today");
      default: return unreachable(s);
    }
  })();
  const base = `${r.station}, ${r.near === undefined ? `${ROLE[r.role]}, ` : ""}${sizeApart(r.areaRatio)}, ${said}`;
  return pickable ? `${base}. ${on ? "Showing" : "Show"} this gauge's chart` : base;
}

const hereName = (r: DonorFacts, atSpot: boolean) =>
  atSpot ? `${CONDITIONS_WORDS.youAreHere} · ${r.station}` : r.station;

/** The donor's pin on the route map. `atSpot`: it absorbed the "you are here" marker. */
export function donorPinTitle(r: DonorFacts, atSpot: boolean): string {
  return `${hereName(r, atSpot)} · ${donorShare(r)} of the estimate`;
}

/** The donor's entry in the map's key. */
export function donorKeyLabel(r: DonorFacts, atSpot: boolean): string {
  return `${hereName(r, atSpot)} · ${donorShare(r)}`;
}

/* ----------------------------------------------------------------- estimate ---- */

/** The headline: what the water is doing, before any number. Under Change, what it is expected to do. */
export function estimateHeadline(e: Estimate, horizon: Horizon = 0): string {
  return horizon === "change" ? changeHeadline(changeRatio(e.percentile)) : standingHeadline(standing(e.percentile));
}

/**
 * "Less water than on 8 of 10 days at this time of year. We are fairly sure of the estimate. The estimate comes from 2 nearby
 * gauges."
 */
export function estimateSentence(e: Estimate, horizon: Horizon, changeEnds?: { from: number; to: number }, far = false): string {
  if (horizon === "change")
    return changeSentence(changeRatio(e.percentile), e.plusMinus, e.donors, changeEnds, far);
  const w = inTen(e.percentile);
  // Today's number is an ESTIMATE from other gauges, never a reading at this spot.
  const noun = horizon === 0 ? "estimate" : "forecast";
  return `${w.charAt(0).toUpperCase()}${w.slice(1)}. ${far ? "" : `${confidenceSentence(e.plusMinus, noun)} `}`
    + `The ${noun} comes from ${nearbyGauges(e.donors)}.`;
}

const DAY_MS = 86_400_000;

/**
 * "Less water than on 7 to 9 of 10 days in early September". (T1843) No land area: the model's number for a spot is not one to print.
 *
 * `day` is the CHOSEN day — today on a live sheet, the visit on a saved spot — never the
 * clock read here; the horizon moves it forward to the day the forecast is for.
 */
export function estimateRange(e: Estimate, day: Date, horizon: Horizon): string {
  const [lo, hi] = interval(e);
  return horizon === "change" ? changeRange(lo / 100, hi / 100)
    : `${daysRange(lo, hi)} in ` + seasonPhrase(new Date(day.getTime() + aheadDays(horizon) * DAY_MS));
}

/** Some donors had no route to draw. Null when every one was placed. */
export function unplacedNote(missing: number): string | null {
  if (missing <= 0) return null;
  return `The app could not show ${missing} of these gauges on the map. They still count `
    + "in the estimate.";
}

/** A short record, said once, when the answer actually leans on one. */
export function shortRecordNote(rows: readonly DonorFacts[]): string | null {
  const voting = rows.filter(donorVotes);
  const lean = voting.reduce((a, r) => a + (r.years < 10 ? r.weight : 0), 0);
  if (!voting.length || lean < 0.5) return null;
  const fewest = Math.min(...voting.filter((r) => r.years < 10).map((r) => r.years));
  return `Most of this estimate comes from a gauge with only ${fewest} ${fewest === 1 ? "year" : "years"} `
    + "of data. With so few years, \"normal for this week\" is only a rough guess. "
    + "The few years of data are one reason the range above is wide.";
}

/** A dam, said once — only about a number being shown, so only for a reporting gauge. */
export function regulatedNote(rows: readonly DonorFacts[]): string | null {
  return rows.some((r) => r.regulated && donorCounted(r))
    ? "A dam controls this water. The reading is real. But dam releases change the reading "
      + "as much as the weather does. A low river here can mean the dam gate is shut, "
      + "not that the weather is dry."
    : null;
}

/** The tide, in one sentence — `tidalNote`'s words. */
export const TIDAL_NOTE = "The tide reaches one of these gauges. That gauge's level goes up and down with the tide. "
  + "Water pushed back from downstream also moves that level. The level is not only from this river.";

/**
 * THE TIDE, said once (T78; owner 2026-10-22: "In the Level view, check and disclose tidal or backwater influence
 * where the record shows it"). LEVEL ONLY — the Flow view never mixes in a stage — and, like the dam, only about a
 * number being shown: a reporting member whose station the release flags tidal (`gauge.tidal`, HYDAT's tidal remarks
 * + data/curated/gauges/tidal_stations.json). The flag rides on the member's route, so the line appears once routes are in.
 */
export function tidalNote(rows: readonly DonorFacts[], quantity: "discharge" | "level"): string | null {
  return quantity === "level" && rows.some((r) => r.route?.tidal === true && donorCounted(r))
    ? TIDAL_NOTE : null;
}

/** A lake's standing backwater, in one sentence — `backwaterNote`'s words. */
export const BACKWATER_NOTE = "One of these gauges is where a lake meets the river. Its level goes up and down "
  + "with the lake as well as with this river.";

/**
 * A LAKE'S STANDING BACKWATER, said once (T160; Q49 decided 2026-10-23 under the owner's T78 rule: "disclose tidal or
 * backwater influence where the record shows it"). Its own sentence, never the tide's: 08HB074's record says "variable
 * backwater from Comox Lake", not the tide. LEVEL ONLY, and only about a number being shown — a reporting member whose
 * station the release flags (`gauge.backwater`, data/curated/gauges/backwater_stations.json, checked against HYDAT).
 */
export function backwaterNote(rows: readonly DonorFacts[], quantity: "discharge" | "level"): string | null {
  return quantity === "level" && rows.some((r) => r.route?.backwater === true && donorCounted(r))
    ? BACKWATER_NOTE : null;
}

/** The words a diversion gauge carries in the map's key (T696): "08GC005 · 70% · measures a diversion". */
export const DIVERSION_WORDS = "on a canal";

/** A diversion gauge, in one sentence — `diversionNote`'s words. */
export const DIVERSION_NOTE = "One of these gauges is on a canal. The canal takes water out of the river. "
  + "The gauge shows the water in the canal, not all of the river.";

/**
 * A GAUGE ON A DIVERSION, said once (T696; owner 2026-11-12, RULINGS P54: "Canal gauge also serves river", then "Show
 * 08GC005 above the canal"). Flow and Level alike — the canal's discharge and its stage are both the canal's — and, like
 * the dam, only about a number being shown: a reporting member whose station the release flags (`gauge.diversion`,
 * data/curated/gauges/diversion_stations.json, checked against HYDAT).
 */
export function diversionNote(rows: readonly DonorFacts[]): string | null {
  return rows.some((r) => r.route?.diversion === true && donorCounted(r)) ? DIVERSION_NOTE : null;
}

/** (T296) The caution under an answer read only through a lake — `throughLakeNote`'s words. */
export const THROUGH_LAKE_WORDS = {
  /** Every counted gauge on one side of one named lake: "Measured below Pitt Lake — …". */
  named: (side: "below" | "above", lakeName: string) =>
    `Measured ${side} ${lakeName}. The lake makes river changes slower and smaller. Use this estimate only as a rough guide.`,
  /** Otherwise (an unnamed lake, or gauges across different lakes or sides). */
  general: "Measured across a lake. The lake makes river changes slower and smaller. Use this estimate only as a "
    + "rough guide.",
} as const;

/**
 * A GAUGE REACHED THROUGH A LAKE, said once (T296, owner 2026-10-29): where EVERY gauge counted in the answer reaches
 * this water through a lake, the answer is still theirs at full weight (they are all there is: the upper Pitt above Pitt
 * Lake), and the reader is told the lake smooths what they show. Where a gauge with no lake between also counts, the
 * through-lake ones already weigh almost nothing (`lakeDamped`) and nothing is said. Rides on the routes, so it appears
 * once they are in.
 */
export function throughLakeNote(rows: readonly DonorFacts[]): string | null {
  const counted = rows.filter(donorCounted);
  if (!counted.length || !counted.every((r) => r.route?.throughLake === true)) return null;
  const first = counted[0]!.route!;
  const one = first.lakeName && first.lakeSide
    && counted.every((r) => r.route!.lakeName === first.lakeName && r.route!.lakeSide === first.lakeSide);
  return one ? THROUGH_LAKE_WORDS.named(first.lakeSide!, first.lakeName!) : THROUGH_LAKE_WORDS.general;
}

/** The donors disagree by more than 25 points. */
export function disagreeNote(e: Estimate, horizon: Horizon = 0): string | null {
  if (!(e.spread > 25)) return null;
  if (horizon === "change")
    return "These gauges do not agree. The range above covers what all of them expect. The range is not their average.";
  return `These gauges differ by ${Math.round(e.spread)} points. Different parts of this watershed are doing `
    + "different things. The range above covers what all the gauges say. The range is not their average.";
}

/* ---------------------------------------------------------- a gauge's reading ---- */

/** The two quantities a station reports — the data layer's `Parameter`. */
export type ShownQuantity = "discharge" | "level";

/** Anything that may carry the feed publisher's declared quantity: a reading, an index row, a saved spot's reading. */
export interface DeclaresQuantity { readonly parameter?: ShownQuantity | null }

/**
 * WHICH QUANTITY A STATION'S READING SHOWS (T106) — the ONE place the app answers it.
 *
 * The feed publisher decides it (the feeds worker's `shownParameter`, `parameter`: discharge where the station has a
 * discharge envelope and a discharge, else level) and its `percentile` is about that quantity. So this READS the
 * declaration and never infers it from which values are present: 08ME030 reports both and declares level, and the
 * sheet used to print its 5.46 m³/s beside the LEVEL percentile.
 *
 * A record with no declaration was written before the publisher wrote one (an old feed file, a spot saved before
 * T106) and reads as discharge — the publisher's own default, and what every such record was shown as.
 */
export function shownParameter(row: DeclaresQuantity): ShownQuantity {
  return row.parameter ?? "discharge";
}

/** The reading's value in one quantity; null when the station did not report it. */
export function readingIn(row: { readonly discharge?: number | null; readonly level?: number | null },
                          quantity: ShownQuantity): number | null {
  return (quantity === "level" ? row.level : row.discharge) ?? null;
}

/** "AT VEDDER RIVER AT VEDDER CROSSING" — whose reading it is, before the number. */
export function readingHeading(name: string): string {
  return `AT ${name.toUpperCase()}`;
}

/** The stage, beside a discharge. */
export function stageLine(level: number): string {
  return `${figureIn(level, "level")} ${CONDITIONS_WORDS.unit.level} water level`;
}


/* ------------------------------------------------------------------ the chart ---- */

/** What the chart is of, for its accessible label. */
export function chartLabel(span: ChartSpan): string {
  return span === "72h" ? "the last 72 hours" : span === "week" ? "the last 7 days"
    : "the whole year compared with past years";
}

/** Why the chart is empty. */
export function noChartSentence(span: ChartSpan): string {
  return span === "year"
    ? "The app cannot show the whole year for this gauge. This gauge has no range of past years for the Flow or Level you chose."
    : "The app has no recent readings from this gauge.";
}

export interface ForecastRunFacts { model: string; horizonDays: number }

/**
 * When the run was made, beside what it says — LOCAL AND LABELLED (P16), in the same form as
 * the reading's "observed" (`localStamp`). It printed the ISO string's own clock unlabelled,
 * then labelled UTC; neither is the reader's clock. A time that does not parse is left out
 * rather than guessed. `zone` is for tests; left out, it is the device's.
 *
 * A run past the forecast's line in THE ONE staleness table (`STALE_AFTER.forecast`, staleness.ts — (T347) the next
 * working day's issue plus half a day: the models issue on working days) says "likely out of date" after it, the same words the Data block's badge uses.
 * `now` is for tests; left out, it is the device's clock.
 */
export function forecastRunLine(run: ForecastRunFacts & { issuedAt: string },
                                zone?: string, now: number = clockNow()): string {
  const t = Date.parse(run.issuedAt);
  const when = Number.isFinite(t) ? ` made ${localStamp(t, zone)}` : "";
  const old = Number.isFinite(t) && byWeekdays(t, now) === "stale" ? ` · ${CONDITIONS_WORDS.runOld}` : "";
  return `${run.model} forecast${when} · ${run.horizonDays} ${run.horizonDays === 1 ? "day" : "days"} ahead${old}`;
}

/* ------------------------------------------------------------- the read-out ---- */

export interface ReadoutFacts {
  /** The sample's instant (epoch ms). */
  t: number;
  value: number;
  unit: string;
  /** (T830) Which quantity the value is: a level is written to `LEVEL_DECIMALS` places (`figureIn`). */
  quantity: "discharge" | "level";
  /** A measurement, or a model's forecast — never said the same way. */
  kind: "reading" | "forecast";
  /** A daily series names the day only; an hourly one the minute. */
  daily: boolean;
  /** The record's median for that date, where the chart has a band. */
  median?: number | null;
}

/** (T1568) the read-out under the finger, in pieces. */
export interface ChartReadout { what: string; when: string; norm: string | null }

/**
 * THE VALUE UNDER THE FINGER, in three pieces, the value first (T1568): what "4.12 m³/s" (a forecast step: "4.12 m³/s forecast"), when
 * "2026-10-20 at 14:00 PDT", and the median "middle level 10.6" (T1343: said plainly; null when none). Local and labelled (P16); a
 * daily mean says its day and no clock.
 */
export function chartReadout(f: ReadoutFacts, zone?: string): ChartReadout {
  // A DAILY SAMPLE NAMES A CALENDAR DAY, stamped "YYYY-MM-DD" (UTC midnight): it is said as that day, never pushed
  // into the evening before by a time zone.
  const when = f.daily ? new Date(f.t).toISOString().slice(0, 10) : localStamp(f.t, zone);
  const what = `${figureIn(f.value, f.quantity)} ${f.unit}${f.kind === "forecast" ? " forecast" : ""}`;
  const norm = f.median != null && Number.isFinite(f.median) ? `middle level ${figureIn(f.median, f.quantity)}` : null;
  return { what, when, norm };
}

/** (T1568) the read-out said whole in one line, as a screen reader hears it: "2026-10-20 at 14:00 PDT · 4.12 m³/s · middle level 10.6". */
export const chartReadoutLine = (r: ChartReadout): string => `${r.when} · ${r.what}${r.norm ? ` · ${r.norm}` : ""}`;

/** The forecast's label on the chart. */
export function forecastChartLabel(run: ForecastRunFacts): string {
  return `${run.model} · ${run.horizonDays} days`;
}

/** A model in the picker. */
export function forecastModelOption(run: ForecastRunFacts): string {
  return `${run.model} · ${run.horizonDays}d`;
}

/** A chart mark's legend entry: "● Today". */
export const chartMarkLine = (label: string): string => `● ${label}`;
