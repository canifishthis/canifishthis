/**
 * (T1315, owner 2026-11-30: design B, "its own page, three steps") THE ADD FLOW'S WORDS: the step bar, the three steps'
 * headings, the three ways to say where, the saved spots for another visit, the spot's form and the visit's. One table,
 * so the page and its tests say the same; what is shared with other screens stays in its own table (`SPOT_WORDS`,
 * `CLARITY`, `RATING`, `FOLDER_WORDS`).
 */

import { latLon } from "./grouped";

export const ADD_SPOT_WORDS = {
  title: "Add",
  /** (T2097, owner 2026-12-28) a visit to a saved spot: the page's title, over the spot's name */
  visitTitle: "Add a visit",
  /** the step bar, in order */
  steps: ["1 Where", "2 The spot", "3 This visit"],
  /** a screen reader's name for one step ("2 The spot, step 2 of 3, current"): it carries the words the step shows */
  stepLabel: (n: number, name: string, now: boolean) => `${name}, step ${n} of 3${now ? ", current" : ""}`,
  cancel: "Cancel", back: "Back", next: "Next",

  /** (T2099, owner 2026-12-28) the pin beside Share on a water's page, for a screen reader */
  here: "Save a spot here",

  // 1 Where
  where: "Where is the new spot?",
  mine: "At my location",
  /** the row's detail: the phone's location is read once, and only while the app is open (T1315 #3) */
  mineDetail: "Uses the phone's location once, only while the app is open",
  mineBusy: "Finding your location…",
  pick: "Pick on the map",
  pickDetail: "Tap the water, then the exact place",
  coords: "Enter coordinates",
  coordsDetail: "Decimal degrees, or degrees and minutes",
  /** the saved spots, for another visit */
  another: "Or another visit to a saved spot",
  visit: "+ Visit",
  visitLabel: (title: string) => `Add a visit to ${title}`,
  allSpots: "All saved spots",
  allSpotsLabel: "All saved spots",
  /** a saved spot's line: its water, and how far it is from the phone only where the phone has said (never invented) */
  spotLine: (water: string | null, away: string | null) => [water, away].filter((x) => x).join(" · "),
  away: (distance: string) => `${distance} away`,

  // Enter coordinates
  coordsTitle: "Enter coordinates",
  coordsHint: "Type a latitude and a longitude, like 49.0975, -121.9671 or 49°5.85'N 121°58.03'W",
  coordsField: "Coordinates",
  coordsUse: "Use this point",
  /** the point, said, once it parses */
  coordsFound: (text: string) => `Found ${text}`,

  // Pick on the map
  pickWater: "Tap the stream or lake your spot is on",
  /** a point is down but no water yet: why Next waits (the gauge and the readings come from the water) */
  pickNeed: "Pick the water for this spot. The gauge and readings come from that water.",
  pickPoint: "Tap the exact place",
  pickPointMove: "Tap where the pin goes",
  pickChose: "Water picked",
  pickNoWater: "No water picked",
  pickWaterDo: "Pick the water",
  pickWaterChange: "Change the water",
  pickUseWater: "Use this water",
  /** the water tapped could not be read (the release is unreadable): said, and the tap can be made again */
  pickFailed: "The water you tapped could not be read, so it was not picked. Tap it again.",

  // 2 The spot
  moveThePin: "Move the pin",
  /** step 2's parking block heading (the spot page says just "Parking") */
  parkingTitle: "Where you park (optional)",
  unnamedWater: "Water not picked",
  name: "Name",
  nameHint: "Name this spot",
  about: "About this spot",
  aboutHint: "How to get in, where fish stay, what to bring. This note belongs to the spot, not to one day.",
  folder: "Folder",
  folderLabel: "Choose the folder",
  folderNone: "Not in a folder",
  /** the folders file could not be read: said, and the spot is kept out of a folder meanwhile */
  foldersUnreadable: "Your folders could not be read, so this spot will not be put in one.",

  // 3 This visit
  when: "When were you there?",
  pickDay: "Pick a day…",
  /** the day's text under the chips, once a day is picked by the arrows */
  earlierDay: "Earlier day", laterDay: "Later day",
  arrived: (hour: string) => `Arrived about ${hour}`,
  earlierHour: "Earlier hour", laterHour: "Later hour",
  rate: "How good was the day?",
  clarity: "Water clarity",
  rateLabel: (n: number, word: string) => `${n} of 5, ${word}`,
  rateClear: (n: number) => `${n} stars, press again to clear`,
  clarityLabel: (n: number, word: string) => `${n} of 5 drops, ${word}`,
  notes: "What happened this day",
  notesHint: "What you caught, what worked, what the water was like",
  save: "Save spot and visit",
  saveVisit: "Save visit",
  /** (T1317 E) beside the save on a new spot: the spot alone, with no visit */
  skip: "Save spot only",
  skipLabel: "Skip this visit and save the spot only",
  /** asked when step 3 holds a day, stars, clarity, notes or photos: they are the visit's, and a skip does not save them */
  skipAsk: {
    label: "Save the spot without this visit?",
    title: "Save the spot without this visit?",
    detail: "The day, stars, clarity, notes and photos you added for this visit are not saved. The spot is saved.",
    keep: "Keep the visit",
    go: "Save spot only",
  },
  /** (T2097) asked before a half-written visit is left; the buttons are the spot question's */
  visitAsk: {
    title: "Discard this visit?",
    detail: "The day, stars, notes and photos you added will be deleted. The spot stays.",
  },
  reading: "Reading the water",
  /** a save with no place set (the steps never allow it): said, never a button that does nothing */
  noPoint: "This spot has no place yet, so it was not saved. Go back to step 1 and say where it is.",
  /** a visit asked for a spot that is gone (deleted while this page was open) */
  spotGone: "That spot is no longer saved, so the visit could not be added.",
  /** said under the day */
  recorded: "The weather and the flow are recorded for this day.",
} as const;

/** The Where step's line under the map: "Lake Name · 49.0974, -121.9675"; "Water not picked · …" when none is. */
export const addWhereLine = (name: string | null | undefined, p: { lat: number; lon: number }): string =>
  [name ?? ADD_SPOT_WORDS.unnamedWater, latLon(p)].join(" · ");

/**
 * (T2039) A spot that was being written when the phone ended the app, offered at the next start (the owner's pick, 2026-12-28).
 * The buttons are the add page's own ("Keep adding", "Discard").
 */
export const UNFINISHED_SPOT_WORDS = {
  spot: "You did not finish a spot",
  visit: "You did not finish a visit",
  line: (name: string | null) => (name ? `The app kept what you wrote for ${name}.` : "The app kept what you wrote."),
} as const;
