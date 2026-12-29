/**
 * (T1306, owner 2026-11-29: "Offline map info and other app only stuff that shouldn't be there is in more on the website.
 * Should only show stuff applicable to website on website. App will show other stuff. Need to be smart here on how this
 * is done to make it easy to maintain.") WHERE EACH ROW OF MORE SHOWS: the ONE table.
 *
 * Every row or control of More (its page list, the Data block, Settings) and the Help parts that are one platform's has
 * one entry here: "both", "app" (a phone) or "web" (the website). Every surface reads it through `showsOn`, so no
 * component asks the platform on its own. A row with no entry fails to compile (each group is `satisfies` the full key
 * list) and fails `more.where.test.ts`, so a new row cannot ship undecided. The text of a row that speaks of one
 * platform's things follows the same entry: Help's lines are `HELP_WORDS.facts` by platform, What's new's notes are
 * tagged `only: "app"` (changelog.ts).
 *
 * "app" is a phone (Android or iOS). The store-shots web build draws the phone's screens (storeShots.ts), so it counts
 * as "app" (`surface()` in ui-native).
 */
import type { MenuPageKey } from "./words";
import type { SourceDateKey } from "./sources";

export type Where = "both" | "app" | "web";
/** the two surfaces a reader sees More on */
export type Surface = "app" | "web";

export const showsOn = (where: Where, surface: Surface): boolean => where === "both" || where === surface;

/** the Data block's parts other than a source's own row */
export type DataPart = "sync" | "inseason" | "updates" | "reload";
export type SettingsRow = "mobileData" | "lowData" | "crash" | "colours" | "textSize" | "zoomButtons" | "units";
export type HelpPart = "bell" | "offlineButton" | "walkthrough";
/** (T1633) More's own blocks other than Data and Contact */
export type MoreBlock = "getApp";

export const MORE_WHERE = {
  /** the rows of More's list, and the pages behind them */
  pages: {
    settings: "both",
    // a phone keeps maps on the device; a browser keeps none the reader can manage
    offline: "app",
    // a phone only: a browser has no bell and no background checks
    notifications: "app",
    help: "both",
    glossary: "both",
    sources: "both",
    about: "both",
    report: "both",
    // reached from About, never a row of More's list
    changelog: "both",
  } satisfies Record<MenuPageKey | "settings", Where>,
  /** the Data block: the refresh button, the Province's warning, what the update service says, the website's reload line (the website draws no offline line: owner 2026-12-17, "Web shouldn't have offline stuff..") */
  data: {
    sync: "both",
    inseason: "both",
    // the update service (a release download, a failed source) runs on a phone only
    updates: "app",
    // (T1465, T1413) this page's code is too old for the data: a browser fixes it by reloading (a phone's `updates` says "update the app")
    reload: "web",
  } satisfies Record<DataPart, Where>,
  /** one row per source the app reads: every source is said on both (a browser reads them all too) */
  sources: {
    synopsis: "both", inseason: "both", dfo: "both", fwa: "both", tiles: "both", basemap: "both", hydat: "both",
    feed: "both", forecast: "both", weather: "both", imagery: "both",
  } satisfies Record<SourceDateKey, Where>,
  /** Settings' controls */
  settings: {
    // a phone's large downloads
    mobileData: "app",
    // the low-bandwidth mode is a website setting (T298)
    lowData: "web",
    crash: "both",
    colours: "both",
    // a browser has its own zoom and does not follow the phone's text size (T2144)
    textSize: "app",
    zoomButtons: "both",
    units: "both",
  } satisfies Record<SettingsRow, Where>,
  /** Help's parts that are one platform's */
  help: {
    bell: "app",
    offlineButton: "app",
    walkthrough: "both",
  } satisfies Record<HelpPart, Where>,
  /** (T1633, owner 2026-12-18: "add link to website and anywhere else that needs link") More's blocks */
  blocks: {
    // the Get the app block (Google Play's badge, the iPhone test): a phone already has the app
    getApp: "web",
  } satisfies Record<MoreBlock, Where>,
} as const;
