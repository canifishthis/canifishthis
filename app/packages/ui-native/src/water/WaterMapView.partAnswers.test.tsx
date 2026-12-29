/**
 * (T2101, owner 2026-12-28, ui-read-2 "A: Both answers") THE OPEN LIST OF PARTS SAYS EACH PART'S TWO ANSWERS for the map's day, under its name and to a
 * screen reader, over the committed mini release (it has the rule book's day index and DFO's salmon). That each is the answer of the part's own page:
 * `tools/both-answers.test.ts`. Here: the rows are drawn from it, and nothing is said while an answer is not known.
 */
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ItemId } from "@app/data";
import type { ReleaseLoader } from "@app/data/release";
import { openMiniRelease } from "@app/data/release/node";
import { pickSalmon, setFailureSink, type SalmonFacts } from "@app/core";
import { LIGHT } from "../theme";

vi.mock("@app/map", async (orig) => ({ ...(await orig<Record<string, unknown>>()), Map: () => null }));
const { WaterMapView } = await import("./WaterMapView");
afterEach(() => { cleanup(); setFailureSink(null); });

const JUL = new Date(2026, 6, 19, 12), NOV = new Date(2026, 10, 1, 12), CREEK = "gnis:990006";

async function list(day: Date, over: Partial<ReleaseLoader> = {}, book = true) {
  const mini = openMiniRelease(), index = (await mini.paint()).status;
  const loader = Object.assign(Object.create(mini) as ReleaseLoader, over);
  const map = { at: { atlas: "a", basemap: "b" } as never, theme: "light", camera: { lon: -122, lat: 49, zoom: 8 }, view: "plain", status: book ? { index, day } : null } as const;
  render(<WaterMapView loader={loader} item={CREEK as ItemId} part={0} tapSid={null} palette={LIGHT} map={map} listOpen
                       onOpenWater={() => {}} onShowRegs={() => {}} onOtherSection={() => {}} onCross={() => {}} />);
  await waitFor(() => expect(screen.getByTestId("water-map-parts-list")).toBeTruthy(), { timeout: 20_000 });
}
const rows = () => within(screen.getByTestId("water-map-parts-list")).getAllByRole("radio");
const drawn = () => rows().map((r) => r.querySelector("[data-testid^=water-map-part-answers]")?.textContent ?? "");

it("each part says game fish and salmon, for the day the map is on, and a screen reader hears them after the name", async () => {
  await list(JUL);
  await waitFor(() => expect(drawn()).toEqual(["Game fish ClosedSalmon Closed", "Game fish ClosedSalmon Closed"]), { timeout: 20_000 });
  cleanup();
  await list(NOV);
  await waitFor(() => expect(drawn()).toEqual(["Game fish OpenSalmon Closed", "Game fish ClosedSalmon Closed"]), { timeout: 20_000 });
  expect(rows().map((r) => r.getAttribute("aria-label")!.replace(/^.+?(?=, Game fish)/, "NAME")))
    .toEqual(["NAME, Game fish Open, Salmon Closed", "NAME, Game fish Closed, Salmon Closed"]);
});

it("says no answer while DFO's salmon is not known: a part DFO closes would say Open", async () => {
  setFailureSink(() => {});
  await list(JUL, { salmon: () => Promise.reject(new Error("the file did not load")) });
  await new Promise((r) => setTimeout(r, 300));
  expect([rows().length > 1, drawn().join("")]).toEqual([true, ""]);
  cleanup();
  await list(JUL, { salmon: () => new Promise<SalmonFacts>(() => {}) });
  await new Promise((r) => setTimeout(r, 300));
  expect(drawn().join("")).toBe("");
  cleanup();
  // the page's own notice then is "DFO closures not checked"
  await list(JUL, { salmon: async (regions) => pickSalmon((await openMiniRelease().salmon(regions))!, null) });
  await new Promise((r) => setTimeout(r, 300));
  expect(drawn().join("")).toBe("");
});

it("says no answer where the map has no rule book for the day", async () => {
  await list(JUL, {}, false);
  await new Promise((r) => setTimeout(r, 300));
  expect(drawn().join("")).toBe("");
});
