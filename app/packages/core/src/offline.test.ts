/**
 * (T238, owner 2026-10-29) The Offline maps page's words, whole (AGENTS 33): the regulations one fixed row for all of
 * B.C. (never an action), the map one province-wide row, the regions listed as part of it (no size of their own until
 * the tile split); the phone's release download and Wi-Fi only; the web's share of the regulations kept so far.
 */
import { describe, expect, it } from "vitest";
import { offlineVM, type OfflineInput } from "./offline";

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
    expect(offlineVM({ ...PHONE, update: { phase: "waiting-wifi", bytes: 0, of: 0 } }).update)
      .toEqual({ line: "New map data is waiting for Wi-Fi", progress: null, resume: "Resume now" });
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
