// T1903 (r46-cond-2): a gauge that has sent no flow since the autumn gives no flow for the days ahead from that old number.
import { describe, expect, it } from "vitest";
import { FLOW_SILENT_DAYS, lastFlow, oldFlowModels, withoutFlowOf } from "../src/gauges/publish";

const TODAY = "2026-12-24";
const starts = (flow: Record<string, number>) => ({ from: Date.parse("2026-12-24T12:00:00Z"), flow: Object.fromEntries(Object.entries(flow).map(([m, v]) => [m, [v]])) });

describe("T1903: the last flow a gauge sent", () => {
  it("is the newest day of its record that holds one", () => {
    expect(lastFlow([["2026-10-23", 1, 28], ["2026-10-24", 1, 27.4], ["2026-10-25", 1, null], ["2026-12-24", 1.1, null]])).toEqual(["2026-10-24", 27.4]);
    expect([lastFlow([]), lastFlow([["2026-12-24", 1.1, null]])]).toEqual([null, null]);
  });
  // MUTATION: always [] -> the Petitot is "Normal" today and "Far higher than normal" tomorrow, from the flow of October 24
  it("takes the days ahead of every model", () => {
    expect(oldFlowModels(starts({ CLEVER: 27.2, ELF: 5 }), null, ["2026-10-24", 27.4], TODAY)).toEqual(["CLEVER", "ELF"]);
  });
  // MUTATION: keep a model that stands far from the last flow -> the lower Fraser is "Normal" today and "Far higher than normal" tomorrow (T2117)
  it("(T2117) also of one far from that flow: the Fraser at Mission, last read in the high water of July", () => {
    expect(oldFlowModels(starts({ CLEVER: 3240, ELF: 3747 }), null, ["2026-07-06", 7800], TODAY)).toEqual(["CLEVER", "ELF"]);
  });
  it("is old after a week; a gauge that sends its flow is never asked, and one with no known last flow has no days", () => {
    const at = (day: string) => oldFlowModels(starts({ CLEVER: 27.2 }), null, [day, 27.4], TODAY);
    expect([FLOW_SILENT_DAYS, at("2026-12-17"), at("2026-12-16")]).toEqual([7, [], ["CLEVER"]]);
    // (a gauge silent in all it sends is asked by the day of the run too: its reading's own day is no less old)
    expect(oldFlowModels(starts({ CLEVER: 27.2 }), null, ["2026-12-03", 27.4], TODAY)).toEqual(["CLEVER"]);
    expect(oldFlowModels(starts({ CLEVER: 27.2 }), 27, null, TODAY)).toEqual([]);
    expect(oldFlowModels(starts({ CLEVER: 27.2 }), null, null, TODAY)).toEqual(["CLEVER"]);
  });
});

describe("T1903: the days ahead without that flow", () => {
  it("keep their level, and their other models", () => {
    const ahead = { 1: { discharge: 0.95, level: 0.5, model: "CLEVER", levelModel: "ELF", move: 1, apart: true, far: true }, 2: { discharge: 0.9, model: "CLEVER+COFFEE" },
                    3: { discharge: 0.4, model: "ELF" }, 4: { level: 0.4, model: "ELF" } };
    expect(withoutFlowOf(ahead, ["CLEVER"])).toEqual({ 1: { level: 0.5, model: "ELF" }, 3: { discharge: 0.4, model: "ELF" }, 4: { level: 0.4, model: "ELF" } });
    expect(withoutFlowOf(ahead, [])).toBe(ahead);
  });
});
