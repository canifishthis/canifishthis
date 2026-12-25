/**
 * (T238, owner 2026-10-29) The Offline maps page's words, whole (AGENTS 33): the regulations one fixed row for all of
 * B.C. (never an action), the map one province-wide row, the regions listed as part of it (no size of their own until
 * the tile split); the phone's release download and Wi-Fi only; the web's share of the regulations kept so far.
 */
import { describe, expect, it } from "vitest";
import { offlineVM, OFFLINE_WORDS, type OfflineInput, type ChartSave } from "./offline";

const PHONE: OfflineInput = { platform: "phone", regions: ["2", "7a"], regs: { bytes: 41_000_000, held: null },
                              map: { tiles: 185_300_000, basemap: 274_500_000 }, wifiOnly: true, update: null };
const WEB: OfflineInput = { platform: "web", regions: ["2", "7a"], regs: { bytes: 41_000_000, held: 12_500_000 },
                            map: { tiles: 185_300_000, basemap: 274_500_000 } };

describe("the phone", () => {
  it("regulations first and always offline; the map one file; regions part of it; storage = map + regulations", () => {
    const v = offlineVM(PHONE);
    expect([v.regs.aloud, v.map.aloud, v.regions.map((r) => r.aloud), v.total!.value]).toEqual([
      "Regulations: all of B.C.: 41.0 MB. Always available offline.",
      "Map of B.C.: 459.8 MB. On this phone · one file for the whole province.",
      ["Region 2 · Lower Mainland: Part of the province map · on this phone.",
       "Region 7A · Omineca: Part of the province map · on this phone."],
      "500.8 MB"]);
    expect(v.wifi).toEqual({ label: "Download large updates on Wi-Fi only",
                             hint: "Map and regulation updates can be hundreds of megabytes", on: true, value: "On" });
  });
  it("a release download: progress; waiting for Wi-Fi: Resume now; ready: said", () => {
    expect(offlineVM({ ...PHONE, update: { phase: "downloading", bytes: 50, of: 200 } }).update)
      .toEqual({ line: "Downloading new map data · 25%", progress: 0.25, resume: null });
    expect(offlineVM({ ...PHONE, update: { phase: "waiting-wifi", bytes: 0, of: 90_000_000 } }).update)
      .toEqual({ line: "New map data is waiting for Wi-Fi", progress: null, resume: { label: "Resume now", confirm: {
        text: "Download 90.0 MB over mobile data? This sets \"Download over mobile data\" to Always in More → Settings.", yes: "Download", no: "Not now" } } });
    expect(offlineVM({ ...PHONE, update: { phase: "current", bytes: 0, of: 0 } }).update).toBeNull();
  });
});

describe("the web", () => {
  it("the regulations' share kept so far; the map read online; no Wi-Fi setting; storage = what the browser holds", () => {
    const v = offlineVM(WEB);
    expect([v.regs.state, v.regs.kept, v.map.state, v.regions[0]!.state, v.total!.value, v.wifi]).toEqual([
      "Always available offline · 12.5 MB of 41.0 MB kept in this browser so far", false,
      "Read online as you move the map", "Part of the province map", "12.5 MB", null]);
    expect(offlineVM({ ...WEB, regs: { bytes: 41_000_000, held: 41_000_000 } }).regs.state)
      .toBe("Always available offline · All kept in this browser");
    expect(offlineVM({ ...WEB, regs: { bytes: 41_000_000, held: null } }).total).toBeNull();
  });
});

describe("the rule book (owner 2026-10-29: part of a phone's first download)", () => {
  it("phone: its own row, on the phone, opens offline, counted in storage; web: fetched when opened; none: no row", () => {
    const p = offlineVM({ ...PHONE, book: 25_041_728 });
    expect([p.book!.aloud, p.book!.kept, p.total!.value]).toEqual([
      "B.C. Synopsis (PDF): 25.0 MB. On this phone · opens offline.", true, "525.8 MB"]);
    const w = offlineVM({ ...WEB, book: 25_041_728 });
    expect([w.book!.aloud, w.book!.kept, w.total!.value]).toEqual([
      "B.C. Synopsis (PDF): 25.0 MB. Downloaded when you open it.", false, "12.5 MB"]);
    expect(offlineVM(PHONE).book).toBeNull();
  });
});

