/**
 * (T238) THE OFFLINE MAPS PAGE (More → Offline maps), in words. Owner 2026-10-29: the REGULATIONS ARE NEVER PER REGION
 * — one fixed first row for all of B.C., always kept, nothing to save or remove; only the MAP is a choice by region.
 *
 *   REGULATIONS   "Regulations: all of B.C." with its size (every data file the release names) and "Always available
 *                 offline". On the web, under it, how much this browser holds so far (the background prefetch walks
 *                 every region's over time, the view's first — T253).
 *   MAP           today ONE province-wide file (tiles + basemap): no per-region tile split exists yet (T85/T202), so
 *                 the map is one row and the regions are listed as part of it, no size and no action of their own —
 *                 a size per region would be made up (AGENTS 32). The rows become choices when the split lands.
 *   RULE BOOK     (owner 2026-10-29) the synopsis PDF is part of a phone's first download: a row of its own, kept on the
 *                 phone (counted in storage used); on the web it is fetched when it is opened.
 *   SATELLITE     (T1154, T1411) the satellite kept on the device by area: a heading and a row per area, only when the
 *                 device holds one. A phone's are its satellite corridors (`@app/core/corridors` `corridorRegions`, from
 *                 its one corridor store); the web keeps none (owner 2026-12-05), so it has no such rows. Each row says
 *                 its state, its size, and the one thing to do with it: Stop while it downloads, else Remove.
 *   PHONE         storage used is the installed set; a release download (T231) shows its progress, a paused one Resume;
 *                 "Download large updates on Wi-Fi only" is T231's mobile-data setting, inverted.
 */
import { megabytes } from "./install";
import { RULE_BOOK } from "./sourceNames";

export const OFFLINE_WORDS = {
  title: "Offline maps",
  intro: {
    phone: "The regulations for all of B.C. are always on this phone. The map is kept for the whole province.",
    web: "The regulations for all of B.C. are kept in this browser as you use the app. The map itself needs a connection in a browser.",
  },
  total: "Storage used",
  regs: {
    name: "Regulations: all of B.C.",
    state: "Always available offline",
    /** web: what the release cache holds of them so far */
    webHeld: (held: string, of: string) => `${held} of ${of} kept in this browser so far`,
    webAll: "All kept in this browser",
  },
  book: {
    name: `${RULE_BOOK} (PDF)`,
    phone: "On this phone · opens offline",
    web: "Downloaded when you open it",
  },
  map: {
    name: "Map of B.C.",
    phone: "On this phone · one file for the whole province",
    web: "Read online as you move the map",
  },
  regionsHead: "Map by region",
  region: (r: string, name: string | null) => (name ? `Region ${r.toUpperCase()} · ${name}` : `Region ${r.toUpperCase()}`),
  /** a region's map row until the map is split by region (T85/T202) */
  regionPart: { phone: "Part of the province map · on this phone", web: "Part of the province map" },
  /** the phone's release download (T231), shown on the page while one is pending */
  update: {
    downloading: (pct: string) => `Downloading new map data · ${pct}`,
    waitingWifi: "New map data is waiting for Wi-Fi",
    ready: "New map data is downloaded; it is used the next time you open the map",
    resume: "Resume now",
  },
  wifi: { label: "Download large updates on Wi-Fi only", hint: "Map and regulation updates can be hundreds of megabytes",
          on: "On", off: "Off" },
  note: "Choosing map regions one at a time comes when the map is split by region. The regulations stay whole either way.",
  /** (T1154, T1411) the satellite kept by area: drawn only when one is held (a phone's saved corridors) */
  imagery: {
    head: "Satellite by area",
    state: { kept: "Kept on this device", downloading: "Downloading", "waiting-wifi": "Waiting for Wi-Fi",
             failed: "Download failed" } satisfies Record<ImageryRegion["state"], string>,
    /** a row still downloading, its size: what is on the phone of what it will take */
    of: (held: string, of: string) => `${held} of ${of}`,
    /** the row's one action: Stop while it downloads or waits (what came is removed too), else Remove */
    act: { stop: "Stop", remove: "Remove" } satisfies Record<ImageryAction, string>,
    actAloud: (act: string, name: string) => `${act}: ${name}`,
  },
} as const;

