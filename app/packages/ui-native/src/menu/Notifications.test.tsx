/**
 * (T234, T527) More → Notifications and a gauge's "Alert me", stock-style: opt-in, the permission asked only when
 * something is turned on, a refusal shown; a plain list (one line per alert, its own On/Off and Delete); "Add an alert":
 * gauge → condition → value → done; the percentile line for the day (presets + custom; disabled with the reason on a
 * gauge with no record); saved alerts that could not be kept said until dismissed; nothing drawn without the app's
 * notifications (the web).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { localStamp, now as clockNow, shortMoment, MENU_WORDS, NOTIFY_WORDS, setFailureSink, type Band, type DataInput, type GaugeAlertRule } from "@app/core";
import { createNotifySettings, createPushRegistrar, NOTIFY_DEFAULT, type NotifyKind, type NotifyState, type PushStatus, type WaterSource } from "@app/data";
import { LayoutWidthContext, notifyPermissionOf, NotifyRoot, permissionShown, pushWanted, useNotifications, type NotifyControls, type NotifyPermission } from "@app/ui";
import { LIGHT } from "../theme";
import { MoreScreen } from "./MoreScreen";
import { drawPhoneScreensOnWeb } from "../storeShots";
import { NotificationsPage } from "./NotificationsPage";
import { AlertMe, type AlertTarget } from "../AlertMe";
import { announce } from "../announce";
import { CoachScrollContext, type CoachScroller } from "../coachScroll";

vi.mock("../announce", () => ({ announce: vi.fn(), announceAppeared: vi.fn() }));

afterEach(() => { cleanup(); drawPhoneScreensOnWeb(false); });
const NOW = Date.now();
const DATA: DataInput = {
  sources: { synopsis: { title: "Synopsis", date: null }, basemap: { date: "2026-03-05" } },
  validUntil: null, tiles: "d768d6e135e62b99.c9f9604f12bf", tilesPaired: true,
  feedFetchedAt: new Date(NOW - 3.6e6).toISOString(), now: NOW, newRelease: null, forecastIssuedAt: new Date(NOW - 3.6e6).toISOString(),
};
const RULE: GaugeAlertRule = {
  id: "r1", station: "08MH001", stationName: "Vedder Crossing", quantity: "discharge", direction: "above",
  threshold: { kind: "value", value: 50 }, on: true, water: { item: "w1", name: "Chilliwack River" }, createdAt: NOW,
};

function controls(state: Partial<NotifyState> = {}, answer: NotifyPermission = "granted", now: NotifyPermission = "undetermined") {
  let text: string | null = JSON.stringify({ ...NOTIFY_DEFAULT, ...state });
  const settings = createNotifySettings({ read: () => text, write: (t) => { text = t; } });
  let perm = now;
  const resumes = new Set<() => void>();
  const platform = {
    permission: vi.fn(async () => perm),
    ask: vi.fn(async () => { perm = answer; return answer; }),
    openSettings: vi.fn(),
    schedule: vi.fn(async (_active: boolean) => {}),
    onResume: vi.fn((on: () => void) => { resumes.add(on); return () => { resumes.delete(on); }; }),
  };
  /** (T1116) the reader changed the permission in the phone's settings and came back to the app */
  const resume = (p?: NotifyPermission) => { if (p) perm = p; for (const f of [...resumes]) f(); };
  return { c: { settings, platform } satisfies NotifyControls, platform, settings, resume };
}

/** The reading on the card's 72 h chart, "now" on Nov 9. */
const AT = "2026-11-09T07:00:00-08:00";
const ENVELOPE: Band = [10, 20, 40, 60, 80];
/**
 * A fake source for the editor: the 72 h series (the reading now and today's band), the year series (the record, per
 * day) — `record: false` has none, as a gauge with no climatology — the gauge's quantities and the release's gauges.
 */
function fakeSource(o: { record?: boolean; off?: boolean; params?: readonly string[]; live?: readonly string[] | null; sends?: readonly ("discharge" | "level")[]; readAt?: string; tidal?: boolean; ice?: boolean } = {}) {
  const record = o.record ?? true, sends = o.sends ?? ["discharge", "level"];
  const series = vi.fn(async (_st: string, span: "72h" | "year", parameter = "discharge") => {
    if (span === "year") return record ? { fetchedAt: null, value: { parameter, yearBand: Array.from({ length: 366 }, () => ENVELOPE),
                                                                       at: [], values: [], band: [], now: null, step: "1d", from: "2026-01-01",
                                                                       forecast: null, forecasts: [], priorYears: [] } } : null;
    return { fetchedAt: NOW, value: { parameter, at: [o.readAt ?? AT], values: [42.5], band: [ENVELOPE], now: { index: 0, value: 42.5 },
                                      step: "1h", from: AT, forecast: null, forecasts: [], priorYears: [] } };
  });
  return {
    source: {
      gaugeSeries: series,
      // (T1694) `off`: its level is on another zero than its record (the feed leaves it out of `reports`)
      gaugeNow: vi.fn(async () => ({ fetchedAt: NOW, value: { discharge: sends.includes("discharge") ? 42.5 : null, level: sends.includes("level") ? 1.2 : null,
                                                            parameter: "discharge", percentile: 0.5, standing: null, at: AT,
                                                            reports: o.off ? ["discharge"] : sends, ...(o.tidal ? { tidal: true } : {}), ...(o.ice ? { ice: true } : {}) } })),
      realtimeGauges: vi.fn(async () => new Set(["08HA002", "08HA011", "08MH001"])),
      liveGauges: vi.fn(async () => (o.live === null ? null : new Set(o.live ?? ["08HA002", "08HA011", "08MH001"]))),
      gaugeParameters: vi.fn(async () => o.params ?? ["discharge", "level"]),
      gaugePoints: vi.fn(async () => [{ station: "08HA002", name: "COWICHAN RIVER AT LAKE COWICHAN", lon: 0, lat: 0, mag: 1 },
                                      { station: "08HA011", name: "COWICHAN RIVER NEAR DUNCAN", lon: 0, lat: 0, mag: 1 },
                                      { station: "08MH001", name: "CHILLIWACK RIVER AT VEDDER CROSSING", lon: 0, lat: 0, mag: 1 }]),
    } as unknown as WaterSource,
    series,
  };
}

function Page({ source = null }: { source?: WaterSource | null }) {
  const n = useNotifications();
  return n ? <NotificationsPage n={n} palette={LIGHT} source={source} /> : null;
}
const flush = () => act(async () => { for (let i = 0; i < 4; i++) await new Promise((r) => setTimeout(r, 0)); });
const line = () => screen.getByTestId("alert-form-line").textContent;

describe("(T2041) one kind turned off in the phone's settings (Android)", () => {
  const LAKE = { item: "w9", name: "Hatzic Lake", on: true, since: "2026-12-01", known: [], last: null, missing: false };
  const show = async (off: readonly NotifyKind[], o: { on?: boolean; now?: NotifyPermission } = {}) => {
    const h = controls({ on: o.on ?? true, rules: [RULE], updateReady: true, stocking: [LAKE] }, "granted", o.now ?? "granted");
    const kinds = { off };
    const c: NotifyControls = { ...h.c, platform: { ...h.platform, kindsOff: async () => kinds.off } };
    const r = render(<NotifyRoot controls={c}><Page /></NotifyRoot>);
    await flush();
    return { ...h, kinds, done: r.unmount };
  };
  const said = () => screen.queryAllByTestId(/^notify-kind-off-/).map((e) => e.textContent);
  it("gauge alerts: their part says so, with the button to the settings under it; back on, the line goes", async () => {
    const h = await show(["gauges"]);
    const part = within(screen.getByTestId("notify-alerts"));
    expect(part.getByText("Gauge alerts are turned off in the phone's settings, so none can be shown.")).toBeTruthy();
    expect(said().length).toBe(1);
    fireEvent.click(part.getByRole("button", { name: "Open the phone's settings" }));
    expect(h.platform.openSettings).toHaveBeenCalledTimes(1);
    h.kinds.off = [];
    h.resume();
    await flush();
    expect(said()).toEqual([]);
  });
  it("stocked lakes and new data: each its own line; nothing for a kind that has no switch on here", async () => {
    await show(["updates", "app", "stocking"]);
    expect(said()).toEqual(["Stocked lake alerts are turned off in the phone's settings, so none can be shown.Open the phone's settings",
                            "Notifications about new regulations data are turned off in the phone's settings, so none can be shown.Open the phone's settings"]);
  });
  it("an alert saved at a gauge: the line there, aloud too", async () => {
    vi.mocked(announce).mockClear();
    const h = controls({}, "granted", "granted");
    const c: NotifyControls = { ...h.c, platform: { ...h.platform, kindsOff: async () => ["gauges"] } };
    render(<NotifyRoot controls={c}><AlertMe palette={LIGHT} source={fakeSource().source}
      target={{ station: "08MH001", stationName: "Vedder Crossing", quantity: "discharge", quantities: ["discharge"], current: 42.5, water: null }} /></NotifyRoot>);
    fireEvent.click(screen.getByTestId("alert-me-open"));
    fireEvent.change(screen.getByTestId("alert-form-value"), { target: { value: "50" } });
    await act(async () => { fireEvent.click(screen.getByTestId("alert-form-save")); });
    await flush();
    const words = "Gauge alerts are turned off in the phone's settings, so none can be shown.";
    expect([said(), vi.mocked(announce).mock.calls]).toEqual([[`${words}Open the phone's settings`], [[words]]]);
  });
  it("says nothing while everything is off, or while the whole app is blocked (that line says it)", async () => {
    const a = await show(["gauges"], { on: false });
    expect(said()).toEqual([]);
    a.done();
    await show(["gauges"], { now: "denied" });
    expect(said()).toEqual([]);
  });
});

