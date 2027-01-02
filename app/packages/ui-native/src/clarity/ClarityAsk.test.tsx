/** @vitest-environment jsdom */
/** (T2171) the question on a river's page: nowhere to send to, no question; a drop opens the menu; nothing goes before Send; the day is today until it is
 *  changed; a place only on this river; one photo, which can be taken off; a bad depth is not kept; what the reader is told for each answer. */
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { PixelRatio } from "react-native";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CAMERA_REFUSED, CLARITY_ASK_WORDS as W, CLARITY_BACK, claritySeen, environmentError, now, type ClarityAnswer, type SectionKey } from "@app/core";
import type { ReportSendResult } from "@app/data";
import { photoFailed } from "@app/data/spots";
import { draftOpen } from "@app/ui";
import { paletteFor } from "../theme";
import { ClarityAsk, ClaritySendContext, type ClarityPhotoPort } from "./ClarityAsk";
import { ClarityTell } from "./ClarityTell";

const drawn = vi.hoisted(() => ({ props: null as null | { onPressFeature?: (l: string, id: unknown, lat?: number, lon?: number) => void; marker?: unknown; highlight?: unknown } }));
const kb = vi.hoisted(() => ({ top: null as number | null }));
vi.mock("../keyboardTop", () => ({ useKeyboardTop: () => kb.top }));
vi.mock("../MiniMap", () => ({ MiniMap: (p: typeof drawn.props) => { drawn.props = p; return null; } }));

afterEach(() => { cleanup(); kb.top = null; vi.useRealTimers(); vi.restoreAllMocks(); });
const map = { tiles: {} as never, theme: "light", sections: [7, 8] as unknown as SectionKey[], box: null, here: { lat: 49.8, lon: -123.2 } };
/** an outbox that answers every send with `answer`; `leave` takes an answer out of it later, as sent or refused */
const box = (answer: ReportSendResult | Promise<ReportSendResult>, sent: ClarityAnswer[]) => {
  const here = new Set<string>(), no: { report: { id: string }; error: string }[] = [], on = new Set<() => void>();
  return {
    send: async (p: ClarityAnswer) => { sent.push(p); here.add(p.id); const r = await answer; if (r.kind !== "queued") here.delete(p.id); return r; },
    held: (id: string) => (here.has(id) ? { kept: true } : null), refused: () => no, subscribe: (f: () => void) => { on.add(f); return () => { on.delete(f); }; },
    leave: (id: string, error?: string) => { if (error) no.push({ report: { id }, error }); here.delete(id); for (const f of [...on]) f(); },
  };
};
const show = async (answer: ReportSendResult | Promise<ReportSendResult>, { section = 7 as number | null, photo = null as ClarityPhotoPort | null, at = map as typeof map | null } = {}) => {
  const sent: ClarityAnswer[] = [];
  const sender = box(answer, sent);
  const r = render(<ClaritySendContext.Provider value={{ sender, release: "r-1", app: "1.1.0 (70)", photo }}><ClarityAsk palette={paletteFor("light")} water="gnis:25671" section={section} map={at} /></ClaritySendContext.Provider>);
  const press = async (...ids: string[]) => { for (const id of ids) await act(async () => { fireEvent.click(r.getByTestId(id)); }); };
  const tap = (id: number, lat: number, lon: number) => act(async () => { drawn.props!.onPressFeature!("stream", id, lat, lon); });
  const type = (t: string) => fireEvent.change(r.getByTestId("clarity-number"), { target: { value: t } });
  const checked = (n: number) => r.getByTestId(`clarity-pick-${n}`).getAttribute("aria-checked");
  const value = (id: string) => r.getByTestId(`clarity-${id}-value`).textContent;
  return { ...r, sender, sent, press, tap, type, checked, value };
};
const day = (n: number) => claritySeen(now(), n);