describe("(T1154, T1411) the satellite kept by area", () => {
  it("none held (the web, always): no heading, no rows, storage unchanged", () => {
    expect([offlineVM(PHONE).imagery, offlineVM({ ...PHONE, imagery: [] }).imagery, offlineVM({ ...PHONE, imagery: null }).imagery,
            offlineVM({ ...PHONE, imagery: [] }).total!.value]).toEqual([null, null, null, "500.8 MB"]);
  });

  it("each area's row whole: state, note and share; its size; its one action; every byte held counts in storage", () => {
    const v = offlineVM({ ...PHONE, imagery: [
      { id: "c1", name: "Cowichan River · whole river", bytes: 3_400_000, state: "kept", note: "Standard detail · 45 km" },
      { id: "c2", name: "Mamquam River · lowest 12 km", bytes: 3_600_000, of: 8_000_000, progress: 0.456, state: "downloading",
        note: "Close-up detail · 12 km" },
      { id: "c3", name: "Skeena River · whole river", bytes: null, state: "waiting-wifi" },
      { id: "c4", name: "Lake A · whole lake", bytes: 100_000, state: "failed", note: "Standard detail" }] });
    expect([v.imagery!.head, v.imagery!.rows.map((r) => [r.k, r.aloud, r.kept, r.progress ?? null, r.act]), v.total!.value])
      .toEqual([
        "Satellite by area",
        [["imagery-c1", "Cowichan River · whole river: 3.4 MB. Kept on this device · Standard detail · 45 km.", true, null,
          { id: "c1", action: "remove", label: "Remove", aloud: "Remove: Cowichan River · whole river" }],
         ["imagery-c2", "Mamquam River · lowest 12 km: 3.6 MB of 8.0 MB. Downloading · Close-up detail · 12 km · 45%.", false, 0.456,
          { id: "c2", action: "stop", label: "Stop", aloud: "Stop: Mamquam River · lowest 12 km" }],
         ["imagery-c3", "Skeena River · whole river: Waiting for Wi-Fi.", false, null,
          { id: "c3", action: "stop", label: "Stop", aloud: "Stop: Skeena River · whole river" }],
         ["imagery-c4", "Lake A · whole lake: 0.1 MB. Download failed · Standard detail.", false, null,
          { id: "c4", action: "remove", label: "Remove", aloud: "Remove: Lake A · whole lake" }]],
        "507.9 MB"]);
  });

  it("storage used takes the areas' bytes together when given (a part two areas share, once)", () => {
    const imagery = [{ id: "c1", name: "A · whole river", bytes: 3_000_000, state: "kept" as const },
                     { id: "c2", name: "A · whole river", bytes: 3_000_000, state: "kept" as const }];
    expect([offlineVM({ ...PHONE, imagery }).total!.value, offlineVM({ ...PHONE, imagery, imageryHeld: 3_000_000 }).total!.value])
      .toEqual(["506.8 MB", "503.8 MB"]);
  });
});