describe("More → Notifications (T234, T527)", () => {
  it("is listed on the More tab only where the app can notify, and never on the website's (T1306)", () => {
    const { c } = controls();
    const more = (ctl: NotifyControls | null) => (
      <LayoutWidthContext.Provider value={null}>
        <NotifyRoot controls={ctl}>
          <MoreScreen palette={LIGHT} data={DATA} onBack={() => {}} contact={null} theme="light" onTheme={() => {}} onPick={() => {}} />
        </NotifyRoot>
      </LayoutWidthContext.Provider>
    );
    const web = render(more(c));
    expect(screen.queryByTestId("menu-item-notifications")).toBeNull();
    web.unmount();
    drawPhoneScreensOnWeb(true);
    const { unmount } = render(more(c));
    expect(screen.getByTestId("menu-item-notifications").textContent).toContain(MENU_WORDS.items.notifications.label);
    unmount();
    render(more(null));
    expect(screen.queryByTestId("menu-item-notifications")).toBeNull();
  });

  it("everything is off on a fresh install; opening the page never asks the phone", async () => {
    const { c, platform } = controls();
    render(<NotifyRoot controls={c}><Page /></NotifyRoot>);
    await flush();
    expect(screen.getByRole("switch", { name: NOTIFY_WORDS.master.label }).getAttribute("aria-checked")).toBe("false");
    expect(screen.getByRole("switch", { name: NOTIFY_WORDS.updateReady.label }).getAttribute("aria-checked")).toBe("false");
    expect(screen.getByTestId("notify-no-alerts").textContent).toBe(NOTIFY_WORDS.alerts.none);
    fireEvent.click(screen.getByRole("button", { name: NOTIFY_WORDS.runs.title }));
    expect(screen.getByTestId("notify-no-runs").textContent).toBe(NOTIFY_WORDS.runs.none);
    expect(screen.getByTestId("notify-permission").textContent).toBe(NOTIFY_WORDS.permission.undetermined);
    expect(platform.ask).not.toHaveBeenCalled();
    expect(platform.schedule.mock.calls).toEqual([[false]]);
  });

  it("(T1764) a new Android 13+ phone (\"denied\", and it can ask) is told that the phone will ask, not that it blocks; blocked once something is on", async () => {
    // what expo-notifications answers there, a phone that refused for good, and an iPhone's two
    const says = (status: string, canAskAgain: boolean) => notifyPermissionOf({ status, canAskAgain });
    expect([says("denied", true), says("denied", false), says("undetermined", true), says("granted", true), notifyPermissionOf({ status: "denied" })])
      .toEqual(["asks", "denied", "undetermined", "granted", "denied"]);
    expect([permissionShown("asks", false), permissionShown("asks", true), permissionShown("denied", false), permissionShown(null, true)])
      .toEqual(["undetermined", "denied", "denied", null]);
    expect(pushWanted({ ...NOTIFY_DEFAULT, on: true, updateReady: true }, "asks")).toBe(false);
    const { c, platform } = controls({}, "asks", "asks");                 // and the reader refuses when asked
    render(<NotifyRoot controls={c}><Page /></NotifyRoot>);
    await flush();
    expect(screen.getByTestId("notify-permission").textContent).toBe("The phone will ask you to allow notifications when you turn one on.");
    expect(screen.queryByTestId("notify-open-settings")).toBeNull();      // MUTATION PIN: "blocked", and the settings button
    fireEvent.click(screen.getByRole("switch", { name: NOTIFY_WORDS.updateReady.label }));
    await flush();
    expect(platform.ask).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("notify-permission").textContent).toBe(NOTIFY_WORDS.permission.denied);
    expect(screen.getByTestId("notify-open-settings")).toBeTruthy();
  });

  it("turning 'new data' on asks the permission once, turns notifications on and schedules the check", async () => {
    const { c, platform, settings } = controls();
    render(<NotifyRoot controls={c}><Page /></NotifyRoot>);
    await flush();
    await act(async () => { fireEvent.click(screen.getByRole("switch", { name: NOTIFY_WORDS.updateReady.label })); });
    await flush();
    expect(platform.ask).toHaveBeenCalledTimes(1);
    expect(settings.read()).toMatchObject({ on: true, updateReady: true });
    expect(platform.schedule.mock.calls.at(-1)).toEqual([true]);
    expect(screen.getByTestId("notify-permission").textContent).toBe(NOTIFY_WORDS.permission.granted);
  });

  it("a refused permission is shown, with the way to the phone's settings", async () => {
    const { c, platform } = controls({}, "denied");
    render(<NotifyRoot controls={c}><Page /></NotifyRoot>);
    await flush();
    await act(async () => { fireEvent.click(screen.getByRole("switch", { name: NOTIFY_WORDS.master.label })); });
    await flush();
    expect(screen.getByTestId("notify-permission").textContent).toBe(NOTIFY_WORDS.permission.denied);
    fireEvent.click(screen.getByTestId("notify-open-settings"));
    expect(platform.openSettings).toHaveBeenCalledTimes(1);
  });

  it("a plain list: each alert with what was asked for, its gauge and when it last fired (T1968), its own On/Off and Delete; the runs in a closed fold", async () => {
    const pct: GaugeAlertRule = { ...RULE, id: "r2", stationName: "Lake Cowichan", water: { item: "w2", name: "Cowichan River" },
                                  threshold: { kind: "percentile", pct: 75, byDay: Array(366).fill(60) } };
    const { c, settings } = controls({ on: true, rules: [RULE, pct],
                                       ruleState: { r1: { past: true, firedAt: Date.parse("2026-11-05T14:05:00-07:00") } },
                                       runs: [{ at: NOW - 60_000, ms: 900, result: "nothing to tell" },
                                              { at: NOW, ms: 1200, result: "1 alert" }] }, "granted", "granted");
    render(<NotifyRoot controls={c}><Page /></NotifyRoot>);
    await flush();
    const r1 = "Vedder Crossing · Flow crosses above 50 m³/s · last fired 2026-11-05 at 14:05 PT";
    const r2 = "Lake Cowichan · Flow crosses above the level that 8 of 10 days are under at this time of year · not fired yet";
    const row = (id: string) => screen.getByTestId(`notify-alert-${id}`).textContent;
    expect([row("r1"), row("r2")]).toEqual(["Flow goes above 50 m³/sVedder CrossingOnLast fired 2026-11-05 at 14:05 PTDelete",
      "Flow goes above “High” for the dayLake CowichanOnNot fired yetDelete"]);
    // the alert's own switch never moves the master switch; off says so in its line
    await act(async () => { fireEvent.click(screen.getByRole("switch", { name: NOTIFY_WORDS.alerts.switchAloud(r1) })); });
    expect([settings.read().on, settings.read().rules[0]!.on]).toEqual([true, false]);
    expect(row("r1")).toBe("Flow goes above 50 m³/sVedder CrossingOffOffDelete");
    // the runs: closed until opened, then newest first
    expect(screen.queryAllByTestId("notify-run")).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: NOTIFY_WORDS.runs.title }));
    expect(screen.getAllByTestId("notify-run").map((e) => e.textContent?.split(" · ").at(-1))).toEqual(["1 alert", "nothing to tell"]);
    fireEvent.click(screen.getByRole("button", { name: NOTIFY_WORDS.alerts.removeAloud(r2) }));
    expect(settings.read().rules.map((r) => r.id)).toEqual(["r1"]);
  });

  it("'New app version' is offered only where the build has a version file; on asks the permission", async () => {
    const { c, platform, settings } = controls();
    const { unmount } = render(<NotifyRoot controls={c}><Page /></NotifyRoot>);
    await flush();
    expect(screen.queryByRole("switch", { name: NOTIFY_WORDS.appVersion.label })).toBeNull();
    unmount();
    render(<NotifyRoot controls={{ ...c, appVersion: true }}><Page /></NotifyRoot>);
    await flush();
    await act(async () => { fireEvent.click(screen.getByRole("switch", { name: NOTIFY_WORDS.appVersion.label })); });
    await flush();
    expect(settings.read()).toMatchObject({ on: true, appVersion: true });
    expect(platform.ask).toHaveBeenCalledTimes(1);
  });

  it("'Add an alert': gauge → condition → value → done", async () => {
    const { c, settings, platform } = controls();
    const { source } = fakeSource({ params: ["discharge"], sends: ["discharge"] });
    render(<NotifyRoot controls={c}><Page source={source} /></NotifyRoot>);
    await flush();
    fireEvent.click(screen.getByTestId("notify-add-open"));
    fireEvent.change(screen.getByTestId("notify-add-search"), { target: { value: "zzz" } });
    await flush();
    expect(screen.getByTestId("notify-add-none").textContent).toBe(NOTIFY_WORDS.add.none);
    fireEvent.change(screen.getByTestId("notify-add-search"), { target: { value: "cowichan lake" } });
    await flush();
    // 1. the gauge
    fireEvent.click(screen.getByRole("button", { name: "COWICHAN RIVER AT LAKE COWICHAN (08HA002)" }));
    await flush();
    expect(screen.getByText("Alert on COWICHAN RIVER AT LAKE COWICHAN")).toBeTruthy();
    expect(screen.queryByTestId("alert-form-q-level")).toBeNull();          // only the quantities the gauge has
    // 2. the condition, 3. the value
    fireEvent.click(screen.getByTestId("alert-form-below"));
    fireEvent.change(screen.getByTestId("alert-form-value"), { target: { value: "12" } });
    expect(line()).toBe("You get a notification when it goes below. If it goes below again in the next 12 hours, you do not get one.");
    await act(async () => { fireEvent.click(screen.getByTestId("alert-form-save")); });
    await flush();
    expect(settings.read().rules).toMatchObject([{ station: "08HA002", stationName: "COWICHAN RIVER AT LAKE COWICHAN",
      quantity: "discharge", direction: "below", threshold: { kind: "value", value: 12 }, on: true, water: null }]);
    expect(settings.read().on).toBe(true);
    expect(platform.ask).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("alert-me-saved").textContent).toBe(NOTIFY_WORDS.alertMe.saved);
    expect(screen.getByTestId("notify-alert-" + settings.read().rules[0]!.id).textContent)
      .toBe("Flow goes below 12 m³/sCOWICHAN RIVER AT LAKE COWICHANOnNot fired yetDelete");
  });

  it("a gauge with no flow or level record says so and offers no editor", async () => {
    const { c } = controls();
    const { source } = fakeSource({ params: [], sends: [] });
    render(<NotifyRoot controls={c}><Page source={source} /></NotifyRoot>);
    await flush();
    fireEvent.click(screen.getByTestId("notify-add-open"));
    fireEvent.change(screen.getByTestId("notify-add-search"), { target: { value: "08MH" } });
    await flush();
    fireEvent.click(screen.getByRole("button", { name: "CHILLIWACK RIVER AT VEDDER CROSSING (08MH001)" }));
    await flush();
    expect(screen.getByTestId("notify-add-no-quantity").textContent).toBe(NOTIFY_WORDS.add.noQuantity);
    expect(screen.queryByTestId("alert-form")).toBeNull();
  });

  const pick = async (source: WaterSource, q: string) => {
    render(<NotifyRoot controls={controls().c}><Page source={source} /></NotifyRoot>);
    await flush();
    fireEvent.click(screen.getByTestId("notify-add-open"));
    fireEvent.change(screen.getByTestId("notify-add-search"), { target: { value: q } });
    await flush();
  };
  const hits = () => screen.queryAllByTestId(/^notify-add-hit-/).map((h) => h.textContent);

  it("(T1769) a gauge that closed is not listed: an alert on it could never ring", async () => {
    await pick(fakeSource({ live: ["08HA011"] }).source, "cowichan");
    expect(hits()).toEqual(["COWICHAN RIVER NEAR DUNCAN08HA011"]);
  });

  it("(T1769) which gauges report now is not known: said, with Try again, and never the whole list", async () => {
    const { source } = fakeSource({ live: null });
    await pick(source, "cowichan");
    expect([screen.getByTestId("notify-add-failed").textContent, hits()]).toEqual(["The app could not load the gauges", []]);
    (source.liveGauges as ReturnType<typeof vi.fn>).mockResolvedValueOnce(new Set(["08HA002"]));
    fireEvent.click(screen.getByTestId("notify-add-retry"));
    await flush();
    expect(hits()).toEqual(["COWICHAN RIVER AT LAKE COWICHAN08HA002"]);
  });

  it.each([
    ["a record of both, sends its flow alone", { sends: ["discharge"] }, "Flow", null],
    ["a record of both, sends its level alone", { sends: ["level"] }, "Level", null],
    ["sends both", {}, "both", ["Flow", "Level"]],
    ["its level on another zero than its record is still sent", { off: true }, "both", ["Flow", "Level"]],
  ] as const)("(T1769) %s: only what the gauge sends is offered", async (_what, o, unit, chips) => {
    await pick(fakeSource(o).source, "08MH");
    fireEvent.click(screen.getByTestId("notify-add-hit-08MH001"));
    await flush();
    const shown = ["discharge", "level"].map((q) => screen.queryByTestId(`alert-form-q-${q}`)?.textContent).filter(Boolean);
    expect(shown).toEqual(chips ?? []);
    if (!chips) expect(screen.getByLabelText(unit === "Flow" ? "Value in m³/s" : "Value in m")).toBeTruthy();
  });

  it.each([["a past record", ["discharge", "level"]], ["none", []]] as const)(
    "(T1769) a gauge (its record: %s) whose reading is not in hand: the plain sentence and Try again, never a guess", async (_what, params) => {
    const { source } = fakeSource({ params });
    (source.gaugeNow as ReturnType<typeof vi.fn>).mockResolvedValue(null);
    await pick(source, "08MH");
    fireEvent.click(screen.getByTestId("notify-add-hit-08MH001"));
    await flush();
    expect([screen.getByTestId("notify-add-failed").textContent, screen.queryByTestId("alert-form")]).toEqual(["The app could not load this gauge", null]);
  });

  it("(T1760) an alert that its gauge can no longer ring says so under its line", async () => {
    const p50 = { kind: "percentile" as const, pct: 50, byDay: Array.from({ length: 366 }, () => 2) };
    const { c } = controls({ on: true, rules: [{ ...RULE, quantity: "level", threshold: p50 }, { ...RULE, id: "r2" }],
                             ruleState: { r1: { past: null, skipped: "off-record", skippedSince: NOW } } }, "granted", "granted");
    render(<NotifyRoot controls={c}><Page /></NotifyRoot>);
    await flush();
    expect(screen.getByText("This alert cannot ring. This gauge has no past data on its level.")
      .getAttribute("data-testid")).toBe("notify-alert-status-r1");
  });

  it("(T1769) an alert saved on a gauge that closed says so under its line; a quiet gauge, or a list not in hand, says what it said", async () => {
    const quiet = { past: null, skipped: "missing" as const, skippedSince: Date.parse("2026-11-05T14:05:00-07:00") };
    const drawn = async (listed: readonly string[] | null) => {
      const { c } = controls({ on: true, rules: [RULE], ruleState: { r1: quiet } }, "granted", "granted");
      const { source } = fakeSource();
      (source.realtimeGauges as ReturnType<typeof vi.fn>).mockResolvedValue(listed && new Set(listed));
      render(<NotifyRoot controls={c}><Page source={source} /></NotifyRoot>);
      await flush();
      const text = screen.getByTestId("notify-alert-r1").textContent!;
      cleanup();
      return [text.includes("Gauge not reporting since 2026-11-05 at 14:05 PT"), text.includes("This alert cannot ring. This gauge does not report any more.")];
    };
    expect([await drawn(["08HA011"]), await drawn([RULE.station]), await drawn(null)]).toEqual([[false, true], [true, false], [true, false]]);
  });

  const on = (id: string) => screen.getByTestId(id).getAttribute("aria-checked") === "true";
  const press = async (id: string) => { await act(async () => { fireEvent.click(screen.getByTestId(id)); }); await flush(); };
  const ALL = { on: true, updateReady: true, rules: [RULE, { ...RULE, id: "r2" }, { ...RULE, id: "r3", on: false }] };

  it("(T1761) the top switch asks before it turns everything off; Cancel leaves every switch as it was", async () => {
    const { c, settings, platform } = controls(ALL, "granted", "granted");
    render(<NotifyRoot controls={c}><Page /></NotifyRoot>);
    await flush();
    await press("notify-master");
    expect(screen.getByText("Turn off all notifications?")).toBeTruthy();
    expect(screen.getByTestId("notify-ask-off").textContent).toBe("This turns off every gauge alert and every other notification. "
      + "Your alerts stay in the list. You can turn each one on again.CancelTurn off all");
    await press("notify-ask-no");
    expect(settings.read()).toMatchObject(ALL);
    await press("notify-master");
    await press("notify-ask-yes");
    expect(["notify-master", "notify-alert-on-r1", "notify-alert-on-r2", "notify-alert-on-r3", "notify-update-ready"].map(on))
      .toEqual([false, false, false, false, false]);
    expect(settings.read()).toMatchObject({ on: false, updateReady: false, rules: [{ id: "r1", on: false }, { id: "r2", on: false }, { id: "r3", on: false }] });
    // turned on again: nothing comes back by itself
    await press("notify-master");
    expect(["notify-master", "notify-alert-on-r1", "notify-update-ready"].map(on)).toEqual([true, false, false]);
    expect(platform.ask).not.toHaveBeenCalled();
  });

  it("(T1761) one alert turned on while all are off: asked first, then notifications and only that alert are on", async () => {
    const off = { on: false, rules: ALL.rules.map((r) => ({ ...r, on: false })) };
    const { c, settings } = controls(off, "granted", "granted");
    render(<NotifyRoot controls={c}><Page /></NotifyRoot>);
    await flush();
    await press("notify-alert-on-r2");
    expect(screen.getByText("Turn notifications on?")).toBeTruthy();
    expect(screen.getByTestId("notify-ask-on").textContent)
      .toBe("All notifications are off. This turns on notifications, but only the one that you picked.CancelTurn on");
    await press("notify-ask-no");
    expect(settings.read()).toMatchObject(off);
    await press("notify-alert-on-r2");
    await press("notify-ask-yes");
    expect(["notify-master", "notify-alert-on-r1", "notify-alert-on-r2", "notify-alert-on-r3"].map(on)).toEqual([true, false, true, false]);
    // with notifications on, the next one is turned on at once
    await press("notify-alert-on-r1");
    expect([screen.queryByTestId("notify-ask-on"), on("notify-alert-on-r1")]).toEqual([null, true]);
  });

  it("(T1761) each notice turned on while all are off is asked first too; a press on a question already answered does nothing", async () => {
    const { c, settings } = controls({}, "granted", "granted");
    render(<NotifyRoot controls={{ ...c, appVersion: true }}><Page /></NotifyRoot>);
    await flush();
    const now = () => { const s = settings.read(); return [s.on, s.updateReady, s.appVersion]; };
    for (const [id, want] of [["notify-update-ready", [true, true, false]], ["notify-app-version", [true, false, true]]] as const) {
      await press(id);
      expect([screen.queryByTestId("notify-ask-on") !== null, now()]).toEqual([true, [false, false, false]]);
      const yes = screen.getByTestId("notify-ask-yes");
      await act(async () => { fireEvent.click(screen.getByTestId("notify-ask-no")); fireEvent.click(yes); });
      await flush();
      expect(now()).toEqual([false, false, false]);
      await press(id);
      await press("notify-ask-yes");
      expect(now()).toEqual(want);
      await press("notify-master");
      await press("notify-ask-yes");
    }
  });

  it.each(["undetermined", "denied", "asks"] as const)("(T1761) a phone that says %s shows its own dialog, never two questions in a row", async (now) => {
    const { c, settings, platform } = controls({ on: false, rules: [{ ...RULE, on: false }] }, "granted", now);
    render(<NotifyRoot controls={c}><Page /></NotifyRoot>);
    await flush();
    await press("notify-alert-on-r1");
    expect([screen.queryByTestId("notify-ask-on"), platform.ask.mock.calls.length, settings.read().on, settings.read().rules[0]!.on])
      .toEqual([null, 1, true, true]);
  });

  it("(T1761) a file from before, with alerts on under a top switch that is off, shows them off", async () => {
    const { c } = controls({ ...ALL, on: false }, "granted", "granted");
    render(<NotifyRoot controls={c}><Page /></NotifyRoot>);
    await flush();
    expect(["notify-master", "notify-alert-on-r1", "notify-alert-on-r2", "notify-update-ready"].map(on)).toEqual([false, false, false, false]);
  });

  it("(T1698) a gauge that cannot be read: a plain sentence, Try again and Cancel, never the error's own words; Cancel while it loads", async () => {
    const { c } = controls();
    const { source } = fakeSource();
    let answer: (v: readonly string[]) => void = () => {};
    const read = vi.fn<() => Promise<readonly string[]>>().mockRejectedValueOnce(new Error("no such table: series_index"))
      .mockImplementationOnce(() => new Promise((ok) => { answer = ok; }));
    (source as unknown as { gaugeParameters: typeof read }).gaugeParameters = read;
    setFailureSink(() => {});
    render(<NotifyRoot controls={c}><Page source={source} /></NotifyRoot>);
    await flush();
    fireEvent.click(screen.getByTestId("notify-add-open"));
    fireEvent.change(screen.getByTestId("notify-add-search"), { target: { value: "08MH" } });
    await flush();
    fireEvent.click(screen.getByRole("button", { name: "CHILLIWACK RIVER AT VEDDER CROSSING (08MH001)" }));
    await flush();
    expect([screen.getByTestId("notify-add-failed").textContent, screen.getByTestId("notify-add-retry").textContent,
            screen.getByTestId("notify-add-cancel").textContent]).toEqual(["The app could not load this gauge", "Try again", "Cancel"]);
    fireEvent.click(screen.getByTestId("notify-add-retry"));
    await flush();
    expect([screen.queryByTestId("notify-add-failed"), screen.getByTestId("notify-add-cancel").textContent]).toEqual([null, "Cancel"]);
    await act(async () => { answer(["discharge"]); });
    await flush();
    expect(screen.getByTestId("alert-form")).toBeTruthy();
    setFailureSink(null);
  });

  it("(T1698) the list of gauges that cannot be read: the same plain sentence, and Try again reads it", async () => {
    const { c } = controls();
    const { source } = fakeSource();
    (source.gaugePoints as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error("no such table: gauges"));
    setFailureSink(() => {});
    render(<NotifyRoot controls={c}><Page source={source} /></NotifyRoot>);
    await flush();
    fireEvent.click(screen.getByTestId("notify-add-open"));
    fireEvent.change(screen.getByTestId("notify-add-search"), { target: { value: "08MH" } });
    await flush();
    expect(screen.getByTestId("notify-add-failed").textContent).toBe("The app could not load the gauges");
    fireEvent.click(screen.getByTestId("notify-add-retry"));
    await flush();
    expect([screen.queryByTestId("notify-add-failed"), !!screen.getByTestId("notify-add-hit-08MH001")]).toEqual([null, true]);
    setFailureSink(null);
  });

  it("saved alerts that could not be kept are said, with their words, until dismissed", async () => {
    const text = JSON.stringify({ v: 2, on: true, rules: [
      { id: "a", station: "08MH001", stationName: "Vedder Crossing", quantity: "discharge", kind: "above", value: 50, gapH: null,
        on: true, water: { item: "w1", name: "Chilliwack River" }, createdAt: 1 },
      { id: "p", station: "08MH001", stationName: "Vedder Crossing", quantity: "discharge", kind: "rise", value: 50, gapH: 3,
        on: true, water: { item: "w1", name: "Chilliwack River" }, createdAt: 2 }], ruleState: {} });
    let stored = text;
    const settings = createNotifySettings({ read: () => stored, write: (t) => { stored = t; } });
    const c: NotifyControls = { settings, platform: { permission: async () => "granted", ask: async () => "granted",
                                                      openSettings: () => {}, schedule: async () => {}, onResume: () => () => {} } };
    render(<NotifyRoot controls={c}><Page /></NotifyRoot>);
    await flush();
    expect(screen.getByTestId("notify-alert-a").textContent).toBe("Flow goes above 50 m³/sVedder CrossingOnNot fired yetDelete");
    expect(screen.getAllByTestId("notify-refused-item").map((e) => e.textContent))
      .toEqual(["Vedder Crossing · Flow rises 50 % or more within 24 hours: alerts for a change within a day are no longer available"]);
    fireEvent.click(screen.getByTestId("notify-refused-ok"));
    expect(screen.queryByTestId("notify-refused")).toBeNull();
    expect(settings.read()).toMatchObject({ v: 3, refused: [], rules: [{ id: "a" }] });
  });
});

