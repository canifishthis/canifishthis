/**
 * T12: the first parity test — the harness itself. Every state's inputs (T09 over `parityStore()`: the province
 * release, else the committed fixture) tap to taps.json's key, segment, cell and per-day display frames (all store
 * answers; nothing here is computed in TS), the request mapping is the oracle's, the two oracles are from one sync, the
 * inputs cache memoises, a case builds its page (T21), and the frozen VM fixtures are fresh. REGS_PARITY=fixture is the CI path.
 */
import { readFileSync } from "node:fs";
import { afterAll, describe, expect, it } from "vitest";
import type { DisplayFrame, RegsInputs } from "@app/core";
import { loadRegsInputs } from "@app/data/regs";
import { syncFixtures } from "./fixtures";
import { cases, inputsOf, parityGate, parityMode, parityStore, releasePairing, requestOf, storeLabel, taps } from "./golden";
import { GOLDEN_DIR } from "./oracles";

const T = taps();
const gate = await parityGate();
const label = await storeLabel();
const ids = Object.keys(T.states);
const STATES = JSON.parse(readFileSync(`${GOLDEN_DIR}states.json`, "utf8")) as { meta: { sha: string; version: string }; states: Record<string, unknown> };


it(`the harness runs against a paired regs store${gate.skip ? ` — SKIPPED: ${"reason" in gate ? gate.reason : gate.fail}` : ` (${label})`}`, () => {
  if (gate.fail) expect.fail(gate.fail);
  if ("reason" in gate) console.warn(`harness parity skipped: ${gate.reason}`);
});

it("7. states.json and taps.json are from one sync, and taps.json answers every question", () => {
  expect(STATES.meta.sha, "states.json and taps.json differ — re-run app/tools/regs-recut/sync.mjs").toBe(T.meta.golden);
  // (T115) 4 Fraser states' parts merged away and (T67) 2 closed states re-cut (taps.json `gone`), (T183) the West Road's
  // x27p1 merged into part 0, (2026-10-27) the Columbia's x18p3 split in two by its Mud Lake speed limit; T220 x13p2 + x9p2;
  // (T278) x15p3 + x37p1 tidal now (taps.json `tidal`): 121 tapped + 11 gone + 2 tidal = 134
  // (0.8.0 release, 2026-11-18) the 0.8.0 atlas's cut declares three more states GONE (declarations 8391ff0ca): x22p6
  // (T794 item 1: dinosaur_lake.r1b closes it all year) and bc1_501 + bc1_1010 (T794 item 3: Atnarko r12 ends at its mouth,
  // the side channel merges into part 0). Both cuts are declared so the push before the release's re-cut stays green:
  // none of the three gone = the live cut, 121 tapped + 11 gone + 2 tidal; all three = the 0.8.0 cut, 118 + 14 + 2; a
  // partial set is neither
  const NEW_GONE = ["x22p6_1010", "bc1_501", "bc1_1010"];
  const goneNow = NEW_GONE.filter((s) => s in T.gone);
  expect([0, NEW_GONE.length], `a partial set of the 0.8.0 cut's gone states: ${goneNow.join(", ")}`).toContain(goneNow.length);
  // (the 0.10.0 re-cut, r-2b369cc1459e) two more GONE, the Campbell's x16p1 (T1177 / RULINGS T19: the lakes' tributary
  // rules climb above Upper Campbell Lake, two parts) and x16p2 (T1240: its side channel folds into John Hart Lake ->
  // Ladore Dam): 116 + 16 + 2; the live cut (neither) holds until the release command re-cuts taps.json
  const CUT_0100 = ["x16p1_1010", "x16p2_1010"];
  const cut0100 = CUT_0100.filter((s) => s in T.gone).length;
  expect([0, CUT_0100.length], "a partial set of the 0.10.0 cut's gone states").toContain(cut0100);
  // (T1333, the 0.12.0 re-cut) one more GONE, the West Road's mouth x27p2 (T1399 / RULINGS Z17: it lies along the Region
  // 5 / 7A line, so it takes both regions' rules, 99 -> 117, merged into store part 0): 115 + 17 + 2; the live cut holds
  // until the release command re-cuts taps.json
  // (T1493, the 1.1.0 re-cut) one more GONE, x16p0_1010 (Strathcona Dam stands where Upper Campbell Lake ends, T1800): 114 + 18 + 2
  const cut0120 = "x27p2_1010" in T.gone, cut110 = "x16p0_1010" in T.gone;
  expect([T.meta.golden, STATES.meta.version, ids.length, Object.keys(T.gone).length, Object.keys(T.tidal).length, Object.keys(STATES.states).length])
    .toEqual(["d7b1ed353", "v38", ...(cut110 ? [114, 18, 2, 134] : cut0120 ? [115, 17, 2, 134] : cut0100 ? [116, 16, 2, 134] : goneNow.length ? [118, 14, 2, 134] : [121, 11, 2, 134])]);
  expect([...Object.keys(T.states), ...Object.keys(T.gone), ...Object.keys(T.tidal)].sort()).toEqual(Object.keys(STATES.states).sort());
});

