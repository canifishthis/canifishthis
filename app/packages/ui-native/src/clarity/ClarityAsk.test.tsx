/** @vitest-environment jsdom */
/** (T2171) the question on a river's page: nowhere to send to, no question; a drop opens the menu; nothing goes before Send; the day is today until it is
 *  changed; a place only on this river; one photo, which can be taken off; a bad depth is not kept; what the reader is told for each answer. */
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CAMERA_REFUSED, CLARITY_ASK_WORDS as W, CLARITY_BACK, claritySeen, environmentError, now, type ClarityAnswer, type SectionKey } from "@app/core";
import type { ReportSendResult } from "@app/data";
import { photoFailed } from "@app/data/spots";
import { paletteFor } from "../theme";
import { ClarityAsk, ClaritySendContext, type ClarityPhotoPort } from "./ClarityAsk";
import { ClarityTell } from "./ClarityTell";

const drawn = vi.hoisted(() => ({ props: null as null | { onPressFeature?: (l: string, id: unknown, lat?: number, lon?: number) => void; marker?: unknown; highlight?: unknown } }));
vi.mock("../MiniMap", () => ({ MiniMap: (p: typeof drawn.props) => { drawn.props = p; return null; } }));

afterEach(cleanup);
const map = { tiles: {} as never, theme: "light", sections: [7, 8] as unknown as SectionKey[], box: null, here: { lat: 49.8, lon: -123.2 } };
const show = async (answer: ReportSendResult | Promise<ReportSendResult>, { section = 7 as number | null, photo = null as ClarityPhotoPort | null, at = map as typeof map | null } = {}) => {
  const sent: ClarityAnswer[] = [];
  const sender = { send: async (p: ClarityAnswer) => { sent.push(p); return answer; } };
  const r = render(<ClaritySendContext.Provider value={{ sender, release: "r-1", app: "1.1.0 (70)", photo }}><ClarityAsk palette={paletteFor("light")} water="gnis:25671" section={section} map={at} /></ClaritySendContext.Provider>);
  const press = async (...ids: string[]) => { for (const id of ids) await act(async () => { fireEvent.click(r.getByTestId(id)); }); };
  const tap = (id: number, lat: number, lon: number) => act(async () => { drawn.props!.onPressFeature!("stream", id, lat, lon); });
  const type = (t: string) => fireEvent.change(r.getByTestId("clarity-number"), { target: { value: t } });
  const checked = (n: number) => r.getByTestId(`clarity-pick-${n}`).getAttribute("aria-checked");
  const value = (id: string) => r.getByTestId(`clarity-${id}-value`).textContent;
  return { ...r, sent, press, tap, type, checked, value };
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
    await act(async () => { go({ kind: "sent" }); });
    expect(r.getByTestId("clarity-title").textContent).toBe(W.sent);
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
  it("sends a card's depth or a meter's reading; what is no such number is said, and not kept", async () => {
    const r = await show({ kind: "sent" });
    await r.press("clarity-pick-3", "clarity-depth");
    r.type("45");
        await r.press("clarity-back");
    expect(r.value("depth")).toBe("45 cm");
    await r.press("clarity-depth");
    r.type("deep");
    expect(r.getByTestId("clarity-bad").textContent).toBe(W.bad.card);
    await r.press("clarity-back", "clarity-depth");
    expect((r.getByTestId("clarity-number") as HTMLInputElement).value).toBe("");
    await r.press("clarity-by-meter");
    r.type("4,2");
    await r.press("clarity-back");
    expect(r.value("depth")).toBe("4.2 NTU");
    await r.press("clarity-send");
    expect(r.sent.map((a) => a.measured)).toEqual([{ by: "meter", ntu: 4.2 }]);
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
  const tell = async (o: { kind?: string; clarity?: number | null; ago?: number; item?: string | null } = {}) => {
    const sent: ClarityAnswer[] = [];
    const r = render(<ClaritySendContext.Provider value={{ sender: { send: async (p: ClarityAnswer) => { sent.push(p); return { kind: "sent" } as const; } }, release: "r-1", app: null, photo: async () => null }}>
      <ClarityTell palette={paletteFor("light")} source={{ water: async () => ({ kind: o.kind ?? "stream", name: "", sections: [] }) } as never} theme="light" tiles={{} as never} clarity={o.clarity === undefined ? 2 : o.clarity} visitedAt={now() - (o.ago ?? 1) * DAY} spot={{ ...spot, item: (o.item === undefined ? spot.item : o.item) as never }} /></ClaritySendContext.Provider>);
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
});
