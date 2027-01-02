/** (T2171) a photo made ready to send: drawn anew and small, once more when too large, and no copy left behind. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BACKUP_PHOTO_EDGE, BACKUP_PHOTO_QUALITY, CLARITY_LIMITS } from "@app/core";

const m = vi.hoisted(() => ({ size: [4000, 3000] as [number, number], out: [] as string[], saved: [] as unknown[], resized: [] as unknown[], deleted: [] as string[] }));
vi.mock("expo-file-system", () => ({ File: class { exists = true; constructor(readonly uri: string) {} delete() { m.deleted.push(this.uri); } } }));
vi.mock("expo-image-manipulator", () => ({
  SaveFormat: { WEBP: "webp" },
  ImageManipulator: { manipulate: () => {
    const image = { width: m.size[0], height: m.size[1], release() {}, saveAsync: async (o: object) => { m.saved.push(o); return { uri: `file:///cache/${m.saved.length}.webp`, base64: m.out.shift() }; } };
    const ctx = { renderAsync: async () => image, reset: () => ctx, resize: (o: object) => { m.resized.push(o); return ctx; }, release() {} };
    return ctx;
  } },
}));
const take = async () => (await import("./sentPhoto.native")).sentPhoto("file:///cache/a.jpg");
const LARGE = "A".repeat(CLARITY_LIMITS.photo * 2);

describe("sentPhoto (T2171)", () => {
  beforeEach(() => { Object.assign(m, { size: [4000, 3000], out: [], saved: [], resized: [], deleted: [] }); });
  it("draws the photo at the backup's size as WebP; the copy is deleted", async () => {
    m.out = ["UklG"];
    expect(await take()).toBe("UklG");
    expect([m.resized, m.saved, m.deleted]).toEqual([[{ width: BACKUP_PHOTO_EDGE }], [{ format: "webp", compress: BACKUP_PHOTO_QUALITY, base64: true }], ["file:///cache/1.webp"]]);
  });
  it("draws an upright one by its height, and leaves a small one its size", async () => {
    m.size = [3000, 4000]; m.out = ["a"]; await take();
    m.size = [800, 600]; m.out = ["b"]; await take();
    expect(m.resized).toEqual([{ height: BACKUP_PHOTO_EDGE }]);
  });
  it("is drawn once more when too large to send, and said when it still is", async () => {
    m.out = [LARGE, "UklG"];
    expect([await take(), m.resized]).toEqual(["UklG", [{ width: BACKUP_PHOTO_EDGE }, { width: 960 }]]);
    m.out = [LARGE, LARGE];
    await expect(take()).rejects.toThrow("the photo stayed too large to send");
  });
});