describe("Alert me on a gauge's card, and the editor (T527)", () => {
  // half an hour after the chart's reading (T1963: hours later it is no longer "now"); the timers stay real
  beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(Date.parse(AT) + 30 * 60_000); });
  afterEach(() => { vi.useRealTimers(); });
  const target: AlertTarget = { station: "08MH001", stationName: "Vedder Crossing", quantity: "discharge", current: 42.5,
                                quantities: ["discharge", "level"], water: { item: "w1", name: "Chilliwack River" } };

  it("is not drawn without the app's notifications (the web)", () => {
    const { source } = fakeSource();
    render(<NotifyRoot controls={null}><AlertMe palette={LIGHT} target={target} source={source} /></NotifyRoot>);
    expect(screen.queryByTestId("alert-me")).toBeNull();
  });

  it("prefills the card's figure, not the raw reading (3.199 m is the card's 3.20)", async () => {
    const { c } = controls();
    const { source } = fakeSource();
    render(<NotifyRoot controls={c}><AlertMe palette={LIGHT} target={{ ...target, quantity: "level", current: 3.199 }} source={source} /></NotifyRoot>);
    fireEvent.click(screen.getByTestId("alert-me-open"));
    await flush();
    expect((screen.getByTestId("alert-form-value") as HTMLInputElement).value).toBe("3.20");
  });

  it("(T620 G11) opened with no card figure (More → Add an alert): the box fills from the series, one 'now' in both lines", async () => {
    const { c } = controls();
    const { source } = fakeSource();
    render(<NotifyRoot controls={c}><AlertMe palette={LIGHT} target={{ ...target, current: null }} source={source} /></NotifyRoot>);
    fireEvent.click(screen.getByTestId("alert-me-open"));
    await flush();
    expect((screen.getByTestId("alert-form-value") as HTMLInputElement).value).toBe("42.5");
    expect(screen.getByTestId("alert-form-context").textContent).toContain("Now 42.5 m³/s");
    fireEvent.change(screen.getByTestId("alert-form-value"), { target: { value: "40" } });
    expect(line()).toBe("The flow is already above this. You get a notification after it goes below and then above again.");
  });

  it("(T1963) a silent gauge, or no signal: the old reading fills the box, and the form says when it was, never 'Now'", async () => {
    const { c } = controls();
    const day = new Date(clockNow() - 36 * 3_600_000);
    const { source } = fakeSource({ readAt: day.toISOString() });
    render(<NotifyRoot controls={c}><AlertMe palette={LIGHT} target={{ ...target, current: null }} source={source} /></NotifyRoot>);
    fireEvent.click(screen.getByTestId("alert-me-open"));
    await flush();
    expect((screen.getByTestId("alert-form-value") as HTMLInputElement).value).toBe("42.5");
    expect(screen.getByTestId("alert-form-context").textContent).toBe(`Last reading 42.5 m³/s, ${shortMoment(day.getTime(), clockNow()).replace(",", "")}`);
    fireEvent.change(screen.getByTestId("alert-form-value"), { target: { value: "40" } });
    expect(line()).toBe("You get a notification when it goes above. If it goes above again in the next 12 hours, you get one only if the water rose a lot.");
  });

  it("opens on this gauge, prefilled with the reading now; the summary says what will happen", async () => {
    const { c, platform } = controls();
    const { source } = fakeSource();
    render(<NotifyRoot controls={c}><AlertMe palette={LIGHT} target={target} source={source} /></NotifyRoot>);
    fireEvent.click(screen.getByTestId("alert-me-open"));
    await flush();
    expect(screen.getByText("Alert on Vedder Crossing")).toBeTruthy();
    expect((screen.getByTestId("alert-form-value") as HTMLInputElement).value).toBe("42.5");
    expect(screen.getByRole("radio", { name: "Flow" }).getAttribute("aria-checked")).toBe("true");
    expect(screen.getByRole("radio", { name: "Above" }).getAttribute("aria-checked")).toBe("true");
    expect(screen.getByTestId("alert-form-context").textContent).toBe("Now 42.5 m³/s · normal today 20–60 m³/s");
    fireEvent.change(screen.getByTestId("alert-form-value"), { target: { value: "40" } });
    expect(line()).toBe("The flow is already above this. You get a notification after it goes below and then above again.");
    expect(platform.ask).not.toHaveBeenCalled();
  });

  it("(T1968) − and + move the number by whole steps, from what is typed; with no number there is nothing to move", async () => {
    const { c, settings } = controls();
    const { source } = fakeSource();
    render(<NotifyRoot controls={c}><AlertMe palette={LIGHT} target={target} source={source} /></NotifyRoot>);
    fireEvent.click(screen.getByTestId("alert-me-open"));
    await flush();
    const box = () => (screen.getByTestId("alert-form-value") as HTMLInputElement).value;
    const [less, more] = [screen.getByRole("button", { name: "A little lower" }), screen.getByRole("button", { name: "A little higher" })];
    fireEvent.click(more);
    const up = box();
    fireEvent.click(more);
    const twice = box();
    fireEvent.change(screen.getByTestId("alert-form-value"), { target: { value: "45" } });
    fireEvent.click(less);
    expect([up, twice, box()]).toEqual(["44", "46", "44"]);
    fireEvent.change(screen.getByTestId("alert-form-value"), { target: { value: "" } });
    expect([less, more].map((b) => b.getAttribute("aria-disabled"))).toEqual(["true", "true"]);
    fireEvent.click(more);
    expect(box()).toBe("");
    fireEvent.change(screen.getByTestId("alert-form-value"), { target: { value: "46" } });
    await act(async () => { fireEvent.click(screen.getByTestId("alert-form-save")); });
    await flush();
    expect(settings.read().rules[0]!.threshold).toEqual({ kind: "value", value: 46 });
  });

  it("(T1998) the phone says the new number aloud after − or +, and nothing when it is typed", async () => {
    vi.mocked(announce).mockClear();
    render(<NotifyRoot controls={controls().c}><AlertMe palette={LIGHT} target={target} source={fakeSource().source} /></NotifyRoot>);
    fireEvent.click(screen.getByTestId("alert-me-open"));
    await flush();
    fireEvent.change(screen.getByTestId("alert-form-value"), { target: { value: "45" } });
    fireEvent.click(screen.getByTestId("alert-form-more"));
    fireEvent.click(screen.getByTestId("alert-form-less"));
    expect(vi.mocked(announce).mock.calls).toEqual([["46 m³/s"], ["44 m³/s"]]);
  });

  it("(T1998) where the tide moves the level the last line never says 'already above': the alert goes by the average", async () => {
    const level = async (tidal: boolean) => {
      const r = render(<NotifyRoot controls={controls().c}>
        <AlertMe palette={LIGHT} target={{ ...target, quantity: "level", current: null }} source={fakeSource({ tidal }).source} /></NotifyRoot>);
      fireEvent.click(screen.getByTestId("alert-me-open"));
      await flush();
      fireEvent.change(screen.getByTestId("alert-form-value"), { target: { value: "1" } });
      const [said, why] = [line(), screen.queryByTestId("alert-form-tidal") !== null];
      r.unmount();
      return [said, why];
    };
    expect(await level(false)).toEqual(["The level is already above this. You get a notification after it goes below and then above again.", false]);
    expect(await level(true)).toEqual(["You get a notification when it goes above. If it goes above again in the next 12 hours, you get one only if the water rose a lot.", true]);
  });

  it("(T1999) in ice the form says that an alert on a level for the day waits, and so does its row at once; not for a number", async () => {
    const { c, settings } = controls();
    render(<NotifyRoot controls={c}><AlertMe palette={LIGHT} target={target} source={fakeSource({ ice: true }).source} /></NotifyRoot>);
    fireEvent.click(screen.getByTestId("alert-me-open"));
    await flush();
    expect(screen.queryByTestId("alert-form-ice")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Or pick high or low for the day" }));
    fireEvent.click(screen.getByTestId("alert-form-p50"));
    expect(screen.getByTestId("alert-form-ice").textContent).toBe("Ice can make this gauge read too high. The alert waits until the ice is gone.");
    expect(line()).toBe("The number changes with the date. For Nov 9 it is 40 m³/s. You get a notification when it goes above. "
      + "If it goes above again in the next 12 hours, you get one only if the water rose a lot.");
    await act(async () => { fireEvent.click(screen.getByTestId("alert-form-save")); });
    await flush();
    const s = settings.read();
    expect(s.ruleState[s.rules[0]!.id]).toMatchObject({ past: null, skipped: "ice" });
  });

  it("(T1968) a level for the day: five plain names with today's number, saved with its line for every day; the link goes back to a number", async () => {
    const { c, settings } = controls();
    const { source } = fakeSource();
    render(<NotifyRoot controls={c}><AlertMe palette={LIGHT} target={target} source={source} /></NotifyRoot>);
    fireEvent.click(screen.getByTestId("alert-me-open"));
    await flush();
    fireEvent.click(screen.getByRole("button", { name: "Or pick high or low for the day" }));
    expect([10, 25, 50, 75, 90].map((p) => screen.getByTestId(`alert-form-p${p}`).textContent))
      .toEqual(["Very low · 10", "Low · 20", "Middle · 40", "High · 60", "Very high · 80"]);
    expect([screen.getByRole("radio", { name: "High, 60 m³/s" }).getAttribute("aria-checked"), screen.queryByTestId("alert-form-value")]).toEqual(["true", null]);
    expect(line()).toBe("The number changes with the date. For Nov 9 it is 60 m³/s. You get a notification when it goes above. If it goes above again in the next 12 hours, you get one only if the water rose a lot.");
    fireEvent.click(screen.getByTestId("alert-form-p50"));
    expect(line()).toBe("The number changes with the date. For Nov 9 it is 40 m³/s. The flow is already above this. You get a notification after "
      + "it goes below and then above again.");
    fireEvent.click(screen.getByRole("button", { name: "Or type a number" }));
    expect((screen.getByTestId("alert-form-value") as HTMLInputElement).value).toBe("42.5");
    fireEvent.click(screen.getByTestId("alert-form-line-percentile"));
    fireEvent.click(screen.getByTestId("alert-form-p25"));
    fireEvent.click(screen.getByTestId("alert-form-below"));
    await act(async () => { fireEvent.click(screen.getByTestId("alert-form-save")); });
    await flush();
    const r = settings.read().rules[0]!;
    expect([r.direction, r.threshold.kind === "percentile" && [r.threshold.pct, r.threshold.byDay.length, r.threshold.byDay[0], r.threshold.byDay[312]]])
      .toEqual(["below", [25, 366, 20, 20]]);
  });

  it("a gauge with no record: no level for the day is offered, and the form says why, never a silent fallback", async () => {
    const { c } = controls();
    const { source } = fakeSource({ record: false });
    render(<NotifyRoot controls={c}><AlertMe palette={LIGHT} target={target} source={source} /></NotifyRoot>);
    fireEvent.click(screen.getByTestId("alert-me-open"));
    await flush();
    expect([screen.queryByTestId("alert-form-line-percentile"), screen.getByTestId("alert-form-no-percentile").textContent])
      .toEqual([null, "You cannot set a level-for-the-day alert here. This gauge has no past data on its flow."]);
  });

  it("(T1968) a level for the day, then another quantity with no record: nothing can be saved, the reason is said, and the way back to a number stays", async () => {
    const { c, settings } = controls();
    const { source } = fakeSource({ off: true });
    render(<NotifyRoot controls={c}><AlertMe palette={LIGHT} target={{ ...target, quantities: ["discharge", "level"] }} source={source} /></NotifyRoot>);
    fireEvent.click(screen.getByTestId("alert-me-open"));
    await flush();
    fireEvent.click(screen.getByTestId("alert-form-line-percentile"));
    fireEvent.click(screen.getByTestId("alert-form-q-level"));
    await flush();
    await act(async () => { fireEvent.click(screen.getByTestId("alert-form-save")); });
    expect([line(), screen.queryByTestId("alert-form-p75"), settings.read().rules])
      .toEqual(["You cannot set a level-for-the-day alert here. This gauge has no past data on its level.", null, []]);
    fireEvent.click(screen.getByTestId("alert-form-line-value"));
    expect((screen.getByTestId("alert-form-value") as HTMLInputElement).value).toBe("42.50");
  });

  it("(T1694) a level on another zero than the gauge's record: no level for the day and no normal range; its flow has both", async () => {
    const { c } = controls();
    const { source } = fakeSource({ off: true });
    render(<NotifyRoot controls={c}><AlertMe palette={LIGHT} target={{ ...target, quantities: ["discharge", "level"] }} source={source} /></NotifyRoot>);
    fireEvent.click(screen.getByTestId("alert-me-open"));
    await flush();
    const offered = () => screen.queryByTestId("alert-form-line-percentile") !== null;
    expect(offered()).toBe(true);
    fireEvent.click(screen.getByTestId("alert-form-q-level"));
    await flush();
    expect([offered(), screen.getByTestId("alert-form-no-percentile").textContent, screen.getByTestId("alert-form-context").textContent]).toEqual([false,
      "You cannot set a level-for-the-day alert here. This gauge has no past data on its level.", "Now 42.50 m · no range of past years for today"]);
  });

  it("saves a value alert in the new shape, turns notifications on and asks the permission then", async () => {
    const { c, platform, settings } = controls();
    const { source } = fakeSource();
    render(<NotifyRoot controls={c}><AlertMe palette={LIGHT} target={target} source={source} /></NotifyRoot>);
    fireEvent.click(screen.getByTestId("alert-me-open"));
    fireEvent.click(screen.getByTestId("alert-form-q-level"));
    fireEvent.click(screen.getByTestId("alert-form-below"));
    fireEvent.change(screen.getByTestId("alert-form-value"), { target: { value: "1,25" } });
    await act(async () => { fireEvent.click(screen.getByTestId("alert-form-save")); });
    await flush();
    expect(platform.ask).toHaveBeenCalledTimes(1);
    const s = settings.read();
    expect(s.on).toBe(true);
    expect(s.rules).toMatchObject([{ station: "08MH001", quantity: "level", direction: "below",
                                     threshold: { kind: "value", value: 1.25 }, on: true, water: { item: "w1", name: "Chilliwack River" } }]);
    expect(screen.getByTestId("alert-me-saved").textContent).toBe(NOTIFY_WORDS.alertMe.saved);
    expect(screen.getByTestId("alert-me-count").textContent).toBe("1 alert on this gauge");
  });

  /**
   * (T674) THE CONFIRMATION STAYS ON SCREEN. Saving collapses the editor, so with Save low on the screen the page was left
   * showing what is under the card and "Saved. …" / "1 alert on this gauge" sat above the fold (emulator, T603). The
   * card's page (`CoachScrollContext`, the Conditions pane's own scroll view) is moved so the whole block is in its view.
   */
  const boxes = (at: (testId: string | null) => { top: number; height: number } | null) =>
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const b = at(this.getAttribute("data-testid")) ?? { top: 0, height: 0 };
      return { x: 0, y: b.top, left: 0, top: b.top, width: b.height ? 360 : 0, height: b.height, right: 360,
               bottom: b.top + b.height, toJSON: () => ({}) } as DOMRect;
    });
  const saveOn = async (page: CoachScroller) => {
    const { c } = controls();
    const { source } = fakeSource();
    render(<NotifyRoot controls={c}><CoachScrollContext.Provider value={page}>
      <AlertMe palette={LIGHT} target={target} source={source} /></CoachScrollContext.Provider></NotifyRoot>);
    fireEvent.click(screen.getByTestId("alert-me-open"));
    await flush();
    await act(async () => { fireEvent.click(screen.getByTestId("alert-form-save")); });
    await flush();
    await act(async () => { await new Promise((r) => setTimeout(r, 400)); });
    expect(screen.getByTestId("alert-me-saved").textContent).toBe("Saved. Manage alerts in More → Notifications.");
  };
  const VIEW = { x: 0, y: 120, w: 360, h: 600 };

  it("(T674) after Save the confirmation left above the fold is scrolled back into the page's view", async () => {
    // the block (button, count, "Saved. …") ends up 300 px above the top of the page's view
    const spy = boxes((id) => (id === "alert-me" ? { top: -180, height: 60 } : null));
    const by = vi.fn();
    await saveOn({ by, view: async () => VIEW });
    spy.mockRestore();
    // up by the 300 px, and the page's 12 px margin above the block
    expect(by.mock.calls).toEqual([[-312]]);
  });

  it("(T674) below the fold it is scrolled up into view; already in view the page is left alone", async () => {
    let spy = boxes((id) => (id === "alert-me" ? { top: 700, height: 60 } : null));
    const by = vi.fn();
    await saveOn({ by, view: async () => VIEW });
    spy.mockRestore();
    expect(by.mock.calls).toEqual([[52]]);        // its foot at 760, the view's at 720, less the 12 px margin
    cleanup();
    spy = boxes((id) => (id === "alert-me" ? { top: 300, height: 60 } : null));
    const still = vi.fn();
    await saveOn({ by: still, view: async () => VIEW });
    spy.mockRestore();
    expect(still).not.toHaveBeenCalled();
  });

  it("(T674) a confirmation that cannot be measured is reported, never passed over", async () => {
    const seen: unknown[] = [];
    const undo = setFailureSink((e) => seen.push(e));
    const spy = boxes(() => null);                // nothing laid out: every box is empty
    const by = vi.fn();
    await saveOn({ by, view: async () => VIEW });
    spy.mockRestore(); undo();
    expect([by.mock.calls.length, seen.map((e) => (e as Error).message)])
      .toEqual([0, ["alert saved: the confirmation could not be measured, so it was not brought into view"]]);
  });

  it("refuses a value that is not a number, and says a refused permission after saving", async () => {
    const { c, settings } = controls({}, "denied");
    const { source } = fakeSource();
    render(<NotifyRoot controls={c}><AlertMe palette={LIGHT} target={target} source={source} /></NotifyRoot>);
    fireEvent.click(screen.getByTestId("alert-me-open"));
    fireEvent.change(screen.getByTestId("alert-form-value"), { target: { value: "lots" } });
    await act(async () => { fireEvent.click(screen.getByTestId("alert-form-save")); });
    expect(line()).toBe(NOTIFY_WORDS.editor.bad);
    expect(settings.read().rules).toEqual([]);
    fireEvent.change(screen.getByTestId("alert-form-value"), { target: { value: "30" } });
    await act(async () => { fireEvent.click(screen.getByTestId("alert-form-save")); });
    await flush();
    expect(screen.getByTestId("alert-me-denied").textContent).toBe(NOTIFY_WORDS.permission.denied);
  });

  it("(T1995) the phone says the line under a saved alert aloud: blocked, saved, not saved", async () => {
    const said = async (answer: NotifyPermission, broken = false) => {
      vi.mocked(announce).mockClear();
      const { c, settings } = controls({}, answer);
      const undo = setFailureSink(() => {});
      if (broken) settings.update = () => { throw new Error("The phone's storage is full."); };
      const r = render(<NotifyRoot controls={c}><AlertMe palette={LIGHT} target={target} source={fakeSource().source} /></NotifyRoot>);
      fireEvent.click(screen.getByTestId("alert-me-open"));
      expect(announce).not.toHaveBeenCalled();
      await act(async () => { fireEvent.click(screen.getByTestId("alert-form-save")); });
      await flush();
      r.unmount(); undo();
      return vi.mocked(announce).mock.calls;
    };
    expect(await said("denied")).toEqual([[NOTIFY_WORDS.permission.denied]]);
    expect(await said("granted")).toEqual([[NOTIFY_WORDS.alertMe.saved]]);
    expect(await said("granted", true)).toEqual([["The phone's storage is full."]]);
  });
});

