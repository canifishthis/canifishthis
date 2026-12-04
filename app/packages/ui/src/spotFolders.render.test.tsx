/**
 * (T1334) THE SPOTS LIST'S FOLDERS: what the list and a folder's page say (counts, order, the words whole), the spots in none, a
 * spot from before folders (no `folder` field) under "Not in a folder", and the hook's writes: a refused name, rename, delete moves
 * the spots FIRST and never deletes one, a failed save is said, an unreadable file is said and never read as "no folders".
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import { setFailureSink } from "@app/core";
import { spotOf, type FolderStore, type Spot, type VisitSpot } from "@app/data/spots";
import { folderPage, spotsMenu } from "./mapRail";
import { folderRows, looseSpots, moveInChoices, useFolderBook } from "./spotFolders";

afterEach(cleanup);
beforeEach(() => { vi.useFakeTimers({ now: Date.parse("2026-11-16T12:00:00Z"), toFake: ["Date"] }); });
afterEach(() => { vi.useRealTimers(); });

const VISIT = new Date(2026, 7, 30, 23, 30).getTime();
const spot = (id: string, title: string, folder: string | null = null, over: Partial<VisitSpot> = {}): Spot => spotOf({
  id, visitId: id, createdAt: VISIT, visitedAt: VISIT, updatedAt: 0, lat: 49.1, lon: -121.9, item: null, waterName: null, title,
  about: "", folder, rating: null, clarity: null, notes: "", photos: [], reading: null, weather: null, trace: null, panel: null, ...over,
});
const FOLDERS = [{ id: "f_steel", name: "Steelhead" }, { id: "f_lakes", name: "Lakes" }, { id: "f_empty", name: "Kamloops trip" }];
const SPOTS = [spot("a", "Hope bar", "f_steel"), spot("b", "Crossing tailout", "f_steel"), spot("c", "Silver pond", "f_lakes"),
               spot("d", "Unnamed pond", null), spot("e", "Coquihalla run", "f_gone")];

describe("the list's folders", () => {
  it("folder rows in the file's order with their counts; a spot naming a folder that is gone is in none", () => {
    expect(folderRows(SPOTS, FOLDERS).map((r) => [r.name, r.countLine, r.label])).toEqual([
      ["Steelhead", "2 spots", "Steelhead. 2 spots. Opens the folder."],
      ["Lakes", "1 spot", "Lakes. 1 spot. Opens the folder."],
      ["Kamloops trip", "0 spots", "Kamloops trip. 0 spots. Opens the folder."],
    ]);
    expect(looseSpots(SPOTS, FOLDERS).map((s) => s.id)).toEqual(["d", "e"]);
  });

  it("the list: Folders, New folder, then \"Not in a folder · 2\" over the spots in none, in the list's order", () => {
    const vm = spotsMenu(SPOTS, { canAdd: true, canRefresh: false, folders: FOLDERS });
    expect(vm.folders).toEqual({
      heading: "Folders", rows: folderRows(SPOTS, FOLDERS), newFolder: { label: "New folder", a11yLabel: "Make a new folder" },
      looseHeading: "Not in a folder · 2",
    });
    expect(vm.rows.map((r) => r.title)).toEqual(["Unnamed pond", "Coquihalla run"]);
    expect(vm.empty).toBeNull();
  });

  it("no folder store: a plain list, every spot, no folders part; no spots and no folders: the empty page; no loose spot: no heading", () => {
    expect(spotsMenu(SPOTS, { canAdd: true, canRefresh: false }).folders).toBeNull();
    expect(spotsMenu(SPOTS, { canAdd: true, canRefresh: false }).rows).toHaveLength(5);
    // no spot and no folder: the empty page alone, no Folders heading or New folder above it
    const none = spotsMenu([], { canAdd: true, canRefresh: false, folders: [] });
    expect([none.empty?.title, none.folders, none.count]).toEqual(["No spots yet", null, 0]);
    expect(spotsMenu([spot("a", "Hope bar", "f_steel")], { canAdd: true, canRefresh: false, folders: FOLDERS }).folders?.looseHeading).toBeNull();
    // only an empty folder: it is shown and there is no "No spots yet"
    expect(spotsMenu([], { canAdd: true, canRefresh: false, folders: FOLDERS }).empty).toBeNull();
  });

  it("a spot from before folders (no folder field at all) is under \"Not in a folder\", its visits and photos unchanged", () => {
    const old = { ...spot("o", "Old spot", null, { photos: ["photos/o-1.jpg"] }) } as Partial<Spot>;
    delete old.folder;
    const vm = spotsMenu([old as Spot], { canAdd: true, canRefresh: false, folders: FOLDERS });
    expect(vm.folders?.looseHeading).toBe("Not in a folder · 1");
    expect(vm.rows.map((r) => [r.id, r.photo, r.lines])).toEqual([["o", "photos/o-1.jpg", "Sun 30 Aug\nNo gauge"]]);
    expect(vm.folders?.rows.map((r) => r.count)).toEqual([0, 0, 0]);
  });

  it("the count is every spot, in a folder or not (the backup line is said for all of them)", () => {
    const all = spotsMenu([spot("a", "Hope bar", "f_steel")], { canAdd: true, canRefresh: false, folders: FOLDERS });
    expect([all.rows.length, all.count]).toEqual([0, 1]);
  });
});

describe("a folder's page", () => {
  it("its name, its count line, its spots as the list's rows, what Delete says and where its spots go", () => {
    const p = folderPage(SPOTS, FOLDERS, "f_steel")!;
    expect([p.title, p.countLine, p.rows.map((r) => r.title), p.empty, p.deleteDetail]).toEqual([
      "Steelhead", "2 spots", ["Hope bar", "Crossing tailout"], null, "Its 2 spots move to Not in a folder."]);
    expect(p.confirm).toEqual({ title: "Delete the folder Steelhead?",
      detail: "Only the folder is deleted. Its 2 spots stay and move to Not in a folder. No spot is deleted." });
    expect(p.choices.map((c) => [c.title, c.now])).toEqual([
      ["Silver pond", "Now in Lakes"], ["Unnamed pond", "Not in a folder"], ["Coquihalla run", "Not in a folder"]]);
  });

  it("an empty folder says how to fill it; a folder of one reads \"1 spot\"; a folder that is gone: no page", () => {
    const e = folderPage(SPOTS, FOLDERS, "f_empty")!;
    expect([e.countLine, e.empty, e.deleteDetail, e.confirm.detail]).toEqual([
      "0 spots", { title: "No spots in this folder yet.", hint: "Tap the three dots, then Move spots in." }, "It has no spots.",
      "The folder has no spots. Only the folder is deleted."]);
    expect([folderPage(SPOTS, FOLDERS, "f_lakes")!.deleteDetail, folderPage(SPOTS, FOLDERS, "f_lakes")!.confirm.detail]).toEqual([
      "Its 1 spot moves to Not in a folder.", "Only the folder is deleted. Its 1 spot stays and moves to Not in a folder. No spot is deleted."]);
    expect(folderPage(SPOTS, FOLDERS, "nope")).toBeNull();
    expect(moveInChoices(SPOTS, FOLDERS, "f_empty")).toHaveLength(5);
  });
});

/** A folders file in memory, and a spots save that records what it was given (in order). */
function setup(over: { folders?: string | null; failWrite?: boolean; failSpot?: boolean; spots?: Spot[] } = {}) {
  let text: string | null = over.folders === undefined ? JSON.stringify(FOLDERS) : over.folders;
  const log: string[] = [];
  // the real store's two promises, in the small: a file that cannot be read THROWS, and nothing is saved over it
  const load = () => (text === null ? [] : (JSON.parse(text) as { id: string; name: string }[]));
  const store: FolderStore = {
    load,
    save: (f) => { load(); if (over.failWrite) throw new Error("disk full"); text = JSON.stringify(f); log.push("folders"); },
  };
  const spots = over.spots ?? SPOTS;
  // the store's `patch`: the change is applied to the spot AS IT IS NOW (`now`), which may differ from the list the screen holds
  const now = new Map(spots.map((s) => [s.id, s]));
  const patch = async (id: string, change: (s: Spot) => Spot) => {
    if (over.failSpot) throw new Error("no room");
    const next = change(now.get(id)!);
    if (next !== now.get(id)) { now.set(id, next); log.push(`spot ${id} -> ${next.folder}`); }
  };
  const hook = renderHook((p: { enabled: boolean }) => useFolderBook(store, spots, patch, p.enabled), { initialProps: { enabled: true } });
  return { hook, log, now, text: () => text };
}

