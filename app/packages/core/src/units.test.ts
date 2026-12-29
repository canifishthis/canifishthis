/** (T1458, owner 2026-12-08 "B: its own step"; size limits "cm, inches in brackets") One units choice for the whole app. */
import { describe, expect, it } from "vitest";
import { airText, DEFAULT_UNITS, depthUnitOf, fishWeightText, gaugeTempText, imperialDeep, imperialLine, kmFigure, kmMark, parseUnits, rainText, UNITS_WORDS,
         waterTempText, windText, withImperial } from "./units";
import { weatherFigure } from "./weatherFigure";
import type { Line } from "./regs/line";

describe("(T1458) the saved choice", () => {
  it("absent or unknown is Metric; the older Depth units \"feet\" is Imperial, \"metres\" Metric", () => {
    expect(DEFAULT_UNITS).toBe("metric");
    expect([null, undefined, "", "fathoms", "metres", "metric"].map(parseUnits)).toEqual(Array(6).fill("metric"));
    expect(["imperial", " imperial\n", "feet", " feet\n"].map(parseUnits)).toEqual(Array(4).fill("imperial"));
    expect([depthUnitOf("metric"), depthUnitOf("imperial")]).toEqual(["metres", "feet"]);
  });
  it("the Settings row's and the first-open step's words, whole", () => {
    expect(UNITS_WORDS).toEqual({
      label: "Units",
      hint: "Show depth, fish size and weather in metric or in imperial units.",
      choices: { metric: "Metric: m, cm, km, °C", imperial: "Imperial: ft, in, mi, °F" },
      step: { title: "Choose your units", lead: "Step 2 of 2. Metric is already chosen.",
              later: "You can change this later in More > Settings.", done: "Continue" },
    });
  });
});

describe("(T1458) numbers written in the chosen unit alone", () => {
  it("weather: air, rain and wind follow; cloud and pressure do not", () => {
    expect([airText(13.6, "metric"), airText(13.6, "imperial"), airText(-5, "imperial")]).toEqual(["14°C", "56°F", "23°F"]);
    expect([windText(8, "metric"), windText(8, "imperial"), windText(30, "imperial")]).toEqual(["8 km/h", "5 mph", "19 mph"]);
    expect([rainText(2.54, "metric"), rainText(2.54, "imperial"), rainText(12, "imperial")]).toEqual(["2.5 mm", "0.1 in", "0.47 in"]);
    expect([weatherFigure("temp", 20, "imperial"), weatherFigure("cloud", 40, "imperial"), weatherFigure("pressure", 1013, "imperial")])
      .toEqual(["68°F", "40%", "1013 hPa"]);
    expect(weatherFigure("temp", 20)).toBe("20°C");
  });
  it("a water temperature and a length", () => {
    expect([waterTempText(15, "metric"), waterTempText(15, "imperial")]).toEqual(["15 °C", "59 °F"]);
    expect([kmFigure(7.94, "metric"), kmFigure(7.94, "imperial"), kmFigure(42, "imperial"), kmMark("imperial")])
      .toEqual(["7.9", "4.9", "26", "mi"]);
  });
});

