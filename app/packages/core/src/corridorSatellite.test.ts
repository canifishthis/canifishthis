/** (T1502, T1503, T1505) The satellite place's whole sentences (rule 33), and the figures they say. */
import { describe, expect, it } from "vitest";
import { CORRIDOR_FIT_WORDS, PICK_SAVE_WORDS, corridorBlockVM, corridorComingBytes, corridorEstimate, corridorFit, corridorOf, corridorPiece, corridorRoom, corridorRoomWords, 
         SATELLITE_HOME_WORDS,
         sizeWords } from "./corridorSave";
import { corridorShape, type Corridor, type LonLat } from "./corridors";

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
    expect([ok.thisSave, ok.fits, ok.line, ok.phone, ok.phoneKey]).toEqual(
      ["This save: 219.0 MB", true, "It fits.", "Free on this phone: 12.3 GB", "This save takes 2% of it."]);
  });

  it("too big for the phone; no room in the limit; not known yet", () => {
    const close = corridorEstimate(river(), []);
    const big = corridorFit({ held: [], adding: close, bytes: 219_000_000, free: 100_000_000 });
    expect([big.fits, big.line, big.phoneKey]).toEqual([false, "It does not fit: free some space on this phone.", "This save takes 100% of it."]);
    const full = corridorFit({ held: [], adding: { ...close, full: true }, bytes: 1_000_000, free: 12_300_000_000 });
    expect([full.fits, full.line]).toEqual([false, "It does not fit: remove some saved satellite first."]);
    const wait = corridorFit({ held: [], adding: null, bytes: null, free: 12_300_000_000 });
    expect([wait.fits, wait.line, wait.thisSave, wait.phoneKey]).toEqual([null, null, null, null]);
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
