/**
 * (T1584) THE VIEWER DROPS THE MARKED COPY: on close (Close, as back does), and at mount for one an earlier run left,
 * unless a book is open then; a drop that fails is logged and reported.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { LIGHT } from "../theme";

const h = vi.hoisted(() => ({ drops: 0, fail: null as Error | null, reported: [] as unknown[] }));
vi.mock("react-native-pdf", () => ({ default: () => null }));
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
});
