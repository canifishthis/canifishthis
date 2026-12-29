/**
 * T129: THE WEB REQUEST BUDGET — what a web visitor fetches, gated per moment, not only the release total (a phone's).
 *
 *   the pin (Tier 1)        the browser walk's pinned request list (`request-walk.pin.json`, written by
 *                           `tools/request-walk.mjs --pin` on the running app) fetches, at each gated moment, exactly
 *                           the files `WEB_BUDGET` prices (pipeline/deliver/release/contract.py, generated into
 *                           pack.generated.ts) — so the gate prices what the app really loads; and no moment before the
 *                           first question loads a SQLite file
 *   the live release        every gated moment, priced from the manifest the way the release step prices it
 *                           (`build.web_moments`), is under its gate; and through the loader the app runs, a cold open of
 *                           a water in each region fetches core + water + that region's file and nothing else
 *
 * T186 (Q164): the web PREFETCHES after first paint — the regs file of the region in view, and core + sql-wasm when the
 * browser is idle (not on Save-Data / a slow connection). The walk records it as its own moment (`prefetch after
 * paint`), so first paint is still what painting needed, and a gate prices a moment's files WITH what the prefetch
 * took for it (a Save-Data visitor fetches them at the tap): the gate is the cold cost, the pin shows what is left.
 *
 * The live half runs on the release this machine holds (`liveRelease`, a worktree reads the main checkout's) and skips
 * without one, unless REGS_STORE_REQUIRED=1.
 */