describe("(T1582, owner 2026-12-14 \"D: every part named\") the phone's whole figure and the list that adds up to it", () => {
  const MB = 1_000_000;
  // the owner's phone: regulations 50.2, rule book 11.7, atlas 144.5, basemap 118.5, map pictures 17.4, three areas 188.8 held
  // (the store holds 205.0: 16.2 left by removed areas), map cache 40.0, run timing 5.8, gauge history 3.6, 610.0 in all
  const STORAGE = { total: 610 * MB, regs: 50.2 * MB, tiles: 144.5 * MB, basemap: 118.5 * MB, pictures: 17.4 * MB, book: 11.7 * MB,
                    runTiming: 5.8 * MB, gauges: 3.6 * MB, mapCache: 40 * MB, satellite: 205 * MB, charts: 0 };
  const AREAS = [{ id: "a", name: "Mamquam River", bytes: 65.0 * MB, state: "kept" as const },
                 { id: "b", name: "Squamish River", bytes: 57.5 * MB, state: "kept" as const },
                 { id: "c", name: "Cheakamus River", bytes: 66.3 * MB, state: "kept" as const }];
  const PH = { ...PHONE, storage: STORAGE, imagery: AREAS };

  it("the total is the phone's figure; every part named, largest first, with its size and state, whole", () => {
    const v = offlineVM(PH);
    expect(v.total).toEqual({ label: "Storage used", value: "610.0 MB", aloud: "Storage used: 610.0 MB" });
    expect(v.breakdown!.head).toBe("Where the storage goes");
    expect(v.breakdown!.rows.map((r) => r.aloud)).toEqual([
      "Satellite by area: 188.8 MB. Your saved areas.",
      "Map of B.C.: water and names: 144.5 MB. On this phone · one file for the whole province.",
      "Map of B.C.: roads, towns and land: 118.5 MB. On this phone · one file for the whole province.",
      "Regulations: all of B.C.: 50.2 MB. Always available offline.",
      "Map cache: 40.0 MB. Pictures of places you looked at.",
      "Map pictures and fonts: 17.4 MB. Used to draw the map.",
      "Satellite from removed areas: 16.2 MB. Left over from areas you removed.",
      "Other data: 13.3 MB. Your spots, settings and other small files.",
      "B.C. Synopsis (PDF): 11.7 MB. On this phone · opens offline.",
      "Run timing: 5.8 MB. Kept for offline use.",
      "Gauge history: 3.6 MB. The last week of river readings.",
    ]);
  });

  it("the rows add up to the total (to the byte), each share is its part of it", () => {
    const v = offlineVM(PH);
    const bytes = v.breakdown!.rows.map((r) => Math.round(r.share! * STORAGE.total));
    expect(bytes.reduce((n, b) => n + b, 0)).toBe(STORAGE.total);
    expect(v.breakdown!.rows[0]!.share).toBeCloseTo(188.8 / 610, 6);
  });

  it("a part of 0 bytes has no row; no removed area left: no such row; the old rows stay for the test anchors", () => {
    const v = offlineVM({ ...PH, storage: { ...STORAGE, satellite: 188.8 * MB, runTiming: 0, total: 610 * MB } });
    expect(v.breakdown!.rows.map((r) => r.k)).not.toContain("removed");
    expect(v.breakdown!.rows.map((r) => r.k)).not.toContain("runtiming");
    // Mapbox counts more than its store holds: the areas are the store, nothing is made up for the rest
    const small = offlineVM({ ...PH, storage: { ...STORAGE, satellite: 100 * MB } });
    expect(small.breakdown!.rows.find((r) => r.k === "satellite")!.size).toBe("100.0 MB");
    expect(v.regs.k).toBe("regs");
  });

  it("not read yet: no total, no list; failed: the words that say so, no total; the web and a phone not asked: as before", () => {
    const wait = offlineVM({ ...PHONE, storage: null });
    expect([wait.total, wait.breakdown, wait.unread]).toEqual([null, null, null]);
    const bad = offlineVM({ ...PHONE, storage: "failed" });
    expect([bad.total, bad.breakdown, bad.unread]).toEqual([null, null, "Storage used could not be read on this phone."]);
    expect(offlineVM({ ...WEB, storage: STORAGE }).breakdown).toBeNull();
    expect(offlineVM(PHONE).total!.value).toBe("500.8 MB");
  });

  it("parts that add up to more than the total are an error, never trimmed", () => {
    expect(() => offlineVM({ ...PH, storage: { ...STORAGE, total: 500 * MB } })).toThrow(/more than the 500000000 the phone holds/);
  });
});