describe("ClarityAsk (T2171)", () => {
  it("is not asked in a build with nowhere to send it", () => {
    expect(render(<ClarityAsk palette={paletteFor("light")} water="gnis:25671" section={7} map={null} />).queryByTestId("clarity-ask")).toBeNull();
  });
  it("is the five answers, clear to dirty; a press opens the menu with a tile for the rest; closed without Send nothing went, and what was filled in is kept", async () => {
    const r = await show({ kind: "sent" }, { photo: async () => null });
    expect(r.getAllByRole("radio").map((e) => e.getAttribute("aria-label"))).toEqual(["Gin clear", "Fair", "Stained", "Dirty", "Blown out"]);
    expect([r.getByTestId("clarity-title").textContent, r.queryByTestId("clarity-menu")]).toEqual([W.title, null]);
    await r.press("clarity-pick-3");
    expect([r.value("day"), r.value("photo"), r.value("depth"), r.getByTestId("clarity-where").textContent, r.checked(3)]).toEqual([W.today, W.add, W.add, W.where, "true"]);
    await r.press("clarity-day", "clarity-day-2", "sheet-close");
    expect([r.checked(3), r.sent]).toEqual(["false", []]);
    await r.press("clarity-pick-2");
    expect([r.value("day"), r.checked(2)]).toEqual([day(2).words, "true"]);
  });
  it("sends the river, the stretch, the day, the answer and the versions, then thanks where the question stood; the next answer starts empty", async () => {
    const r = await show({ kind: "sent" }, { at: null });
    await r.press("clarity-pick-4");
    expect([r.queryByTestId("clarity-map"), r.queryByTestId("clarity-photo")]).toEqual([null, null]);
    await r.press("clarity-day", "clarity-day-1", "clarity-send");
    expect(r.sent).toEqual([{ format: "clarity/1", id: expect.stringMatching(/^[0-9a-f]{16}$/), created: expect.any(String), seen: day(1).day, water: "gnis:25671", section: 7, release: "r-1", clarity: 4, app: "1.1.0 (70)" }]);
    expect([r.getByTestId("clarity-title").textContent, r.checked(4), r.queryByTestId("clarity-menu")]).toEqual([W.sent, "true", null]);
    await r.press("clarity-pick-2");
    expect([r.getByTestId("clarity-title").textContent, r.value("day")]).toEqual([W.title, W.today]);
  });
  it("marks a place on this river only, moves it with a new tap, and sends it to about 100 m with the stretch there", async () => {
    const r = await show({ kind: "sent" }, { section: null });
    await r.press("clarity-pick-4");
    await r.tap(99, 49.9, -123.3);
    expect([drawn.props!.marker, !!r.queryByTestId("clarity-where")]).toEqual([null, true]);
    await r.tap(7, 49.71, -123.1);
    await r.tap(8, 49.795512, -123.203449);
    expect(r.queryByTestId("clarity-where")).toBeNull();
    await r.press("clarity-send");
    expect(r.sent.map((a) => [a.section, a.at])).toEqual([[8, { lat: 49.796, lon: -123.203 }]]);
  });
  it("outlines this river on the map, with the others grey, as only it takes a tap", async () => {
    const r = await show({ kind: "sent" });
    await r.press("clarity-pick-4");
    expect(drawn.props).toMatchObject({ highlight: [7, 8], focus: true, selection: "dim" });
  });
  it("takes the place off again with its ×, and the answer goes without one", async () => {
    const r = await show({ kind: "sent" }, { section: null });
    await r.press("clarity-pick-4");
    expect(r.queryByTestId("clarity-off")).toBeNull();
    await r.tap(7, 49.71, -123.1);
    await r.press("clarity-off");
    expect([drawn.props!.marker, !!r.queryByTestId("clarity-where")]).toEqual([null, true]);
    await r.press("clarity-send");
    expect(r.sent.map((a) => [a.section, "at" in a])).toEqual([[null, false]]);
  });
  it("holds back an update's restart while something is filled in (T1698), and no longer once it is sent", async () => {
    const r = await show({ kind: "sent" });
    await r.press("clarity-pick-4");
    expect(draftOpen()).toBe(false);
    await r.tap(7, 49.71, -123.1);
    expect(draftOpen()).toBe(true);
    await r.press("clarity-send");
    expect(draftOpen()).toBe(false);
  });
  it("keeps the picked day past midnight", async () => {
    vi.useFakeTimers({ now: Date.parse("2027-01-10T06:58:00Z"), toFake: ["Date"] });   // 11:58 PM on Jan 9 in B.C.
    const r = await show({ kind: "sent" });
    await r.press("clarity-pick-4", "clarity-day", "clarity-day-1");
    vi.setSystemTime(Date.parse("2027-01-10T07:02:00Z"));
    await r.press("clarity-send");
    expect(r.sent.map((a) => a.seen)).toEqual(["2027-01-08"]);
  });
  it("lets the depth's box grow with the phone's text, so no number is cut", async () => {
    vi.spyOn(PixelRatio, "getFontScale").mockReturnValue(2);
    const r = await show({ kind: "sent" });
    await r.press("clarity-pick-4", "clarity-depth");
    const box = getComputedStyle(r.getByTestId("clarity-number"));
    expect([box.height, box.minHeight, box.width]).toEqual(["auto", "48px", "192px"]);
  });
  it("gives the depth's page the keyboard's height as foot room", async () => {
    kb.top = 500;
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ left: 0, top: 300, width: 390, height: 400, right: 390, bottom: 700, x: 0, y: 300, toJSON: () => ({}) } as DOMRect);
    const r = await show({ kind: "sent" });
    const foot = () => parseFloat(getComputedStyle(r.getByTestId("clarity-view").firstElementChild as Element).paddingBottom);
    await r.press("clarity-pick-4", "clarity-day");
    const plain = foot();
    await r.press("clarity-back", "clarity-depth");
    expect(foot() - plain).toBe(200);
  });
  it("offers today and the days that are taken, and sends the one picked", async () => {
    const r = await show({ kind: "sent" });
    await r.press("clarity-pick-4", "clarity-day");
    expect(Array.from({ length: CLARITY_BACK + 1 }, (_, n) => r.getByTestId(`clarity-day-${n}`).textContent)).toEqual(Array.from({ length: CLARITY_BACK + 1 }, (_, n) => day(n).words));
    expect(r.queryByTestId(`clarity-day-${CLARITY_BACK + 1}`)).toBeNull();
    await r.press(`clarity-day-${CLARITY_BACK}`);
    expect(r.value("day")).toBe(day(CLARITY_BACK).words);
    await r.press("clarity-send");
    expect(r.sent.map((a) => a.seen)).toEqual([day(CLARITY_BACK).day]);
  });
  it("is sent once, however often Send is pressed", async () => {
    let go = (_: ReportSendResult) => {};
    const r = await show(new Promise<ReportSendResult>((ok) => { go = ok; }), { section: null });
    await r.press("clarity-pick-4", "clarity-send", "clarity-send", "clarity-day");
    expect([r.sent.length, r.queryByTestId("clarity-day-0")]).toEqual([1, null]);
    // closed while it is on its way: another drop opens the same answer, unchanged
    await r.press("sheet-close", "clarity-pick-1");
    await act(async () => { go({ kind: "sent" }); });
    expect([r.getByTestId("clarity-title").textContent, r.checked(4), r.checked(1)]).toEqual([W.sent, "true", "false"]);
  });
  it("takes one photo from the camera or the library, which can be taken off again, and sends it", async () => {
    const photo = vi.fn<ClarityPhotoPort>(async (from) => (from === "camera" ? "UklGAA" : null));
    const r = await show({ kind: "sent" }, { photo });
    await r.press("clarity-pick-2", "clarity-photo");
    expect(r.getByText(W.photoNote)).toBeTruthy();
    await r.press("clarity-photo-library");   // closed without one: still asked
    await r.press("clarity-photo-camera");
    expect(r.value("photo")).toBe(W.added);
    await r.press("clarity-photo", "clarity-photo-remove");
    expect(r.value("photo")).toBe(W.add);
    await r.press("clarity-photo", "clarity-photo-camera", "clarity-send");
    expect([photo.mock.calls.flat(), r.sent.map((a) => a.photo)]).toEqual([["library", "camera", "camera"], ["UklGAA"]]);
  });
  it("holds Send while a photo is made, and says why one could not be had; the answer still goes without it", async () => {
    let fail = (_: Error) => {};
    const r = await show({ kind: "sent" }, { photo: () => new Promise((_, no) => { fail = no; }) });
    await r.press("clarity-pick-2", "clarity-photo", "clarity-photo-camera");
    expect(!!r.getByTestId("clarity-photo-adding")).toBe(true);
    await r.press("clarity-back", "clarity-send");
    expect(r.sent).toEqual([]);
    const e = environmentError(new Error(CAMERA_REFUSED));
    await act(async () => { fail(e); });
    await r.press("clarity-photo");
    expect(r.getByTestId("clarity-photo-error").textContent).toBe(photoFailed(e));
    await r.press("clarity-back", "clarity-send");
    expect(r.sent.map((a) => "photo" in a)).toEqual([false]);
  });
  it("sends a card's depth or a meter's reading; what is no such number keeps its page open, also past the menu's ×", async () => {
    const r = await show({ kind: "sent" });
    await r.press("clarity-pick-3", "clarity-depth");
    r.type("45");
    await r.press("clarity-done");
    expect([r.value("depth"), r.queryByTestId("clarity-view")]).toEqual(["45 cm", null]);
    await r.press("clarity-depth");
    r.type("1200");
    for (const way of [["clarity-back"], ["clarity-done"], ["sheet-close", "clarity-pick-3"]]) {
      await r.press(...way);
      expect([way, r.getByTestId("clarity-bad").textContent, (r.getByTestId("clarity-number") as HTMLInputElement).value]).toEqual([way, W.bad.card, "1200"]);
    }
    expect(r.sent).toEqual([]);
    await r.press("clarity-by-meter");
    r.type("4,2");
    await r.press("clarity-back");
    expect(r.value("depth")).toBe("4.2 NTU");
    await r.press("clarity-send");
    expect(r.sent.map((a) => a.measured)).toEqual([{ by: "meter", ntu: 4.2 }]);
  });
  const weak = { kind: "queued", offline: true, kept: true } as const;
  it("on a weak line thanks after 3 seconds while it goes on trying, and says when it has gone (T2210)", async () => {
    vi.useFakeTimers();
    let end = (_: ReportSendResult) => {};
    const r = await show(new Promise<ReportSendResult>((ok) => { end = ok; }));
    const title = () => r.getByTestId("clarity-title").textContent;
    await r.press("clarity-pick-3", "clarity-send");
    await act(async () => { vi.advanceTimersByTime(2_900); });
    expect([title(), !!r.queryByTestId("clarity-menu")]).toEqual([W.title, true]);
    await act(async () => { vi.advanceTimersByTime(200); });
    expect([title(), r.queryByTestId("clarity-menu"), r.checked(3)]).toEqual([W.queued, null, "true"]);
    await act(async () => { end({ ...weak, offline: false }); });   // the server is busy: it still waits
    expect(title()).toBe(W.queued);
    await act(async () => { r.sender.leave(r.sent[0]!.id); });
    expect([title(), r.sent.length]).toEqual([W.sent, 1]);
  });
  it("says so when the worker refuses an answer that waited; the next one starts clean (T2210)", async () => {
    const r = await show(weak);
    await r.press("clarity-pick-3", "clarity-send");
    await act(async () => { r.sender.leave(r.sent[0]!.id, "bad"); });
    expect(r.getByTestId("clarity-title").textContent).toBe(W.refused);
    await r.press("clarity-pick-2");
    expect([r.getByTestId("clarity-title").textContent, r.queryByTestId("clarity-refused")]).toEqual([W.title, null]);
  });
  it("speaks of the newest answer only: an older one that goes later changes nothing (T2210)", async () => {
    const r = await show(weak);
    await r.press("clarity-pick-3", "clarity-send", "clarity-pick-2");
    await act(async () => { r.sender.leave(r.sent[0]!.id); });
    expect([r.getByTestId("clarity-title").textContent, !!r.queryByTestId("clarity-menu")]).toEqual([W.title, true]);
    await r.press("clarity-send");
    expect([r.sent.map((a) => a.clarity), r.getByTestId("clarity-title").textContent]).toEqual([[3, 2], W.queued]);
  });
  it("says when an answer waits for a line, when only an open app keeps it, and when it was refused", async () => {
    for (const [a, id, words] of [[{ kind: "queued", offline: true, kept: true }, "clarity-title", W.queued], [{ kind: "queued", offline: false, kept: true }, "clarity-title", W.sent], [{ kind: "queued", offline: true, kept: false }, "clarity-title", W.memory], [{ kind: "refused", error: "bad" }, "clarity-refused", W.refused]] as [ReportSendResult, string, string][]) {
      const r = await show(a);
      await r.press("clarity-pick-3", "clarity-send");
      expect(r.getByTestId(id).textContent).toBe(words);
      expect(r.queryByTestId("clarity-menu") === null).toBe(a.kind === "queued");
      cleanup();
    }
  });
});

