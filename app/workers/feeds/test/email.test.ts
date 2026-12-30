// T225 (owner 2026-10-28): the email template — one layout for every kind, HTML + plain text, each item's text ONCE and
// in full, one "What to do" per email, the env tag + status link + why in the footer. Snapshots pin every kind.
import { describe, expect, it } from "vitest";
import { compose, type FeedEvent } from "../src/events";
import { sampleDfoEvents, wrap, type RenderCtx } from "../src/email";
import { dfoEvents, gaugeEvents, healthEvents } from "../src/index";
import { goneNotice } from "../src/dfo/live";
import { repoData } from "../../../conformance/src/repoData";

const ctx: RenderCtx = { env: "staging", worker: "bc-fishing-feeds-staging", statusUrl: "https://bc-fishing-feeds-staging.horvath-dawson.workers.dev/status" };
const at = "2026-10-28T12:00:00Z";
const count = (hay: string, needle: string) => hay.split(needle).length - 1;
const htmlEsc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** the plain text keeps to 78 columns except a command or URL line (never wrapped) */
function checkWidth(text: string) {
  for (const l of text.split("\n")) if (l.length > 78) expect(l, "a long line must be a command or URL").toMatch(/^\s{7}\S+ |https?:\/\//);
}

const inseason: FeedEvent = {
  key: "inseason:abc", kind: "inseason", title: "x", text: "x", at,
  data: {
    source: "https://www2.gov.bc.ca/gov/content/sports-culture/recreation/fishing-hunting/fishing/fishing-regulations",
    added: [{ section: "Region 4 - Kootenay", water: "Elk River", change: "No fishing September 1 to October 31, including tributaries.", effective: "October 28, 2026" }],
    changed: [{
      before: { section: "Region 1 - Vancouver Island (includes Haida Gwaii: WMU 6-12, 6-13)", water: "Cowichan River", change: "No fishing", effective: "July 4, 2025 to August 31, 2025" },
      after: { section: "Region 1 - Vancouver Island (includes Haida Gwaii: WMU 6-12, 6-13)", water: "Cowichan River", change: "No fishing upstream of Skutz Falls", effective: "July 4, 2025 to September 15, 2025" },
    }],
    removed: [{ section: "Region 7B - Peace", water: "Peace River", change: "No fishing between Peace Canyon Dam and Hwy 29 Bridge", effective: "May 2, 2025" }],
  },
};
const hydat = gaugeEvents([{ kind: "hydat", since: "2026-10-28T09:00:00Z", current: "20250115", latest: "20261015", action: "scripts/update-hydat.sh" }], at);
const roster = gaugeEvents([{ kind: "roster", since: at, current: repoData("source/eccc/hydrometric_stations.json"), latest: "07FA008 08DA013", action: "rm data/source/eccc/hydrometric_stations.json && (cd data && PYTHONPATH=.. ../.venv/bin/python fetch_data.py --layers hydrometric_stations) && scripts/heavy.sh build 40 -- .venv/bin/python -m pipeline build" }], at);
const health = healthEvents([{ job: "gauges", from: "ok", to: "failing", text: "Gauge feed FAILED 2 run(s) in a row: Error: no station answered (asked 438)" }], at);
const report: FeedEvent = { key: "report:0123456789abcdef", kind: "report", title: "Wrong rule: Elk River — the closure dates are a year out", text: "The closure dates are a year out.\n\nWhere: Elk River · map regs", at };

describe("the email template", () => {
  it("DFO (the owner's first email, redone): every place once, in full; one queue command; no truncation", () => {
    const [m] = compose(sampleDfoEvents(), false, ctx);
    expect(m!.subject).toBe("ACTION [staging] DFO: 2 new places to place (Region 1)");
    for (const e of sampleDfoEvents()) {
      expect(count(m!.text.replace(/\n\s+/g, " "), e.data.place)).toBe(1);
      expect(count(m!.html!, htmlEsc(e.data.place))).toBe(1);
    }
    expect(count(m!.text, "queue --regions")).toBe(1);
    expect(count(m!.html!, "queue --regions")).toBe(1);
    expect(m!.text).not.toMatch(/…/);
    expect(m!.text).toContain("Review app → DFO → Extents: Nanaimo River (2 places)");
    checkWidth(m!.text);
    expect(m!.text).toMatchSnapshot("dfo.txt");
    expect(m!.html).toMatchSnapshot("dfo.html");
  });

  // T549 item 9: `live queue` reads the Mac's own unplaced.json, never the worker's — the Mac reads the page first; and
  // the CLI's `--regions` is a space-separated list (the comma-joined "1,6" the email printed was refused by argparse)
  it("DFO: the one command reads DFO's page on the Mac, then queues; several regions are space-separated", () => {
    const two = sampleDfoEvents().map((e, i) => (i ? { ...e, key: `${e.key}:6`, data: { ...e.data, region: "6" } } : e));
    const [m] = compose(two, false, ctx);
    const cmd = "python -m pipeline.regs.dfo_salmon.live run --regions 1 6 && python -m pipeline.regs.dfo_salmon.live queue --regions 1 6";
    expect(m!.text.split("\n").filter((l) => l.includes("dfo_salmon.live")).map((l) => l.trim())).toEqual([cmd]);
    expect(count(m!.html!, htmlEsc(cmd))).toBe(1);
  });

  // T549 item 4: a curated place that left DFO's page (no reworded row explains it): its own heading part and step
  it("DFO: a place gone from the page is named with what it means and what to do; no queue command", () => {
    const n = goneNotice("8", { location_id: "8:mabel-lake:northerly-of-a-line", water: "Mabel Lake", place: "Northerly of a line drawn from a white triangular sign", page: "0123456789ab" });
    const [m] = compose(dfoEvents([n], at), false, ctx);
    expect(m!.subject).toBe("ACTION [staging] DFO: 1 place gone from DFO's page (Region 8)");
    const flat = m!.text.replace(/\n\s+/g, " ");
    expect(flat).toContain("Mabel Lake");
    expect(flat).toContain("8:mabel-lake:northerly-of-a-line is no longer on DFO's page: its rule left the feed and the wider rule of its water answers; if DFO still prints the row, the page was misread");
    expect(flat).toContain("Read DFO's page for Region 8: each place below left it, so its rule left the feed and the wider rule of its water answers in the app. If DFO removed the row, nothing to do (mark the place dormant in DFO review). If the row is still printed, the page was misread: tell Claude.");
    expect(m!.text).not.toContain("queue --regions");
    checkWidth(m!.text);
  });

  it("in-season: added / changed (before → after) / removed, per region", () => {
    const [m] = compose([inseason], false, ctx);
    expect(m!.subject).toBe("ACTION [staging] In-season: 1 added, 1 changed, 1 removed (Regions 1, 4, 7B)");
    expect(m!.text).toContain("was: No fishing");
    expect(m!.html).toContain("<s>No fishing</s>");
    checkWidth(m!.text);
    expect(m!.text).toMatchSnapshot("inseason.txt");
    expect(m!.html).toMatchSnapshot("inseason.html");
  });

  it("feed health, HYDAT, roster drift, a problem report", () => {
    // (T847) the roster's events are one per never-seen station; a run's are one email together, as compose sends them
    const groups = [health, hydat, roster, [report]];
    const subjects = groups.map((es) => compose(es, false, ctx)[0]!.subject);
    expect(subjects).toEqual([
      "ACTION [staging] Gauge feed failing",
      "ACTION [staging] New HYDAT 20261015 — run the HYDAT action",
      "ACTION [staging] ECCC lists 2 stations we've never seen",
      "ACTION [staging] 1 problem report from the app",
    ]);
    for (const es of groups) {
      const [m] = compose(es, false, ctx);
      checkWidth(m!.text);
      expect(m!.text).toContain("Environment: STAGING");
      expect(m!.text).toMatchSnapshot(`${es[0]!.kind}.txt`);
      expect(m!.html).toMatchSnapshot(`${es[0]!.kind}.html`);
    }
  });

  it("the daily digest: one section per kind, each with its own what-to-do", () => {
    const [m] = compose([...health, ...hydat, ...roster], true, ctx);
    expect(m!.subject).toBe("ACTION [staging] Gauge feed failing; New HYDAT 20261015 — run the HYDAT action; ECCC lists 2 stations we've never seen");
    expect(count(m!.text, "What to do:")).toBe(3);
    checkWidth(m!.text);
    expect(m!.text).toMatchSnapshot("digest.txt");
    expect(m!.html).toMatchSnapshot("digest.html");
  });

  it("wrap: hanging indent, words never split", () => {
    expect(wrap("aaa bbb ccc ddd", 9, "* ", "  ")).toEqual(["* aaa bbb", "  ccc ddd"]);
  });
});

import { apkSection, parseApk, render } from "../src/email";
describe("new APK email", () => {
  it("renders the subject, link and changes; refuses a body without a url", () => {
    const a = parseApk({ version: "0.1.0", build: "1", sha: "abc1234", date: "2026-10-29", size: "49.6 MB", url: "https://data-staging.canifishthis.ca/app/android/latest.apk", changes: ["T1: a", "T2: b"] })!;
    const r = render([apkSection(a)], { env: "staging", statusUrl: null }, "fyi");
    expect(r.subject).toBe("FYI [staging] New Android dev APK 0.1.0 (49.6 MB)");
    expect(r.text).toContain("latest.apk");
    // an FYI's steps are an offer: never "nothing to do" over a list of what to do
    expect(r.text).toContain("NOTHING YOU MUST DO. IF YOU WANT TO\n  1. Open the download link");
    expect(r.text).not.toMatch(/what to do/i);
    expect(r.text).toContain("T2: b");
    expect(parseApk({ version: "1", sha: "x", url: "javascript:1" })).toBeNull();
    // (T267) a Play upload: tester-link steps, not sideload steps
    const p = parseApk({ channel: "play", version: "0.1.2", build: "4", sha: "abc1234", date: "2026-10-29", size: "40 MB", url: "https://play.google.com/apps/internaltest/1", changes: [] })!;
    const rp = render([apkSection(p)], { env: "staging", statusUrl: null }, "fyi");
    expect(rp.subject).toContain("on Google Play");
    expect(rp.text).not.toContain("unknown apps");
  });
});

describe("(T320) a DFO page's general text changed", () => {
  it("is urgent, lists was / now in full and says what a human must do", async () => {
    const { dfoEvents } = await import("../src/index");
    const ev = dfoEvents([{ key: "dfo-text:2:abc", text: "DFO Region 2: the page's general text changed — review the header; the feed reads no rule from it (1 gone, 1 new)",
                            data: { region: "2", kind: "text", was: ["The daily limit … combined is 4."], now: ["The daily limit … combined is 2."],
                                    affects: "the region header / general text: review it" } }], at);
    const [m] = compose(ev, false, ctx);
    expect(m!.subject).toContain("header text changed in 1 region");
    expect(m!.text).toContain("The daily limit … combined is 4.");
    expect(m!.text).toContain("The daily limit … combined is 2.");
    expect(m!.text).toContain("Review the header / general text of DFO's page");
    const { URGENT } = await import("../src/events");
    expect(URGENT).toContain(ev[0]!.kind);
  });
});

describe("(T548) an in-season event with no diff (an undated effective cell, a duplicated row)", () => {
  it("is said by its own title and text, never an empty section", async () => {
    const { undatedEvent } = await import("../src/inseason");
    const ev = undatedEvent([{ section: "Region 3 - Thompson-Nicola", water: "Salmon River", change: "No fishing", effective: "whenever" }], at);
    const [m] = compose(ev, false, ctx);
    expect(m!.subject).toContain("1 in-season row has an effective date the feed cannot read");
    expect(m!.text).toContain('Region 3 - Thompson-Nicola · Salmon River — effective "whenever"');
    expect(m!.text.startsWith("In-season: 1 item to look at")).toBe(true);
  });
});

it("(T2128) a region DFO rebuilt says what to do; a failed download keeps its own step", () => {
  const ev = (affects: string, kind = "held") => ({ key: `k:${affects}`, kind: "dfo" as const, title: "t", text: "t", at: "2026-12-29T00:00:00Z", data: { region: "7", kind, affects } });
  const text = (e: ReturnType<typeof ev>) => compose([e], false, ctx)[0]!.text;
  const rebuilt = text(ev("the whole region is held at the last feed: 1/1 locations unbound (100% > 25%) — the table was probably rebuilt; hold the region"));
  expect(rebuilt.replace(/\s+/g, " ")).toContain("no download failed. Ask Claude on the Mac to read the page and add the new places");
  expect(rebuilt).not.toContain("check the feed status");
  expect(text(ev("3 fetches in a row failed", "fetch"))).toContain("check the feed status");
});