/**
 * (T1154, T1411) AN AREA OF SATELLITE kept on this device for offline use: on a phone, a saved corridor
 * (`@app/core/corridors` `corridorRegions`). The web keeps none.
 */
export interface ImageryRegion {
  readonly id: string;
  readonly name: string;
  /** bytes on the device; null: not known yet */
  readonly bytes: number | null;
  readonly state: "kept" | "downloading" | "waiting-wifi" | "failed";
  /** what the area holds, said after its state ("Standard detail · 45 km"); absent: nothing more */
  readonly note?: string;
  /** downloading: the share done, 0-1; null / absent: not known */
  readonly progress?: number | null;
  /** the bytes it will take when done; null / absent: not known */
  readonly of?: number | null;
}

/** (T1411) What a reader can do to an area of satellite kept: stop its download, or remove it. */
export type ImageryAction = "stop" | "remove";

/** (T1411) The satellite kept by area, as the Offline maps page reads it, and its actions (a phone's corridors). */
export interface KeptImagery {
  readonly regions: readonly ImageryRegion[];
  /** the bytes the areas hold together, a part two areas share counted once (`corridorHeldBytes`); absent: their sum */
  readonly held?: number;
  act(id: string, action: ImageryAction): void;
}

/** The fishing regions' names as the synopsis prints them (short form); a region not listed is named by number alone. */
export const REGION_NAMES: Readonly<Record<string, string>> = {
  "1": "Vancouver Island", "2": "Lower Mainland", "3": "Thompson-Nicola", "4": "Kootenay", "5": "Cariboo",
  "6": "Skeena", "7a": "Omineca", "7b": "Peace", "8": "Okanagan",
};

export interface OfflineInput {
  readonly platform: "phone" | "web";
  /** the release's regions (its regs files' region words) */
  readonly regions: readonly string[];
  /** every data file the release names, bytes; `held`: what the web's release cache keeps of them (null: not known yet) */
  readonly regs: { readonly bytes: number; readonly held: number | null };
  readonly map: { readonly tiles: number; readonly basemap: number };
  /** the release's synopsis PDF, bytes (null / absent: the release names none) */
  readonly book?: number | null;
  /** phone: the release download (the update service's release phase and progress) */
  readonly update?: { readonly phase: string; readonly bytes: number; readonly of: number } | null;
  /** phone: large downloads wait for Wi-Fi (the inverse of T231's allow-on-mobile-data); null: no setting here */
  readonly wifiOnly?: boolean | null;
  /** (T1154, T1411) the satellite kept by area (`KeptImagery.regions`); null / absent / empty: none, no rows */
  readonly imagery?: readonly ImageryRegion[] | null;
  /** the bytes they hold together (`KeptImagery.held`: a shared part once); null / absent: the regions' sum */
  readonly imageryHeld?: number | null;
}

export interface OfflineRowVM {
  readonly k: string;
  readonly name: string;
  /** "459.8 MB"; null: no size of its own (a region's part of the province map) */
  readonly size: string | null;
  readonly state: string;
  /** on this device whole (drawn with a check) */
  readonly kept: boolean;
  /** the row aloud: name, size, state */
  readonly aloud: string;
  /** (T1411) a download's share done, 0-1, for its bar; absent: no bar */
  readonly progress?: number;
  /** (T1411) the row's one action (an area of satellite): the area, its words, and the words aloud with the row's name */
  readonly act?: { readonly id: string; readonly action: ImageryAction; readonly label: string; readonly aloud: string };
}

export interface OfflineVM {
  readonly title: string;
  readonly intro: string;
  readonly total: { readonly label: string; readonly value: string; readonly aloud: string } | null;
  /** the fixed first row: the regulations for all of B.C. — never an action */
  readonly regs: OfflineRowVM;
  /** the rule book (null: the release names none) */
  readonly book: OfflineRowVM | null;
  readonly map: OfflineRowVM;
  readonly regionsHead: string;
  readonly regions: readonly OfflineRowVM[];
  readonly update: { readonly line: string; readonly progress: number | null; readonly resume: string | null } | null;
  readonly wifi: { readonly label: string; readonly hint: string; readonly on: boolean; readonly value: string } | null;
  readonly note: string;
  /** (T1154, T1411) the satellite kept by area; null: none held */
  readonly imagery: { readonly head: string; readonly rows: readonly OfflineRowVM[] } | null;
}

