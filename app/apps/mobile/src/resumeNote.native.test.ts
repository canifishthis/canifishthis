/** (T1330) The phone's resume note: written before the restart, read once and gone; a failed write is thrown, never lost. */
import { beforeEach, describe, expect, it, vi } from "vitest";

const disk = vi.hoisted(() => ({ files: new Map<string, string>(), dirs: new Set<string>(), full: false }));
vi.mock("expo-file-system", () => {
  class Directory {
    path: string;
    constructor(...p: string[]) { this.path = p.join("/"); }
    get exists() { return disk.dirs.has(this.path); }
    create() { disk.dirs.add(this.path); }
  }
  class File {
    path: string;
    constructor(dir: Directory, name: string) { this.path = `${dir.path}/${name}`; this.dir = dir; }
    dir: Directory;
    get exists() { return disk.files.has(this.path); }
    textSync() { return disk.files.get(this.path); }
    delete() { disk.files.delete(this.path); }
    writeSync(t: string) {
      if (disk.full) throw new Error("no space left");
      if (!this.dir.exists) throw new Error("no such folder");
      disk.files.set(this.path, t);
    }
  }
  return { Directory, File, Paths: { document: "docs" } };
});
import { RESUME_OPENS, resumeStore } from "./resumeNote.native";

describe("the resume note (native)", () => {
  beforeEach(() => { disk.files.clear(); disk.dirs.clear(); disk.full = false; });
  it("no note reads as none", () => expect(resumeStore.take()).toBeNull());
  it("a note is read back once, on a phone that never had the folder", () => {
    resumeStore.put("the place");
    expect([resumeStore.take(), resumeStore.take()]).toEqual(["the place", null]);
  });
  it("a newer note replaces the older one", () => {
    resumeStore.put("first");
    resumeStore.put("second");
    expect(resumeStore.take()).toBe("second");
  });
  it("a write that fails is thrown to the caller, who reports it", () => {
    disk.full = true;
    expect(() => resumeStore.put("the place")).toThrow("no space left");
  });
  it("a phone's note is what reopens the place", () => expect(RESUME_OPENS).toBe(true));
});
