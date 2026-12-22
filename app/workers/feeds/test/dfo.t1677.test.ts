// T1677, the worker half of pipeline/tests/test_t1677_salmon_page_reader.py: the edges of the salmon page reader's fixes
// on hand inputs. What the whole feed gives for each is pinned against the Python by dfo.vectors.test.ts.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { sideOf } from "../src/dfo/entries";
import { parseHeader } from "../src/dfo/header";
import { parseRegion, textOutside } from "../src/dfo/parse";
import { REPO } from "./dfo.scenario";

const page = (cells: string[], after = "") =>
  `<html><body><h1 id="wb-cont">Region 7</h1><table><tbody><tr>${cells.map((c) => `<td>${c}</td>`).join("")}</tr></tbody></table>${after}<div class="pagedetails">Date modified:</div></body></html>`;

describe("(T1677) the DFO page reader", () => {
  it("a bullet is part of its cell's words, except in the area column, where it is a closed area", () => {
    const list = "<ul><li>No fishing Jul 1 to Aug 31</li><li>hatchery marked only</li></ul>";
    const [r] = parseRegion(page(["Nechako River", "below the dam, except:<ul><li>Cut 1</li></ul>", "Coho", list, `4 per day${list}`]), "7").rows;
    expect([r!.specific_area, r!.specific_area_bullets]).toEqual(["below the dam, except:", ["Cut 1"]]);
    expect([r!.dates, r!.limits_gear]).toEqual(["No fishing Jul 1 to Aug 31 — hatchery marked only", "4 per day — No fishing Jul 1 to Aug 31 — hatchery marked only"]);
  });
  it("the words under the table, and a second table, are read as the page's text; none on a page that ends there", () => {
    const cells = ["Nechako River", "", "Coho", "", "4 per day"];
    expect(textOutside(page(cells))).toEqual([]);
    expect(textOutside(page(cells, "\n-->\n"))).toEqual([]);
    expect(textOutside(page(cells, "<!-- old --><p>All rivers are <b>closed</b>.</p><table><caption>B</caption><tr><td>Stuart River</td></tr></table>")))
      .toEqual(["All rivers are closed .", "B Stuart River"]);
  });
  it("one side of a landmark, or a stretch between two ends", () => {
    expect(["upstream of Highway #37 bridge.", "above 216th Street", "mainstem waters only, downstream of Cedarvale", "below Lamprey Creek"].map(sideOf)).toEqual(["up", "up", "down", "down"]);
    expect(["upstream of the bridge to the falls", "from the downstream side of the CPR Bridge", "within 23 m downstream of the dams", ""].map(sideOf)).toEqual(["", "", "", ""]);
  });
  it("Region 7's rules printed after 'In addition:' are read (the page of February 2023)", () => {
    const html = readFileSync(join(REPO, "app/workers/feeds/test/fixtures/dfo/history/region7_20230215195010.html"), "utf-8");
    expect(parseHeader(html, "7").map((n) => n.k)).toEqual(["daylight", "min_size", "facility"]);
  });
});
