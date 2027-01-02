/** (T2196) THE CONDITIONS TAB IN A PAGE BUILT AHEAD: server-drawn as the build draws it, and no live word, number of a day or date in it. */
import "./globals";
import { afterEach, describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { monthAbbr } from "@app/core";
import type { Panel, SectionId, WaterSource } from "@app/data";
import { setPrerenderAnswers, type Async } from "@app/ui";
import { WaterConditions } from "../../packages/ui-native/src/WaterViews";
import { outlookGauge, runOf } from "../../packages/ui-native/src/outlookGauge.fixture";
import { LIGHT } from "../../packages/ui-native/src/theme";

afterEach(() => setPrerenderAnswers(null));
const SEC = 7 as SectionId;
const member = (o: Partial<Panel["members"][number]> = {}) => ({ station: "G" as never, role: "up" as const, areaKm2: 60, years: { discharge: 40, level: 40 }, regulated: false, sameRiver: true, ...o });
const source = (o: { own?: boolean; regulated?: boolean; members?: boolean; lake?: boolean } = {}) => ({
  ...outlookGauge({ runs: [runOf("CLEVER")] }), handles: "h1",
  water: async () => ({ item: "gnis:1", name: "Lead Creek", kind: "stream", sections: [SEC], areaHa: null }),
  waterFor: async () => ({ item: "gnis:1", name: "Lead Creek", kind: "stream" }), lakeStationsFor: async () => new Map(o.lake ? [[SEC, "L"]] : []),
  gaugePoints: async () => [{ station: "L", name: "Lead Lake near Town", lat: 49, lon: -122 }],
  panelsFor: async () => new Map(o.members === false ? [] : [[SEC, { areaKm2: 50, members: [member({ regulated: o.regulated === true })] }]]),
  panelRoutes: async () => [{ station: "G", name: "Lead Creek near Town", lat: 49, lon: -122, role: "up", path: [SEC], alongM: 3200 }],
  gaugeWaters: async () => ({ waters: ["gnis:1"], gauges: new Map([["G", { item: o.own === false ? "gnis:2" : "gnis:1", section: SEC }]]) }),
  gaugesOnWater: async () => [], gaugeForSection: async () => null, traceToGauge: async () => [], waterBox: async () => null,
}) as unknown as WaterSource;

/** as the SEO build draws a pane: again and again, answering what the last drawing asked */
async function built(src: WaterSource): Promise<{ text: string; html: string }> {
  const answers = new Map<string, Async<unknown>>();
  for (let i = 0; i < 12; i++) {
    const asked = new Map<string, () => Promise<unknown>>();
    setPrerenderAnswers({ answers, asked });
    const html = renderToString(createElement(WaterConditions, { source: src, item: "gnis:1" as never, tapSid: SEC, palette: LIGHT }));
    setPrerenderAnswers(null);
    if (!asked.size) return { html, text: html.slice(html.indexOf("lasting-conditions")).replace(/<[^>]+>/g, "|").replace(/\|+/g, "|").replace(/^[^|]*/, "") };
    for (const [k, run] of asked) answers.set(k, await run().then((value) => ({ state: "ready", value, error: null }), (error) => ({ state: "failed", value: null, error })) as Async<unknown>);
  }
  throw new Error("kept asking");
}

describe("the Conditions tab built ahead", () => {
  it("its own gauge: the gauge, how far, and its normal flow by month; nothing of any day", async () => {
    const { text, html } = await built(source());
    expect(text).toBe("|River gauge|Lead Creek near Town|About 3.2 km upstream|Normal flow at this gauge, by month|" +
      Array.from({ length: 12 }, (_, m) => monthAbbr(m)).map((m) => `${m}|20 to 70 m³/s|`).join(""));
    expect(html).toContain('href="/gauge/G/lead-creek-near-town"');
    // no date, reading or forecast; the live cards are empty boxes
    expect(text).not.toMatch(/\b(19|20)\d\d\b|today|now|measured|forecast|estimate|CLEVER|normal for/i);
    expect(html).not.toMatch(/gauge-card|water-now|next-days|past-year|conditions-note/);
  });
  it("controlled upstream is said of its own gauge alone", async () => {
    expect((await built(source({ regulated: true }))).text).toContain("|Flow at this gauge is controlled upstream.|");
    expect((await built(source({ regulated: true, own: false }))).text).not.toContain("controlled");
  });
  it("no gauge of its own: the best one to check, and no number of flow", async () => {
    expect((await built(source({ own: false }))).text).toBe("|Best gauge to check|Lead Creek near Town|About 3.2 km upstream|");
  });
  it("a lake's gauge is not called a river gauge", async () => {
    expect((await built(source({ lake: true }))).text).toBe("|Lead Lake near Town|");
  });
  it("no gauge at all: nothing is claimed", async () => {
    expect((await built(source({ members: false }))).text).toBe("|");
  });
});
