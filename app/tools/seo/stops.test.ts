/**
 * (T1643) A WATER PAGE NEVER GOES OUT WITHOUT ITS RULES, and a build that must stop stops at once. Until 2026-12-22 a question
 * with no answer in 4 s was drawn as "still loading": the first pages of a slow machine had the water's name and no rules, and
 * every check passed. Also: a pane drawn before its page is asked for (panePool.ts `draw`) is the page's pane.
 */
import * as server from "react-dom/server";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { makeReleaseSource } from "@app/data/release";
import { setFailureSink } from "@app/core";
import type { ItemId, SectionId, WaterSource } from "@app/data";
import { outlookGauge } from "../../packages/ui-native/src/outlookGauge.fixture";
import { decodeRules } from "../../packages/data/src/regs/rulesDecode.web";
import { readConfig } from "./build";
import { openFixture, TODAY } from "./fixture";
import { JobPool } from "./jobs";
import { listWaterOrds, waterModel } from "./model";
import { expectedReport, PaneRenderer } from "./pane";
import { PanePool } from "./panePool";
import type { ThreadData } from "./paneWorker";
import { hasMap, hasRules, KEPT, partsFailed } from "./prerender";
import { buildSite, checkWaterPage, type BuildOpts } from "./site";
import { EMPTY_SLUG_MAP } from "./slug";

// counted: how often a tree is drawn, by either of React's string renders
vi.mock("react-dom/server", async (real) => {
  const r = await real<typeof server>();
  return { ...r, renderToString: vi.fn(r.renderToString), renderToStaticMarkup: vi.fn(r.renderToStaticMarkup) };
});

// from the start: the app says a thing like this once per run (`reportOnce`), at the first water whose rules are read
const said: unknown[] = [];
setFailureSink((e) => said.push(e));

let fx: Awaited<ReturnType<typeof openFixture>>, item: ItemId;
beforeAll(async () => {
  fx = await openFixture();
  for (const ord of await listWaterOrds(fx.store)) { const m = await waterModel(fx.store, null, ord, TODAY); if (m) { item = m.id as ItemId; break; } }
}, 60_000);

/** the fixture's source, every read of it answered by `answer` */
const answering = (answer: () => Promise<never>): WaterSource =>
  new Proxy(makeReleaseSource(fx.loader), { get: (t, k) => (typeof Reflect.get(t, k) === "function" ? answer : Reflect.get(t, k)) });