describe("(T822) the push registration is said on More → Notifications, never silent", () => {
  function withPush(st: PushStatus, state: Partial<NotifyState> = { on: true, updateReady: true }) {
    const { c, platform } = controls(state, "granted", "granted");
    let status = st;
    const subs = new Set<() => void>();
    const push = vi.fn(async (_on: boolean) => {});
    const pushStatus = { status: () => status, subscribe: (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; } };
    const set = (next: PushStatus) => { status = next; for (const f of [...subs]) f(); };
    return { c: { ...c, platform: { ...platform, push, pushStatus } } satisfies NotifyControls, push, set };
  }

  it("a failed registration is shown with why and \"Try again\", which sends the token again", async () => {
    const why = "push register: the system gave no push token in 30 s (ios: the request for one was never answered)";
    const { c, push, set } = withPush({ state: "failed", at: NOW, why, environment: false });
    render(<NotifyRoot controls={c}><Page /></NotifyRoot>);
    await flush();
    expect(screen.getByTestId("notify-push-status").textContent).toBe(NOTIFY_WORDS.push.failed(why, false));
    push.mockClear();
    fireEvent.click(screen.getByTestId("notify-push-retry"));
    expect(push).toHaveBeenCalledWith(true);
    act(() => set({ state: "registered", at: NOW }));
    expect(screen.getByTestId("notify-push-status").textContent).toBe(NOTIFY_WORDS.push.registered(localStamp(NOW)));
    expect(screen.queryByTestId("notify-push-retry")).toBeNull();
  });

  it("(L1) a register the worker's limit held back says PENDING, with \"Try again\"", async () => {
    const { c, push } = withPush({ state: "pending", at: NOW, what: "register" });
    render(<NotifyRoot controls={c}><Page /></NotifyRoot>);
    await flush();
    expect(screen.getByTestId("notify-push-status").textContent).toBe(NOTIFY_WORDS.push.pending);
    push.mockClear();
    fireEvent.click(screen.getByTestId("notify-push-retry"));
    expect(push).toHaveBeenCalledWith(true);
  });

  it("(re-review) a TURNING-OFF the limit held back says so, never \"registration pending\"; \"Try again\" withdraws again", async () => {
    const { c, push } = withPush({ state: "pending", at: NOW, what: "unregister" }, { on: false, updateReady: false });
    render(<NotifyRoot controls={c}><Page /></NotifyRoot>);
    await flush();
    expect(screen.getByTestId("notify-push-status").textContent).toBe(NOTIFY_WORDS.push.pendingOff);
    push.mockClear();
    fireEvent.click(screen.getByTestId("notify-push-retry"));
    expect(push).toHaveBeenCalledWith(false);
  });

  it("a build without push draws no line", async () => {
    const { c } = controls({ on: true, updateReady: true }, "granted", "granted");
    render(<NotifyRoot controls={c}><Page /></NotifyRoot>);
    await flush();
    expect(screen.queryByTestId("notify-push-status")).toBeNull();
  });
});

