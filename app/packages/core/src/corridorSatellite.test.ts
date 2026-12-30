/** (T1502, T1503, T1505) The satellite place's whole sentences (rule 33), and the figures they say. */
import { describe, expect, it } from "vitest";
import { CORRIDOR_FIT_WORDS, PACK_LIMIT, PICK_SAVE_WORDS, corridorBlockVM, corridorComingBytes, corridorCovered, corridorEstimate, corridorSavedVM, corridorFit, corridorOf, corridorPartWords, corridorPiece, corridorRoom, corridorSaveVM, corridorRoomWords, 
         SATELLITE_HOME_WORDS,
         sizeWords } from "./corridorSave";
import { corridorDownloadVM } from "./corridorDownload";
import { CORRIDOR_HALF_WIDTH_M, corridorShape, type Corridor, type LonLat } from "./corridors";
import { releaseBox } from "./partBox";

const line: LonLat[] = [[-123.3, 49.1], [-123.1, 49.1]];
const river = (over: Partial<Corridor> = {}): Corridor => ({
  id: "a", item: "item-a", name: "River A", detail: "closeup", noun: "river", part: "whole", km: 15, state: "kept",
  bytes: 95_000_000, of: null, progress: null, ...corridorShape([line])!, ...over });

describe("(T1503) the satellite room", () => {
  it("nothing saved: all of it left, said in km of Close-up river", () => {
    expect(corridorRoom([])).toEqual({ used: 0, left: 750, share: 0, km: 3050 });
    expect(corridorRoomWords(corridorRoom([]))).toEqual({ left: "About 3,050 km of river left to save (Close-up).",
                                                          used: "0% of your satellite space used", near: null });
  });

  it("a river at Close-up holds its 5 packs; a failed one holds none", () => {
    const r = corridorRoom([river()]);
    expect([r.used, r.left]).toEqual([5, 745]);
    expect(corridorRoomWords(r).used).toBe("1% of your satellite space used");
    expect(corridorRoom([river({ state: "failed" })]).used).toBe(0);
  });

  it("near the limit, the words say so", () => {
    const est = { packs: 700, bytes: 0, full: false };
    expect(corridorRoomWords(corridorRoom([river()], est)).near)
      .toBe("Almost full. To save more, remove some satellite in More, Offline maps.");
  });
});