describe("a pane is drawn with its rules or the build stops", () => {
  it("the app's one report that is no failure here is its own words for a thread with no browser Worker; no other passes", async () => {
    await decodeRules([], {} as never);
    expect(said.map(expectedReport)).toEqual([true]);
    expect([new Error("the rules worker's answer could not be read"), "regs rules"].map(expectedReport)).toEqual([false, false]);
  });
  it("a question with no answer in time stops the build, naming the water and the question", async () => {
    const panes = new PaneRenderer({ source: answering(() => new Promise(() => {})), loader: fx.loader, gaps: true }, 50);
    await expect(panes.water(item)).rejects.toThrow(new RegExp(`^seo: ${item} \\(phone, light\\) asked "[^"]+" and had no answer in 0\\.05 s; the build stops$`));
  }, 30_000);
  it("a question that fails stops a real build; the test fixture, which lacks files, is drawn without its rules and refused for that", async () => {
    const source = () => answering(() => Promise.reject(new Error("no such file")));
    await expect(new PaneRenderer({ source: source(), loader: fx.loader }).water(item))
      .rejects.toThrow(new RegExp(`^seo: ${item} \\(phone, light\\) asked "[^"]+" and it failed: no such file; the build stops$`));
    await expect(new PaneRenderer({ source: source(), loader: fx.loader, gaps: true }).water(item))
      .rejects.toThrow(`seo: ${item} (phone, light) was drawn without its rules; the build stops`);
  }, 30_000);
  it("once its answers are known a water is drawn once per layout and theme, its Facts tab once per theme, its Conditions once (no gauge: not kept), and the page is the same", async () => {
    const panes = new PaneRenderer({ source: makeReleaseSource(fx.loader), loader: fx.loader, gaps: true });
    await panes.water(item);
    const first = await panes.water(item);
    vi.mocked(server.renderToString).mockClear(); vi.mocked(server.renderToStaticMarkup).mockClear();
    // the first water's answers are all kept (pane.tsx `shared`), so nothing is asked again
    expect(await panes.water(item)).toBe(first);
    expect([vi.mocked(server.renderToString).mock.calls.length, vi.mocked(server.renderToStaticMarkup).mock.calls.length]).toEqual([6 + 2 + 1, 0]);
  }, 60_000);
  it("(T1152) a water with a gauge of its own keeps its Conditions beside its Facts, with the reach they are of", async () => {
    const release = makeReleaseSource(fx.loader), gauge = outlookGauge({ runs: [] }) as unknown as WaterSource;
    const own = { gaugeSeries: gauge.gaugeSeries, lakeStationsFor: async () => new Map(),
      panelsFor: async ([s]: readonly SectionId[]) => new Map([[s, { areaKm2: 50, members: [{ station: "G", role: "up", areaKm2: 60, years: { discharge: 40, level: 40 }, regulated: false, sameRiver: true }] }]]),
      panelRoutes: async (s: SectionId) => [{ station: "G", name: "Lead Creek near Town", lat: 49, lon: -122, role: "up", path: [s], alongM: 3200 }],
      gaugeWaters: async (s: SectionId) => ({ waters: [item], gauges: new Map([["G", { item, section: s }]]) }) } as unknown as Partial<WaterSource>;
    const source = new Proxy(release, { get: (t, k) => Reflect.get(k in own ? own : t, k) });
    const [pane, ...kept] = (await new PaneRenderer({ source, loader: fx.loader, gaps: true }).water(item)).split(KEPT);
    expect(kept.map((k) => k.slice(0, k.indexOf("-->")))).toEqual(["info", "conditions"]);
    expect(pane).not.toContain("Lead Creek near Town");
    expect(kept[1]).toMatch(/data-section="\d+".*River gauge.*Lead Creek near Town.*Normal flow at this gauge, by month.*Dec/s);
  }, 60_000);
  it("a part the app itself catches and shows as failed (the access tags) stops a real build", async () => {
    // the fixture has no gauge files, which would stop the kept Conditions first: a water with no gauge asks them nothing more
    const none = { lakeStationsFor: async () => new Map(), panelsFor: async () => new Map(), gaugesOnWater: async () => [] } as Partial<WaterSource>;
    const source = new Proxy(makeReleaseSource(fx.loader), { get: (t, k) => Reflect.get(k in none ? none : t, k) });
    const panes = (gaps: boolean) => new PaneRenderer({ source, gaps,
      loader: { ...fx.loader, accessTags: () => Promise.reject(new Error("bad file")), paint: () => Promise.resolve({ access: { of: () => [] } }) } as never });
    await expect(panes(false).water(item)).rejects.toThrow(/^seo: .*(the app reported a failure while its page was drawn: Error: bad file|was drawn with a part that did not load \(access-failed\)); the build stops$/);
    expect(partsFailed(await panes(true).water(item))).toContain("access-failed");
  }, 60_000);
  it("the page's own check: the rules are an element of the page, not their name in the hand-over script", () => {
    expect(hasRules('<div class="r" data-testid="regs-scroll"><p>Open</p></div>')).toBe(true);
    expect(hasRules('<div data-testid="water-frame">Chilko Lake</div><script>d(p,"regs-scroll")</script>')).toBe(false);
    expect(['<div data-testid="water-map-bar"><p>Part 1</p></div>', '<div data-testid="water-map-bar"><p data-testid="water-map-status">Loading</p></div>',
      '<script>d(r,"water-map-bar")</script>'].map(hasMap)).toEqual([true, false, false]);
    expect(checkWaterPage(`<h1>Chilko Lake</h1><script>d(p,"regs-scroll")</script>`, "https://x.ca")[0]).toBe("the page has no rules on it");
  });
});

describe("a build that must stop does not wait for the other pages", () => {
  const NEVER = () => new Promise<never>(() => {});
  const opts = (o: Partial<BuildOpts>): BuildOpts => ({ store: fx.store, site: readConfig(), release: { id: fx.store.meta.release, validUntil: null },
    on: TODAY, slugMap: EMPTY_SLUG_MAP, previous: null, waterPage: NEVER, ...o } as BuildOpts);
  it("a problem that needs no water page is said before any page is waited for", async () => {
    await expect(buildSite(opts({ early: () => ["the app's web export has no file for the face(s) X"] })))
      .rejects.toThrow(/^seo: 1 problem\(s\):\nthe app's web export has no file for the face\(s\) X$/);
  }, 60_000);
  it("a page its check refuses stops the build while the others are still being made", async () => {
    let n = 0, path = "";
    await expect(buildSite(opts({ waterPage: (_m, _h, file) => {
      if (n++ !== 1) return NEVER();
      path = `/${file.replace("/index.html", "")}`;
      return Promise.resolve({ html: null, size: { path, gzipBytes: 0, blocking: false, critical: "" }, problems: ["the page has no rules on it"] });
    } }))).rejects.toThrow(/^seo: the build stopped at the first page refused \(others may have the same\):\n\/water\/[a-z0-9-]+: the page has no rules on it$/);
    expect(path).toMatch(/^\/water\//);
  }, 60_000);
  it("(T1811) the release's access tags reach the text each page gives to search engines", async () => {
    const all = { tags: [{ tier: "no_access", tag: "No public access", warn: true, areas: [] }], text: "All of this water is on land the public may not enter. A fishing licence does not change this." };
    let html = "";
    await expect(buildSite(opts({ access: { part: () => all } as never, early: ({ files }) => [`${files.size} files`],
      waterPage: (_m, h) => { html ||= h; return NEVER(); } }))).rejects.toThrow(/files$/);
    expect(html).toMatch(/<meta name="description" content="[^"]*\): No public access[.;]/);
  }, 60_000);
  it("every water is offered for drawing as it is read, in the order the pages are asked for", async () => {
    const ahead: string[] = [], asked: string[] = [];
    await expect(buildSite(opts({ drawAhead: (id) => { expect(asked).toEqual([]); ahead.push(id); }, early: () => ["stop here"],
      waterPage: (m) => { asked.push(m.id); return NEVER(); } }))).rejects.toThrow("stop here");
    expect(ahead.length).toBeGreaterThan(1);
    expect(asked).toEqual(ahead);
  }, 60_000);
});