/**
 * (T1116, owner 2026-11-25) THE PUSH TOKEN NEEDS THE PHONE'S PERMISSION. A silent push needs none on iPhone, so the token
 * was registered as soon as a notification was on, "Don't Allow" or not. Now: never after "Don't Allow"; registered on
 * "Allow"; withdrawn when the permission is found off in the phone's settings at a start or a return to the front; sent
 * again once it is back on. The switch keeps the reader's choice and the line under it says the phone blocks it.
 */
describe("(T1116) the push token is sent only while the phone's permission is on", () => {
  function withPush(state: Partial<NotifyState>, answer: NotifyPermission, now: NotifyPermission) {
    const k = controls(state, answer, now);
    const push = vi.fn(async (_on: boolean) => {});
    return { ...k, c: { ...k.c, platform: { ...k.platform, push } } satisfies NotifyControls, push };
  }

  it("the rule: a notification on AND the permission granted", () => {
    const on = { ...NOTIFY_DEFAULT, on: true, updateReady: true };
    expect([pushWanted(on, "granted"), pushWanted(on, "denied"), pushWanted(on, "undetermined"), pushWanted(on, null),
            pushWanted(NOTIFY_DEFAULT, "granted")]).toEqual([true, false, false, false, false]);
  });

  it("\"Don't Allow\": the switch is on, the phone's refusal is said, and no token is ever sent", async () => {
    const { c, push, platform, settings } = withPush({}, "denied", "undetermined");
    render(<NotifyRoot controls={c}><Page /></NotifyRoot>);
    await flush();
    await act(async () => { fireEvent.click(screen.getByRole("switch", { name: NOTIFY_WORDS.updateReady.label })); });
    await flush();
    expect(platform.ask).toHaveBeenCalledTimes(1);
    expect(settings.read()).toMatchObject({ on: true, updateReady: true });
    expect(screen.getByRole("switch", { name: NOTIFY_WORDS.master.label }).getAttribute("aria-checked")).toBe("true");
    expect(screen.getByTestId("notify-permission").textContent).toBe(NOTIFY_WORDS.permission.denied);
    expect(push.mock.calls).toEqual([[false]]);                 // the start's withdrawal only: never a register
    expect(platform.schedule.mock.calls.at(-1)).toEqual([true]); // the background check still runs (it raises nothing unallowed)
  });

  it("\"Allow\": the token is sent once the phone has answered", async () => {
    const { c, push } = withPush({}, "granted", "undetermined");
    render(<NotifyRoot controls={c}><Page /></NotifyRoot>);
    await flush();
    await act(async () => { fireEvent.click(screen.getByRole("switch", { name: NOTIFY_WORDS.updateReady.label })); });
    await flush();
    expect(push.mock.calls).toEqual([[false], [true]]);
  });

  it("turned off in the phone's settings: withdrawn at the return to the front, and the line says so; back on: sent again", async () => {
    const { c, push, resume } = withPush({ on: true, updateReady: true }, "granted", "granted");
    render(<NotifyRoot controls={c}><Page /></NotifyRoot>);
    await flush();
    expect(push.mock.calls).toEqual([[true]]);
    await act(async () => { resume("denied"); });
    await flush();
    expect(push.mock.calls).toEqual([[true], [false]]);
    expect(screen.getByTestId("notify-permission").textContent).toBe(NOTIFY_WORDS.permission.denied);
    expect(screen.getByRole("switch", { name: NOTIFY_WORDS.master.label }).getAttribute("aria-checked")).toBe("true");
    await act(async () => { resume(); });                       // (review) back again, nothing changed: synced again
    await flush();                                              // (the registrar decides whether anything is due)
    expect(push.mock.calls).toEqual([[true], [false], [false]]);
    await act(async () => { resume("granted"); });
    await flush();
    expect(push.mock.calls).toEqual([[true], [false], [false], [true]]);
    expect(screen.getByTestId("notify-permission").textContent).toBe(NOTIFY_WORDS.permission.granted);
  });

  it("turned off while the app was closed: the next start withdraws it (no page open)", async () => {
    const { c, push, platform } = withPush({ on: true, updateReady: true }, "denied", "denied");
    render(<NotifyRoot controls={c}><div /></NotifyRoot>);
    await flush();
    expect(push.mock.calls).toEqual([[false]]);
    expect(platform.ask).not.toHaveBeenCalled();
  });

  it("\"Try again\" while the phone blocks notifications withdraws, never registers", async () => {
    const { c, push } = withPush({ on: true, updateReady: true }, "denied", "denied");
    const pushStatus = { status: (): PushStatus => ({ state: "failed", at: NOW, why: "x", environment: true }), subscribe: () => () => {} };
    render(<NotifyRoot controls={{ ...c, platform: { ...c.platform, pushStatus } }}><Page /></NotifyRoot>);
    await flush();
    push.mockClear();
    fireEvent.click(screen.getByTestId("notify-push-retry"));
    expect(push.mock.calls).toEqual([[false]]);
  });

  it("a permission that cannot be read is reported, and no token is sent on a guess", async () => {
    const seen: unknown[] = [];
    const undo = setFailureSink((e) => seen.push(e));
    const { c, push, platform } = withPush({ on: true, updateReady: true }, "granted", "granted");
    platform.permission.mockRejectedValue(new Error("permissions module gone"));
    render(<NotifyRoot controls={c}><div /></NotifyRoot>);
    await flush();
    undo();
    expect(push).not.toHaveBeenCalled();
    expect(seen.map((e) => (e as Error).message)).toEqual(["permissions module gone"]);
  });
});

