// @vitest-environment node
/** (T1910) a depth chart opened on a phone: fetched once, kept, shown in the app's own viewer under its own name; no chart, no viewer. */
import { beforeEach, expect, it, vi } from "vitest";

const files = new Map<string, Uint8Array>();
vi.mock("expo-file-system", () => {
  class File {
    uri: string; constructor(dir: string, name: string) { this.uri = `${dir}/${name}`; }
    get exists() { return files.has(this.uri); }
    async write(b: Uint8Array) { files.set(this.uri, b); }
    delete() { files.delete(this.uri); }
    async move(to: File) { if (to.exists) throw new Error("Destination already exists"); files.set(to.uri, files.get(this.uri)!); files.delete(this.uri); }
  }
  return { File, Paths: { cache: "cache" } };
});
const fetched = vi.fn();
vi.mock("@app/data", async (real) => ({ ...await real<typeof import("@app/data")>(), fetchResilient: (url: string) => fetched(url) }));
import { closePdf, getPdfView } from "../regs/pdfView";
import { openDepthChart } from "./openDepthChart.native";

const PDF = new TextEncoder().encode("%PDF-1.4 x"), C = { sheet: "00000001", url: "https://x/pdf/00000001.pdf", title: "1974, feet" };
beforeEach(() => { files.clear(); fetched.mockReset(); closePdf(); });

it("is fetched once and shown under its own name", async () => {
  fetched.mockResolvedValue(PDF);
  await openDepthChart(C);
  expect(getPdfView()).toMatchObject({ uri: "cache/depth-chart-00000001.pdf", page: 1, title: "1974, feet", failed: null });
  await openDepthChart(C);
  expect(fetched).toHaveBeenCalledTimes(1);
  expect([...files.keys()]).toEqual(["cache/depth-chart-00000001.pdf"]);
});

it("two taps at once: one file, no failure", async () => {
  fetched.mockResolvedValue(PDF);
  await Promise.all([openDepthChart(C), openDepthChart(C)]);
  expect([...files.keys()]).toEqual(["cache/depth-chart-00000001.pdf"]);
});

it("an answer that is no PDF, or none, is refused: nothing kept, no viewer", async () => {
  fetched.mockResolvedValue(new TextEncoder().encode("<html>sign in"));
  await expect(openDepthChart(C)).rejects.toThrow("https://x/pdf/00000001.pdf: not a PDF");
  fetched.mockRejectedValue(new Error("offline"));
  await expect(openDepthChart(C)).rejects.toThrow("offline");
  expect([files.size, getPdfView()]).toEqual([0, null]);
});
