import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFeedGate, DEPTH_CHARTS_FORMAT, depthChartsMade, resolveAppVersion, setFailureSink } from "@app/core";
import { httpDepthCharts } from "./depthCharts";

const index = (year: number, more: object = {}) => JSON.stringify({ format: DEPTH_CHARTS_FORMAT, minAppVersion: "0.0.0", regions: {},
  charts: { "00000001": { year, unit: "feet", regions: ["3"], lakes: { 1: null } } }, ...more });
const OLD = index(1960), NEW = index(1970);
const store = (text: string | null = null) => { const s = { text, read: () => s.text, write: (t: string) => { s.text = t; } }; return s; };
const answers = (...rs: Response[]) => vi.fn(async () => (rs.length > 1 ? rs.shift()! : rs[0]!).clone()) as unknown as typeof fetch;
const year = (f: { lakes: ReadonlyMap<string, readonly { year: number | null }[]> } | null) => f?.lakes.get("wbk:1")?.[0]!.year ?? null;

let reported: string[] = [];
let undo = () => {};
beforeEach(() => { reported = []; undo = setFailureSink((e) => { reported.push(String((e as Error).message)); }); });
afterEach(() => undo());

describe("(T1910) the depth charts' index over HTTP", () => {
  it("answers the newest and keeps it; the copy on the phone is answered at once; its files stand beside it", async () => {
    const s = store(OLD), f = answers(new Response(NEW)), src = httpDepthCharts("https://x/charts/", s, f);
    expect(year(src.kept())).toBe(1960);
    expect(year(await src.latest())).toBe(1970);
    expect(s.text).toBe(NEW);
    expect(f).toHaveBeenCalledWith("https://x/charts/index.json", { cache: "no-cache" });
    // its making is in the address, so charts made again are asked for again; a region's own file is checked by its sha256
    const made = depthChartsMade(src.kept()!);
    expect([src.url("pdf/00000001.pdf"), src.url("region/3.pack")]).toEqual([`https://x/charts/pdf/00000001.pdf?v=${made}`, "https://x/charts/region/3.pack"]);
    expect(httpDepthCharts("https://x/charts/", null, f).url("pdf/00000001.pdf")).toBe("https://x/charts/pdf/00000001.pdf");
    expect(reported).toEqual([]);
  });

  it("NO FILE (404): no charts, and nothing is reported", async () => {
    expect(await httpDepthCharts("https://x", null, answers(new Response("", { status: 404 }))).latest()).toBeNull();
    expect(reported).toEqual([]);
  });

  it("a failed fetch leaves the copy, is reported, and is asked again at once, not in a day", async () => {
    const src = httpDepthCharts("https://x", store(OLD), answers(new Response("", { status: 500 }), new Response(NEW)));
    expect(src.lost()).toBe(false);
    expect([year(await src.latest()), src.lost()]).toEqual([1960, true]);
    expect(reported).toEqual(["depth charts index.json: HTTP 500"]);
    expect([year(await src.latest()), src.lost()]).toEqual([1970, false]);
  });

  it("an older ask that fails after a newer one was answered is not a loss, nor is a file that will not read", async () => {
    let fail = (_: Error) => {};
    const f = vi.fn().mockImplementationOnce(() => new Promise((_, no) => { fail = no; })).mockImplementation(async () => new Response(NEW));
    const src = httpDepthCharts("https://x", store(), f as unknown as typeof fetch), first = src.latest();
    expect(year(await src.latest(true))).toBe(1970);
    fail(new Error("no line"));
    await first;
    expect(src.lost()).toBe(false);
    const bad = httpDepthCharts("https://x", store(), answers(new Response("{")));
    expect([await bad.latest(), bad.lost(), reported.length]).toEqual([null, false, 2]);
  });

  it("another format never replaces the copy; a damaged copy is said once and shows nothing", async () => {
    const s = store(OLD), src = httpDepthCharts("https://x", s, answers(new Response(index(1970, { format: "depth-charts/9" }))));
    expect(year(await src.latest())).toBe(1960);
    expect(s.text).toBe(OLD);
    expect(reported).toEqual(["depth charts index.json: not a readable depth-charts/1 index (format depth-charts/9)"]);
    reported = [];
    const bad = httpDepthCharts("https://x", store("{"), answers(new Response(NEW)));
    expect([bad.kept(), bad.kept(), reported.length]).toEqual([null, null, 1]);
  });

  it("an index for a newer app: the copy answers and only the gate says so", async () => {
    const gate = createFeedGate(resolveAppVersion({ version: "1.1.0" }));
    const src = httpDepthCharts("https://x", store(OLD), answers(new Response(index(1970, { minAppVersion: "9.0.0" }))), { gate });
    expect(year(await src.latest())).toBe(1960);
    expect([gate.needs(), reported]).toEqual(["9.0.0", []]);
  });

  it("is asked once a day, and an unchanged file answers the same object", async () => {
    let t = 0;
    const f = answers(new Response(NEW)), src = httpDepthCharts("https://x", store(), f, { now: () => t });
    const first = await src.latest();
    t = 23 * 3_600_000;
    expect(await src.latest()).toBe(first);
    expect(f).toHaveBeenCalledTimes(1);
    expect(await src.latest(true)).toBe(first);
    expect(f).toHaveBeenCalledTimes(2);                          // asked anew: the day starts again
    t = 24 * 3_600_000;
    await src.latest();
    expect(f).toHaveBeenCalledTimes(2);
    t = 48 * 3_600_000;
    expect(await src.latest()).toBe(first);
    expect(f).toHaveBeenCalledTimes(3);
  });
});
