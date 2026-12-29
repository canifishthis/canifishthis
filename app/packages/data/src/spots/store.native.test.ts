// @vitest-environment node
// (T446) Spots on a phone over expo-file-system as SDK 58 has it: `write` / `move` are promises whose work lands after
// the call returns. `core.ts`'s save is write-then-rename in one synchronous turn, so the adapter must use the SYNC calls
// (`writeSync` / `moveSync`): with the async ones a save moved a file before its bytes were in it.
import { describe, expect, it, vi } from "vitest";
import { setFailureSink } from "@app/core";
import type { Spot } from "./model";

const disk = new Map<string, string>();

vi.mock("expo-file-system", () => {
  const later = (f: () => void) => new Promise<void>((r) => setTimeout(() => { f(); r(); }, 0));
  const join = (parts: unknown[]) => parts.map((p) => (typeof p === "string" ? p : (p as { uri: string }).uri)).join("/");
  class Directory {
    uri: string; constructor(...parts: unknown[]) { this.uri = join(parts); }
    get exists() { return true; }
    create() {}
  }
  class File {
    uri: string; constructor(...parts: unknown[]) { this.uri = join(parts); }
    get exists() { return disk.has(this.uri); }
    delete() { disk.delete(this.uri); }
    textSync() { const t = disk.get(this.uri); if (t === undefined) throw new Error(`no ${this.uri}`); return t; }
    writeSync(t: string) { disk.set(this.uri, t); }
    write(t: string) { return later(() => this.writeSync(t)); }
    moveSync(to: File) { disk.set(to.uri, disk.get(this.uri)!); disk.delete(this.uri); }
    move(to: File) { return later(() => this.moveSync(to)); }
  }
  return { Directory, File, Paths: { document: "doc" } };
});

import { openFirstStartStore, openSpotDraftStore, openSpots } from "./store.native";

describe("spots on a phone (T446): a save is on disk when it returns", () => {
  it("a spot put is read back by a fresh store", async () => {
    await openSpots().put({ id: "a", title: "a", about: "", folder: null, visits: [{ id: "a", visitedAt: 1, notes: "", photos: [] }] } as unknown as Spot);
    expect((await openSpots().list()).map((s) => s.id)).toEqual(["a"]);
    expect([...disk.keys()].filter((k) => k.endsWith("spots-v2.spots"))).toEqual(["doc/spots/spots-v2.spots"]);
  });

  it("(T1317) the file every older app wrote, spots.spots, is converted into spots-v2.spots and never changed", async () => {
    disk.clear();
    const old = JSON.stringify([{ id: "o", title: "t", notes: "Park here.", visitedAt: 3, photos: ["photos/o-1.jpg"] }]);
    disk.set("doc/spots/spots.spots", old);
    expect((await openSpots().list()).map((s) => [s.id, s.about, s.visits[0]!.photos])).toEqual([["o", "Park here.", ["photos/o-1.jpg"]]]);
    expect(disk.get("doc/spots/spots.spots")).toBe(old);
    expect(JSON.parse(disk.get("doc/spots/spots-v2.spots")!)[0].about).toBe("Park here.");
    expect(disk.has("doc/spots/spots-v2.converted")).toBe(true);           // never converted again
  });
});

describe("(T1334) the spot folders on a phone", () => {
  it("none yet is none; saved whole through a .part file; an unreadable file is said, never \"no folders\"", async () => {
    const { openFolders } = await import("./store.native");
    const f = openFolders();
    expect(f.load()).toEqual([]);
    f.save([{ id: "a", name: "Steelhead" }]);
    expect(openFolders().load()).toEqual([{ id: "a", name: "Steelhead" }]);
    expect([...disk.keys()].filter((k) => k.includes("folders.json"))).toEqual(["doc/spots/folders.json"]);
    disk.set("doc/spots/folders.json", "{torn");
    expect(() => openFolders().load()).toThrow(/The spot folders could not be read/);
    expect(() => openFolders().save([])).toThrow(/The spot folders could not be read/);
    expect(disk.get("doc/spots/folders.json")).toBe("{torn");
  });
});

describe("a small store on a phone (T554 item 2)", () => {
  it("writes through a .part file moved over the old one; an unreadable notify.json is kept aside", async () => {
    const { openNotifyStore } = await import("./store.native");
    const s = openNotifyStore();
    s.write("{\"v\":3}");
    s.write("{\"v\":3,\"on\":true}");
    expect(s.read()).toBe("{\"v\":3,\"on\":true}");
    expect([...disk.keys()].filter((k) => k.includes("notify.json"))).toEqual(["doc/spots/notify.json"]);
    s.keepAside("torn");
    expect([...disk.entries()].filter(([k]) => k.includes("notify.json.corrupt-")).map(([, v]) => v)).toEqual(["torn"]);
  });
  it("(T1694) the app killed between the delete and the move: the alerts and the folders are read from the .part; one cut short is no file", async () => {
    const { openFolders, openNotifyStore } = await import("./store.native");
    const undo = setFailureSink(() => {});
    try {
      disk.clear();
      disk.set("doc/spots/notify.json.part", "{\"v\":3,\"on\":true}");
      disk.set("doc/spots/folders.json.part", "[{\"id\":\"a\",\"name\":\"Steelhead\"}]");
      expect([openNotifyStore().read(), openFolders().load()]).toEqual(["{\"v\":3,\"on\":true}", [{ id: "a", name: "Steelhead" }]]);
      disk.set("doc/spots/notify.json.part", "{\"v\":3,");
      expect(openNotifyStore().read()).toBeNull();
    } finally { undo(); }
  });
});

describe("(T2121) the unfinished spots on a phone", () => {
  it("are read from .part when the app ended between the two steps, and THROW when they cannot be read", () => {
    disk.clear();
    disk.set("doc/spots/spot-draft.json.part", "{\"v\":1,\"drafts\":[]}");
    expect(openSpotDraftStore().read()).toBe("{\"v\":1,\"drafts\":[]}");
    disk.set("doc/spots/spot-draft.json", undefined as unknown as string);
    expect(() => openSpotDraftStore().read()).toThrow("spot-draft.json");
    disk.clear();
    expect(openSpotDraftStore().read()).toBeNull();
  });
});

describe("(T1603) the first start's answer on a phone", () => {
  it("is null with no file, kept once written, and THROWS when the file is there and cannot be read", () => {
    const s = openFirstStartStore();
    expect([s.read(), s.hadInstall()]).toEqual([null, false]);
    s.write("pending");
    disk.set("doc/spots/install-id.txt", "0123456789abcdef");
    expect([s.read(), s.hadInstall()]).toEqual(["pending", true]);
    disk.set("doc/spots/first-start.txt", undefined as unknown as string);   // there, but the read fails
    expect(() => openFirstStartStore().read()).toThrow("no doc/spots/first-start.txt");
    disk.delete("doc/spots/first-start.txt"); disk.delete("doc/spots/install-id.txt");
  });
});
