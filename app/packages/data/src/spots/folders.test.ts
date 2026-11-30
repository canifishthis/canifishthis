/**
 * (T1334, owner 2026-11-30) Spot folders: flat, one folder per spot, "Not in a folder" for none. A deleted folder's spots
 * go to "Not in a folder", never deleted; an empty folder survives; an unreadable folders file is said, never "no folders".
 */
import { describe, expect, it } from "vitest";
import { FOLDER_WORDS } from "@app/core";
import { createFolder, deleteFolder, deleteFolderSaved, folderOf, moveSpot, openFoldersWith, parseFolders, renameFolder,
         type Folder } from "./folders";
import type { Spot } from "./model";

const spot = (id: string, folder: string | null): Spot => ({ id, createdAt: 1, updatedAt: 1, lat: 49, lon: -121, item: null,
  waterName: null, title: id, about: "", folder, visits: [{ id, createdAt: 1, visitedAt: 1, notes: "", photos: [],
  reading: null, weather: null, trace: null, panel: null, rating: null, clarity: null }] });

describe("folders (pure)", () => {
  const two: Folder[] = [{ id: "f1", name: "Steelhead" }, { id: "f2", name: "Lakes" }];

  it("the words", () => {
    expect(FOLDER_WORDS.none).toBe("Not in a folder");
    expect(FOLDER_WORDS.taken("Lakes")).toBe("There is already a folder called Lakes.");
  });

  it("creates at the end, trimmed; an empty or taken name is refused in words", () => {
    expect(createFolder(two, "  Coast  ", "f3")).toEqual([...two, { id: "f3", name: "Coast" }]);
    expect(createFolder([], "Coast")[0]!.id).toMatch(/^folder_/);
    expect(() => createFolder(two, "   ")).toThrow("A folder needs a name.");
    expect(() => createFolder(two, "lakes")).toThrow("There is already a folder called lakes.");
  });

  it("renames in place; its own name again is fine; a folder gone is said", () => {
    expect(renameFolder(two, "f2", "Lakes and ponds")).toEqual([two[0], { id: "f2", name: "Lakes and ponds" }]);
    expect(renameFolder(two, "f2", "LAKES")).toEqual([two[0], { id: "f2", name: "LAKES" }]);
    expect(() => renameFolder(two, "f1", "Lakes")).toThrow("There is already a folder called Lakes.");
    expect(() => renameFolder(two, "gone", "x")).toThrow("That folder is no longer there.");
  });

  it("deletes a folder: its spots go to Not in a folder, every one kept; the others untouched", () => {
    const spots = [spot("a", "f1"), spot("b", "f2"), spot("c", null), spot("d", "f1")];
    const got = deleteFolder(two, spots, "f1", 9);
    expect(got.folders).toEqual([two[1]]);
    expect(got.spots.map((s) => [s.id, s.folder, s.updatedAt])).toEqual([["a", null, 9], ["b", "f2", 1], ["c", null, 1], ["d", null, 9]]);
    expect(got.spots[1]).toBe(spots[1]);
    expect(got.spots.map((s) => s.visits)).toEqual(spots.map((s) => s.visits));
  });

  it("an empty folder survives (folders are their own list, not read off the spots)", () => {
    const got = deleteFolder(two, [spot("a", "f1")], "f1");
    expect(got.folders).toEqual([{ id: "f2", name: "Lakes" }]);
  });

  it("moves a spot in, across and out; a folder that is not there is refused", () => {
    const s = spot("a", null);
    expect(moveSpot(s, two, "f1", 5)).toEqual({ ...s, folder: "f1", updatedAt: 5 });
    expect(moveSpot({ ...s, folder: "f1" }, two, "f2", 5).folder).toBe("f2");
    expect(moveSpot({ ...s, folder: "f1" }, two, null, 5).folder).toBeNull();
    expect(moveSpot(s, two, null, 5)).toBe(s);
    expect(() => moveSpot(s, two, "gone")).toThrow("That folder is no longer there.");
  });
});

