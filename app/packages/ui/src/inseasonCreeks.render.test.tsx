/**
 * (T1782) AN UNNAMED CREEK SHOWS ITS RIVER'S "INCLUDING TRIBUTARIES" NOTICE: only one on tributaries, only in the notice's own
 * region (T623), only where the creek meets the stretch the notice covers, and never on a lake (RULINGS T1).
 * MUTATION: `useCoversState` without `inSeasonOnTributaries` (the river's own bait ban shows on the creek), without the region
 * check (Region 3's creek shows Region 8's closure), `creek.into` -> every section (a creek above the stretch shows it).
 */
import { afterEach, expect, it } from "vitest";
import { cleanup, render, waitFor } from "@testing-library/react";
import { INSEASON_LINKS_FORMAT } from "@app/core";
import { InSeasonContext, useCreekInSeasonPage, useInSeasonCovers, type InSeasonOnPage, type InSeasonPage } from "./inseason";

afterEach(cleanup);

// an invented river of sections 1-4 on stream 7; creeks 11 (into 1), 14 (into 4), 13 (into 1, in another region), 19 (into nothing named)
// (T1782, second step) 15 and 16 run into a named lake (sections 31, 32) that drains to the river: into 1, and into 4
const RIVER = "test:river", LAKE = "test:lake", INTO: Record<number, number[]> = { 11: [1], 14: [4], 13: [1], 15: [31, 32, 12, 1], 16: [32, 4] };
const source = { traceToGauge: async (s: number) => [s, ...(INTO[s] ?? [])],
                 waterFor: async (s: number) => (s <= 4 ? { item: RIVER, name: "River", kind: "stream" }
                   : s === 31 || s === 32 ? { item: LAKE, name: "Lake", kind: "lake" } : null) } as never;
const store = { itemOrd: async (i: string) => (i === RIVER ? 5 : 6), sectionPlace: async (s: number) => (s === 13 ? 3 : 8), place: async (p: number) => ({ regions: [String(p)] }),
                navRows: async (o: number) => ({ sections: (o === 5 ? [1, 2, 3, 4] : [31, 32]).map((sid) => ({ sid, partIx: 0 })) }),
                statics: async () => ({ ends: { a: ["A"], b: ["B"] } }) } as never;
const lines = { hasLines: async () => true, sectionLine: async (sid: number) => ({ blk: 7, from: (sid - 1) * 100, to: sid * 100 }) };
const row = (id: string, change: string, water = "River") => ({ id, region: "8", water, effective: "", from: null, to: null, change });
const all = { waters: { [RIVER]: { all: true as const } } };
const data = {
  feed: { format: "inseason-feed/1" as const, fetchedAt: "x", source: "s", removed: [], rows: [
    row("whole", "No fishing July 30 to September 15, including tributaries."), row("titled", "No fishing from noon.", "River’s Tributaries"),
    row("lower", "Bait ban, including tributaries"), row("river only", "Bait ban"), row("not them", "No fishing, excluding tributaries")] },
  links: { format: INSEASON_LINKS_FORMAT, notices: { whole: all, titled: all, "river only": all, "not them": all,
    lower: { waters: { [RIVER]: { runs: [[7, 0, 90]] as const, ends: [["a", "b"]] as const } } } } },
};
type Out = { page?: InSeasonPage | null; notices?: readonly InSeasonOnPage[]; pages: (InSeasonPage | null)[] };
function Creek({ section, kind, out }: { section: number; kind: string; out: Out }) {
  out.page = useCreekInSeasonPage(store, source, section, kind);
  out.pages.push(out.page);
  out.notices = useInSeasonCovers(store, lines, out.page, null);
  return null;
}
const ui = (section: number, kind: string, out: Out) => (
  <InSeasonContext.Provider value={{ matched: [], unmatched: [], ended: [], release: "r", data }}><Creek section={section} kind={kind} out={out} /></InSeasonContext.Provider>);
