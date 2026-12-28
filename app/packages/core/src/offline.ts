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
 *   DEPTH CHARTS  (T1911, owner 2026-12-24 "users should have to download the bathy maps maybe by region") a phone's row per
 *                 region: how many lakes, its size, and its one action: Save, Stop, Remove, Update or Try again.
 *   PHONE         storage used is the installed set; a release download (T231) shows its progress, a paused one Resume;
 *                 "Download large updates on Wi-Fi only" is T231's mobile-data setting, inverted.
 */
import type { ChartPack } from "./depthCharts";
import { megabytes } from "./install";
import { RULE_BOOK } from "./sourceNames";
import { mobileDataAsk, type MobileDataAsk } from "./updates";

export const OFFLINE_WORDS = {
  title: "Offline maps",
  intro: {
    phone: "The regulations for all of B.C. are always on this phone. The map is kept for the whole province.",
    web: "The regulations for all of B.C. are kept in this browser as you use the app. The map itself needs a connection in a browser.",
  },
  total: "Storage used",
  /** (T1582) the phone's whole figure could not be read: said, never a made-up number */
  unread: "Storage used could not be read on this phone.",
  /** (T1582, owner 2026-12-14 "D: every part named") the list that adds up to the total, each part named */
  parts: {
    head: "Where the storage goes",
    tiles: { name: "Map of B.C.: water and names" },
    basemap: { name: "Map of B.C.: roads, towns and land" },
    pictures: { name: "Map pictures and fonts", state: "Used to draw the map" },
    satellite: { state: "Your saved areas" },
    charts: { name: "Depth charts", state: "Your saved regions" },
    removed: { name: "Satellite from removed areas", state: "Left over from areas you removed" },
    mapCache: { name: "Map cache", state: "Pictures of places you looked at" },
    runTiming: { name: "Run timing", state: "Kept for offline use" },
    gauges: { name: "Gauge history", state: "The last week of river readings" },
    other: { name: "Other data", state: "Your spots, settings and other small files" },
  },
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
    ready: "New map data is downloaded. The app uses the new map data the next time you leave the app and come back.",
    resume: "Resume now",
  },
  wifi: { label: "Download large updates on Wi-Fi only", hint: "Map and regulation updates can be hundreds of megabytes",
          on: "On", off: "Off" },
  note: "Choosing map regions one at a time comes when the map is split by region. The regulations stay whole either way.",
  /** (PROPOSAL, T1911: every word waits for the owner's yes) a phone's depth charts, by region */
  charts: {
    head: "Depth charts by region",
    intro: "Old survey maps of lakes, with depth lines. Save a region to see its charts with no signal.",
    lakes: (n: number) => `${n} lakes`,
    kept: "On this phone",
    old: "On this phone · new copy",
    downloading: (pct: string, of: string) => `Downloading · ${pct} of ${of}`,
    state: { "waiting-wifi": "Waiting for Wi-Fi", failed: "Download failed", "no-room": "Not enough free space" },
    act: { save: "Save", stop: "Stop", remove: "Remove", update: "Update", retry: "Try again" } satisfies Record<ChartAction, string>,
    actAloud: (act: string, name: string) => `${act}: depth charts, ${name}`,
  },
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

/** (T1911) What a reader can do to a region's depth charts. */
export type ChartAction = "save" | "stop" | "remove" | "update" | "retry";
/** (T1911) One region's depth charts on this phone. */
export interface ChartSave {
  readonly state: "kept" | "downloading" | "waiting-wifi" | "failed" | "no-room";
  /** the copy that is whole on the phone (kept while a newer one downloads); null: none yet */
  readonly had: ChartPack | null;
  /** the copy being downloaded; null: none */
  readonly want: ChartPack | null;
  /** bytes of `want` on the phone so far */
  readonly bytes: number;
}
/** (T1911) A phone's depth charts by region, as the Offline maps page reads them. */
export interface KeptCharts {
  /** what the server offers now, by region */
  readonly packs: ReadonlyMap<string, ChartPack>;
  readonly saves: ReadonlyMap<string, ChartSave>;
  /** how often deleting files has ended this run: the phone's folders are read again when it moves */
  readonly freed?: number;
  act(region: string, action: ChartAction): void;
}

/** (T1411) The satellite kept by area, as the Offline maps page reads it, and its actions (a phone's corridors). */
export interface KeptImagery {
  readonly regions: readonly ImageryRegion[];
  /** the bytes the areas hold together, a part two areas share counted once (`corridorHeldBytes`); absent: their sum */
  readonly held?: number;
  /** (T1696) how often freeing removed pictures has ended this run: the phone's folders are read again when it moves */
  readonly freed?: number;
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
  /** (T1911) a phone's depth charts by region; null / absent: none here (the web, or no chart file yet) */
  readonly charts?: Pick<KeptCharts, "packs" | "saves"> | null;
  /** (T1582) phone: what the app's own folders hold, read from the phone. Absent: not asked (the web). null: not read yet.
   *  "failed": the read failed (reported); the page says so and shows no total. */
  readonly storage?: PhoneStorage | "failed" | null;
}