/**
 * (T1116 review) A PHONE THAT ONLY EVER RESUMES still re-sends its token: every return to the front syncs the push again
 * and the registrar's 7-day check (PUSH_REFRESH_MS) decides. Without it the worker deleted the token after 30 days while
 * the page said "registered". Through the real registrar, on a clock.
 */
describe("(T1116 review) a return to the front re-sends the token once it is due", () => {
  it("resumed 1 day after the last register: nothing sent; 8 days after: one register", async () => {
    const DAY = 86_400_000;
    let t = Date.parse("2026-12-01T12:00:00Z");
    const posts: string[] = [];
    let kept: string | null = null;
    const registrar = createPushRegistrar({
      seam: { platform: "ios", env: "sandbox", token: async () => "ab".repeat(32), onToken: () => () => {} },
      url: "https://w.example/push", store: { read: () => kept, write: (s) => { kept = s; } }, now: () => t,
      fetch: async (u) => { posts.push(u.split("/").pop()!); return new Response(null, { status: 201 }); },
    });
    const k = controls({ on: true, updateReady: true }, "granted", "granted");
    const c: NotifyControls = { ...k.c, platform: { ...k.platform, push: (on) => registrar.sync(on), pushStatus: registrar } };
    render(<NotifyRoot controls={c}><div /></NotifyRoot>);
    await flush();
    expect(posts).toEqual(["register"]);                        // the start
    t += 1 * DAY;
    await act(async () => { k.resume(); });
    await flush();
    expect(posts).toEqual(["register"]);                        // 1 day on: not due, nothing sent
    t += 7 * DAY;
    await act(async () => { k.resume(); });
    await flush();
    expect(posts).toEqual(["register", "register"]);            // 8 days on: one register
  });
});

