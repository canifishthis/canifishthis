import { describe, expect, it } from "vitest";
import { diagnosticRows, reportMessage, reportPayload, reportPreview, spotReportWhere, type Diagnostics } from "./report";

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

describe("what a report's preview says (T1707)", () => {
  const d = diag({ screen: "map" });
  const none = { app: false, platform: false, release: false, tiles: false, where: false, map: false, install: false, errors: false };
  it("the kind of problem opens the message, so Share and email carry it; the email and the permission are the preview's own", () => {
    const m = reportMessage(" No lake here. ", d, none, "missing");
    expect([m.body, reportPreview(m, { email: " a@example.org ", contact: true }), reportPreview(m, { email: "a@example.org", contact: false }),
            reportPreview(m, { email: " ", contact: false }), reportPreview(reportMessage("Typo", d, none))]).toEqual([
      "What kind of problem? Missing water\n\nNo lake here.",
      "Can I Fish This? problem report\n\nWhat kind of problem? Missing water\n\nNo lake here.\n\nYour email (optional): a@example.org\nYou may contact me about this report",
      "Can I Fish This? problem report\n\nWhat kind of problem? Missing water\n\nNo lake here.\n\nYour email (optional): a@example.org",
      "Can I Fish This? problem report\n\nWhat kind of problem? Missing water\n\nNo lake here.",
      "Can I Fish This? problem report\n\nTypo"]);
  });
});
