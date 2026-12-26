/**
 * (T1944) "NO ICE FISHING" AT THE TOP IN WINTER: the whole Keep tab built for an open part of the invented release, with the
 * day's ways to fish as the pipeline writes them where the book says "No Ice Fishing".
 * MUTATION: `keepOf` `{ ...book, ice }` -> `book` (the lake reads simply open in January).
 */
import { describe, expect, it } from "vitest";
import { buildModel, closeForFinfish, FISH, keepOf, makePlace, settle, type RegsInputs, type RegsPage } from "@app/core";
import { loadRegsInputs, openRegsStore } from "@app/data/regs";
import { openMiniRelease } from "@app/data/release/node";

type Ways = Exclude<RegsInputs["frames"], null>["gear"] extends infer G ? (G extends { ways: infer W } ? W : never) : never;
const BANNED = [{ method: "ice_fishing", allowed: false, by: [0, 0] }] as unknown as Ways;

/** a day of every winter month, and the days on each side of the two edges, for the first part of the invented release that is open on every one of them */
const DAYS = [[1, 1], [2, 15], [3, 15], [4, 30], [5, 1], [10, 31], [11, 1], [12, 31]].map(([month, day]) => ({ month: month!, day: day! }));
async function openAllYear(): Promise<RegsInputs[]> {
  const store = await openRegsStore(openMiniRelease()), water = await store.water();
  const parts = await water.all("SELECT s.text item, p.part_ix ix FROM part p JOIN item i USING (item_ord) JOIN str s ON s.id = i.item_id WHERE p.akey IS NOT NULL ORDER BY 1, 2");
  for (const p of parts) {
    const days = [];
    for (const d of DAYS) days.push(await loadRegsInputs(store, { kind: "part", item: String(p.item), partIx: Number(p.ix) }, d, "Friday", 2027));
    if (days.every((inp) => settle(inp, makePlace(inp)).status?.status === "own" && inp.frames && "ways" in inp.frames.gear)) return days;
  }
  throw new Error("the invented release has no part open on all these days");
}

const keepWith = (inp: RegsInputs, ways: Ways, closed = false) => {
  const day = { ...inp, frames: { ...inp.frames!, gear: { ...inp.frames!.gear, ways } } } as RegsInputs;
  const place = makePlace(day), settled = settle(day, place), card = buildModel(day, place, settled);
  const shown = closed ? { ...settled, status: { ...settled.status!, status: "closed" } as typeof settled.status } : settled;
  return keepOf(day, { place, settled: shown, card, fish: FISH, today: inp.day, tot: "a" });
};

describe("a lake where the book bans ice fishing", () => {
  it("says so by the game fish's answer from November 1 to April 30, and the lake stays open", async () => {
    const days = await openAllYear();
    expect(days.map((inp) => { const s = keepWith(inp, BANNED).strip!; return [s.status, s.ice ?? null]; })).toEqual([
      ["open", "No ice fishing"], ["open", "No ice fishing"], ["open", "No ice fishing"], ["open", "No ice fishing"], ["open", null], ["open", null], ["open", "No ice fishing"], ["open", "No ice fishing"]]);
  });

  it("is silent where ice fishing is allowed, where no rule says it, where another rule's words do, and on a closed day", async () => {
    const [jan] = await openAllYear();
    const way = (w: object) => [{ method: "ice_fishing", by: [0, 0], ...w }] as unknown as Ways;
    const ice = (ways: Ways, closed = false) => keepWith(jan!, ways, closed).strip!.ice ?? null;
    expect([ice(way({ allowed: true })), ice(way({ allowed: false, by: null, why: "not_allowed_here" })),
            ice(way({ allowed: false, why: "fly_fishing_only_here" })), ice([] as unknown as Ways), ice(BANNED, true)])
      .toEqual([null, null, null, null, null]);
  });

  it("goes when DFO closes the water: the page is closed, not open without ice fishing", async () => {
    const [jan] = await openAllYear();
    const page = { status: "open", header: { dot: "open", tabs: [] }, keep: keepWith(jan!, BANNED), sheet: () => null } as unknown as RegsPage;
    const strip = closeForFinfish(page, ["Finfish closure"]).keep.strip!;
    expect([page.keep.strip!.ice, strip.status, "ice" in strip]).toEqual(["No ice fishing", "closed", false]);
  });
});
