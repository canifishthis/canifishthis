// T1845: ice lifts the water at a gauge, and the source does not say so. Water at the freezing point with a high reading is not ranked.
import { describe, expect, it } from "vitest";
import { iceNear, stationPlaces, type IceNear } from "../src/gauges/iceNear";
import { fetchIceTold, ICE_TOLD_KEPT_MS, iceToldCurrent, keepIceTold } from "../src/gauges/iceTold";
import { iceGate } from "../src/gauges/publish";

const entry = (over: Record<string, unknown> = {}) => ({
  percentile: 0.95, parameter: "discharge", reports: ["discharge", "level"], discharge: 0.95, level: 0.9, observedAt: "2026-12-23T08:00:00-08:00",
  temperatureC: 0.1, temperatureAt: "2026-12-23T08:00:00-08:00", forecast: true, ...over });
const NOW = Date.parse("2026-12-23T17:00:00Z"), gate = (e: object, before: object | null = null, far: string[] = []) => iceGate(e as Record<string, unknown>, before as never, NOW, far);
const iced = (over: Record<string, unknown>, before: object | null = null) => gate(entry(over), before).ice ?? false;

describe("T1845: a gauge in ice water", () => {
  it("loses its ranks, and keeps what it reports and when", () => {
    expect(gate(entry())).toEqual({ percentile: null, parameter: "discharge", reports: ["discharge", "level"], ice: true, iceAt: "2026-12-23T08:00:00-08:00", observedAt: "2026-12-23T08:00:00-08:00",
      temperatureC: 0.1, temperatureAt: "2026-12-23T08:00:00-08:00", forecast: true });
  });
  it("is water of 0.5 °C or colder whose flow ranks in the highest quarter; anything else is as before", () => {
    expect([0.5, 0.6, -0.1].map((temperatureC) => iced({ temperatureC }))).toEqual([true, false, true]);
    expect([0.75, 0.74].map((discharge) => iced({ discharge, level: 0.5 }))).toEqual([true, false]);
    expect(iced({ temperatureC: undefined })).toBe(false);
    const warm = entry({ temperatureC: 4 });
    expect(gate(warm)).toBe(warm);
  });
  it("the higher of its two ranks decides: a level can be all that is compared, or all that is high", () => {
    expect([iced({ discharge: undefined }), iced({ discharge: 0.4 }), iced({ discharge: 0.4, level: undefined })]).toEqual([true, true, false]);
  });
  // MUTATION: ask the rank of a marked gauge too -> the lower Nechako in ice is "Normal" as soon as it stands under the highest quarter
  it("(T2117) stays marked in water that cold when the reading falls under the highest quarter", () => {
    const today = { ice: true, iceAt: "2026-12-23T00:00:00-08:00" }, low = { discharge: 0.72, level: 0.25 };
    expect([iced(low), iced(low, today), iced({ ...low, temperatureC: 1 }, today), iced({ ...low, temperatureC: 1.1 }, today)]).toEqual([false, true, true, false]);
  });
  it("(T2117) a thermometer stuck at the freezing point hides a normal river in the months of ice only", () => {
    const today = { ice: true, iceAt: "2026-12-23T00:00:00-08:00" }, on = (now: string) =>
      (iceGate(entry({ temperatureC: 0, discharge: 0.4, level: 0.4 }), today, Date.parse(now)) as { ice?: true }).ice === true;
    expect([on("2027-01-20T20:00:00Z"), on("2027-06-20T20:00:00Z")]).toEqual([true, false]);
  });
  it("stays marked over a missed temperature, and until the water is clearly warmer", () => {
    const was = (iceAt: string) => ({ ice: true, iceAt }), today = was("2026-12-23T00:00:00-08:00");
    // (T2085) longer than a day too: it was "Far higher than normal" again on the second day without a thermometer
    expect([iced({ temperatureC: undefined }, today), iced({ temperatureC: undefined }, was("2026-12-19T00:00:00-08:00"))]).toEqual([true, true]);
    expect([0.6, 1, 1.1].map((temperatureC) => iced({ temperatureC }, today))).toEqual([true, true, false]);
    expect(gate(entry({ temperatureC: undefined, temperatureAt: undefined }), today).iceAt).toBe("2026-12-23T00:00:00-08:00");
  });
  // MUTATION: keep CLEVER whatever it starts from -> the Chilcotin: no answer today, "Far higher than normal" tomorrow (r46-cond-1)
  it("(T1903) a forecast that begins at the reading goes with it too: today and tomorrow say the same", () => {
    const said = entry({ ahead: { 1: { discharge: 0.95, model: "CLEVER" }, 2: { discharge: 0.9, model: "CLEVER+COFFEE" }, 3: { level: 0.9, model: "ELF" } } });
    expect(gate(said).ahead).toEqual({});
    expect(gate(said, null, ["CLEVER"]).ahead).toEqual({ 1: { discharge: 0.95, model: "CLEVER" } });
  });
  it("a forecast put on the reading goes with it; one that starts far from it stays, and the change keeps its ratio", () => {
    const out = gate(entry({
      ahead: { 1: { discharge: 0.9, model: "CLEVER+COFFEE" }, 2: { discharge: 0.4, model: "CLEVER" }, 3: { discharge: 0.4, level: 0.9, model: "CLEVER", levelModel: "COFFEE" } },
      aheadDays: { from: "2026-12-24", discharge: [0.9, 0.4], model: ["CLEVER+COFFEE", "CLEVER"] },
      change: { discharge: 2.2, models: ["CLEVER"], ratio: 1.5, percentile: 0.97 } }), null, ["CLEVER"]);
    expect([out.ahead, out.aheadDays, out.change]).toEqual([{ 2: { discharge: 0.4, model: "CLEVER" } },
      { from: "2026-12-24", discharge: [null, 0.4], model: [null, "CLEVER"] }, { discharge: 2.2, models: ["CLEVER"], ratio: 1.5 }]);
    const none = gate(entry({ ahead: { 1: { discharge: 0.9, model: "COFFEE" } }, aheadDays: { from: "2026-12-24", discharge: [0.9], model: ["COFFEE"] } }));
    expect([none.ahead, "aheadDays" in none]).toEqual([{}, false]); // empty, never absent: that would say "no past years"
  });
});