it("6. requestOf: the tap's item, part, date and weekday as taps.json gives them; today is Oct 10", () => {
  expect(requestOf("vedder_515")).toEqual({ target: { kind: "part", item: "gnis:3062", partIx: 0 }, day: { month: 5, day: 15 },
                                            weekday: "Friday", today: { month: 10, day: 10 } });
  expect(() => requestOf("nope_101")).toThrow("taps.json has no state nope_101");
});

describe.skipIf(gate.skip)(`T12 harness parity (store: ${label})`, () => {
  let tapEqual = 0;
  afterAll(() => console.info(`harness parity: ${tapEqual}/${ids.length} states tap-equal (store: ${label})`));

  /** a display frame → its id, through the year's per-segment cells (the frames are the store's, by identity) */
  const displayIds = (inp: RegsInputs): Map<DisplayFrame, number> =>
    new Map(inp.year!.displayBySeg.map((f, i) => [f!, inp.year!.cells[i]!.display]));

  it.each(ids)("5. %s: inputs tap to taps.json's akey, segment, cell and every day's display frame", async (id) => {
    const t = T.states[id]!, inp = await inputsOf(id);
    expect(inp).not.toBeNull();
    expect([inp!.key?.akey ?? null, inp!.s, inp!.cell]).toEqual([t.akey, t.s, t.cell]);
    const ix = displayIds(inp!);
    expect(inp!.year!.displayByDay.map((f) => ix.get(f!))).toEqual(t.displayByDay);
    tapEqual++;
  });

  it("5. named states, literally", async () => {
    const pick = async (id: string) => { const i = (await inputsOf(id))!; return [id, i.key!.akey, i.s, i.cell]; };
    expect(await Promise.all(["vedder_515", "klwa_1010", "klwa_1012", "x15p7_1010"].map(pick))).toEqual([
      // keys and frame ids come from taps.json (the Python reference decoder), never literals: a rebuild that adds an
      // answer key renumbers them (T56, batch 3), and the test is about the two decoders agreeing, not about a vintage
      // (0.10.0) the Vedder's display frame was a literal (109) and stopped the release re-cut when r-71d09ad82e81
      // renumbered it to 112: it is read from taps.json like the rest
      ["vedder_515", T.states.vedder_515!.akey, 1, T.states.vedder_515!.cell],
      ["klwa_1010", T.states.klwa_1010!.akey, 1, T.states.klwa_1010!.cell],
      ["klwa_1012", T.states.klwa_1012!.akey, 0, T.states.klwa_1012!.cell],
      ["x15p7_1010", T.states.x15p7_1010!.akey, 4, T.states.x15p7_1010!.cell],
    ]);
  });

  it("cases() yields every tapped state with its tap and inputs", async () => {
    const seen: string[] = [];
    for await (const c of cases()) {
      seen.push(c.id);
      if (c.id === "vedder_515") {
        expect([c.id, c.tap.akey, (await c.inputs()).key!.akey]).toEqual(["vedder_515", T.states.vedder_515!.akey, T.states.vedder_515!.akey]);
        const p = await c.page();
        expect([p.version, p.target, p.day, p.keep.order[0]]).toEqual(["regs-v38", c.tap && requestOf(c.id).target, { month: 5, day: 15 }, "strip"]);
      }
    }
    expect(seen).toEqual(Object.keys(T.states));
  });

  it("8. memo: the same promise per id; all 134 states, warm, re-tapped in ≤ 3 s", async () => {
    expect(inputsOf("vedder_515")).toBe(inputsOf("vedder_515"));
    await Promise.all(ids.map((id) => inputsOf(id)));
    const st = (await parityStore())!;
    const t0 = performance.now();
    for (const id of ids) { const r = requestOf(id); await loadRegsInputs(st, r.target, r.day, r.weekday, T.meta.year); }
    expect(performance.now() - t0).toBeLessThan(3000);
  });

  it("9. storeLabel: REGS_PARITY names it; auto is the live release when it is paired, else the fixture", async () => {
    const mode = parityMode();
    expect(label).toBe(mode !== "auto" ? mode : (await releasePairing()).path !== null ? "province" : "fixture");
  });

  it("10. the frozen VM fixtures are fresh (buildRegsPage, T21)", async () => {
    await syncFixtures();
  });

});
