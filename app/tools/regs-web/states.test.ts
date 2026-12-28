/**
 * T41 (A) — the browser tools' state table: every state id (states.json) maps to ONE prototype hash and ONE app start link, and
 * the start link reads back (through the app's own parser) as that state's water, part, day, tab, sheet and angler.
 */
import { describe, expect, it } from "vitest";
import { appKeyOf as coreAppKeyOf } from "@app/core";
import { parseStartLink } from "@app/ui";
// @ts-expect-error — a plain .mjs module of the node tools (no declaration file)
import { appKeyOf, GONE, IDS, PROTO_TODAY, REF, stateOf, urlsOf, WALK_STATES } from "./states.mjs";
import golden from "../../fixtures/golden/states.json";

const G = golden as unknown as { meta: { ref: string }; states: Record<string, { sheets?: string[] }> };
const NOW = new Date(2026, 0, 2, 9);   // before every golden day: a day already gone by opens as today (T620 G12)

describe("regs-web states", () => {
  it("vedder_1010 → the prototype hash and the app's start link (item from taps.json), at the goldens' ref", () => {
    expect({ ...urlsOf("vedder_1010", { app: "http://x" }), ref: REF }).toEqual({
      proto: "w=vedder&d=1010&p=0&sec=keep",
      app: "http://x/?regs=gnis%3A3062&ix=0&date=2026-10-10&tab=keep",
      ref: G.meta.ref,
    });
  });

  it("a sheet, a tab, an angler and the dark palette ride both links (the app's sheet key through appKeyOf)", () => {
    expect(urlsOf("vedder_1010", { app: "http://x", tab: "licence", sheet: "pos:vedder_1010|pos", who: { age: "u16", res: "non_resident" }, theme: "dark" }))
      .toEqual({
        proto: "w=vedder&d=1010&p=0&sec=licence&sheet=pos%3Avedder_1010%7Cpos&age=u16&res=non_resident&theme=dark",
        app: "http://x/?regs=gnis%3A3062&ix=0&date=2026-10-10&tab=licence&sheet=pos%3Apos&age=u16&res=non_resident&theme=dark",
      });
  });

  it(`every one of the ${IDS.length} golden ids maps uniquely, and its start link reads back as that state`, () => {
    const protos = new Set<string>(), apps = new Set<string>(), wrong: string[] = [];
    for (const id of IDS as string[]) {
      const { proto, app } = urlsOf(id, { app: "http://x" });
      protos.add(proto); apps.add(app);
      const s = stateOf(id), l = parseStartLink(new URL(app).search, NOW)!;
      const top = l.route.mode === "water" ? l.route.stack[l.route.stack.length - 1]! : null;
      const [y, m, d] = (s.date as string).split("-").map(Number);
      if (top?.item !== s.item || top.part !== s.part || l.day?.getFullYear() !== y || l.day.getMonth() !== m! - 1 || l.day.getDate() !== d
          || l.regs.tab !== "keep" || l.regs.sheet !== null || l.who !== null || l.theme !== null) wrong.push(id);
    }
    // (T115, T67, T183, T220, T228) 123: the golden's 134 less the 11 whose part the release re-cut (taps.json `gone`; T220 added
    // Dean x13p2, Kootenay x9p2; T228's no-access split cut the Coquitlam's x37p0 in two)
    // (T278) 121: and the 2 whose whole part is tidal now (taps.json `tidal`: x15p3, x37p1), in GONE too
    // (T794 items 1 and 3, declared 8391ff0ca; the 0.8.0 re-cut) 118: and 3 more in `gone` — x22p6_1010 (the Peace's
    // Dinosaur Lake part, closed all year now: dinosaur_lake.r1b) and bc1_501 + bc1_1010 (Atnarko r12 ends at its mouth,
    // so the Bella Coola's side-channel part merged into part 0: one part now)
    // (the 0.10.0 re-cut, r-2b369cc1459e) 116: and 2 more in `gone` — x16p2_1010 (the Campbell's 16.9 km side channel folds
    // into John Hart Lake -> Ladore Dam, T1240) and x16p1_1010 (the Campbell above Upper Campbell Lake takes the lakes'
    // tributary rules and is two parts, T1177 / RULINGS T19)
    // (T1333, the 0.12.0 re-cut) 115: and x27p2_1010 in `gone` — the West Road's mouth lies along the Region 5 / 7A line
    // and takes both regions' rules (T1399 / RULINGS Z17); the live cut's 116 holds until the release re-cuts taps.json
    // (T1493, the 1.1.0 re-cut) one more GONE, x16p0_1010 (Strathcona Dam stands where Upper Campbell Lake ends, T1800): 114
    const gone = GONE as string[], n = gone.includes("x16p0_1010") ? 114 : gone.includes("x27p2_1010") ? 115 : 116;
    expect({ n: IDS.length, protos: protos.size, apps: apps.size, wrong }).toEqual({ n, protos: n, apps: n, wrong: [] });
    expect([...IDS, ...GONE].sort()).toEqual(Object.keys(G.states).sort());
    // (T183) the Fraser's gone states' reasons are T183's now (a straddling piece carries both regions' rules again)
    expect(() => stateOf("x15p14_1010")).toThrow(/has no part in the store: T183/);
  });

  it("the tools' appKeyOf is core's over every golden sheet key of every state, and the start link accepts each", () => {
    const diff: string[] = [];
    for (const id of IDS as string[]) for (const k of G.states[id]!.sheets ?? []) {
      let core: string; try { core = coreAppKeyOf(k, id); } catch { core = "(throws)"; }
      const ours = appKeyOf(k, id) ?? "(throws)";   // null: a removed sheet (licsrc:, owner 2026-11-04)
      if (ours !== core) diff.push(`${id} ${k}: ${ours} ≠ ${core}`);
      else if (core !== "(throws)" && parseStartLink(new URL(urlsOf(id, { app: "http://x", sheet: k }).app).search, NOW)!.regs.sheet !== core)
        diff.push(`${id} ${k}: the link reads back otherwise`);
    }
    expect(diff).toEqual([]);
  });

  it("PROTO_TODAY: the day the goldens call Today (the prototype's snapshot day) — the tools' clock", () => {
    expect(PROTO_TODAY).toBe("2026-10-10");
  });

  // (T278, r-62e2f3a8c81e) x15p3_1010 leaves: its part is tidal now (taps.json `tidal`, off the map)
  // (T794 item 3, the 0.8.0 re-cut) bc1_501 leaves: the Bella Coola's part 1 merged into part 0 (taps.json `gone`); its
  // hash stays in HASHES, which mirrors check.mjs's sets, and GONE filters it as it does x15p3
  it("WALK_STATES: check.mjs's state sets as golden ids + the tidal and timed edge states, less a part that is tidal now", () => {
    expect(WALK_STATES).toEqual(["vedder_1010", "klwa_1010", "cow1_1010", "chw1_1010", "wilkes_1010", "vedder_515", "x12p_1010",
      "x3p_1010", "iron_720", "x34p_1010", "x35p_1010", "bc0_1010", "bc0_501", "ape_1010", "ape_501",
      "hamill_615", "klwa_1012", "glenn_615", "chw2_1010", "x31p_1010", "x15p2_1010"]);
  });
});