describe("(T1502) the one block", () => {
  it("the same title and buttons' place in every state; only the words change", () => {
    const none = corridorBlockVM([], "item-a", "river");
    expect([none.title, none.state, none.line, none.sub, none.main, none.second]).toEqual(
      ["Satellite offline", "none", "Nothing saved for this river.", "Save satellite photos to see them with no internet.",
       "Save satellite", null]);
    const kept = corridorBlockVM([river({ stretch: { from: 6, to: 17, total: 39 } })], "item-a", "river");
    expect([kept.state, kept.line, kept.sub, kept.main, kept.second]).toEqual(
      ["saved", "Saved: From 6 km to 17 km", "Close-up · 95.0 MB", "Save another part", { label: "Remove", action: "remove" }]);
    const coming = corridorBlockVM([river({ state: "downloading", progress: 0.45, of: 152_200_000 })], "item-a", "river");
    expect([coming.state, coming.line, coming.sub, coming.progress, coming.second]).toEqual(
      ["saving", "Saving whole river: 45%", "Close-up · 152.2 MB", 0.45, { label: "Stop", action: "stop" }]);
    const failed = corridorBlockVM([river({ state: "failed" })], "item-a", "river");
    expect([failed.line, failed.main]).toEqual(["Not saved: whole river. The download stopped.", "Try again"]);
  });

  it("(T1958) one that waits for Wi-Fi says so, never a save at 0%", () => {
    expect(corridorBlockVM([river({ state: "waiting-wifi", noun: "lake", km: null, progress: 0 })], "item-a", "lake").line).toBe("Waiting for Wi-Fi: whole lake");
  });

  it("(T1958) of a river of several parts, the tick stands on the part saved, and the others say which part it is", () => {
    const box = releaseBox(river().shape.flatMap((p) => p[0]!), CORRIDOR_HALF_WIDTH_M), away = (b: typeof box): typeof box => [b[0] + 1, b[1], b[2] + 1, b[3]];
    const low = { key: "part:1.2", box, part: true, name: "Mouth to falls" }, high = { key: "part:3", box: away(box), part: true, name: "Falls to lake" };
    const area = { key: low.key, name: low.name };
    const line = (c: Parameters<typeof corridorBlockVM>[0], at: typeof low) => { const b = corridorBlockVM(c, "item-a", "river", at); return [b.state, b.line, b.sub, b.main]; };
    const saved = river({ part: "middle", km: 4, area });
    expect([line([saved], low), line([saved], high)]).toEqual([
      ["saved", "Saved: Mouth to falls", "Close-up · 95.0 MB", "Save another part"],
      ["none", "Nothing saved for this part.", "Saved on another part: Mouth to falls", "Save another part"]]);
    // a piece of the part names both; two parts are both said
    const piece = river({ id: "b", part: "middle", km: 4, area: { key: "part:9", name: "Lake to weir" }, stretch: { from: 2, to: 6, total: 9, of: "part:9" } });
    expect(line([saved, piece], high)[2]).toBe("Saved on another part: Mouth to falls; Lake to weir, From 2 km to 6 km");
    // a release that numbers the sections anew: the name tells the part; saved before the part was kept: its box does
    expect([line([saved], { ...low, key: "part:71" })[0], line([river({ part: "middle", km: 4 })], low)[0], line([river({ part: "middle", km: 4 })], high)])
      .toEqual(["saved", "saved", ["none", "Nothing saved for this part.", "Saved on another part: 4 km part", "Save another part"]]);
    // ...the same box, not a small part that lies inside it
    const mid = (i: number, j: number) => (box[i]! * 3 + box[j]!) / 4, inner = { ...high, box: [mid(0, 2), mid(1, 3), mid(2, 0), mid(3, 1)] as typeof box };
    expect(line([river({ part: "middle", km: 4 })], inner)[0]).toBe("none");
    expect(corridorPartWords(piece)).toBe("Lake to weir, 4 km part");
    // the whole river, saved whole, is saved on each part of it
    expect(line([river()], low)[0]).toBe("saved");
    expect([corridorSavedVM([saved], "item-a", low)?.id, corridorSavedVM([saved], "item-a", high)]).toEqual([saved.id, null]);
    expect([corridorDownloadVM(saved, { ios: false }).head, corridorDownloadVM(river(), { ios: false }).head])
      .toEqual([`${saved.name} (Mouth to falls) is saved`, `${saved.name} is saved`]);
  });

  it("(T2009) a long narrow part saved by app 1.0.0 is told as its own, though the release's box is kilometres wider than its outline", () => {
    const slant: LonLat[] = [[-121.36, 49.37], [-121.2, 49.45], [-121, 49.63]];
    const old = river({ part: "middle", km: 39, ...corridorShape([slant])! });
    // the release's boxes (pyproj): the part's, and the box of its lower half, another part's
    const own = { key: "part:4", box: [-121.36, 49.355311, -121, 49.64477] as const, part: true, name: "Falls to lake" };
    const half = { ...own, key: "part:5", box: releaseBox(slant.slice(0, 2)), name: "Mouth to falls" };
    expect([corridorBlockVM([old], "item-a", "river", own).line, corridorBlockVM([old], "item-a", "river", half).line])
      .toEqual(["Saved: 39 km part", "Nothing saved for this part."]);
    expect([corridorSavedVM([old], "item-a", own)?.id, corridorSavedVM([old], "item-a", half)]).toEqual(["a", null]);
  });

  it("(T1958) a water is saved where its own line lies inside its own saved outline, at that detail", () => {
    const c = river(), [w, s0, e, n] = c.box, mid: [number, number] = [(w + e) / 2, (s0 + n) / 2];
    const lines = [[mid]], ask = (o: object) => corridorCovered({ item: "item-a", detail: "closeup", lines, ...o }, [c]);
    expect([ask({}), ask({ detail: "standard" }), ask({ item: "item-b" }), ask({ lines: [[mid, [e + 1, n]]] }), ask({ lines: [] })]).toEqual([true, true, false, false, false]);
    // the pictures of a water that waits for Wi-Fi are not on the phone yet
    const est = (state: "kept" | "waiting-wifi" | "failed") => { const e = corridorEstimate(c, [river({ state })]); return [e.packs, e.coming ?? false]; };
    expect([est("kept"), est("waiting-wifi"), est("failed")]).toEqual([[0, false], [0, true], [5, false]]);
    const vm = corridorSaveVM({ name: "Creek B", noun: "creek", lake: false, stretch: null, replacing: false, detail: "closeup",
                                estimate: { standard: corridorEstimate(c, []), closeup: corridorEstimate(c, [river({ state: "waiting-wifi" })]) } });
    expect([vm.size.line, vm.held, vm.download.enabled]).toEqual(["About 0.0 MB on this device", null, true]);
    // the far end alone is not inside: not saved
    const long: LonLat[] = [...Array.from({ length: 999 }, (): LonLat => mid), [e + 1, n]];
    expect(ask({ lines: [long] })).toBe(false);
  });

  it("the way in: the map button and the Layers row", () => {
    expect([SATELLITE_HOME_WORDS.head("Chehalis River"), SATELLITE_HOME_WORDS.button("Chehalis River"),
            SATELLITE_HOME_WORDS.layers("Chehalis River"), SATELLITE_HOME_WORDS.layersSub, SATELLITE_HOME_WORDS.close]).toEqual([
      "Satellite offline · Chehalis River", "Satellite offline for Chehalis River", "Save Chehalis River for offline",
      "Satellite photos to see with no internet", "Close"]);
  });
});