describe("folderOf: an unknown or missing folder is Not in a folder", () => {
  const two: Folder[] = [{ id: "f1", name: "Steelhead" }, { id: "f2", name: "Lakes" }];
  it("reads the folder a spot is in; a folder id no longer there, or none, is null", () => {
    expect(folderOf({ folder: "f2" }, two)).toEqual({ id: "f2", name: "Lakes" });
    expect([folderOf({ folder: "gone" }, two), folderOf({ folder: null }, two),
            folderOf({} as { folder: string | null }, two)]).toEqual([null, null, null]);
  });
});

describe("deleting a folder on disk: the spots first, then folders.json", () => {
  const setup = () => {
    let all = [spot("a", "f1"), spot("b", "f2"), spot("c", "f1")];
    const log: string[] = [];
    let text: string | null = JSON.stringify([{ id: "f1", name: "Steelhead" }, { id: "f2", name: "Lakes" }]);
    let failSave = false;
    const spots = {
      list: async () => all,
      patch: async (id: string, change: (s: Spot) => Spot) => { log.push(`spot ${id}`); all = all.map((s) => (s.id === id ? change(s) : s)); },
    };
    const folders = openFoldersWith({ read: () => text, write: (t) => { if (failSave) throw new Error("disk full"); log.push("folders"); text = t; } });
    return { spots, folders, log, get all() { return all; }, fail: () => { failSave = true; } };
  };

  it("moves its spots to Not in a folder, then drops it from the list", async () => {
    const t = setup();
    await deleteFolderSaved(t.spots, t.folders, "f1", 7);
    expect(t.log).toEqual(["spot a", "spot c", "folders"]);
    expect(t.all.map((s) => [s.id, s.folder])).toEqual([["a", null], ["b", "f2"], ["c", null]]);
    expect(t.folders.load()).toEqual([{ id: "f2", name: "Lakes" }]);
  });

  it("a failed folders write leaves an empty folder, never a lost spot", async () => {
    const t = setup();
    t.fail();
    await expect(deleteFolderSaved(t.spots, t.folders, "f1", 7)).rejects.toThrow("disk full");
    expect(t.all.map((s) => s.folder)).toEqual([null, "f2", null]);
    expect(t.folders.load().map((f) => f.id)).toEqual(["f1", "f2"]);
  });
});

describe("the folders file", () => {
  const mem = (text: string | null, failRead = false) => {
    const f = { text, writes: 0 };
    return { f, fs: { read: () => { if (failRead) throw new Error("disk"); return f.text; },
                      write: (t: string) => { f.text = t; f.writes++; } } };
  };

  it("none yet is no folders; saved, it reads back in order", () => {
    const { fs } = mem(null);
    const store = openFoldersWith(fs);
    expect(store.load()).toEqual([]);
    store.save([{ id: "b", name: "B" }, { id: "a", name: "A" }]);
    expect(openFoldersWith(fs).load()).toEqual([{ id: "b", name: "B" }, { id: "a", name: "A" }]);
  });

  it.each([["not JSON", "{torn"], ["not a list of folders", "[{\"id\":1}]"]])(
    "a file that is %s is said, kept, and never written over", (_w, text) => {
      const { f, fs } = mem(text);
      expect(() => openFoldersWith(fs).load()).toThrow(/^The spot folders could not be read \(.+\)\. Nothing was written over them\.$/);
      expect(() => openFoldersWith(fs).save([])).toThrow(/could not be read/);
      expect([f.text, f.writes]).toEqual([text, 0]);
    });

  it("a read that fails is said, never no folders", () => {
    const { fs } = mem(null, true);
    expect(() => openFoldersWith(fs).load()).toThrow("The spot folders could not be read (disk). Nothing was written over them.");
    expect(parseFolders("[{\"id\":\"a\",\"name\":\"A\",\"x\":1}]")).toEqual([{ id: "a", name: "A", x: 1 }]);
  });
});