describe("(T2085) a gauge that sends no water temperature", () => {
  const silent = entry({ temperatureC: undefined, temperatureAt: undefined }), DEC = NOW;
  const ice = (temps: number[], before: object | null = null, now = DEC, speak = true) => iceGate(silent as Record<string, unknown>, before as never, now, [], { temps, speak } as IceNear).ice ?? false;
  const marked = { ice: true }, own = (iceAt: string) => ({ ice: true, iceAt });
  it("is in ice where all of its neighbours stand in freezing water, and says no time it was measured", () => {
    expect([ice([0, 0.1, 0.5]), ice([0, 0.1, 0.6]), ice([], null, DEC, false), ice([0, 0], null, DEC, false)]).toEqual([true, false, false, false]);
    const out = iceGate(silent as Record<string, unknown>, null, DEC, [], { temps: [0, 0], speak: true });
    expect([out.percentile, out.discharge, out.ice, "iceAt" in out]).toEqual([null, undefined, true, false]);
  });
  it("keeps the mark until one of them is measured warmer; with none known it stays", () => {
    expect([ice([0.2, 1], marked), ice([0.2, 1.1], marked), ice([], marked), ice([0.3], marked, DEC, false)]).toEqual([true, false, true, true]);
  });
  it("whose own thermometer fell silent is not judged by others for a day after its own cold water", () => {
    expect([ice([4], own("2026-12-23T00:00:00-08:00")), ice([4], own("2026-12-21T00:00:00-08:00"))]).toEqual([true, false]);
  });
  it("is never marked from May to September: high water is snowmelt then, whatever a thermometer says or fails to say", () => {
    const at = (day: string) => [ice([0, 0], null, Date.parse(day)), ice([], marked, Date.parse(day))];
    expect([at("2026-10-01T00:00:00Z"), at("2027-04-30T12:00:00Z"), at("2027-05-01T00:00:00Z"), at("2026-09-30T12:00:00Z")]).toEqual([[true, true], [true, true], [false, false], [false, false]]);
  });

  /** gauges on one line of latitude: 0.1 degree of longitude is about 7 km */
  const places = (rows: [string, string, number][]) => stationPlaces(["ID,Name / Nom,Latitude,Longitude,Prov/Terr", ...rows.map(([id, name, east]) => `${id},"${name}",50.0,${-120 + east},BC`)].join("\n"));
  const at = (c: number) => ["2026-12-23T08:00:00-08:00", c] as [string, number];
  const near = (rows: [string, string, number][], temps: Record<string, number>, st = "08NN001") => iceNear(st, places([[st, "KETTLE RIVER NEAR FERRY", 0], ...rows]), new Map(Object.entries(temps).map(([k, c]) => [k, at(c)])));
  it("asks the three nearest rivers of its own basin, within 75 km", () => {
    const rows: [string, string, number][] = [["08NM001", "A CREEK", 0.1], ["08NM005", "B CREEK", 0.3], ["08NM003", "C CREEK", 0.2], ["08NM004", "D CREEK", 0.4], ["08MF001", "E CREEK", 0.05]];
    expect(near(rows, { "08NM001": 0.1, "08NM005": 0.3, "08NM003": 0.2, "08NM004": 9, "08MF001": 9 })).toEqual({ temps: [0.1, 0.2, 0.3], speak: true });
    expect(near([["08NM001", "A CREEK", 0.1], ["08NM003", "C CREEK", 1.2]], { "08NM001": 0.1, "08NM003": 0.2 })).toEqual({ temps: [0.1], speak: false });
  });
  it("with none near, the nearest anywhere can end a mark and never make one", () => {
    expect(near([["08MF001", "E CREEK", 3]], { "08MF001": 4 })).toEqual({ temps: [4], speak: false });
    expect(near([], {})).toEqual({ temps: [], speak: false });
  });
  it("leaves out water that comes from a lake or a dam, as the one judged and as the one asked", () => {
    const cold: [string, string, number][] = [["08NM001", "A CREEK", 0.1], ["08NM003", "C CREEK", 0.2]], temps = { "08NM001": 0, "08NM003": 0 };
    const judged = (name: string, id = "08NN001") => iceNear(id, places([[id, name, 0], ...cold]), new Map(Object.entries(temps).map(([k, c]) => [k, at(c)]))).speak;
    expect(["BRIDGE RIVER BELOW LAJOIE DAM", "SKAHA LAKE AT OKANAGAN FALLS", "NICOLA RIVER AT OUTLET OF NICOLA LAKE", "COQUITLAM LAKE FOREBAY", "ARROW RESERVOIR AT NAKUSP"].map((n) => judged(n))).toEqual([false, false, false, false, false]);
    expect(["ELK RIVER ABOVE CAMPBELL LAKE", "NORDIC CREEK AT THE OUTLET OF NORDIC GLACIER", "HARRIS CREEK NEAR LAKE COWICHAN"].map((n) => judged(n))).toEqual([true, true, true]);
    expect(judged("COLUMBIA RIVER AT BIRCHBANK", "08NE049")).toBe(false); // its name does not say the dam above it
    expect(near([...cold, ["08NM009", "VERNON CREEK AT OUTLET OF KALAMALKA LAKE", 0.02]], { ...temps, "08NM009": 4 })).toEqual({ temps: [0, 0], speak: true });
  });
  it("in the Liard's basin the gauges stand far apart, and speak over 250 km", () => {
    const rows: [string, string, number][] = [["10AC005", "A RIVER", 2.7], ["10CD004", "B RIVER", 2.9]];
    expect(near(rows, { "10AC005": 0, "10CD004": 0 }, "10BE001")).toEqual({ temps: [0, 0], speak: true });
  });
});