import { describe, expect, it } from "vitest";
import { mkdtempSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { ItemId, Manifest } from "@app/data";
import { bootRelease, prefetchPlan, runPrefetch, type ReleasePlatform } from "@app/data/release";
import { WEB_BUDGET } from "../packages/data/src/pack.generated";
import { releaseCache } from "../packages/data/src/release/drivers/cache.web";
import { releaseSource } from "../packages/data/src/release/drivers/source.web";
import { liveRelease, nodeOpener, releaseFetch } from "../conformance/src/fixtureRelease";

const PIN = JSON.parse(readFileSync(join(__dirname, "request-walk.pin.json"), "utf8")) as Record<string, string[]>;
/** The release's own files (and the tile set's mask) in a pinned moment: the feed, the wasm and other hosts are not
 *  release files. A region file reads as `regs-{region}` (a salmon slice as `salmon-{region}`, owner 2026-10-28), the
 *  budget's word for "the region tapped". */
const releaseFiles = (moment: string): string[] => {
  const files = PIN[moment];
  if (!files) throw new Error(`the walk pins no moment "${moment}" (node tools/request-walk.mjs --pin)`);
  // `lines` is in no gated moment (contract.py: fetched only when a link is made or opened — T369's place, behind the page)
  return files.filter((f) => !/^(feed:|wasm$|lines$)/.test(f)).map((f) => (/^regs-(\d|7[ab])/.test(f) ? "regs-{region}"
    : /^salmon-(\d|7[ab]|x)/.test(f) ? "salmon-{region}"
    : /^(core|water)-(\d|7[ab])$/.test(f) ? `${f.split("-")[0]}-{region}` : f));       // (T256) the answer slices
};
/** Priced into a gate but fetched only when the tapped page needs it. Empty since T228: `geo` is read with every named
 *  tap now (the pin shows it), so the gate prices exactly what the walk fetches. */
const CONDITIONAL: string[] = [];
const sorted = (xs: readonly string[]) => [...xs].sort();
/** A moment's files with `lines` aside (T388 holds the named moments to none on its own, tied to the pin's re-cut). */
const withoutLines = (xs: readonly string[] | undefined) => (xs ?? []).filter((f) => f !== "lines");

/** Which pinned moment each gate prices. */
const GATED: Record<string, string> = {
  first_paint: "visit | first paint",
  // (T182) the cold load: first paint + the idle prefetch — what every visit downloads unasked (`withPrefetch` below)
  cold_load: "visit | prefetch after paint",
  first_search: "visit | first search",
  first_tap: "tap named | map tap: a named water (R2)",
  // (T256) the tap with nothing ahead of it: no idle core, the region's answer slices
  first_tap_low: "tap named (save-data) | map tap: a named water (R2)",
  first_tap_unnamed: "tap unnamed | map tap: an unnamed stream (R2)",
  conditions_open: "conditions | open Conditions",
};
/** The walk's prefetch moment for a moment ("tap named | …" → "tap named | prefetch after paint"). */
const prefetchOf = (moment: string) => `${moment.split(" | ")[0]} | prefetch after paint`;
/** The release files a moment needed, with what the prefetch had already fetched of them (a Save-Data visitor's
 *  moment fetches those itself); first paint is its own. */
const withPrefetch = (moment: string, gate: readonly string[]): string[] => moment.endsWith("| first paint")
  ? releaseFiles(moment)
  : moment.endsWith("| prefetch after paint")
    ? [...releaseFiles(`${moment.split(" | ")[0]} | first paint`), ...releaseFiles(moment)]
    : [...releaseFiles(prefetchOf(moment)).filter((f) => gate.includes(f)), ...releaseFiles(moment)];

/**
 * (T182) Whether the pin was cut on a release with the split files: its unnamed tap fetches `down` where the old
 * layout fetched all of conditions. The budget prices the split layout; a pin cut before it cannot be held to it, and
 * is held instead to "re-cut me as soon as the live release is split" (below).
 */
const PIN_SPLIT = (PIN["tap unnamed | map tap: an unnamed stream (R2)"] ?? []).includes("down");
/**
 * (T256) Whether the pin was cut on a release with the answer slices (`water-<r>`): a walk over a release cut before them
 * reads the whole core / water where the budget prices a region's slice, and is held to the same moments with each slice
 * read as its whole file (`unsliced`) until it is re-cut on a sliced release.
 */
const PIN_SLICED = Object.values(PIN).some((fs) => fs.some((f) => /^(core|water)-(\d|7[ab])$/.test(f)));
const unsliced = (files: readonly string[]): string[] =>
  [...new Set(files.map((f) => (f === "core-{region}" || f === "water-{region}" ? f.split("-")[0]! : f)))];
const LIVE_SPLIT = (dir: string | null) =>
  !!dir && !!(JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8")) as Manifest).files.down;

describe("the pinned walk fetches what the budget prices", () => {
  it.skipIf(!PIN_SPLIT)("every gate names a pinned moment, and that moment (with its prefetch) fetches exactly the gate's files, once each", () => {
    expect(sorted(Object.keys(WEB_BUDGET))).toEqual(sorted(Object.keys(GATED)));
    for (const [gate, moment] of Object.entries(GATED)) {
      const files = PIN_SLICED ? WEB_BUDGET[gate]!.files : unsliced(WEB_BUDGET[gate]!.files);
      expect([gate, sorted(withPrefetch(moment, files))]).toEqual([gate, sorted(files.filter((f) => !CONDITIONAL.includes(f)))]);
    }
  });

  it("T182: a pin cut before the split files is only accepted while the live release predates them too", () => {
    // re-cut: node tools/request-walk.mjs --url http://localhost:<port> --pin (on a release that ships `down`)
    if (!PIN_SPLIT) expect({ "the live release is split, the pin is not: re-cut it": LIVE_SPLIT(liveRelease()) })
      .toEqual({ "the live release is split, the pin is not: re-cut it": false });
  });

  it("T186: after first paint the walk prefetches the region in view's file (R2), and core + wasm on idle", () => {
    const prefetches = Object.entries(PIN).filter(([k]) => k.endsWith("| prefetch after paint") && !k.includes("save-data"));
    expect(prefetches.length).toBeGreaterThan(3);
    // (T182) + the Standard map's bait ban / fly only marks (method), read once the idle prefetch has started (never
    // with first paint); salmon is read only on the first press of Salmon (owner 2026-10-28) — no walk presses it
    for (const [k, files] of prefetches) expect([k, files]).toEqual([k, ["core", "method", "regs-2", "wasm"]]);
    // Save-Data: the region's file only (T254: the marks, `method`, move to the tap); the tap fetches core + wasm itself
    expect(PIN["tap named (save-data) | prefetch after paint"]).toEqual(["regs-2"]);
    expect(Object.entries(PIN).filter(([k, f]) => /\| (first paint|prefetch after paint)$/.test(k) && f.includes("salmon"))
      .map(([k]) => k)).toEqual([]);
    // (T228) geo (the water map's boxes) is read with the tap; (T256) the web tap reads the region's answer slices
    // (`lines` aside: T388 below holds a named tap to none)
    expect(withoutLines(PIN["tap named (save-data) | map tap: a named water (R2)"]))
      .toEqual(["access", "core-2", "geo", "method", "salmon", "salmon-2", "wasm", "water-2", "water-shared"]);
  });

  it("T186: no file is fetched twice — a moment after the prefetch asks for none of what it took", () => {
    const twice = Object.keys(PIN).filter((k) => !/\| (first paint|prefetch after paint)$/.test(k) && PIN[prefetchOf(k)])
      .flatMap((k) => PIN[k]!.filter((f) => PIN[prefetchOf(k)]!.includes(f)).map((f) => `${k}: ${f}`));
    expect(twice).toEqual([]);
    // the named tap in the prefetched region: no region file, no core, no engine — water and access are its own, and
    // (T182) salmon for the page's Salmon card (the web no longer reads it up front) — (owner 2026-10-28) the head and
    // the page's own region's slice only
    // (T256) the region's water slice, not the whole water file
    // (T370) + `water-shared`: the slice's region-wide tables, one file
    // (T369) the address's place, asked once the page is drawn — (T388) from `part_line` in water-2, no `lines` (below)
    expect(withoutLines(PIN["tap named | map tap: a named water (R2)"])).toEqual(["access", "geo", "salmon", "salmon-2",
                                                                                 "water-2", "water-shared"]);
  });

  /**
   * (T388, owner 2026-11-04) A NAMED WATER NEVER FETCHES `lines` (1.2 MB gz): its link place is the water file's own
   * `part_line`, in the region slice the page already read. `lines` stays for an unnamed reach only.
   *
   * FAILS UNTIL THE PIN IS RE-CUT on a release with `part_line` (the walk pinned before it, on r-b86b60ca533b, shows the
   * named moments fetching `lines`): node tools/request-walk.mjs --url http://localhost:<port> --pin
   */
  it("T388: a named water's moments fetch no `lines`; the unnamed tap still does (re-cut the pin after the rebuild)", () => {
    const named = ["tap named | map tap: a named water (R2)", "tap named (save-data) | map tap: a named water (R2)",
                   "visit | search: open the water (R3)"];
    expect(named.filter((k) => (PIN[k] ?? []).includes("lines"))
      .map((k) => `${k}: fetches lines — re-cut request-walk.pin.json on a release with part_line`)).toEqual([]);
    expect(PIN["tap unnamed | map tap: an unnamed stream (R2)"]).toContain("lines");
  });

  it("before the first question nothing but the manifest, paint and the mask (and the feeds' index and observations) — every walk", () => {
    const firsts = Object.entries(PIN).filter(([k]) => k.endsWith("| first paint"));
    expect(firsts.length).toBeGreaterThan(3);
    // (T347) + the observations feed; no SQLite file, no engine (the walkthrough's water and the address's store are
    // asked only when needed — the 2026-11-04 walk caught both on first paint)
    for (const [k, files] of firsts) expect([k, files]).toEqual([k, ["age-closed", "feed:index", "feed:obs", "manifest", "mask", "paint"]]);
  });

  // (T293) the web's Spots tab is the get-the-app notice: no spot to open there
  // (T1189) the Change chip is gone from the Conditions map, so the walk's "conditions | the Change horizon" moment is retired and its pin
  // removed. (T2125) Its successor, "conditions | a forecast day" (a day tile pressed), was observed on 2026-12-29 (r-a3380d2263b8): no file.
  // The same walk fails on moments that changed since the pin was cut: the salmon head and (on a day with a DFO closure of all fishing) its
  // slices on the first screen, `tile-keys`, and the Conditions files a tapped water's page reads. The gates (contract.py) price the older list;
  // new ones need the owner's numbers, so those moments are not pinned again here.
  it("the Spots tab fetches no release file", () => {
    expect(["spot | the Spots tab", PIN["spot | the Spots tab"]]).toEqual(["spot | the Spots tab", []]);
  });
});

/** A moment's bytes, priced as the release step prices them (`pipeline/deliver/release/build.py` `web_moments`). */
function price(dir: string, files: readonly string[]): { bytes: number; files: string[] } {
  const m = JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8")) as Manifest;
  const region = Object.keys(m.files).filter((k) => k.startsWith("regs-") && k !== "regs-sid")
    .sort((a, b) => m.files[b]!.gz - m.files[a]!.gz)[0]!;
  // (owner 2026-10-28) a page's salmon slice, priced as the largest (`web_moments`)
  const slice = Object.keys(m.files).filter((k) => k.startsWith("salmon-"))
    .sort((a, b) => m.files[b]!.gz - m.files[a]!.gz)[0] ?? "salmon-{region}";
  // (T256) an answer slice, priced as the largest region's
  const largest = (stem: string) => Object.keys(m.files).filter((k) => new RegExp(`^${stem}-(\\d|7[ab])$`).test(k))
    .sort((a, b) => m.files[b]!.gz - m.files[a]!.gz)[0] ?? `${stem}-{region}`;
  const name = (f: string) => (f === "regs-{region}" ? region : f === "salmon-{region}" ? slice
    : f === "core-{region}" || f === "water-{region}" ? largest(f.split("-")[0]!) : f);
  const priced = files.map((f): [string, number] =>
    f === "manifest" ? [f, statSync(join(dir, "manifest.json")).size]
    : f === "mask" ? [f, m.tiles.mask?.bytes ?? 0]
    : [name(f), m.files[name(f)]?.gz ?? 0]);
  return { bytes: priced.reduce((a, [, n]) => a + n, 0), files: priced.map(([f]) => f) };
}

const LIVE = liveRelease();
/** (T1446) a release with keyed tiles ships `tile-keys`, which the web boot reads beside paint; (T2008) and one with `age-closed`, read with paint. */
const LIVE_FILES = LIVE ? (JSON.parse(readFileSync(join(LIVE, "manifest.json"), "utf8")) as Manifest).files : {};
const AT_OPEN = [...("tile-keys" in LIVE_FILES ? ["tile-keys"] : []), "paint", ...("age-closed" in LIVE_FILES ? ["age-closed"] : [])];
const BASE = "https://r2.test/release/";
const web: ReleasePlatform = {
  releaseOpener: () => nodeOpener(),
  releaseCache: () => releaseCache(),
  releaseSource: (m, at) => releaseSource(m, at),
  device: () => null,
};
/** A water per region whose every part's key is in that region alone (request-walk.mjs's REGION_WATERS). */
const REGION_WATERS: Record<string, string> = {
  1: "gnis:21141", 2: "gnis:15333", 3: "gnis:39492", 4: "gnis:37414", 5: "gnis:13744", 6: "gnis:15430",
  "7a": "gnis:8018", "7b": "gnis:14619", 8: "gnis:32069",
};

describe.skipIf(!LIVE)("the live release is under every web gate", () => {
  // (T182) the gates price the split layout; a live release cut before it fetches other files for the same moments
  it.skipIf(!LIVE_SPLIT(LIVE))("each gated moment, priced from the manifest, is under its gate", () => {
    const over = Object.entries(WEB_BUDGET).map(([k, g]) => ({ k, ...price(LIVE!, g.files), gate: g.gate }))
      .filter((r) => r.bytes > r.gate);
    expect(over).toEqual([]);
  });

  it("mutation: the SMALLEST region file grown past the tap headroom becomes the priced region and fails the tap", () => {
    const tap = price(LIVE!, WEB_BUDGET.first_tap!.files);
    const m = JSON.parse(readFileSync(join(LIVE!, "manifest.json"), "utf8")) as Manifest;
    const regions = Object.keys(m.files).filter((k) => /^regs-(\d|7[ab])$/.test(k));
    const small = regions.sort((a, b) => m.files[a]!.gz - m.files[b]!.gz)[0]!;
    const largest = tap.files.find((f) => f.startsWith("regs-"))!;
    m.files[small]!.gz = m.files[largest]!.gz + (WEB_BUDGET.first_tap!.gate - tap.bytes) + 1;
    const dir = mkdtempSync(join(tmpdir(), "budget-"));
    writeFileSync(join(dir, "manifest.json"), JSON.stringify(m));
    const grown = price(dir, WEB_BUDGET.first_tap!.files);
    expect([grown.files.includes(small), grown.bytes > WEB_BUDGET.first_tap!.gate]).toEqual([true, true]);
  });

  it("T186: through the loader the app runs, a prefetched region file and core are read from the cache by the open", async () => {
    const log: string[] = [];
    const b = await bootRelease({ manifestUrl: `${BASE}manifest.json`, releaseBase: BASE, wasmBase: "",
                                  platform: web, fetch: releaseFetch(BASE, LIVE!, log) });
    runPrefetch(b.loader, prefetchPlan({ region: "2", idle: true, saveData: false, effectiveType: "4g" }));
    await b.loader.prefetch("regs-2");
    await b.loader.db("core");
    const before = log.length;
    expect((await b.source.regulationKeys(REGION_WATERS[2] as ItemId)).length).toBeGreaterThan(0);
    // the open fetched water alone: regs-2 came from the prefetch's cached bytes, core was already open
    expect([log.length - before, b.loader.opened()]).toEqual([1, [...AT_OPEN, "core", "water", "regs-2"]]);
  }, 120_000);

  it("a cold open of a water in each region fetches core + water + that region's file, nothing more", async () => {
    for (const [region, item] of Object.entries(REGION_WATERS)) {
      const log: string[] = [];
      const b = await bootRelease({ manifestUrl: `${BASE}manifest.json`, releaseBase: BASE, wasmBase: "",
                                    platform: web, fetch: releaseFetch(BASE, LIVE!, log) });
      expect((await b.source.regulationKeys(item as ItemId)).length).toBeGreaterThan(0);
      expect([region, b.loader.opened()]).toEqual([region, [...AT_OPEN, "core", "water", `regs-${region}`]]);
      expect(log.length).toBe(AT_OPEN.length + 4);
    }
  }, 120_000);
});