describe("panes drawn ahead of their pages", () => {
  const mod = (src: string) => new URL(`data:text/javascript,${encodeURIComponent(src)}`);
  const DATA: ThreadData = { releaseDir: "", appDir: "", out: "/nowhere", origin: "", at: 0, gaps: false, doc: { critical: "", cssHref: "", preload: [] } };
  /** answers a zip with the page's own length */
  const ZIPS = mod(`import { parentPort } from "node:worker_threads";
    parentPort.on("message", (m) => parentPort.postMessage({ n: m.n, zip: { gzipBytes: m.html.length, brBytes: 1, rawBytes: 1 } }));`);
  /** draws a pane as its water's name; a page is its pane (or DREW when it had to draw it); "bad" cannot be drawn */
  const DRAWS = mod(`import { parentPort } from "node:worker_threads"; parentPort.postMessage({ t: "ready" });
    parentPort.on("message", (m) => {
      if (m.t === "pane") return parentPort.postMessage(m.id === "bad" ? { t: "done", error: "no rules" } : { t: "done", pane: "pane of " + m.id });
      if (m.t === "page") parentPort.postMessage({ t: "done", html: "x", facts: { path: (m.pane ?? "drew") + " | " + m.id, blocking: false, critical: "" }, problems: [] });
    });`);
  it("a pane no thread has begun when its page is asked for is drawn with the page, once", async () => {
    const jobs = new JobPool(1, { fontFiles: [], font: "x", width: 1, height: 1 }, ZIPS), pool = new PanePool(1, DATA, jobs, DRAWS);
    try {
      for (const id of ["a", "b"]) pool.draw(id);   // the thread is not up yet: both wait
      const [a, b] = await Promise.all(["a", "b"].map((id) => pool.page(id, "2", "", `water/${id}/index.html`, new Map())));
      expect([a, b].map((m) => (m!.html === null ? m!.size.path : ""))).toEqual(["drew | a", "drew | b"]);
    } finally { await pool.close(); await jobs.close(); }
  }, 10_000);
  it("a page takes its own water's pane; one never drawn ahead is drawn with its page", async () => {
    const jobs = new JobPool(1, { fontFiles: [], font: "x", width: 1, height: 1 }, ZIPS), pool = new PanePool(1, DATA, jobs, DRAWS);
    try {
      for (const id of ["a", "b"]) pool.draw(id);
      await vi.waitFor(async () => { expect((pool as unknown as { queue: unknown[] }).queue).toEqual([]); });
      const paths = (ids: string[]) => Promise.all(ids.map(async (id) => { const m = await pool.page(id, "2", "", `water/${id}/index.html`, new Map()); return m.html === null ? m.size.path : ""; }));
      expect(await paths(["b", "c", "a"])).toEqual(["pane of b | b", "drew | c", "pane of a | a"]);
    } finally { await pool.close(); await jobs.close(); }
  }, 10_000);
  it("a drawing that failed ends the build at the next water read, and fails every page", async () => {
    const jobs = new JobPool(1, { fontFiles: [], font: "x", width: 1, height: 1 }, ZIPS), pool = new PanePool(1, DATA, jobs, DRAWS);
    const why = "seo: render thread failed on bad: no rules";
    try {
      pool.draw("bad");
      await vi.waitFor(() => { expect(() => { pool.draw("a"); }).toThrow(why); });
      for (const id of ["bad", "c"]) await expect(pool.page(id, "2", "", `water/${id}/index.html`, new Map())).rejects.toThrow(why);
    } finally { await pool.close(); await jobs.close(); }
  }, 10_000);
});
