/**
 * (T60, T180) THE WORDS OF THE SPOT SCREENS that were typed in their components — one table per screen: the spot
 * itself (SpotScreen), adding one (SpotCapture), its confirm (spot/Confirm), what it recorded (spot/Record and the
 * weather window), and the Spots list. Started with the one FIGURE (the weather window's column heads, an hour either
 * side of the visit) so that no component types a number of its own (`tools/data-vs-ui.test.ts`).
 */
import { standingLong } from "./standing";
import { NO_GAUGE_SENTENCE } from "./gaugeSide";
import { LOCATION_WHILE_OPEN } from "./mapRail";
import mapApps from "./mapApps.json" with { type: "json" };
export const SPOT_WINDOW = {
  /** The column heads: the hour before, the visit, the hour after. */
  before: "−1 h", at: "visit", after: "+1 h",
  /** The rows: the four measures across the three hours. */
  cloud: "Cloud", pressure: "Pressure", humidity: "Humidity", temp: "Temp",
} as const;

/** (T1732) What was asked of a saved spot and could not be written. Proposed words: Dawson has not agreed to them yet. */
export const SPOT_NOT_DONE = {
  deleted: "This spot was not deleted. Try again.",
  visitDeleted: "This visit was not deleted. Try again.",
  moved: "This spot was not moved. Try again.",
} as const;

/** One saved (or being-saved) spot: the header's links, the title and notes fields, the refresh row, the save button. */
export const SPOT_WORDS = {
  back: "Back",
  /** where a viewed spot's ‹ goes when the caller does not say (the Spots tab) */
  spots: "Spots",
  cancel: "Cancel", cancelEditing: "Cancel editing",
  edit: "Edit", editSpot: "Edit spot",
  delete: "Delete", deleteSpot: "Delete spot",
  name: "Name this spot",
  addTitle: "Add a title",
  refresh: "Refresh", refreshSpot: "Refresh this spot",
  showOnMap: "Show on map",
  notes: "Notes",
  notesHint: "What happened, what you used, what the water looked like",
  /** (T1317) the spot's own description, apart from any visit's notes (owner: "with parking etc seperate from visit") */
  about: "About this spot",
  aboutHint: "How to get there, where to stand, what to know",
  noNotes: "None.",
  save: "Save spot", saveChanges: "Save changes",
  /** (T284) the page's three headed blocks: the day as it was, what the person added, how the next days compare */
  thatDay: "That day", added: "What you added", nextDays: "The next few days",
  /** (T819 item 5) the draft's record, folded to one card: its open and close, and what the card says it holds */
  showRecord: "Show the record", hideRecord: "Hide the record",
  recordDetail: "The flow and weather at this time, and for the week before.",
  /** where a spot has nothing added yet */
  nothingAdded: "No notes or photos yet.",
  /** (T310) where to park: a fact of the spot (every visit's), shown on the page and as a P on the map */
  parking: "Parking", noParking: "No parking added.",
  /** (T819 item 14) a spot's parking, said plainly (its coordinates small under it) */
  parkingSaved: "Parking saved",
  parkingHere: "Use my location", parkingPick: "Pick on the map", parkingRemove: "Remove parking",
  directions: "Directions", directionsLabel: "Directions to the parking, in your maps app",
  parkingNoFix: `Could not find your location. ${LOCATION_WHILE_OPEN}`,
  pickParking: "Where do you park?", pickParkingDetail: "Tap the map where you leave the car.",
  parkingUse: "Use this point",
} as const;

/**
 * (T1334, owner 2026-11-30) SPOT FOLDERS: flat, one folder per spot; the place of a spot in none is "Not in a folder".
 * A deleted folder's spots go there, never deleted.
 */
export const FOLDER_WORDS = {
  none: "Not in a folder",
  emptyName: "A folder needs a name.",
  taken: (name: string) => `There is already a folder called ${name}.`,
  gone: "That folder is no longer there.",
} as const;

/** "1 spot", "4 spots": a folder's count. */
const spotCount = (n: number): string => (n === 1 ? "1 spot" : `${n} spots`);

/**
 * (T1334, owner 2026-11-30: list look A, "folder rows on top") THE SPOTS LIST'S FOLDERS AND A FOLDER'S PAGE. Plain short
 * sentences. A folder holds spots; deleting one never deletes a spot.
 */