/**
 * (T1582) WHAT THE PHONE HOLDS, in bytes, read from the app's own folders (`@app/data` `readPhoneStorage`), never added up
 * from the manifest. `total` is everything the app keeps (Android's "User data": the data folder without its cache, and
 * the app's folder on the shared storage); the rest are parts of it by folder. What no part names is "Other data".
 */
export interface PhoneStorage {
  readonly total: number;
  /** the data files of the release (every `r-<release>` folder) */
  readonly regs: number;
  /** the province map: tiles and mask */
  readonly tiles: number;
  readonly basemap: number;
  /** the map's pictures, fonts and icons */
  readonly pictures: number;
  /** the rule book PDF */
  readonly book: number;
  /** (T1911) the saved depth charts */
  readonly charts: number;
  readonly runTiming: number;
  readonly gauges: number;
  /** Mapbox's cache of pictures looked at */
  readonly mapCache: number;
  /** Mapbox's saved satellite store: the live areas and what removed areas left */
  readonly satellite: number;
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
  /** (T1582) this row's share of the phone's whole figure, 0-1; only the rows of `breakdown` */
  readonly share?: number;
  /** (T1411) a download's share done, 0-1, for its bar; absent: no bar */
  readonly progress?: number;
  /** (T1411) the row's one action (an area of satellite, a region's depth charts): the area, its words, and the words aloud with the row's name */
  readonly act?: RowAct<ImageryAction>;
}
interface RowAct<A> { readonly id: string; readonly action: A; readonly label: string; readonly aloud: string }
/** (T1911) A region's depth charts: its action is one of its own. */
export interface ChartRowVM extends Omit<OfflineRowVM, "act"> {
  readonly act: RowAct<ChartAction>;
  /** the way to give its room back while `act` is another: a newer copy waits, or a download failed */
  readonly also?: RowAct<ChartAction>;
}