describe("(T1505) the Space card: whether a save fits", () => {
  it("fits on the phone and in the limit; the phone bar has its own key words", () => {
    const close = corridorEstimate(river(), []);
    const ok = corridorFit({ held: [], adding: close, bytes: 219_000_000, free: 12_300_000_000 });
    expect([ok.thisSave, ok.fits, ok.over, ok.phone, ok.phoneKey]).toEqual(
      ["This save: 219.0 MB", true, null, "Free on this phone: 12.3 GB", "This save takes 2% of it."]);
  });

  it("(T2158, owner: \"how much over their storage or there tile quota they are\") each limit it is over by itself, and what helps", () => {
    const over = (o: { packs: number; bytes: number; free?: number | null; lake?: boolean; detail?: "standard" | "closeup" }) =>
      corridorFit({ held: [], adding: { packs: o.packs, bytes: o.bytes, full: o.packs > PACK_LIMIT }, bytes: o.bytes, free: o.free ?? null, lake: o.lake, detail: o.detail }).over;
    expect(over({ packs: 840, bytes: 14e9, free: 12e9, detail: "closeup" })).toEqual({ head: "It does not fit", help: "Slide the ends closer together, or choose Standard.",
      lines: ["2.0 GB more than the free space on this phone.", "12% over the satellite limit."] });
    // a pack over is never "0% over", a byte over never "0.0 MB more"; the limit itself fits
    expect(over({ packs: 751, bytes: 1e6, free: 1e6 - 1 })!.lines).toEqual(["0.1 MB more than the free space on this phone.", "1% over the satellite limit."]);
    expect(over({ packs: 750, bytes: 1e6, free: 1e6 })).toBeNull();
    // what the phone has free is not known: nothing is said of it
    expect(over({ packs: 900, bytes: 14e9 })!.lines).toEqual(["20% over the satellite limit."]);
    // a lake has no ends to slide
    expect([over({ packs: 900, bytes: 2e6, lake: true, detail: "closeup" })!.help, over({ packs: 900, bytes: 2e6, free: 1e6, lake: true, detail: "standard" })!.help])
      .toEqual(["Choose Standard.", "Free some space on this phone. Remove some satellite first."]);
  });

  it("(T2158) nothing left at all: sliding cannot help, so it says what does", () => {
    const close = corridorEstimate(river(), []);
    const f = (free: number | null, held: Corridor[] = []) => corridorFit({ held, adding: close, bytes: close.bytes, free, detail: "closeup" }).over?.help;
    expect([f(0), f(5_000_000), f(6_000_000)]).toEqual(["Free some space on this phone.", "Free some space on this phone.", "Slide the ends closer together, or choose Standard."]);
    const full = [river({ detail: "closeup", ...corridorShape([[[-130, 52], [-122, 52], [-122, 54], [-130, 54], [-130, 52]]], { filled: true })! })];
    expect(corridorEstimate(full[0]!, []).packs).toBeGreaterThan(PACK_LIMIT);
    expect(f(null, full)).toBe("Remove some satellite first.");
  });

  it("(T2158) what is saved already counts to the limit", () => {
    const held = [river()], had = corridorEstimate(river(), []).packs;
    expect(corridorFit({ held, adding: { packs: PACK_LIMIT - had, bytes: 1, full: false }, bytes: 1, free: null }).fits).toBe(true);
    expect(corridorFit({ held, adding: { packs: PACK_LIMIT - had + 1, bytes: 1, full: true }, bytes: 1, free: null }).fits).toBe(false);
  });

  it("too big for the phone; no room in the limit; not known yet", () => {
    const close = corridorEstimate(river(), []);
    const big = corridorFit({ held: [], adding: close, bytes: 219_000_000, free: 100_000_000 });
    expect([big.fits, big.over, big.phoneKey]).toEqual([false, { head: "It does not fit", lines: ["119.0 MB more than the free space on this phone."], help: "Slide the ends closer together." }, "This save takes 100% of it."]);
    const wait = corridorFit({ held: [], adding: null, bytes: null, free: 12_300_000_000 });
    expect([wait.fits, wait.over, wait.thisSave, wait.phoneKey]).toEqual([null, null, null, null]);
    expect(CORRIDOR_FIT_WORDS.head).toBe("Space");
    expect(sizeWords(1_250_000_000)).toBe("1.3 GB");
    expect(sizeWords(95_000_000)).toBe("95.0 MB");
  });

  it("(T1696) the space another area still downloading will take is not free: a second large save does not fit", () => {
    const other = corridorOf(corridorPiece([[[-124.3, 50.1], [-123.9, 50.1]]])!, { id: "o", item: "o", name: "Other River", kind: "stream",
      detail: "closeup", part: "whole", stretch: null, replaces: null });
    const need = corridorEstimate(other, []).bytes;
    const adding = corridorEstimate(river(), [other]);
    const free = need + adding.bytes - 1;
    const fits = (held: Corridor[]) => corridorFit({ held, adding, bytes: adding.bytes, free }).fits;
    expect([fits([{ ...other, state: "downloading", progress: 0 }]), fits([{ ...other, state: "waiting-wifi", progress: 0 }]),
            fits([{ ...other, state: "downloading", progress: 0.5 }]), fits([{ ...other, state: "kept", progress: 1 }]),
            fits([{ ...other, state: "failed" }])]).toEqual([false, false, true, true, true]);
    // two of one water: what both need is counted once
    expect(corridorComingBytes([{ ...other, state: "downloading", progress: 0 }, { ...other, id: "p", state: "waiting-wifi", progress: 0 }])).toBe(need);
  });

  it("a small save still says at least 1%", () => {
    expect(corridorFit({ held: [], adding: null, bytes: 1_000, free: 12_300_000_000 }).phoneKey).toBe("This save takes 1% of it.");
  });
});

describe("(T1540) pick a water on the map to save it", () => {
  it("its words, whole", () => {
    expect([PICK_SAVE_WORDS.row, PICK_SAVE_WORDS.rowSub, PICK_SAVE_WORDS.hint, PICK_SAVE_WORDS.cancel]).toEqual([
      "Pick a water on the map", "Tap a creek, river or lake to save it",
      "Tap a creek, river or lake on the map to save it for offline.",
      "Cancel"]);
  });
});