describe("(T1458) legal numbers: the printed number first, never rounded, the imperial figure in brackets", () => {
  it("size limits, ranges, hook gaps, weights, speeds, distances", () => {
    expect(withImperial("none over 50 cm", "imperial")).toBe("none over 50 cm (19.7 in)");
    expect(withImperial("30–50 cm", "imperial")).toBe("30–50 cm (11.8–19.7 in)");
    expect(withImperial("None from 36 to 44 cm.", "imperial")).toBe("None from 36 to 44 cm (14.2–17.3 in).");
    expect(withImperial("under 50 cm", "imperial")).toBe("under 50 cm (19.7 in)");
    expect(withImperial("hook gap over 19 mm", "imperial")).toBe("hook gap over 19 mm (0.75 in)");
    expect(withImperial("carry up to 4 kg", "imperial")).toBe("carry up to 4 kg (8.8 lb)");
    expect(withImperial("Speed limit 8 km/h", "imperial")).toBe("Speed limit 8 km/h (5 mph)");
    expect(withImperial("within 100 m of the dam; 1,000 m below", "imperial"))
      .toBe("within 100 m (328 ft) of the dam; 1,000 m (3281 ft) below");
    expect(withImperial("2.5 km upstream", "imperial")).toBe("2.5 km (1.6 mi) upstream");
    // (T2016) DFO prints some with no space; the same letters inside an id, a link or a longer word are no size
    expect(withImperial("a hook less than 15mm from point to shank", "imperial")).toBe("a hook less than 15mm (0.59 in) from point to shank");
    expect(withImperial("Kinternman Falls (200m downstream); ~1km below; 30–50cm", "imperial"))
      .toBe("Kinternman Falls (200m (656 ft) downstream); ~1km (0.6 mi) below; 30–50cm (11.8–19.7 in)");
    const ids = ["1:quatse-river:100m-upstream", "signs_1_200m_downstr@7-31:", "https://example.ca/?r=50m", "https://example.ca/Map%20200m.pdf", "k|200m", "100m-up", "zone A50m", "in 5min", "15mm (0.59 in)"];
    expect(ids.map((s) => withImperial(s, "imperial"))).toEqual(ids);
  });
  it("leaves other words, flow, areas and an already bracketed number alone; Metric is untouched", () => {
    const keep = ["5 min", "10 metres", "8.01 m³/s", "3 m/s", "40 km²", "Engine limit 7.5 kW (10 hp)", "50 cm (19.7 in)"];
    expect(keep.map((s) => withImperial(s, "imperial"))).toEqual(keep);
    expect(withImperial("over 50 cm", "metric")).toBe("over 50 cm");
  });
  it("a number set big in its own run is read with the unit after it", () => {
    const line: Line = [{ t: "text", s: "Keep 1 over " }, { t: "num", s: "50", size: "inline" }, { t: "text", s: " cm a day" }];
    expect(imperialLine(line, "imperial")).toEqual([line[0], line[1], { t: "text", s: " cm (19.7 in) a day" }]);
    expect(imperialLine(line, "metric")).toBe(line);
  });
  it("a whole view model: strings, Lines, arrays and plain objects; functions and Maps kept", () => {
    const f = () => 1, m = new Map([["a", "50 cm"]]);
    const vm = { says: "under 30 cm", lines: [[{ t: "num", s: "50", size: "big" }, { t: "text", s: " cm" }]], n: 3, f, m,
                 rows: [{ label: "Speed limit 8 km/h" }] };
    expect(imperialDeep(vm, "imperial")).toEqual({ says: "under 30 cm (11.8 in)",
      lines: [[{ t: "num", s: "50", size: "big" }, { t: "text", s: " cm (19.7 in)" }]], n: 3, f, m,
      rows: [{ label: "Speed limit 8 km/h (5 mph)" }] });
    expect(imperialDeep(vm, "metric")).toBe(vm);
  });
});

describe("(T200) a stocked fish's weight", () => {
  it.each([
    [820, "820 g", "1.8 lb"], [454, "450 g", "1 lb"], [440, "440 g", "1 lb"], [256, "260 g", "9 oz"], [14.6, "15 g", "0.5 oz"], [3, "3 g", "0.1 oz"], [0.4, "under 1 g", "under 0.1 oz"],
  ])("%d g", (g, metric, imperial) => {
    expect([fishWeightText(g, "metric"), fishWeightText(g, "imperial")]).toEqual([metric, imperial]);
  });
});

describe("(T2126) a gauge's water just under zero", () => {
  it("is 0.0, never -0.0; colder keeps its sign", () => {
    expect([gaugeTempText(-0.04, "metric"), gaugeTempText(-17.8, "imperial"), gaugeTempText(-0.06, "metric")]).toEqual(["0.0 °C", "0.0 °F", "-0.1 °C"]);
  });
});
