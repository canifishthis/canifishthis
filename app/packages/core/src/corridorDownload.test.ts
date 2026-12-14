import { describe, expect, it } from "vitest";
import { corridorShape, type Corridor, type LonLat } from "./corridors";
import { corridorDownloadVM, corridorSpaceVM, spaceCardLines, downloadFailWords, downloadRows, ofWords } from "./corridorDownload";

const line: LonLat[] = [[-123.3, 49.1], [-123.1, 49.1]];
const river = (over: Partial<Corridor> = {}): Corridor => ({
  id: "a", item: "item-a", name: "Cowichan River", detail: "standard", noun: "river", part: "whole", km: 15, state: "downloading",
  bytes: 18_400_000, of: 43_000_000, progress: 0.42, ...corridorShape([line])!, ...over });

describe("(T1549) the download view's words", () => {
  it("running: the owner's line, whole", () => {
    const vm = corridorDownloadVM(river(), { ios: false });
    expect([vm.view, vm.head, vm.line, vm.note, vm.small, vm.cancel, vm.close]).toEqual(
      ["running", "Downloading Cowichan River", "42% · 18 of 43 MB", "You can close this window. The download goes on.",
       ["The full size is our estimate."], "Cancel download", "Close"]);
  });
  it("running on iPhone: one more plain line", () => {
    expect(corridorDownloadVM(river(), { ios: true }).small).toEqual(
      ["The full size is our estimate.", "On iPhone the download goes on when you open the app again."]);
  });
  it("waiting for Wi-Fi", () => {
    const vm = corridorDownloadVM(river({ state: "waiting-wifi" }), { ios: false });
    expect([vm.view, vm.head, vm.line, vm.note]).toEqual(["waiting", "Waiting for Wi-Fi", "42% · 18 of 43 MB", "It goes on when you are on Wi-Fi again."]);
  });
  it("done: closes only on Done", () => {
    const vm = corridorDownloadVM(river({ state: "kept", bytes: 43_200_000, progress: 1 }), { ios: false });
    expect([vm.view, vm.head, vm.line, vm.note, vm.cancel, vm.close, vm.share]).toEqual(
      ["done", "Cowichan River is saved", "100% · 43.2 MB", "You can use it with no internet.", null, "Done", 1]);
  });
  it("failed: says why in plain words, and that it was reported", () => {
    const vm = corridorDownloadVM(river({ state: "failed" }), { ios: false, failure: "TileRegionError DISK_FULL" });
    expect([vm.view, vm.head, vm.line, vm.note, vm.small, vm.cancel, vm.close]).toEqual(
      ["failed", "The download stopped", null, "The phone is full. Free some space, then try again.",
       ["We got a report of this problem."], null, "Close"]);
  });
  it("no estimate: the bytes so far, no estimate line", () => {
    const vm = corridorDownloadVM(river({ of: null }), { ios: false });
    expect([vm.line, vm.small]).toEqual(["42% · 18.4 MB so far", []]);
  });
  it("the bytes never pass the estimate, and never read complete beside a lower percent", () => {
    expect(corridorDownloadVM(river({ bytes: 60_000_000 }), { ios: false }).line).toBe("42% · 60.0 MB so far");
  });
  it("no progress yet but bytes came: no 0%", () => {
    expect(corridorDownloadVM(river({ progress: null }), { ios: false }).line).toBe("18.4 MB so far");
  });
  it("progress 60% with a total that would read as complete: the so-far form", () => {
    expect(corridorDownloadVM(river({ bytes: 42_900_000, progress: 0.6 }), { ios: false }).line).toBe("60% · 42.9 MB so far");
  });
  it("the normal case: percent and both sizes", () => {
    expect(corridorDownloadVM(river({ bytes: 25_800_000, progress: 0.6 }), { ios: false }).line).toBe("60% · 26 of 43 MB");
  });
});

describe("(T1549) why a download failed, in plain words", () => {
  it("maps the engine's names", () => {
    expect([downloadFailWords("DISK_FULL"), downloadFailWords("TILE_COUNT_EXCEEDED: region contains more tiles"),
            downloadFailWords("PARTIAL_LOAD"), downloadFailWords("OTHER"), downloadFailWords(null)]).toEqual([
      "The phone is full. Free some space, then try again.",
      "There is no room for more satellite. Remove some in More, Offline maps.",
      "The connection stopped. Check it, then try again.",
      "Something went wrong. Try again in a minute.",
      "Something went wrong. Try again in a minute."]);
  });
});