export interface OfflineVM {
  readonly title: string;
  readonly intro: string;
  readonly total: { readonly label: string; readonly value: string; readonly aloud: string } | null;
  /** the fixed first row: the regulations for all of B.C. — never an action */
  readonly regs: OfflineRowVM;
  /** the rule book (null: the release names none) */
  readonly book: OfflineRowVM | null;
  /** (T1582) phone, storage read: every part of the total named, largest first, adding up to it; null: not read */
  readonly breakdown: { readonly head: string; readonly rows: readonly OfflineRowVM[] } | null;
  /** (T1582) phone: the read failed: the words that say so (no total is shown) */
  readonly unread: string | null;
  readonly map: OfflineRowVM;
  readonly regionsHead: string;
  readonly regions: readonly OfflineRowVM[];
  readonly update: { readonly line: string; readonly progress: number | null;
                     /** (T1696) held for Wi-Fi: the button, and the bell's own question about mobile data asked first */
                     readonly resume: { readonly label: string; readonly confirm: MobileDataAsk } | null } | null;
  readonly wifi: { readonly label: string; readonly hint: string; readonly on: boolean; readonly value: string } | null;
  readonly note: string;
  /** (T1911) the depth charts by region; null: none here */
  readonly charts: { readonly head: string; readonly intro: string; readonly rows: readonly ChartRowVM[] } | null;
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

/** (T1911) A region's depth charts: "Region 1 · Vancouver Island", "348 lakes · 50.0 MB", Save. Its size stands in the line under the name:
 *  beside the name and the button there is no room for it on a small phone. */
function chartRow(region: string, offered: ChartPack | null, s: ChartSave | null): ChartRowVM {
  const W = OFFLINE_WORDS.charts, name = OFFLINE_WORDS.region(region, REGION_NAMES[region.toLowerCase()] ?? null);
  const pack = s?.want ?? (s ? s.had : offered)!, going = s?.state === "downloading" || s?.state === "waiting-wifi";
  const old = s?.state === "kept" && !!offered && offered.sha256 !== s.had?.sha256;
  const done = s?.state === "downloading" ? Math.min(1, s.bytes / pack.bytes) : null;
  const bytes = megabytes(old ? offered!.bytes : pack.bytes);
  const state = done !== null ? W.downloading(`${Math.floor(done * 100)}%`, bytes)
    : `${!s ? W.lakes(pack.lakes) : s.state === "kept" ? (old ? W.old : W.kept) : W.state[s.state as keyof typeof W.state]} · ${bytes}`;
  const action: ChartAction = !s ? "save" : going ? "stop" : s.state !== "kept" ? "retry" : old ? "update" : "remove";
  const act = (a: ChartAction) => ({ id: region, action: a, label: W.act[a], aloud: W.actAloud(W.act[a], name) });
  return { k: `charts-${region}`, name, size: null, state, kept: s?.state === "kept", aloud: `${name}: ${state}.`,
           ...(done !== null ? { progress: done } : {}),
           act: act(action), ...(action === "retry" || action === "update" ? { also: act("remove") } : {}) };
}

const pct = (bytes: number, of: number) => (of > 0 ? Math.min(100, Math.floor((bytes / of) * 100)) : 0);

/**
 * (T1582) Every part of the phone's total, named, largest first, each with its share. The satellite store is split into the
 * areas kept (Mapbox's own count for them) and what removed areas left (the rest of the store); no area is left over when
 * Mapbox counts more than the store holds. A part of 0 bytes has no row; what no part names is "Other data". The parts
 * adding up to MORE than the total is an error (a folder counted twice), thrown, never trimmed.
 */
function breakdownOf(s: PhoneStorage, areaBytes: number): { head: string; rows: OfflineRowVM[] } {
  const W = OFFLINE_WORDS, P = W.parts;
  const areas = Math.min(areaBytes, s.satellite), removed = s.satellite - areas;
  const mk = (k: string, name: string, state: string, bytes: number): OfflineRowVM & { bytes: number } => {
    const size = megabytes(bytes);
    return { k, name, size, state, kept: true, aloud: `${name}: ${size}. ${state}.`, share: s.total > 0 ? bytes / s.total : 0, bytes };
  };
  const named = [
    mk("regs", W.regs.name, W.regs.state, s.regs), mk("book", W.book.name, W.book.phone, s.book),
    mk("tiles", P.tiles.name, W.map.phone, s.tiles), mk("basemap", P.basemap.name, W.map.phone, s.basemap),
    mk("pictures", P.pictures.name, P.pictures.state, s.pictures),
    mk("satellite", W.imagery.head, P.satellite.state, areas), mk("removed", P.removed.name, P.removed.state, removed),
    mk("charts", P.charts.name, P.charts.state, s.charts),
    mk("mapcache", P.mapCache.name, P.mapCache.state, s.mapCache),
    mk("runtiming", P.runTiming.name, P.runTiming.state, s.runTiming), mk("gauges", P.gauges.name, P.gauges.state, s.gauges),
  ];
  const sum = named.reduce((n, r) => n + r.bytes, 0);
  if (sum > s.total) throw new Error(`the parts hold ${sum} bytes, more than the ${s.total} the phone holds`);
  const all = [...named, mk("other", P.other.name, P.other.state, s.total - sum)];
  const rows = all.filter((r) => r.bytes > 0).sort((a, b) => b.bytes - a.bytes).map(({ bytes: _b, ...r }) => r);
  return { head: P.head, rows };
}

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
  const c = phone ? i.charts ?? null : null;
  const chartRegions = c ? [...new Set([...c.packs.keys(), ...c.saves.keys()])].sort() : [];
  const charts = !c || chartRegions.length === 0 ? null
    : { head: W.charts.head, intro: W.charts.intro, rows: chartRegions.map((r) => chartRow(r, c.packs.get(r) ?? null, c.saves.get(r) ?? null)) };
  const chartBytes = c ? [...c.saves.values()].reduce((n, x) => n + (x.had?.bytes ?? 0) + x.bytes, 0) : 0;
  const st = phone && i.storage && i.storage !== "failed" ? i.storage : null;
  const failed = phone && i.storage === "failed";
  const readingNow = phone && i.storage === null;
  const used = st ? st.total : failed || readingNow ? null : phone ? mapBytes + i.regs.bytes + bookBytes + imageryBytes + chartBytes : held;
  const u = phone ? i.update ?? null : null;
  const update = !u || u.phase === "current" || u.phase === "app-too-old" ? null
    : u.phase === "downloading"
      ? { line: W.update.downloading(`${pct(u.bytes, u.of)}%`), progress: u.of > 0 ? u.bytes / u.of : 0, resume: null }
      : u.phase === "waiting-wifi" ? { line: W.update.waitingWifi, progress: null, resume: { label: W.update.resume, confirm: mobileDataAsk(u.of) } }
      : u.phase === "ready" ? { line: W.update.ready, progress: null, resume: null } : null;
  const wifi = phone && i.wifiOnly !== undefined && i.wifiOnly !== null
    ? { label: W.wifi.label, hint: W.wifi.hint, on: i.wifiOnly, value: i.wifiOnly ? W.wifi.on : W.wifi.off } : null;
  return {
    title: W.title,
    intro: phone ? W.intro.phone : W.intro.web,
    total: used === null ? null : { label: W.total, value: megabytes(used), aloud: `${W.total}: ${megabytes(used)}` },
    breakdown: st ? breakdownOf(st, imageryBytes) : null, unread: failed ? W.unread : null,
    regs, book, map, regionsHead: W.regionsHead, regions, update, wifi, note: W.note, imagery, charts,
  };
}