export const SPOT_FOLDER_WORDS = {
  heading: "Folders",
  newFolder: "New folder", newFolderLabel: "Make a new folder",
  count: spotCount,
  /** a folder's row, said aloud */
  rowLabel: (name: string, n: number): string => `${name}. ${spotCount(n)}. Opens the folder.`,
  /** the heading over the spots in no folder: "Not in a folder · 3" */
  looseHeading: (n: number): string => `${FOLDER_WORDS.none} \u00b7 ${n}`,
  /** a row's long press, and what it opens */
  moveLabel: (title: string): string => `Move ${title} to a folder`,
  /** the folder's page */
  back: "Spots", backLabel: "Back to the Spots list",
  more: "Folder menu",
  rename: "Rename folder", moveIn: "Move spots in", delete: "Delete folder",
  /** under Delete in the menu */
  deleteDetail: (n: number): string => (n === 0 ? "It has no spots."
    : `Its ${spotCount(n)} ${n === 1 ? "moves" : "move"} to ${FOLDER_WORDS.none}.`),
  empty: "No spots in this folder yet.",
  emptyHint: "Tap the three dots, then Move spots in.",
  /** the question before a folder is deleted */
  confirm: {
    label: "Delete this folder?",
    title: (name: string): string => `Delete the folder ${name}?`,
    detail: (n: number): string => (n === 0 ? "The folder has no spots. Only the folder is deleted."
      : `Only the folder is deleted. Its ${spotCount(n)} ${n === 1 ? "stays and moves" : "stay and move"} to ${FOLDER_WORDS.none}. No spot is deleted.`),
    keep: "Keep folder", go: "Delete folder",
  },
  /** the name form (new folder, rename) */
  form: { newTitle: "New folder", renameTitle: "Rename folder", placeholder: "Folder name", save: "Save", cancel: "Cancel",
          nameLabel: "Folder name" },
  /** "Move spots in": tick the spots, then move them */
  pick: {
    title: "Move spots in", cancel: "Cancel",
    none: "Every spot is already in this folder.",
    go: (n: number): string => (n === 0 ? "Pick spots to move" : `Move ${spotCount(n)} in`),
    /** under a spot: where it is now */
    now: (folder: string | null): string => (folder === null ? FOLDER_WORDS.none : `Now in ${folder}`),
    /** a spot's tick row, said aloud: its name, then where it is now */
    row: (title: string, now: string): string => `${title}. ${now}`,
  },
  /** a folder change could not be saved */
  failed: "That change could not be saved. Nothing was lost.",
  unreadable: "The folders could not be read, so folders are not shown.",
} as const;

/** Adding a spot: the coach's steps, the when-were-you-there page and its steppers, the way on and back. */
export const SPOT_CAPTURE_WORDS = {
  reading: "Reading the water",
  pickWater: "Pick the water",
  pickWaterDetail: "Tap the stream or lake your spot is on.",
  exactSpot: "Now the exact spot",
  /** `water`: the picked water's name, or null when it has none */
  tapPoint: (water: string | null) => `Tap the point on ${water ?? "this reach"}.`,
  when: "When were you there?",
  /** (T819 item 2) under the question: what is recorded for the moment picked. A spot keeps no rules, so it says none. */
  whenDetail: (water: string | null) =>
    `The app saves the weather and flow for this time${water ? ` on ${water}` : ""}. Pick the right time.`,
  day: "Day", hour: "Hour",
  earlierDay: "Earlier day", laterDay: "Later day", earlierHour: "Earlier hour", laterHour: "Later hour",
  back: "Back", cancel: "Cancel", next: "Next",
} as const;

/** A destructive or lossy step on a saved spot, asked first (delete; leave an edit with changes). */
export const SPOT_CONFIRM_WORDS = {
  delete: {
    label: "Confirm delete",
    title: (name: string): string => `Delete ${name}?`,
    /** (T2121, owner 2026-12-28) names what goes with it */
    detail: (visits: number): string => (visits === 0 ? "It is saved only on this phone."
      : visits === 1 ? "Its 1 visit, with your notes and photos, is saved only on this phone."
      : `Its ${visits} visits, with your notes and photos, are saved only on this phone.`) + " You cannot undo this.",
    keep: "Keep it",
    go: "Delete",
  },
  discard: {
    label: "Unsaved changes",
    title: "You have unsaved changes.",
    detail: "Keep them, or throw them away and go back to what was saved.",
    keep: "Keep editing",
    go: "Discard",
  },
  /** NOT "Save changes" (the footer's button): this one saves AND leaves, so it says so */
  saveAndClose: "Save and close",
} as const;

/** What a saved spot recorded: the water's block and the weather's, and what each says when nothing was recorded. */
export const SPOT_RECORD_WORDS = {
  water: "What the water was doing",
  noReading: NO_GAUGE_SENTENCE,
  /** the reading's standing, said plainly: "42nd percentile for the time of year" */
  standing: (percentile: number) => standingLong(percentile),
  weather: "Weather",
  noWeather: "No weather was recorded for this spot.",
} as const;

/** The Spots list: a row whose spot has no photo. */
export const SPOTS_LIST_WORDS = { noPhoto: "No photo" } as const;

/**
 * (T302, owner 2026-10-30: "spots in the webapp instead just say something about how they work locally on the phone app
 * but they don't sync to web yet. Coming soon will be accounts etc") THE WEB'S SPOTS: a short notice in the Spots tab's
 * place and the capture's, and a link to the app. Spots saved in a browser earlier are left where they are, not shown.
 */