describe("(T1549) sizes", () => {
  it("both in the total's unit", () => {
    expect([ofWords(18_400_000, 43_000_000), ofWords(1_500_000, 4_200_000), ofWords(400_000_000, 1_200_000_000)]).toEqual(
      ["18 of 43 MB", "1.5 of 4.2 MB", "0.4 of 1.2 GB"]);
  });
});

describe("(T1549) the space bar", () => {
  const adding = (bytes: number, packs = 3, full = false) => ({ bytes, packs, full });
  it("the phone's storage with this save marked, and its words", () => {
    const vm = corridorSpaceVM({ total: 128e9, free: 12.3e9, held: [], adding: adding(43e6) });
    expect(vm.keys).toEqual({ used: "Used: 115.7 GB", save: "This save: 43.0 MB", free: "Free after: 12.3 GB", saveSize: "43.0 MB", freeSize: "12.3 GB" });
    expect(vm.phone!.used + vm.phone!.save + vm.phone!.free).toBeCloseTo(1, 6);
  });
  it("no size yet: no bar", () => {
    expect(corridorSpaceVM({ total: 128e9, free: 12e9, held: [], adding: null }).phone).toBeNull();
  });
  it("the satellite space: the engine's 750 packs, with this save", () => {
    const vm = corridorSpaceVM({ total: null, free: 5e9, held: [], adding: adding(1e6, 300) });
    expect([vm.packs.line, vm.packs.near, vm.packs.past, vm.phone]).toEqual(["Satellite space after this save: 40% used", false, false, null]);
  });
  it("near the limit warns; past it is refused", () => {
    expect(corridorSpaceVM({ total: null, free: 5e9, held: [], adding: adding(1e6, 700) }).packs).toMatchObject({ near: true, past: false });
    expect(corridorSpaceVM({ total: null, free: 5e9, held: [], adding: adding(1e6, 751, true) }).packs).toMatchObject({ near: true, past: true });
  });
});

describe("(T1549) the space card's lines", () => {
  const packs = (near: boolean, past: boolean) => ({ phone: null, keys: null, packs: { before: 0.5, after: 0.9, line: "", near, past } });
  it("over the satellite limit: one refusal line, no second box", () => {
    const fit = { fits: false, line: "It does not fit: remove some saved satellite first." };
    expect(spaceCardLines(packs(true, true), fit)).toEqual({
      refusal: "This save is more than the satellite space left. Remove some satellite first.", warn: null });
  });
  it("over the phone's room: its own one line", () => {
    const fit = { fits: false, line: "It does not fit: free some space on this phone." };
    expect(spaceCardLines(packs(false, false), fit)).toEqual({ refusal: "It does not fit: free some space on this phone.", warn: null });
  });
  it("it fits but is nearly full: only the warning", () => {
    expect(spaceCardLines(packs(true, false), { fits: true, line: "It fits." })).toEqual({
      refusal: null, warn: "Almost full. To save more, remove some satellite in More, Offline maps." });
  });
});

describe("(T1549) the bell's download rows", () => {
  it("a running download, a waiting one, and one that ended this run; a kept one from before is not listed", () => {
    const rows = downloadRows([river({ id: "k", name: "Old River", state: "kept" }), river({ id: "f", name: "Bad River", state: "failed", failure: "DISK_FULL" }),
                               river({ id: "w", name: "Wait River", state: "waiting-wifi" }), river()], new Set(["f"]));
    expect(rows.map((r) => r.label)).toEqual([
      "Waiting for Wi-Fi: Wait River. 42% · 18 of 43 MB", "Downloading: Cowichan River. 42% · 18 of 43 MB",
      "Download stopped: Bad River. The phone is full. Free some space, then try again."]);
  });
  it("saved while this app ran", () => {
    expect(downloadRows([river({ state: "kept", bytes: 43_200_000, progress: 1 })], new Set(["a"]))[0]).toMatchObject(
      { tag: "Saved", line: "100% · 43.2 MB", share: 1, label: "Saved: Cowichan River. 100% · 43.2 MB" });
  });
});