describe("(T2201) Water Survey's own word for ice", () => {
  const said = (over: Record<string, unknown>, day = NOW, told = true, before: object | null = null) => iceGate(entry({ discharge: 0.4, level: 0.3, ...over }) as Record<string, unknown>, before as never, day, [], undefined, told ? "ice" : undefined) as Record<string, unknown>;
  // MUTATION: ask the rank of a told gauge too -> a river in ice whose lifted flow looks normal is "Normal"
  it("marks a gauge whatever its rank, with cold water or none measured", () => {
    expect([said({}).ice, said({ temperatureC: 0.9 }).ice, said({ temperatureC: undefined }).ice, said({}, NOW, false).ice]).toEqual([true, true, true, undefined]);
    expect([said({}).percentile, "iceAt" in said({ temperatureC: 0.9 }), said({ temperatureC: 0.2 }).iceAt]).toEqual([null, false, "2026-12-23T08:00:00-08:00"]);
  });
  it("marks none whose water is measured warmer than 1 °C, and none from May: a mark left on must not hide a flood", () => {
    expect([said({ temperatureC: 1.1 }).ice, said({}, Date.parse("2027-05-01T00:00:00Z")).ice, said({}, Date.parse("2027-04-30T12:00:00Z")).ice]).toEqual([undefined, undefined, true]);
  });

  // MUTATION: one limit to enter and to leave -> water (08FC003) at 0.96 to 1.01 °C is in ice and out again eight times in five days
  it("does not flicker where the water stands near 1 °C", () => {
    let before: object | null = null;
    const ice = [1.01, 0.99, 1.01, 0.99, 2, 2.1, 1.01].map((temperatureC) => { before = said({ temperatureC }, NOW, true, before); return !!(before as { ice?: true }).ice; });
    expect(ice).toEqual([false, true, true, true, true, false, false]);
  });
  // MUTATION: a mark that only Water Survey made stays when it takes it back -> a breakup flood in cold April water has no rank
  it("judges a gauge anew when Water Survey takes its mark back: cold and high is still ice, the rest is free", () => {
    const over = (o: Record<string, unknown>) => (iceGate(entry(o) as Record<string, unknown>, { ice: true }, NOW, [], undefined, "over") as { ice?: true }).ice ?? false;
    expect([over({ discharge: 0.4, level: 0.3 }), over({ discharge: 0.95 }), over({ temperatureC: 0.9 })]).toEqual([false, true, false]);
    expect(said({}, NOW, false, { ice: true }).ice).toBe(true); // it never spoke of it: the mark of the old rules stays
  });

  const HEAD = "\uFEFF ID,Date,Parameter/Paramètre,Value/Valeur,Qualifier/Qualificatif,Symbol/Symbole,Approval/Approbation,Grade/Classification,Qualifiers/Qualificatifs";
  const row = (st: string, at: string, grade = "", v = "20.8", param = "47") => `${st},2026-12-23T${at}:00Z,${param},${v},${grade},,Provisional/Provisoire,${grade},`;
  const ask = async (answers: (string | null)[], stations = ["A", "B", "C", "D"]) => {
    const urls: string[] = [];
    return { got: await fetchIceTold(async (u) => { urls.push(decodeURIComponent(u)); return answers.shift() ?? null; }, "https://x", stations, NOW, async () => {}), urls };
  };
  it("reads the grade of the newest flow, and of a flow only", async () => {
    const { got, urls } = await ask([[HEAD, row("A", "16:00", "10"), row("A", "15:00"), row("B", "15:00", "10"), row("B", "16:00"), row("C", "16:00", "20"), row("D", "16:00", "10", "1.2", "46"), row("D", "09:00", "10")].join("\n")]);
    expect([[...got.marks], [...got.answered]]).toEqual([[["A", "2026-12-23T16:00:00Z"]], ["A", "B", "C", "D"]]);
    expect(urls[0]).toMatch(/parameters\[\]=47&start_date=2026-12-23.11:00:00&end_date=2026-12-23.17:00:00$/);
  });
  it("asks no more after two requests without an answer", async () => {
    expect((await ask([], Array.from({ length: 400 }, (_, i) => `S${i}`))).urls.length).toBe(4);
  });
  it("takes a table without the grade for no answer", async () => {
    expect((await ask(["ID,Date,Parameter,Value\nA,2026-12-23T16:00:00Z,47,1"])).got.answered.size).toBe(0);
  });
  it("keeps the last run's mark for a day where a request fails, and drops it where Water Survey no longer says it", async () => {
    const many = Array.from({ length: 81 }, (_, i) => `S${i}`), { got, urls } = await ask([[HEAD, row("S0", "16:00")].join("\n"), null, null], many);
    expect([urls.length, got.answered.size, [...got.open]]).toEqual([3, 80, ["S0"]]);
    const at = (ms: number) => new Date(ms).toISOString(), last = { S0: at(NOW), S80: at(NOW - ICE_TOLD_KEPT_MS) };
    expect([...keepIceTold(got, last).keys()]).toEqual(["S80"]);
    expect([NOW, NOW + 1].map((t) => iceToldCurrent(last.S80, t))).toEqual([true, false]);
    // answered with no flow at all: nothing was taken back
    expect([...keepIceTold(got, { S5: at(NOW) }).keys()]).toEqual(["S5"]);
  });
});
