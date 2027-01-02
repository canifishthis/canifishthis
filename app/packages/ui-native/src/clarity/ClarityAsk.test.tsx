/** @vitest-environment jsdom */
/** (T2171) the question on a river's page: nowhere to send to, no question; nothing goes before Send; a bad depth cannot be sent; what the reader is told for each answer. */
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CLARITY_ASK_WORDS as W, type ClarityAnswer } from "@app/core";
import type { ReportSendResult } from "@app/data";
import { paletteFor } from "../theme";
import { ClarityAsk, ClaritySendContext } from "./ClarityAsk";

afterEach(cleanup);
const show = (answer: ReportSendResult | Error, section: number | null = 7) => {
  const sent: ClarityAnswer[] = [];
  const sender = { send: vi.fn(async (p: ClarityAnswer) => { sent.push(p); if (answer instanceof Error) throw answer; return answer; }) };
  const r = render(<ClaritySendContext.Provider value={{ sender, release: "r-1", app: "1.1.0 (70)" }}><ClarityAsk palette={paletteFor("light")} water="gnis:25671" section={section} /></ClaritySendContext.Provider>);
  const press = async (id: string) => { await act(async () => { fireEvent.click(r.getByTestId(id)); }); };
  const type = (t: string) => fireEvent.change(r.getByTestId("clarity-number"), { target: { value: t } });
  return { ...r, sent, press, type };
};

describe("ClarityAsk (T2171)", () => {
  it("is not asked in a build with nowhere to send it", () => {
    expect(render(<ClarityAsk palette={paletteFor("light")} water="gnis:25671" section={7} />).queryByTestId("clarity-ask")).toBeNull();
  });
  it("offers the five answers clear to dirty, and Send only after a pick; nothing goes before Send", async () => {
    const r = show({ kind: "sent" });
    expect(r.getAllByRole("radio").map((e) => e.getAttribute("aria-label"))).toEqual(["Gin clear", "Fair", "Stained", "Dirty", "Blown out"]);
    expect([r.queryByTestId("clarity-send"), !!r.getByText(W.noName)]).toEqual([null, true]);
    await r.press("clarity-pick-3"); await r.press("clarity-pick-2");
    expect([r.getByTestId("clarity-pick-3").getAttribute("aria-checked"), r.getByTestId("clarity-pick-2").getAttribute("aria-checked"), r.sent]).toEqual(["false", "true", []]);
  });
  it("sends the river, the stretch, the answer and the versions, then thanks; the answer can't be sent twice", async () => {
    const r = show({ kind: "sent" });
    await r.press("clarity-pick-4"); await r.press("clarity-send");
    expect(r.sent).toEqual([{ format: "clarity/1", id: expect.stringMatching(/^[0-9a-f]{16}$/), created: expect.any(String), water: "gnis:25671", section: 7, release: "r-1", clarity: 4, app: "1.1.0 (70)" }]);
    expect([r.getByTestId("clarity-thanks").textContent, r.queryByTestId("clarity-send"), r.queryByTestId("clarity-depth")]).toEqual([W.sent, null, null]);
    await r.press("clarity-pick-2");
    expect(r.getByTestId("clarity-pick-4").getAttribute("aria-checked")).toBe("true");
  });
  it("holds the pick while its answer is on the way", async () => {
    let go = (_: ReportSendResult) => {};
    const r = render(<ClaritySendContext.Provider value={{ sender: { send: () => new Promise((ok) => { go = ok; }) }, release: "r-1", app: null }}><ClarityAsk palette={paletteFor("light")} water="gnis:25671" section={null} /></ClaritySendContext.Provider>);
    const press = async (id: string) => { await act(async () => { fireEvent.click(r.getByTestId(id)); }); };
    await press("clarity-pick-4"); await press("clarity-send"); await press("clarity-pick-1");
    await act(async () => { go({ kind: "sent" }); });
    expect([r.getByTestId("clarity-pick-4").getAttribute("aria-checked"), !!r.getByTestId("clarity-thanks")]).toEqual(["true", true]);
  });
  it("sends a card's depth or a meter's reading, and holds Send while what is typed is no such number", async () => {
    const r = show({ kind: "sent" });
    await r.press("clarity-pick-3"); await r.press("clarity-depth");
    r.type("deep");
    expect(r.getByTestId("clarity-bad").textContent).toBe(W.bad.card);
    await r.press("clarity-send");
    expect(r.sent).toEqual([]);
    await r.press("clarity-by-meter");
    r.type("4,2");
    await r.press("clarity-send");
    expect(r.sent.map((a) => a.measured)).toEqual([{ by: "meter", ntu: 4.2 }]);
    expect(r.queryByTestId("clarity-number")).toBeNull();
  });
  it("says when an answer waits for a line, when only an open app keeps it, and when it was refused", async () => {
    for (const [a, id, words] of [[{ kind: "queued", offline: true, kept: true }, "clarity-thanks", W.queued], [{ kind: "queued", offline: false, kept: true }, "clarity-thanks", W.sent], [{ kind: "queued", offline: true, kept: false }, "clarity-thanks", W.memory], [{ kind: "refused", error: "bad" }, "clarity-refused", W.refused]] as [ReportSendResult, string, string][]) {
      const r = show(a);
      await r.press("clarity-pick-3"); await r.press("clarity-send");
      expect(r.getByTestId(id).textContent).toBe(words);
      expect(r.queryByTestId("clarity-send") === null).toBe(a.kind === "queued");
      cleanup();
    }
  });
});
