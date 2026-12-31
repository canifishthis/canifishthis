/**
 * (T200) THE STOCKED FISH ON A LAKE'S FACTS PAGE, through the real page (`WaterInfo`) and the real read (`useStocking`):
 *   - no stocking file yet (the server answers 404), or a lake it does not list: the page is as it was, no section and no "not stocked";
 *   - a listed lake: the calendar, the key of the colours and sizes, the source; the dates and numbers after a press;
 *   - a likely lake carries its note; a copy on the device is drawn with no line.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { setFailureSink, STOCKING_FEED_FORMAT } from "@app/core";
import { createNotifySettings, httpStocking, type ItemId, type NotifyKind, type SectionId } from "@app/data";
import { makeFixtureSource } from "@app/data/fixture";
import { NotifyRoot, useStocking, type NotifyControls, type NotifyPermission } from "@app/ui";
import { PaneReadyContext } from "./shell/paneReveal";
import { LIGHT } from "./theme";

vi.mock("./FishSpinner", () => ({ FishSpinner: () => null }));
vi.mock("./MiniMap", () => ({ MiniMap: () => null }));
vi.mock("./announce", () => ({ announce: vi.fn(), announceAppeared: vi.fn() }));
const { announce } = await import("./announce");
const { WaterInfo } = await import("./WaterViews");

const LAKE = "gnis:lake" as ItemId;
const FEED = (more: object = {}) => JSON.stringify({
  format: STOCKING_FEED_FORMAT, minAppVersion: "0.0.0", checkedAt: "2026-12-24T15:05:00Z", newest: "2026-12-07",
  lakes: { [LAKE]: { ...more, rows: [["2026-12-07", "RB", "Catchable 1yo", 845, 260, "2026-12-08"], ["2024-05-02", "KO", "Fry", 5000, 0.4, "2026-12-22"]] } } });
const OTHER = FEED().replace(LAKE, "gnis:other");
const NO_LINE = async () => { throw new TypeError("Failed to fetch"); };
const runs = { facts: null, problem: null, loading: false, chosen: [], pentad: 58 } as never;
const base = makeFixtureSource();
const water = { ...base, water: async () => ({ item: LAKE, name: "Test Lake", kind: "lake", sections: [12] as unknown as SectionId[] }) };

function Page({ source }: { source: ReturnType<typeof httpStocking> }) {
  const stocking = useStocking({ source, wanted: true });
  return <WaterInfo source={water as never} item={LAKE} tapSid={12 as SectionId} palette={LIGHT} runs={runs} offered stocking={stocking}
                    lakes={{ file: "ready", facts: null }} />;
}
async function page(answer: () => Promise<Response>, kept: string | null = null) {
  const asked = vi.fn(answer);
  render(<Page source={httpStocking("https://x.test/feeds/stocking", { read: () => kept, write: () => {} }, asked as unknown as typeof fetch)} />);
  await screen.findByTestId("info-runs");   // the body under the tiles is drawn
  await waitFor(() => expect(asked).toHaveBeenCalled());
}
const section = () => screen.queryByTestId("info-stocked");

let reported: unknown[] = [];
let undo = () => {};
beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 11, 24, 12) }); reported = []; undo = setFailureSink((e) => { reported.push(e); }); });
afterEach(() => { cleanup(); undo(); vi.useRealTimers(); });

describe("(T200) the stocked fish on the Facts page", () => {
  it.each([["the file is not there yet (404)", async () => new Response("", { status: 404 })], ["the file does not list this lake", async () => new Response(OTHER)]])(
    "%s: the page is as it was, nothing is said and nothing is reported", async (_why, answer) => {
      await page(answer);
      expect([section(), screen.queryByText(/stocked/i), reported]).toEqual([null, null, []]);
    });

  it("a stocked lake: the last stocking, a calendar mark that is read out, the key and the source", async () => {
    await page(async () => new Response(FEED()));
    const s = within(await screen.findByTestId("info-stocked"));
    expect(s.getByTestId("info-stocked-last").textContent).toBe("Last stocked: Dec 7, 2026");
    expect(s.getAllByRole("button").map((e) => e.getAttribute("aria-label")).filter((l) => /^[A-Z][a-z]{2} 20/.test(l ?? ""))).toEqual([
      "Dec 2026: 845 rainbow trout, catchable size", "May 2024: 5,000 kokanee, very small"]);
    expect([...s.getByTestId("info-stocked-key").children].map((e) => e.textContent)).toEqual(["Now4 months1 year3 years10 years", "Catchable sizeSmallVery small"]);
    // each time stands under the line between two colours: four bands, the last a quarter longer
    const at = [...s.getByLabelText(/^Last 4 months, 4/).lastElementChild!.children].map((e) => (e as HTMLElement).style.left);
    expect(at.slice(1, 4).map((x) => Math.round(parseFloat(x)))).toEqual([24, 47, 71]);
    expect(s.getByLabelText("Last 4 months, 4–12 months ago, 1–3 years ago, 3–10 years ago")).toBeTruthy();
    expect(s.getByTestId("info-stocked-source").textContent).toBe(
      "Source: GoFishBC (Freshwater Fisheries Society of BC). Records to Dec 7, 2026. The fish may be gone now.");
    expect(s.queryByTestId("info-stocked-note")).toBeNull();
    fireEvent.click(s.getByTestId("info-stocked-all"));
    expect(s.getAllByTestId("info-stocked-line").map((e) => e.textContent)).toEqual([
      "Rainbow troutDec 7, 2026, Catchable size845 fishabout 260 g each", "KokaneeMay 2, 2024, Very small5,000 fishunder 1 g each"]);
  });

  // (T2123, owner 2026-12-28)
  it("(T2123) a tap on a square writes its answer under the calendar, and the next tap writes the next one's", async () => {
    await page(async () => new Response(FEED()));
    await screen.findByTestId("info-stocked");
    expect(screen.queryByTestId("info-stocked-answer")).toBeNull();
    for (const said of ["May 2024: 5,000 kokanee, very small", "Dec 2026: 845 rainbow trout, catchable size"]) {
      fireEvent.click(screen.getByRole("button", { name: said }));
      expect(screen.getByTestId("info-stocked-answer").textContent).toBe(said);
    }
  });
  it("(T2123) a long list opens at its newest 10 lines, then all, and shuts again; a short one has no Show all", async () => {
    const rows = Array.from({ length: 12 }, (_, i) => [`2025-${String(12 - i).padStart(2, "0")}-01`, "RB", "Catchable 1yo", 100 + i, 260, "2026-12-08"]);
    const long = JSON.parse(FEED()) as { lakes: Record<string, { rows: unknown[] }> };
    long.lakes[LAKE] = { rows };
    await page(async () => new Response(JSON.stringify(long)));
    await screen.findByTestId("info-stocked");
    const press = screen.getByTestId("info-stocked-all"), shown = () => [press.textContent, screen.queryAllByTestId("info-stocked-line").length, screen.queryByTestId("info-stocked-more")?.textContent ?? null];
    const seen = [shown()];
    fireEvent.click(press); seen.push(shown());
    fireEvent.click(screen.getByTestId("info-stocked-more")); seen.push(shown());
    fireEvent.click(press); seen.push(shown());
    expect(seen).toEqual([["Show dates and numbers", 0, null], ["Hide dates and numbers", 10, "Show all 12"],
                          ["Hide dates and numbers", 12, null], ["Show dates and numbers", 0, null]]);
  });

  it("a likely lake says whose name it most likely is", async () => {
    await page(async () => new Response(FEED({ called: "Allen Meadows" })));
    const note = "This is most likely the lake GoFishBC calls Allen Meadows. It is not confirmed.";
    expect((await screen.findByTestId("info-stocked-note")).textContent).toBe(note);
    fireEvent.click(screen.getByTestId("info-stocked-toggle"));
    expect(section()!.textContent).toBe(`Stocked fish${note}`);   // folded, it still says so
  });

  it("the pane is held for the first stocking file, so nothing moves in later, and no longer than a moment", async () => {
    let waits = 0;
    const hold = { wait: () => { waits += 1; return () => { waits -= 1; }; } };
    render(<PaneReadyContext.Provider value={hold}>
      <Page source={httpStocking("https://x.test", { read: () => null, write: () => {} }, (() => new Promise(() => {})) as unknown as typeof fetch)} />
    </PaneReadyContext.Provider>);
    await screen.findByTestId("info-runs");
    await act(async () => { await new Promise((r) => setTimeout(r, 400)); });
    expect(waits).toBe(1);
    await waitFor(() => expect(waits).toBe(0), { timeout: 3000 });
    expect([section(), reported]).toEqual([null, []]);
  });

  it("with no line the copy on the device is drawn", async () => {
    await page(NO_LINE, FEED());
    expect((await screen.findByTestId("info-stocked-last")).textContent).toBe("Last stocked: Dec 7, 2026");
  });
});

describe("(T200) the alert switch in Stocked fish", () => {
  function phone(answer: NotifyPermission, perm: NotifyPermission = "undetermined", text: string | null = null, off: readonly NotifyKind[] = []) {
    const settings = createNotifySettings({ read: () => text, write: (t) => { text = t; } });
    const c: NotifyControls = { settings, platform: { permission: async () => perm, kindsOff: async () => off, ask: async () => (perm = answer), openSettings: () => {}, schedule: async () => {}, onResume: () => () => {} } };
    render(<NotifyRoot controls={c}><Page source={httpStocking("https://x.test", { read: () => null, write: () => {} }, (async () => new Response(FEED())) as unknown as typeof fetch)} /></NotifyRoot>);
    return settings;
  }
  const flip = async () => { const s = await screen.findByTestId("stock-alert"); await act(async () => { fireEvent.click(s); }); };

  it("the web has no notifications, so no switch", async () => {
    await page(async () => new Response(FEED()));
    await screen.findByTestId("info-stocked");
    expect(screen.queryByTestId("stock-alert")).toBe(null);
  });

  it("on: the phone asks, the lake is kept with what the page shows as known, and it says where to find it; off again", async () => {
    const settings = phone("granted");
    const s = await screen.findByTestId("stock-alert");
    expect([s.textContent, s.getAttribute("aria-checked")]).toEqual(
      ["Alert me when this lake is stockedThe soonest is the next morning. Some records are posted days later.Off", "false"]);
    await flip();
    expect(settings.read()).toMatchObject({ on: true, stocking: [{ item: LAKE, name: "Test Lake", on: true, since: "2026-12-24", known: [["2026-12-07", "RB", "Catchable 1yo", 845]] }] });
    expect(screen.getByTestId("stock-alert").getAttribute("aria-checked")).toBe("true");
    expect((await screen.findByTestId("alert-me-saved")).textContent).toBe("Saved. Manage alerts in More → Notifications.");
    await flip();
    expect(settings.read().stocking.map((a) => a.on)).toEqual([false]);
    expect(screen.queryByTestId("alert-me-saved")).toBe(null);
  });

  it("an alert that is on, and a phone that blocks it since: said when the page opens, with no press", async () => {
    phone("denied", "denied", JSON.stringify({ v: 3, on: true, stocking: [{ item: LAKE, name: "Test Lake", on: true, since: "2026-12-01", known: [] }] }));
    expect(await screen.findByTestId("alert-me-denied")).toBeTruthy();
  });

  it("(T2041) only stocked lakes are turned off in the phone's settings: said here too; gauge alerts alone are not this switch's", async () => {
    const on = JSON.stringify({ v: 3, on: true, stocking: [{ item: LAKE, name: "Test Lake", on: true, since: "2026-12-01", known: [] }] });
    phone("granted", "granted", on, ["stocking"]);
    expect((await screen.findByTestId("notify-kind-off-stocking")).textContent)
      .toBe("Stocked lake alerts are turned off in the phone's settings, so none can be shown.Open the phone's settings");
    cleanup();
    phone("granted", "granted", on, ["gauges"]);
    await screen.findByTestId("stock-alert");
    expect(screen.queryByTestId(/^notify-kind-off-/)).toBe(null);
  });

  it("(T1995) said aloud once, after the phone's own question is answered; nothing on a page that only opens", async () => {
    vi.mocked(announce).mockClear();
    phone("denied", "denied", JSON.stringify({ v: 3, on: true, stocking: [{ item: LAKE, name: "Test Lake", on: true, since: "2026-12-01", known: [] }] }));
    await screen.findByTestId("alert-me-denied");
    expect(announce).not.toHaveBeenCalled();
    cleanup();
    phone("granted", "asks");      // Android: it reads as blocked until its question is answered
    await flip();
    await screen.findByTestId("alert-me-saved");
    expect(vi.mocked(announce).mock.calls).toEqual([["Saved. Manage alerts in More → Notifications."]]);
  });

  it("the phone refuses: said at the switch", async () => {
    phone("denied");
    await flip();
    expect((await screen.findByTestId("alert-me-denied")).textContent).toBe("Notifications are blocked for this app in the phone's settings, so none can be shown.");
  });
});
