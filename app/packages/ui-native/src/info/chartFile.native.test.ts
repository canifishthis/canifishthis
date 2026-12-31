// @vitest-environment node
/** (T1910) a depth chart's files on a phone: had once and kept, asked again when old, never half a file or a sign-in page; a chart opened under its own name. */
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { setFailureSink } from "@app/core";

const files = new Map<string, { bytes: Uint8Array; at: number }>();
let clock = 0;
vi.mock("expo-file-system", () => {
  class File {
    uri: string; constructor(dir: string, readonly name: string) { this.uri = `${dir}/${name}`; }
    get exists() { return files.has(this.uri); }
    get modificationTime() { return files.get(this.uri)?.at; }
    async write(bytes: Uint8Array) { files.set(this.uri, { bytes, at: clock }); }
    delete() { files.delete(this.uri); }
    async move(to: File, o?: { overwrite?: boolean }) {
      if (to.exists && !o?.overwrite) throw new Error("Destination already exists");
      files.set(to.uri, files.get(this.uri)!); files.delete(this.uri);
    }
  }
  class Directory { constructor(readonly uri: string) {} list() { return [...files.keys()].map((k) => new File(this.uri, k.slice(this.uri.length + 1))); } }
  return { File, Directory, Paths: { cache: "cache" } };
});
const fetched = vi.fn();
vi.mock("@app/data", async (real) => ({ ...await real<typeof import("@app/data")>(), fetchResilient: (url: string) => fetched(url) }));
import { closePdf, getPdfView } from "../regs/pdfView";
import { chartFile, openDepthChart } from "./chartFile.native";

const PDF = new TextEncoder().encode("%PDF-1.4 x"), WEBP = new TextEncoder().encode("RIFF....WEBP");
const C = { sheet: "00000001", url: "https://x/pdf/00000001.pdf", title: "1974, feet" }, yes = () => true;
const DAY = 24 * 60 * 60_000;
let reported: string[] = [], undo = () => {};
beforeEach(() => {
  files.clear(); fetched.mockReset(); closePdf(); reported = []; undo = setFailureSink((e) => { reported.push((e as Error).message); });
  clock = 1_800_000_000_000; vi.spyOn(Date, "now").mockImplementation(() => clock);
});
afterEach(() => { undo(); vi.restoreAllMocks(); });

it("a chart is had once and shown under its own name", async () => {
  fetched.mockResolvedValue(PDF);
  await openDepthChart(C, yes);
  expect(getPdfView()).toMatchObject({ uri: "cache/depth-chart-pdf-00000001.pdf", page: 1, title: "1974, feet", failed: null });
  await openDepthChart(C, yes);
  expect(fetched).toHaveBeenCalledTimes(1);
  expect([...files.keys()]).toEqual(["cache/depth-chart-pdf-00000001.pdf"]);
});

it("charts made again have another address: the new one is had at once, not a month later", async () => {
  fetched.mockResolvedValue(WEBP);
  const u = "https://x/map/00000001.webp?v=", first = await chartFile("map/00000001.webp", `${u}0a1b2c3d`);
  await chartFile("map/00000001.webp", `${u}0a1b2c3d`);
  expect([first, fetched.mock.calls.length]).toEqual(["cache/depth-chart-0a1b2c3d-map-00000001.webp", 1]);
  expect(await chartFile("map/00000001.webp", `${u}99999999`)).toBe("cache/depth-chart-99999999-map-00000001.webp");
  expect(fetched).toHaveBeenCalledTimes(2);
  expect([...files.keys()], "the older making is dropped").toEqual(["cache/depth-chart-99999999-map-00000001.webp"]);
});

it("charts made again, and no line: the older making is shown, and reported; another chart's never", async () => {
  fetched.mockResolvedValue(WEBP);
  await chartFile("map/00000001.webp", "https://x/map/00000001.webp");                                      // rc 4's name, with no making
  fetched.mockRejectedValue(new Error("no line"));
  expect(await chartFile("map/00000001.webp", "https://x/map/00000001.webp?v=0a1b2c3d")).toBe("cache/depth-chart-map-00000001.webp");
  expect(reported).toEqual(["no line"]);
  await expect(chartFile("map/00000002.webp", "https://x/map/00000002.webp?v=0a1b2c3d")).rejects.toThrow("no line");
});

it("no longer wanted when it is in: kept, not shown", async () => {
  fetched.mockResolvedValue(PDF);
  await openDepthChart(C, () => false);
  expect([files.size, getPdfView()]).toEqual([1, null]);
});

it("two asks at once are one read", async () => {
  fetched.mockResolvedValue(WEBP);
  const u = "https://x/map/00000001.webp";
  expect(await Promise.all([chartFile("map/00000001.webp", u), chartFile("map/00000001.webp", u)]))
    .toEqual(["cache/depth-chart-map-00000001.webp", "cache/depth-chart-map-00000001.webp"]);
  expect(fetched).toHaveBeenCalledTimes(1);
});

it("an answer that is not the file, or none, is refused: nothing kept, no viewer", async () => {
  fetched.mockResolvedValue(new TextEncoder().encode("<html>sign in"));
  await expect(openDepthChart(C, yes)).rejects.toThrow("https://x/pdf/00000001.pdf: not a chart file");
  fetched.mockRejectedValue(new Error("offline"));
  await expect(openDepthChart(C, yes)).rejects.toThrow("offline");
  expect([files.size, getPdfView()]).toEqual([0, null]);
});

it("a month later it is asked for again (a chart made again keeps its name); with no line the older one is shown, and reported", async () => {
  const uri = "cache/depth-chart-pdf-00000001.pdf", NEW = new TextEncoder().encode("%PDF-1.4 new");
  fetched.mockResolvedValue(PDF);
  await openDepthChart(C, yes);
  clock += 31 * DAY;
  fetched.mockRejectedValue(new Error("no line"));
  await openDepthChart(C, yes);
  expect([files.get(uri)!.bytes, reported]).toEqual([PDF, ["no line"]]);
  fetched.mockResolvedValue(NEW);
  await openDepthChart(C, yes);
  expect(files.get(uri)!.bytes).toEqual(NEW);
});