/** (T1411) An area of satellite's row: "Downloading · Close-up detail · 12 km · 45%", "3.6 MB of 8.0 MB", Stop. */
function imageryRow(r: ImageryRegion): OfflineRowVM {
  const W = OFFLINE_WORDS.imagery;
  const going = r.state === "downloading" || r.state === "waiting-wifi";
  const done = r.state === "downloading" && r.progress !== undefined && r.progress !== null ? r.progress : null;
  const state = [W.state[r.state], ...(r.note ? [r.note] : []), ...(done !== null ? [`${Math.floor(done * 100)}%`] : [])]
    .join(" · ");
  const size = r.bytes === null ? null
    : going && r.of !== undefined && r.of !== null ? W.of(megabytes(r.bytes), megabytes(r.of)) : megabytes(r.bytes);
  const action: ImageryAction = going ? "stop" : "remove";
  const k = `imagery-${r.id}`;
  return { k, name: r.name, size, state, kept: r.state === "kept",
           aloud: size ? `${r.name}: ${size}. ${state}.` : `${r.name}: ${state}.`,
           ...(done !== null ? { progress: done } : {}),
           act: { id: r.id, action, label: W.act[action], aloud: W.actAloud(W.act[action], r.name) } };
}

const pct = (bytes: number, of: number) => (of > 0 ? Math.min(100, Math.floor((bytes / of) * 100)) : 0);

export function offlineVM(i: OfflineInput): OfflineVM {
  const W = OFFLINE_WORDS, phone = i.platform === "phone";
  const mapBytes = i.map.tiles + i.map.basemap;
  const row = (k: string, name: string, size: string | null, state: string, kept: boolean): OfflineRowVM =>
    ({ k, name, size, state, kept, aloud: size ? `${name}: ${size}. ${state}.` : `${name}: ${state}.` });
  const held = i.regs.held;
  const regsState = phone || held === null ? W.regs.state
    : held >= i.regs.bytes ? `${W.regs.state} · ${W.regs.webAll}`
    : `${W.regs.state} · ${W.regs.webHeld(megabytes(held), megabytes(i.regs.bytes))}`;
  const regs = row("regs", W.regs.name, megabytes(i.regs.bytes), regsState, phone || (held !== null && held >= i.regs.bytes));
  const map = row("map", W.map.name, megabytes(mapBytes), phone ? W.map.phone : W.map.web, phone);
  const bookBytes = i.book ?? 0;
  const book = bookBytes > 0 ? row("book", W.book.name, megabytes(bookBytes), phone ? W.book.phone : W.book.web, phone) : null;
  const regions = i.regions.map((r) =>
    row(r, W.region(r, REGION_NAMES[r] ?? null), null, phone ? W.regionPart.phone : W.regionPart.web, phone));
  const kept = i.imagery ?? [];
  const imagery = kept.length === 0 ? null : { head: W.imagery.head, rows: kept.map(imageryRow) };
  // every byte an area holds is on the phone, whether it is done or not; a part two areas share, once
  const imageryBytes = i.imageryHeld ?? kept.reduce((n, r) => n + (r.bytes ?? 0), 0);
  const used = phone ? mapBytes + i.regs.bytes + bookBytes + imageryBytes : held;
  const u = phone ? i.update ?? null : null;
  const update = !u || u.phase === "current" || u.phase === "app-too-old" ? null
    : u.phase === "downloading"
      ? { line: W.update.downloading(`${pct(u.bytes, u.of)}%`), progress: u.of > 0 ? u.bytes / u.of : 0, resume: null }
      : u.phase === "waiting-wifi" ? { line: W.update.waitingWifi, progress: null, resume: W.update.resume }
      : u.phase === "ready" ? { line: W.update.ready, progress: null, resume: null } : null;
  const wifi = phone && i.wifiOnly !== undefined && i.wifiOnly !== null
    ? { label: W.wifi.label, hint: W.wifi.hint, on: i.wifiOnly, value: i.wifiOnly ? W.wifi.on : W.wifi.off } : null;
  return {
    title: W.title,
    intro: phone ? W.intro.phone : W.intro.web,
    total: used === null ? null : { label: W.total, value: megabytes(used), aloud: `${W.total}: ${megabytes(used)}` },
    regs, book, map, regionsHead: W.regionsHead, regions, update, wifi, note: W.note, imagery,
  };
}
