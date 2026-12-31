/**
 * (T1584) THE VIEWER DROPS THE MARKED COPY: on close (Close, as back does), and at mount for one an earlier run left,
 * unless a book is open then; a drop that fails is logged and reported.
 * (T1757) A web link pressed in the book opens.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { LIGHT } from "../theme";

const h = vi.hoisted(() => ({ drops: 0, fail: null as Error | null, reported: [] as unknown[],
  link: null as ((url: string) => void) | null, opened: [] as string[], zoom: 0 as number | undefined }));
// react-native-pdf 7 opens no web link itself: Android and iPhone only call `onPressLink`, an empty function by default
vi.mock("react-native-pdf", () => ({ default: (p: { onPressLink?: (url: string) => void; maxScale?: number }) => { h.zoom = p.maxScale; h.link = p.onPressLink ?? (() => {}); return null; } }));
vi.mock("../openLink", () => ({ openLink: (url: string) => { h.opened.push(url); return Promise.resolve(); } }));
vi.mock("./synopsisPdf", () => ({
  dropMarkedCopy: () => { h.drops++; return h.fail ? Promise.reject(h.fail) : Promise.resolve(); },
}));
vi.mock("@app/ui", async (orig) => ({ ...(await orig<typeof import("@app/ui")>()),
  reportFailure: (e: unknown) => { h.reported.push(e); } }));

import { PdfViewer } from "./PdfViewer.native";
import { closePdf, showPdf } from "./pdfView";

const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

describe("PdfViewer (native, T1584)", () => {
  beforeEach(() => { h.drops = 0; h.fail = null; h.reported.length = 0; closePdf(); vi.spyOn(console, "warn").mockImplementation(() => {}); });
  afterEach(() => { cleanup(); closePdf(); });

  it("drops a left marked copy at mount when no book is open", async () => {
    render(<PdfViewer palette={LIGHT} />);
    await flush();
    expect(h.drops).toBe(1);
  });

  it("keeps the shown copy at mount (a remount with the viewer up), and drops it when Close closes the viewer", async () => {
    showPdf("cache/synopsis-open.pdf", 9);
    render(<PdfViewer palette={LIGHT} />);
    await flush();
    expect(h.drops).toBe(0);
    fireEvent.click(screen.getByTestId("pdf-viewer-close"));
    await flush();
    expect(h.drops).toBe(1);
  });

  it("a drop that fails is logged and reported", async () => {
    h.fail = new Error("synopsis: the marked copy x could not be deleted: read-only");
    render(<PdfViewer palette={LIGHT} />);
    await flush();
    expect(h.reported).toEqual([h.fail]);
    expect(console.warn).toHaveBeenCalled();
  });

  it("(T1910) a depth chart zooms to 8 times, the book to 3 as before", async () => {
    showPdf("cache/synopsis-open.pdf", 9);
    render(<PdfViewer palette={LIGHT} />);
    await flush();
    expect(h.zoom).toBe(3);
    act(() => showPdf("cache/depth-chart-pdf-00000001.pdf", 1, "1974, feet"));
    expect(h.zoom).toBe(8);
  });

  it("(T1757) opens a web link pressed in the book", async () => {
    showPdf("cache/synopsis-open.pdf", 12);
    render(<PdfViewer palette={LIGHT} />);
    await flush();
    h.link!("https://www.pac.dfo-mpo.gc.ca/fm-gp/rec/salmon-saumon-eng.html");
    expect(h.opened).toEqual(["https://www.pac.dfo-mpo.gc.ca/fm-gp/rec/salmon-saumon-eng.html"]);
  });
});