const ids = (o: Out) => o.notices!.map((n) => n.change.id);

it("a creek has the notices on tributaries of the river it runs into, where it meets it", async () => {
  const out: Out = { pages: [] };
  render(ui(11, "stream", out));
  await waitFor(() => expect(ids(out)).toEqual(["whole", "titled", "lower"]));
  expect(out.notices!.map((n) => [n.cover.failure, n.cover.where])).toEqual([[null, null], [null, null], [null, null]]);
});

it("a creek that meets the river above the notice's stretch has only the notices of the whole river", async () => {
  const out: Out = { pages: [] };
  render(ui(14, "stream", out));
  await waitFor(() => expect(ids(out)).toEqual(["whole", "titled"]));
});

it.each([[13, "stream", "another region"], [19, "stream", "no named water below"], [11, "lake", "a lake"], [11, "wetland", "a wetland"]] as const)(
  "section %i (%s): none, %s", async (section, kind, _why) => {
    const out: Out = { pages: [] };
    render(ui(section, kind, out));
    await new Promise((r) => setTimeout(r, 50));
    expect(ids(out)).toEqual([]);
  });

it("a creek that runs through a named lake first has the notices of its whole river, not one on a stretch, which may end at the lake", async () => {
  const through: Out = { pages: [] }, above: Out = { pages: [] };
  render(<>{ui(15, "stream", through)}{ui(16, "stream", above)}</>);
  await waitFor(() => expect([ids(through), ids(above)]).toEqual([["whole", "titled"], ["whole", "titled"]]));
  expect(through.page!.item).toBe(LAKE);        // still the page of the first water below it
  expect(through.notices!.every((n) => n.cover.failure === null)).toBe(true);
});

const only = (rows: object[], notices: object) => ({ matched: [], unmatched: [], ended: [], release: "r",
  data: { feed: { ...data.feed, rows }, links: { format: INSEASON_LINKS_FORMAT, notices } } }) as never;
it.each([[11, "River’s Tributaries", "8", ["t"]], [15, "River's tributaries", "8", ["t"]], [11, "Other River’s Tributaries", "8", []],
         [11, "River’s Tributaries", "3", []], [11, "River", "8", []]] as const)(
  "creek %i: a notice titled %s in Region %s that names only the river's named creeks", async (section, title, region, want) => {
    const out: Out = { pages: [] };
    render(<InSeasonContext.Provider value={only([{ ...row("t", "No fishing from noon.", title), region }], { t: { waters: { "test:named creek": { all: true } } } })}>
      <Creek section={section} kind="stream" out={out} /></InSeasonContext.Provider>);
    await waitFor(() => expect(out.page).not.toBeNull());
    await new Promise((r) => setTimeout(r, 30));
    expect(ids(out)).toEqual(want);
  });

it("a notice on the lake's tributaries stays, beside the river's, and one on both is said once", async () => {
  const out: Out = { pages: [] }, yes = "No fishing, including tributaries.";
  render(<InSeasonContext.Provider value={only([row("lake", yes, "Lake"), row("both", yes), row("river", yes)],
    { lake: { waters: { [LAKE]: { all: true } } }, river: all, both: { waters: { ...all.waters, [LAKE]: { all: true } } } })}>
    <Creek section={15} kind="stream" out={out} /></InSeasonContext.Provider>);
  await waitFor(() => expect(ids(out)).toEqual(["lake", "both", "river"]));
});

it("from one creek to the next, the first one's river is never read as the second's", async () => {
  const out: Out = { pages: [] };
  const { rerender } = render(ui(11, "stream", out));
  await waitFor(() => expect(out.page?.creek?.waters.at(-1)!.into).toBe(1));
  out.pages.length = 0;
  rerender(ui(14, "stream", out));
  await waitFor(() => expect(out.page?.creek?.waters.at(-1)!.into).toBe(4));
  expect(out.pages.filter((p) => p?.creek?.waters.at(-1)!.into === 1)).toEqual([]);
});