export const WEB_SPOTS_WORDS = {
  title: "Spots",
  lead: "Save your fishing spots in the phone app",
  body: [
    "Spots are saved on your phone in the Can I Fish This? app. There you can mark a place, add notes and photos, and "
      + "see which coming days look like the day you fished.",
    "Spots are not on the website yet. Accounts are coming. Then your spots will be on your phone and on the website.",
  ],
  getApp: "Get the app",
  /**
   * (T901) one link per store; the addresses are core's storeLinks.ts. (T1633, owner 2026-12-18: "should have google play
   * logo too") Google Play's link is Google's own badge, never a redrawn one: `playButton` is the badge's own words (said
   * to a screen reader, the picture's alt), and `playTrademark` the line Google asks for where there is room (the
   * website's foot). (T1633, owner 2026-12-19: "can we add iphone button too? the same look?" and "Will be ready soon
   * though") the App Store's link is Apple's own badge in the same way, shown once its page is public. All proposals.
   */
  playButton: "Get it on Google Play",
  playTrademark: "Google Play and the Google Play logo are trademarks of Google LLC.",
  appStoreButton: "Download on the App Store",
  appStoreTrademark: "Apple and the Apple logo are trademarks of Apple Inc., registered in the U.S. and other countries. "
    + "App Store is a service mark of Apple Inc., registered in the U.S. and other countries.",
  /** (T901) one plain line naming only the stores still coming (none left: no line) */
  coming: { both: "Coming soon to Google Play and the App Store.", play: "Coming soon to Google Play.",
            appStore: "Coming soon to the App Store." },
  /**
   * (T901, owner 2026-11-19: "we could add a contact to get into testing maybe?") under a store that is not public yet:
   * one line and one press per store, an email to the app's contact (More → Contact), or the in-app Report form where
   * no address is set. The body asks for what the store's tester list needs. The app speaks as "I".
   */
  join: {
    lead: "Want to try it early?",
    android: { button: "Join the Android test", subject: "Join the Android test",
               body: "Hi, I'd like to join the Android test of the Can I Fish This? app. The email on my Google account is: " },
    iphone: { button: "Join the iPhone test", subject: "Join the iPhone test",
              body: "Hi, I'd like to join the iPhone test of the Can I Fish This? app. The email on my Apple ID is: " },
    /**
     * (T911, owner 2026-11-19: "a popup with either a straight to email button or a copy email option") what a Join the
     * test press opens: one line in the owner's voice (T860: I / me) on how to join, "Email me" (the mailto above), "Copy
     * email" (the address, then "Copied"), and where the clipboard is refused, the address to select, said plainly.
     */
    popup: {
      android: "Email me the address of your Google account and I'll add you to the Android test.",
      iphone: "Email me the address of your Apple ID and I'll add you to the iPhone test.",
      email: "Email me", copy: "Copy email", copied: "Copied",
      refused: "The app could not copy the address. Select it and copy it yourself:",
      close: "Close",
    },
  },
  back: "Back to the map",
} as const;

/**
 * (T1423, owner 2026-12-05: "Switch to C") "Directions" opens THE PHONE'S OWN MENU of map apps, no menu of ours.
 * iPhone: the system action sheet lists the map apps that can open here. Android: the system "Open with" list for a
 * `geo:` link. Phone only: spots are not on the web, and so neither is Parking.
 */
export const DIRECTIONS_WORDS = {
  title: "Directions to the parking",
  message: "Choose a map app.",
  cancel: "Cancel",
} as const;

const fill = (url: string, lat: number, lon: number): string => url.replaceAll("{lat}", String(lat)).replaceAll("{lon}", String(lon));

/** The map apps an iPhone can list, in the order shown (the one table, `mapApps.json`). */
export const IOS_MAP_APPS = mapApps.ios;
export type IosMapAppId = (typeof IOS_MAP_APPS)[number]["id"];

/** The link `canOpenURL` tests for an app: its scheme (listed in the iPhone's `LSApplicationQueriesSchemes`, from the same table). */
export const iosProbe = (a: { scheme: string }): string => `${a.scheme}://`;

/** The link that opens map app `id` with directions to the point (latitude first, then longitude, in every app). */
export const iosDirectionsUrl = (id: IosMapAppId, lat: number, lon: number): string =>
  fill(IOS_MAP_APPS.find((a) => a.id === id)!.url, lat, lon);

/** Android: a `geo:` link, which the system answers with its own "Open with" list. The `q` makes the point a pin in apps that need one. */
export const androidGeoUrl = (lat: number, lon: number): string => fill(mapApps.android.url, lat, lon);

/** The iPhone menu: only the apps that can open (`can` says so per id). `[]` means none can: the caller opens Apple Maps' web link, as before. */
export const iosMenu = (can: Readonly<Record<IosMapAppId, boolean>>): readonly { id: IosMapAppId; name: string }[] =>
  IOS_MAP_APPS.filter((a) => can[a.id]).map(({ id, name }) => ({ id, name }));
