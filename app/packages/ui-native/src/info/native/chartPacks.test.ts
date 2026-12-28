// @vitest-environment node
/** (T1911) a chart out of a saved region: read with no line, from its own place in the region's file; one that will not read comes over the line. */
import { afterEach, expect, it, vi } from "vitest";
import { setFailureSink, type ChartSave } from "@app/core";
import type { DepthChartSource } from "@app/data";

const disk = new Map<string, Uint8Array>();
vi.mock("expo-file-system", () => {
  class File {
    uri: string; constructor(dir: string, name: string) { this.uri = `${dir}/${name}`; }
    get exists() { return disk.has(this.uri); }
    get size() { return disk.get(this.uri)?.length ?? 0; }
    get modificationTime() { return Date.now(); }
    textSync() { return new TextDecoder().decode(disk.get(this.uri)); }
    writeSync(b: Uint8Array) { disk.set(this.uri, b); }
    open() { const uri = this.uri; return { offset: 0, readBytesSync(n: number) { return disk.get(uri)!.slice(this.offset, this.offset + n); }, close() {} }; }
  }
  return { File, FileMode: { ReadOnly: 0 }, Paths: { cache: "cache", document: "doc" } };
});
const saves = new Map<string, ChartSave>();
vi.mock("@app/data/release", () => ({ packPath: (p: { sha256: string }) => `${p.sha256}.pack`, tablePath: (p: { table: string }) => `${p.table}.json`,
  chartSaver: (d: { offered: () => Promise<unknown> }) => ({ offered: d.offered, get: () => saves, subscribe: () => () => {}, start: async () => {} }) }));
vi.mock("@app/data/release/platform", () => ({ device: () => ({}) }));
vi.mock("../../connectivity", () => ({ connectivity: { watches: false, online: () => true } }));
import { startChartSaver } from "./chartPacks";
import { chartFile, chartPicture } from "../chartFile.native";

const enc = (s: string) => new TextEncoder().encode(s);
const region = (sha256: string, table: string): ChartSave => ({ state: "kept", had: { lakes: 1, bytes: 14, sha256, table }, want: null, bytes: 0 });
let undo = () => {};
afterEach(() => { undo(); disk.clear(); saves.clear(); });

it("each file from its own place; one no saved region holds has the address on the line", async () => {
  const latest = vi.fn(async () => ({ packs: "now" }));
  const saver = startChartSaver({ latest } as unknown as DepthChartSource) as unknown as { offered: () => Promise<unknown> };
  expect([await saver.offered(), latest.mock.calls]).toEqual(["now", [[true]]]);      // asked anew, never the list in hand
  saves.set("1", region("aaaaaaaaaaaaaa", "t1"));
  disk.set("doc/aaaaaaaaaaaaaa.pack", enc("%PDF-1RIFFwebp"));
  disk.set("doc/t1.json", enc(JSON.stringify({ files: { "pdf/00000001.pdf": [0, 6], "thumb/00000001-1.webp": [6, 8] } })));
  const uri = await chartFile("pdf/00000001.pdf", "https://x/pdf/00000001.pdf");
  expect([uri, new TextDecoder().decode(disk.get(uri))]).toEqual(["cache/depth-chart-aaaaaaaaaaaa-pdf-00000001.pdf", "%PDF-1"]);
  const small = chartPicture("thumb/00000001-1.webp", "https://x/t");
  expect([small, new TextDecoder().decode(disk.get(small))]).toEqual(["cache/depth-chart-aaaaaaaaaaaa-thumb-00000001-1.webp", "RIFFwebp"]);
  expect(chartPicture("thumb/00000002-1.webp", "https://x/t")).toBe("https://x/t");
});

it("a saved region that is cut short is reported, and the chart comes over the line", () => {
  const said: string[] = []; undo = setFailureSink((e) => { said.push((e as Error).message); });
  saves.set("1", region("bbbbbbbbbbbbbb", "t2"));
  disk.set("doc/bbbbbbbbbbbbbb.pack", enc("RIFF"));
  disk.set("doc/t2.json", enc(JSON.stringify({ files: { "map/00000001.webp": [0, 9] } })));
  expect(chartPicture("map/00000001.webp", "https://x/m")).toBe("https://x/m");
  expect(said).toEqual(["map/00000001.webp: 4 of 9 bytes in the saved region"]);
});