describe("useFolderBook", () => {
  const reports: unknown[] = [];
  let restore: () => void;
  beforeEach(() => { reports.length = 0; restore = setFailureSink((e) => { reports.push(e); }); });
  afterEach(() => restore());

  it("reads the folders in order; off the Spots tab it reads nothing and is null, and the open folder is kept", () => {
    const { hook } = setup();
    expect(hook.result.current!.folders.map((f) => f.name)).toEqual(["Steelhead", "Lakes", "Kamloops trip"]);
    act(() => hook.result.current!.openFolder("f_lakes"));
    expect(hook.result.current!.open).toBe("f_lakes");
    hook.rerender({ enabled: false });
    expect(hook.result.current).toBeNull();
    hook.rerender({ enabled: true });
    expect(hook.result.current!.open).toBe("f_lakes");
  });

  it("create: an empty and a taken name are refused with the store's own sentence and nothing is written; a good one is saved at the end", async () => {
    const { hook, log, text } = setup();
    let said: string | null = "x";
    await act(async () => { said = await hook.result.current!.create("   "); });
    expect(said).toBe("A folder needs a name.");
    await act(async () => { said = await hook.result.current!.create("lakes"); });
    expect(said).toBe("There is already a folder called lakes.");
    expect(log).toEqual([]);
    await act(async () => { said = await hook.result.current!.create("  Rivers "); });
    expect(said).toBeNull();
    expect(JSON.parse(text()!).map((f: { name: string }) => f.name)).toEqual(["Steelhead", "Lakes", "Kamloops trip", "Rivers"]);
    expect(hook.result.current!.folders.map((f) => f.name)).toEqual(["Steelhead", "Lakes", "Kamloops trip", "Rivers"]);
  });

  it("rename keeps the place, refuses another folder's name but not its own", async () => {
    const { hook, text } = setup();
    let said: string | null = "x";
    await act(async () => { said = await hook.result.current!.rename("f_lakes", "Steelhead"); });
    expect(said).toBe("There is already a folder called Steelhead.");
    await act(async () => { said = await hook.result.current!.rename("f_lakes", "LAKES"); });
    expect(said).toBeNull();
    await act(async () => { said = await hook.result.current!.rename("f_lakes", "Big lakes"); });
    expect(said).toBeNull();
    expect(JSON.parse(text()!).map((f: { name: string }) => f.name)).toEqual(["Steelhead", "Big lakes", "Kamloops trip"]);
  });

  it("delete: its spots are written first, each to no folder, then the folder goes; no spot is deleted; an empty folder goes alone", async () => {
    const { hook, log, text } = setup();
    await act(async () => { await hook.result.current!.remove("f_steel"); });
    expect(log).toEqual(["spot a -> null", "spot b -> null", "folders"]);
    expect(JSON.parse(text()!).map((f: { id: string }) => f.id)).toEqual(["f_lakes", "f_empty"]);
    log.length = 0;
    await act(async () => { await hook.result.current!.remove("f_empty"); });
    expect(log).toEqual(["folders"]);
  });

  it("an empty folder survives (it is in the file)", () => {
    const { hook } = setup({ spots: [] });
    expect(folderRows([], hook.result.current!.folders).map((r) => [r.name, r.countLine])).toEqual([
      ["Steelhead", "0 spots"], ["Lakes", "0 spots"], ["Kamloops trip", "0 spots"]]);
  });

  it("move: into a folder and out (null); a spot already there is not written; a folder that is gone is refused and said", async () => {
    const { hook, log } = setup();
    await act(async () => { await hook.result.current!.move(["c", "d"], "f_steel"); });
    expect(log).toEqual(["spot c -> f_steel", "spot d -> f_steel"]);
    log.length = 0;
    await act(async () => { await hook.result.current!.move(["a"], "f_steel"); });
    expect(log).toEqual([]);                                  // a is already in it
    await act(async () => { await hook.result.current!.move(["a"], null); });
    expect(log).toEqual(["spot a -> null"]);
    await act(async () => { await hook.result.current!.move(["b"], "f_nope"); });
    expect(hook.result.current!.said).toBe("That change could not be saved. Nothing was lost.");
  });

  it("a failed save is reported and said, the folders are kept; the next change clears the line", async () => {
    const { hook, text } = setup({ failWrite: true });
    let said: string | null = null;
    await act(async () => { said = await hook.result.current!.create("Rivers"); });
    expect(said).toBe("That change could not be saved. Nothing was lost.");     // the form gets the sentence and stays open
    expect(hook.result.current!.said).toBe("That change could not be saved. Nothing was lost.");
    expect(reports.map((r) => (r as Error).message)).toEqual(["disk full"]);
    expect(JSON.parse(text()!)).toHaveLength(3);
    act(() => hook.result.current!.openFolder("f_lakes"));
    expect(hook.result.current!.said).toBeNull();
  });

  it("an unreadable file is said once and shows no folders; every change is refused: no spot or file is written (a move over no folders would erase a real folder id)", async () => {
    const { hook, log, text } = setup({ folders: "{not json" });
    expect([hook.result.current!.error, hook.result.current!.folders]).toEqual(["The folders could not be read, so folders are not shown.", []]);
    hook.rerender({ enabled: true });
    expect(reports).toHaveLength(1);                           // reported once, not on every render
    let said: string | null = null;
    await act(async () => { said = await hook.result.current!.create("Rivers"); });
    expect(said).toBe("That change could not be saved. Nothing was lost.");
    await act(async () => { await hook.result.current!.move(["a"], null); });
    await act(async () => { await hook.result.current!.move(["d"], "f_steel"); });
    await act(async () => { await hook.result.current!.remove("f_steel"); });
    expect(text()).toBe("{not json");
    expect(log).toEqual([]);
    expect(hook.result.current!.said).toBe("That change could not be saved. Nothing was lost.");
    // and the list built from it shows no folders block: every spot plain, no New folder
    const vm = spotsMenu(SPOTS, { canAdd: true, canRefresh: false });
    expect([vm.folders, vm.rows.length]).toEqual([null, 5]);
  });

  it("a spot changed meanwhile (a background refresh) keeps its change when it is moved or its folder is deleted", async () => {
    const { hook, log, now } = setup();
    now.set("a", { ...now.get("a")!, title: "Hope bar (refreshed)" });
    await act(async () => { await hook.result.current!.remove("f_steel"); });
    expect([now.get("a")!.title, now.get("a")!.folder, now.get("b")!.folder]).toEqual(["Hope bar (refreshed)", null, null]);
    now.set("d", { ...now.get("d")!, title: "Unnamed pond (refreshed)" });
    await act(async () => { await hook.result.current!.move(["d"], "f_lakes"); });
    expect([now.get("d")!.title, now.get("d")!.folder]).toEqual(["Unnamed pond (refreshed)", "f_lakes"]);
    expect(log).toEqual(["spot a -> null", "spot b -> null", "folders", "spot d -> f_lakes"]);
  });

  it("a failed spot write is said (the spots hook reported it); the folder stays listed", async () => {
    const { hook, text } = setup({ failSpot: true });
    await act(async () => { await hook.result.current!.remove("f_steel"); });
    expect(hook.result.current!.said).toBe("That change could not be saved. Nothing was lost.");
    expect(JSON.parse(text()!)).toHaveLength(3);
    expect(reports).toEqual([]);                               // reported once, by the spots hook, not again here
  });

  it("an open folder that was deleted reads as none open", async () => {
    const { hook } = setup();
    act(() => hook.result.current!.openFolder("f_lakes"));
    await act(async () => { await hook.result.current!.remove("f_lakes"); });
    expect(hook.result.current!.open).toBeNull();
  });
});