describe("(T200) More → Notifications: the stocked lakes", () => {
  const lake = { item: "wbk:1", name: "Stake Lake", on: true, since: "2026-06-01", known: [], last: "2026-06-12", missing: false };
  function Host() { const n = useNotifications(); return n ? <NotificationsPage n={n} palette={LIGHT} /> : null; }
  it("none: no section. One: its last alert, its own switch and Delete", async () => {
    const none = controls({ on: true }, "granted", "granted");
    const { unmount } = render(<NotifyRoot controls={none.c}><Host /></NotifyRoot>);
    expect(screen.queryByTestId("notify-stocking")).toBe(null);
    unmount();
    const { c, settings } = controls({ on: true, stocking: [lake, { ...lake, item: "wbk:2", name: "Roche Lake", missing: true }] }, "granted", "granted");
    render(<NotifyRoot controls={c}><Host /></NotifyRoot>);
    const sw = screen.getByTestId("notify-stocking-on-wbk:1");
    expect([sw.textContent, sw.getAttribute("aria-label")]).toEqual(["Stake LakeLast alert: stocked on Jun 12, 2026On", "Alert when Stake Lake is stocked"]);
    expect(screen.getByTestId("notify-stocking-on-wbk:2").textContent).toBe("Roche LakeThe app has no stocking records for this lake now, so this alert cannot be checked.On");
    await act(async () => { fireEvent.click(sw); });
    expect(settings.read().stocking.map((a) => a.on)).toEqual([false, true]);
    await act(async () => { fireEvent.click(screen.getByTestId("notify-stocking-remove-wbk:1")); });
    expect(settings.read().stocking.map((a) => a.item)).toEqual(["wbk:2"]);
  });
  it("turned on while all notifications are off: asked first, as a gauge alert's switch", async () => {
    const { c, settings } = controls({ on: false, stocking: [{ ...lake, on: false }] }, "granted", "granted");
    render(<NotifyRoot controls={c}><Host /></NotifyRoot>);
    await act(async () => { fireEvent.click(screen.getByTestId("notify-stocking-on-wbk:1")); });
    expect(settings.read().on).toBe(false);
    await act(async () => { fireEvent.click(await screen.findByTestId("notify-ask-yes")); });
    expect([settings.read().on, settings.read().stocking[0]!.on]).toEqual([true, true]);
  });
});