describe("ClarityTell (T2171): a saved visit's clarity", () => {
  const spot = { item: "gnis:25671", lat: 49.795512, lon: -123.203449 }, DAY = 86_400_000;
  let visits = 0;
  const tell = async (o: { kind?: string; clarity?: number | null; ago?: number; item?: string | null; at?: number; visit?: string; sender?: ReturnType<typeof box> } = {}) => {
    const sent: ClarityAnswer[] = [], sender = o.sender ?? box({ kind: "sent" }, sent);
    const r = render(<ClaritySendContext.Provider value={{ sender, release: "r-1", app: null, photo: async () => null }}>
      <ClarityTell visit={o.visit ?? `v${++visits}`} palette={paletteFor("light")} source={{ water: async () => ({ kind: o.kind ?? "stream", name: "", sections: [] }) } as never} theme="light" tiles={{} as never} clarity={o.clarity === undefined ? 2 : o.clarity} visitedAt={o.at ?? now() - (o.ago ?? 1) * DAY} spot={{ ...spot, item: (o.item === undefined ? spot.item : o.item) as never }} /></ClaritySendContext.Provider>);
    await act(async () => {});
    return { ...r, sent };
  };
  it("is offered for a visit of the last days, with a clarity, on a river with a name", async () => {
    for (const [o, yes] of [[{}, true], [{ ago: CLARITY_BACK }, true], [{ ago: CLARITY_BACK + 2 }, false], [{ ago: -2 }, false], [{ clarity: null }, false], [{ item: null }, false], [{ kind: "lake" }, false]] as const) {
      expect([o, (await tell(o)).queryByTestId("clarity-tell") !== null]).toEqual([o, yes]);
      cleanup();
    }
  });
  it("shows the visit's day and place before anything goes, and sends them and the clarity only on Send", async () => {
    const r = await tell();
    await act(async () => { fireEvent.click(r.getByTestId("clarity-tell")); });
    expect([r.getByTestId("clarity-day-value").textContent, drawn.props!.marker, r.sent]).toEqual([day(1).words, { lat: spot.lat, lon: spot.lon, section: null }, []]);
    await act(async () => { fireEvent.click(r.getByTestId("clarity-send")); });
    expect(r.sent).toEqual([{ format: "clarity/1", id: expect.any(String), created: expect.any(String), seen: day(1).day, water: "gnis:25671", section: null, at: { lat: 49.796, lon: -123.203 }, release: "r-1", clarity: 2, app: null }]);
    expect(r.getByTestId("clarity-thanks").textContent).toBe(W.sent);
  });
  it("is not offered again for a visit already sent", async () => {
    const r = await tell({ visit: "once" });
    for (const id of ["clarity-tell", "clarity-send"]) await act(async () => { fireEvent.click(r.getByTestId(id)); });
    cleanup();
    const again = await tell({ visit: "once" });
    expect([again.queryByTestId("clarity-tell"), again.getByTestId("clarity-thanks").textContent]).toEqual([null, W.sent]);
  });
  it("is offered again when the visit's clarity or day is another than the one sent, and not for the same (T2210)", async () => {
    const r = await tell({ visit: "turned" }), at = now() - DAY;
    for (const id of ["clarity-tell", "clarity-send"]) await act(async () => { fireEvent.click(r.getByTestId(id)); });
    for (const [o, again] of [[{}, false], [{ clarity: 1 }, true], [{ at: at - DAY }, true]] as const) {
      cleanup();
      expect([o, (await tell({ visit: "turned", at, ...o })).queryByTestId("clarity-tell") !== null]).toEqual([o, again]);
    }
  });
  it("is offered again after the clarity goes back to one sent before: the last answer sent counts (T2210)", async () => {
    const at = now() - DAY, offered: boolean[] = [];
    for (const clarity of [2, 3, 2, 2]) {
      const r = await tell({ visit: "to and fro", at, clarity }), go = r.queryByTestId("clarity-tell") !== null;
      offered.push(go);
      if (go) for (const id of ["clarity-tell", "clarity-send"]) await act(async () => { fireEvent.click(r.getByTestId(id)); });
      cleanup();
    }
    expect(offered).toEqual([true, true, true, false]);
  });
  it("opened again while its answer waits, a visit says so until it has gone, or was refused (T2210)", async () => {
    for (const [no, words] of [[undefined, W.sent], ["bad", W.refused]] as const) {
      const sent: ClarityAnswer[] = [], sender = box({ kind: "queued", offline: true, kept: true }, sent), o = { visit: `waits ${words}`, at: now() - DAY, sender };
      const r = await tell(o);
      for (const id of ["clarity-tell", "clarity-send"]) await act(async () => { fireEvent.click(r.getByTestId(id)); });
      cleanup();
      const again = await tell(o), said = () => again.getByTestId("clarity-thanks").textContent;
      expect([said(), again.queryByTestId("clarity-tell")]).toEqual([W.queued, null]);
      await act(async () => { sender.leave(sent[0]!.id, no); });
      expect([said(), again.queryByTestId("clarity-tell") !== null]).toEqual([words, no !== undefined]);
      cleanup();
    }
  });
  it("sends no place once it is taken off", async () => {
    const r = await tell();
    for (const id of ["clarity-tell", "clarity-off", "clarity-send"]) await act(async () => { fireEvent.click(r.getByTestId(id)); });
    expect(r.sent.map((a) => "at" in a)).toEqual([false]);
  });
  it("keeps the visit's own day when its page stays open past midnight", async () => {
    vi.useFakeTimers({ now: Date.parse("2027-01-10T06:58:00Z"), toFake: ["Date"] });
    const r = await tell({ at: Date.parse("2027-01-10T02:00:00Z") });   // Jan 9, a visit of today
    vi.setSystemTime(Date.parse("2027-01-10T07:02:00Z"));
    for (const id of ["clarity-tell", "clarity-send"]) await act(async () => { fireEvent.click(r.getByTestId(id)); });
    expect(r.sent.map((a) => a.seen)).toEqual(["2027-01-09"]);
  });
});
