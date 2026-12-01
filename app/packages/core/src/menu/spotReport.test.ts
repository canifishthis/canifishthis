import { describe, expect, it } from "vitest";
import { diagnosticRows, reportMessage, reportPayload, spotReportWhere, type Diagnostics } from "./report";

// the browse map was looking at the spot when its page opened: its centre IS the spot's place
const diag = (where: Diagnostics["where"]): Diagnostics => ({
  appBuild: "0.11.0", platform: "android 15", release: "r1", tiles: "t1", where,
  map: { layer: "regulations", horizon: 0, zoom: 14, lat: 49.0974, lon: -121.9675 }, install: "abcdef0123456789", errors: [],
});

describe("a report asked from a saved spot's page (T1197)", () => {
  const d = diag({ ...spotReportWhere("spot_ab12_cd34"), day: "Nov 30" });

  it("names the spot by its id", () => {
    expect(d.where).toMatchObject({ screen: "spot", place: "Spot spot_ab12_cd34" });
    expect(diagnosticRows(d).find((r) => r.k === "where")!.lines).toContain("Water: Spot spot_ab12_cd34");
  });

  it("lists and sends no map row, so no coordinate reaches the report", () => {
    expect(diagnosticRows(d).some((r) => r.k === "map")).toBe(false);
    const sent = JSON.stringify(reportPayload({ id: "r1", created: "2026-11-30T00:00:00Z", reason: "bug", what: "x", email: "", diagnostics: d, on: {} }));
    expect(sent).toContain("spot_ab12_cd34");
    expect(sent).not.toMatch(/49\.09|121\.96|"lat"|"lon"|"zoom"/);
    const said = JSON.stringify(reportMessage("x", d, {}));
    expect(said).not.toMatch(/49\.09|121\.96|Map centre/);
  });

  it("leaves the map row on a report from anywhere else", () => {
    const other = diag({ screen: "map" });
    expect(diagnosticRows(other).some((r) => r.k === "map")).toBe(true);
    expect(JSON.stringify(reportPayload({ id: "r1", created: "2026-11-30T00:00:00Z", reason: "bug", what: "x", email: "", diagnostics: other, on: {} })))
      .toContain("\"lat\":49.097");
  });
});
