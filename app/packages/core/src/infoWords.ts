/**
 * (T1332 stage C) THE INFO CARD'S WORDS, every one: the answer tiles (owner's pick "B+A", 2026-11-30), "Fish seen here",
 * the sea-run reach (R3), "Along the river", the fish runs table (F5) and its lanes (G1), the "More about this …" fold
 * and the access marks' cluster badges. The sentences are composed by `infoCard.ts`, `infoReach.ts`, `infoAlong.ts`,
 * `infoRuns.ts` and `infoAccess.ts` from these, and their tests pin each finished string (AGENTS 33).
 *
 * The looks page the owner picked from (T1332 ## Owner) holds most of them word for word; a word that page did not have
 * is marked NEW here, for the owner's review.
 */
import { LICENCES } from "./sources.generated";
import { dotted, plural } from "./format";
import { grouped } from "./grouped";

/** A count and its noun: "1 launch", "3 launches". */
const counted = plural;

/** "a", "a and b", "a, b and c". */
const listWords = (xs: readonly string[]): string =>
  xs.length <= 1 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`;

/** the tag word for a figure a model gives (T1401, owner: "Estimate"), in the tag and in the screen reader's line */
const MODELLED_WORD = "Estimate";

export const INFO_CARD_WORDS = {
  /** the ESTIMATE tag (the Badge draws it in caps) a tile (August water, sea-run reach) and the reach legend carry */
  modelled: MODELLED_WORD,
  /** the mark on an OpenStreetMap value, and the credit said wherever one is shown */
  osmMark: "†",
  osmCredit: `† ${LICENCES.odbl.attribution}.`,
  /** the water-facts file is there and could not be read: said in place of the tiles, never an empty page (W46) */
  factsFailed: "The app cannot show the facts for this water. The app could not read the facts file. This is an error in the app. The facts are not missing.",

  /** (T1658, owner 2026-12-22, picked) over a lake part's facts, and in the small print under them: they are the whole lake's, and the size is the part's own */
  wholeLake: (lake: string) => `These facts are for all of ${lake}. The size is for this part only.`,

  tiles: {
    /** (T1401, owner 2026-12-04 "A: plain names, tight boxes") a tile's name is a plain label, never a question */
    deep: "Deepest",
    big: "Size",
    /** (T2123, owner 2026-12-28) a river's: its length is the big answer, the size in words under it */
    long: "Length",
    clear: "See down to",
    launch: "Boat launch",
    road: "Road",
    camping: "Camping",
    august: "Water in August",
    seaRun: "Salmon go up",
    /** (T1401 review) the same tile when steelhead go farther, or only steelhead are modelled: the label names the fish
     *  whose reach the big answer is, so the tile never says salmon reach water only steelhead reach. NEW: a proposal */
    seaRunSteelhead: "Steelhead go up",
    /** NEW: the deepest figure is the chart's deepest line (no survey holds one) */
    chartLine: "deepest chart line",
    /** (T1401) the Secchi depth said as a band: under 2 m, 2 to 5 m, over 5 m */
    clarity: { cloudy: "cloudy", fairly: "fairly clear", clear: "clear" },
    /** (T1869, Dawson 2026-12-24, r42-along-2) under the length of a river whose mouth is outside B.C. */
    inBc: "in B.C.",
    /** (T2212) small, under a clarity: when it was measured */
    inYear: (year: number) => `in ${year}`,
    /** (T2123, owner 2026-12-28) a depth's year, never the year alone */
    measured: (year: number) => `measured ${year}`,
    atMouth: "at the mouth",
    /** (T1931, Dawson 2026-12-25, q-words-96) in its place on a river whose mouth is outside B.C. */
    atBorder: "at the B.C. border",
    /** NEW: the warmest reach's modelled August temperature, beside the mouth's */
    warmest: (temp: string) => `warmest ${temp}`,
    publicLaunches: (n: number) => `${grouped(n)} public`,
    /** NEW: a public dock / marina at the water, said under the launches */
    dockToo: "dock too",
    marinaToo: "marina too",
    road2wd: "2WD",
    road4wd: "4WD",
    /** (T1846) Rec Sites' "trail or boat access only" is about ONE recreation site, never the water: Roberts Lake lies beside Highway 19 */
    recSiteWay: "Recreation site",
    roadTrail: "Trail or boat",
    /** (T1401) what each road class means, plain and short, under the answer */
    roadSub: { "2wd": "a normal car is fine", "4wd": "you need a 4WD truck", trail_or_boat: "a road may reach the water in other places" },
    sites: (n: number) => counted(n, "site", "sites"),
    recSite: "rec site",
    /** (T1354, owner 2026-12-01) a BC Parks park with camping holds the water or comes within 50 m of it (the feed has
     *  no campground point: the park, not a campground, is near) */
    parkCampground: "In a BC Park with camping",
    /** (T1939, r51-facts-4, Dawson 2026-12-25) the water is not in the park, only within 50 m of it: 64 lakes said "In".
     *  The park by its name ("We want name in 1.1.0"); a release without the names says "a BC Park" */
    parkCampgroundNear: (park: string | null) => (park ? `Near ${park}, which has camping` : "Near a BC Park with camping"),
    /** (T1354, T1401) a BC Park with camping too, beside Rec Sites camp sites */
    recSiteAndPark: "rec site and BC Park",
    /** the caption under an access tile: what was asked, and whose */
    accessSubjects: { launch: "boat launches", road: "road access", camping: "camping" },
    accessCaption: (subjects: readonly string[], sources: readonly string[]) => {
      const s = listWords(subjects);
      return sources.length ? `The app shows ${s} at public sites only. The sites come from ${listWords(sources)}.` : `The app shows ${s} at public sites only.`;
    },
    recSitesSource: "BC Recreation Sites and Trails",
    bcParksSource: "BC Parks",
  },

  /** the screen reader's one line for a tile: its label, answer and sub line, and ESTIMATE when it is; a label is a plain
   *  name now, not a question, so a stop ends it ("Size. 5,641 ha."), or the reader runs the two together */
  tileLabel: (question: string, answer: string, sub: string | null, modelled: boolean) =>
    `${question}${/[?.:]$/.test(question) ? "" : "."} ${answer}.${sub ? ` ${sub.charAt(0).toUpperCase()}${sub.slice(1)}.` : ""}${modelled ? ` ${MODELLED_WORD}.` : ""}`,

  fish: {
    title: "Fish seen here",
    head: "Fish",
    lastSeen: "last seen",
    spawning: "spawning",
    /** (T2212) in the year's place, for a fish put in since */
    stocked: (year: number) => `stocked ${year}`,
    caption: "Seen in Known BC Fish Observations. A fish not listed may still be here.",
    /** NEW (screen reader) */
    label: (name: string, year: number | null, spawn: boolean, stocked: string | null = null) =>
      `${name}.${stocked ? ` S${stocked.slice(1)}.` : year !== null ? ` Last seen ${year}.` : ""}${spawn ? " Seen spawning." : ""}`,
  },

  reach: {
    whole: (noun: string) => `Whole ${noun}`,
    lower: (km: string) => `Up to ${km} km`,
    /** NEW: a lower limit the model puts off the main stem (no km to say) */
    lowerPart: "Lower part",
    cannot: "Cannot swim up",
    /** the nearer fish's own limit, under the farther one's */
    to: (fish: string, km: string) => `${fish} up to ${km} km`,
    /** NEW */
    toPart: (fish: string) => `${fish} reach only the lower part`,
    /** NEW */
    cannotSub: (fish: string) => `${fish} cannot swim up`,
    /** NEW: both fish reach the same */
    both: "salmon and steelhead",
    /** NEW: one fish answered by the model, the other not */
    onlyModelled: (fish: string, other: string) => `${fish} (no estimate for ${other})`,
    salmon: "salmon",
    steelhead: "steelhead",
    /** (owner 2026-11-30 "B: a small table", "readable for someone with ESL") the reach as a small table: a heading, then
     *  one row per answered fish, salmon first ("Salmon" | "Up to 16.1 km"); plain words, no idioms */
    table: {
      title: "How far fish can swim up",
      whole: (noun: string) => `The whole ${noun}`,
      upTo: (km: string) => `Up to ${km} km`,
      lowerPart: "Only the lower part",
      none: "Cannot swim up",
    },
    dam: (noun: string) => `There is a dam on this ${noun}. Fish may not get past the dam. The app's fish map does not include dams.`,
    note: "The app's fish map comes from known barriers. The fish map is not a count of fish.",
    /** the map card's legend: the dark shade, the light one */
    legend: { both: "salmon and steelhead", steelheadOnly: "steelhead only", salmonOnly: "salmon only",
              salmon: "salmon", steelhead: "steelhead" },
  },

  along: {
    title: (noun: string) => `Along the ${noun}`,
    /** (owner 2026-11-30 "B") the list's km column: its heading, then each row's km on the right */
    kmHead: "km from the mouth",
    /** a row: the thing's name (or what it is), then what it is and how high in small words under it */
    falls: "Falls",
    dam: "Dam",
    fishway: "Fishway",
    /** NEW: a lake on the main stem core has no name for */
    aLake: "A lake",
    kind: { falls: "falls", dam: "dam", fishway: "fishway" },
    throughLake: (noun: string) => `the ${noun} flows through the lake`,
    high: (h: string) => `${h} high`,
    caption: "Some fishways may be missing from this list.",
    summary: { falls: (n: number) => `${n} falls`, dams: (n: number) => counted(n, "dam", "dams"),
               fishways: (n: number) => counted(n, "fishway", "fishways"), lakes: (n: number) => counted(n, "lake", "lakes") },
    /** NEW (screen reader) */
    label: (n: number, km: string, words: string, sub: string | null) => `${n}. ${km} km from the mouth: ${words}${sub ? `, ${sub}` : ""}.`,
  },

  more: {
    title: (noun: string) => `More about this ${noun}`,
    meanDepth: "Average depth",
    elevation: "Elevation",
    shoreline: "Shoreline",
    shoal: "Shallow shoal",
    shoalValue: (pct: number) => `${pct}% of the lake`,
    survey: (year: number) => `${year} survey`,
    report: "Lake survey report",
    /** NEW */
    dock: "Public dock",
    marina: "Public marina",
    yes: "Yes",
    drainage: "Drainage area",
    /** NEW (T1687) */
    sqMiles: "sq mi",
    atMouth: (h: string) => `${h} at the mouth`,
    /** (T1931) as the tile's `atBorder` */
    atBorder: (h: string) => `${h} at the B.C. border`,
    atSource: (h: string) => `${h} at the source`,
    /** NEW */
    rapids: "Rapids",
    fromMouth: (km: string) => `${km} km from the mouth`,
    summary: {
      mean: (depth: string) => `Average ${depth}`,
      shoal: (pct: number) => `shoal ${pct}%`,
      elevation: (height: string) => `elevation ${height}`,
      shoreline: (km: string, mark = "km") => `shoreline ${km} ${mark}`,
      report: "survey report",
      dock: "public dock",
      marina: "public marina",
      drains: (area: string) => `Drains ${area}`,
      rise: (mouth: string, source: string) => `${mouth} to ${source}`,
      rapids: (n: number) => `${n} named rapids`,
    },
  },

  runs: {
    title: "Fish runs here",
    caption: "Tap a fish to see its runs. A run shows dates, spawning or passing, and DFO counts.",
    /** (T1849) the fish map says that these fish cannot get into this water, and a run of them is listed all the same */
    doubt: (fish: string, noun: string) => `Not sure: ${fish} may not get up this ${noun}.`,
    /** ... said whole, above the runs once they are opened */
    doubtWhy: (fish: string, noun: string) =>
      `The app's fish map says that ${fish} cannot swim up this ${noun}. The runs below can be for a bigger area, or from old counts.`,
    /** the season key's names (the colours are named, never a swatch alone); (T2144) a run with no season's name is a "run" */
    season: { "early": "early", "spring": "spring", "early summer": "early summer", "summer": "summer", "fall": "fall",
              "late": "late", "winter": "winter", "other": "run" },
    /** the one lane of a fish whose runs carry no season */
    run: "Run",
    other: "Other",
    monthLetters: ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"] as const,
    /** NEW (T1688): a fish whose runs here come back in odd (or even) years only */
    brood: { odd: "Odd years only", even: "Even years only" },
    /** NEW: a lane in every month */
    allYear: "all year",
    /** NEW (screen reader): the fish row */
    label: (name: string, now: string, lanes: readonly string[]) => `${name}. ${now}.${lanes.length ? ` ${lanes.join("; ")}.` : ""}`,
    lane: (name: string, months: string) => `${name}: ${months}`,
    /** NEW: the day the table's line marks, said under the table ("Sep 13–17") */
    dayMark: (days: string) => `The line marks ${days}`,
    /** NEW (screen reader): the day line on a lane's bar */
    dayAt: (days: string) => `Day shown: ${days}`,
  },

  access: {
    /** a single mark's kind; a cluster's counts */
    kind: { launch: "boat launch", dock: "dock", marina: "marina", camp: "campground" },
    count: {
      launch: (n: number) => counted(n, "launch", "launches"),
      dock: (n: number) => counted(n, "dock", "docks"),
      marina: (n: number) => counted(n, "marina", "marinas"),
      camp: (n: number) => counted(n, "campground", "campgrounds"),
    },
    sep: " · ",
    /**
     * (T1354, owner 2026-12-01 "Shorter") OpenStreetMap launches, docks and marinas next to private land: one line under
     * the access tiles, never counted as public. One point: its kind; more: each kind's count ("2 boat launches and 1
     * marina"). On the map they wear their own brown mark, and `privateKey` is its line in the key under the map (NEW).
     */
    possiblyPrivate: {
      one: (kind: string) => `A ${kind} here may be private. The ${kind} is next to private land.`,
      many: (counts: readonly string[]) => `${listWords(counts)} here may be private. Each one is next to private land.`,
      count: {
        launch: (n: number) => counted(n, "boat launch", "boat launches"),
        dock: (n: number) => counted(n, "dock", "docks"),
        marina: (n: number) => counted(n, "marina", "marinas"),
        camp: (n: number) => counted(n, "campground", "campgrounds"),
      },
      privateKey: "may be private",
    },
  },
} as const;

/** The depth section's one-line summary: "43 m · 2019"; one part alone; null when it has none. */
export const infoDepthSummary = (deepest: string | null | undefined, year: string | null | undefined): string | null =>
  dotted([deepest, year]) || null;