describe("(T1911) the depth charts by region", () => {
  const pack = (n: number, bytes = 50_000_000) => ({ lakes: 348, bytes, sha256: String(n).repeat(64), table: "t".repeat(64) });
  const packs = new Map([["1", pack(1)], ["7A", pack(2)], ["8", pack(3)], ["2", pack(4)], ["3", pack(5)], ["4", pack(6)]]);
  const saves = new Map<string, ChartSave>([
    ["7A", { state: "kept", had: pack(2), want: null, bytes: 0 }],
    ["8", { state: "kept", had: pack(9, 20_000_000), want: null, bytes: 0 }],
    ["2", { state: "downloading", had: null, want: pack(4), bytes: 22_600_000 }],
    ["3", { state: "waiting-wifi", had: null, want: pack(5), bytes: 0 }],
    ["4", { state: "no-room", had: null, want: pack(6), bytes: 0 }]]);

  it("each region whole: its size, its lakes, what it is doing, and its one action", () => {
    const v = offlineVM({ ...PHONE, charts: { packs, saves } }).charts!;
    expect([v.head, v.intro]).toEqual(["Depth charts by region", "Old survey maps of lakes, with depth lines. Save a region to see its charts with no signal."]);
    expect(v.rows.map((r) => [r.aloud, r.kept, r.progress ?? null, r.act.action, r.act.label])).toEqual([
      ["Region 1 · Vancouver Island: 348 lakes · 50.0 MB.", false, null, "save", "Save"],
      ["Region 2 · Lower Mainland: Downloading · 45% of 50.0 MB.", false, 0.452, "stop", "Stop"],
      ["Region 3 · Thompson-Nicola: Waiting for Wi-Fi · 50.0 MB.", false, null, "stop", "Stop"],
      ["Region 4 · Kootenay: Not enough free space · 50.0 MB.", false, null, "retry", "Try again"],
      ["Region 7A · Omineca: On this phone · 50.0 MB.", true, null, "remove", "Remove"],
      ["Region 8 · Okanagan: On this phone · new copy · 50.0 MB.", true, null, "update", "Update"]]);
    expect(v.rows.map((r) => r.also?.aloud ?? null)).toEqual([null, null, null, "Remove: depth charts, Region 4 · Kootenay", null, "Remove: depth charts, Region 8 · Okanagan"]);
    expect(v.rows[0]!.act.aloud).toBe("Save: depth charts, Region 1 · Vancouver Island");
    expect(OFFLINE_WORDS.charts.state.failed).toBe("Download failed");
  });
  it("a saved region the server no longer offers keeps its row; no chart file and nothing saved, and the web, have none", () => {
    expect(offlineVM({ ...PHONE, charts: { packs: new Map(), saves: new Map([...saves].slice(0, 1)) } }).charts!.rows.map((r) => r.act.action)).toEqual(["remove"]);
    expect([offlineVM({ ...PHONE, charts: { packs: new Map(), saves: new Map() } }).charts, offlineVM({ ...PHONE, platform: "web", charts: { packs, saves } }).charts,
            offlineVM(PHONE).charts]).toEqual([null, null, null]);
  });
  it("counts in storage used, and is a part of the phone's own figure", () => {
    expect(offlineVM({ ...PHONE, charts: { packs, saves } }).total!.value).toBe("593.4 MB");
    const storage = { total: 100, regs: 0, tiles: 0, basemap: 0, pictures: 0, book: 0, runTiming: 0, gauges: 0, mapCache: 0, satellite: 0, charts: 100 };
    expect(offlineVM({ ...PHONE, storage }).breakdown!.rows.map((r) => [r.name, r.state])).toEqual([["Depth charts", "Your saved regions"]]);
  });
});
