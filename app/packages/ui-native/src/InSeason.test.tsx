/**
 * (T230) The in-season banner draws core's line whole; the notice lists the unmatched rows; the bell carries the count.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

// (T909) the bell and the refresh button are the phone bar's (`BarControls.native`); the web twin draws neither
vi.mock("./BarControls", async () => await import("./BarControls.native"));
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { appUpdateVM, bellLabel, inSeasonBanner, inboxDetail, inboxMerge, inboxObserve, inboxRead, inboxVM, joinInSeason, releaseNoticeVM,
         type InSeasonFeed, type InSeasonRow } from "@app/core";
import { InSeasonInboxContext } from "@app/ui";
import { InSeasonBanners, InSeasonMissing, InSeasonOtherDay } from "./regs/InSeasonBanner";
import { InSeasonNotice } from "./InSeasonNotice";
import { TopBar } from "./TopBar";
import { DARK, LIGHT } from "./theme";
import { TEST_TROUT_SOURCES } from "./regs/testing/sources";

afterEach(cleanup);
const SRC = "https://www2.gov.bc.ca/x";
const change = { id: "is-a", region: "8", water: "Okanagan River", from: "2026-10-15", to: "2026-11-30",
                 text: "No fishing July 30 to September 15.", dated: false, phase: "in force" as const, source: SRC, waters: null, words: {} };

describe("in-season", () => {
  it("(T899) <InSeasonBanners>: OPEN on every open of the page — the line with the dates and 'see', each notice under it", () => {
    render(<InSeasonBanners banners={[inSeasonBanner(change, { where: null })]} palette={LIGHT} />);
    expect(screen.getByTestId("inseason-summary").textContent).toBe("In-season change (Oct 15–Nov 30)");
    expect(screen.getByTestId("inseason-line").getAttribute("aria-expanded")).toBe("true");
    // (T1513) one notice: the header says its head, so its text follows without it
    expect(screen.getAllByTestId("inseason-banner").map((e) => e.textContent)).toEqual([
      "No fishing July 30 to September 15."
      + "Shown as posted; the answers on this page do not include it yet.SourceB.C. in-season changes ↗"]);
    cleanup();
    // a second open of the page is open again, whatever the reader did on the first
    render(<InSeasonBanners banners={[inSeasonBanner(change, { where: null })]} palette={LIGHT} />);
    fireEvent.click(screen.getByTestId("inseason-line"));
    expect(screen.queryByTestId("inseason-banner")).toBeNull();
    cleanup();
    render(<InSeasonBanners banners={[inSeasonBanner(change, { where: null })]} palette={LIGHT} />);
    expect(screen.getAllByTestId("inseason-banner")).toHaveLength(1);
  });
  it("(T1767) on a side creek the river is named above the Province's words; on the river's own page it is not", () => {
    const salmon = { ...change, water: "Salmon River", text: "No fishing July 30 to September 15, including tributaries." };
    const note = "Shown as posted; the answers on this page do not include it yet.SourceB.C. in-season changes ↗";
    const drawn = (page: string) => {
      render(<InSeasonBanners banners={[inSeasonBanner(salmon, { where: null }, null, page)]} palette={LIGHT} />);
      const text = screen.getByTestId("inseason-banner").textContent;
      cleanup();
      return text;
    };
    expect([drawn("Ivor Creek"), drawn("Salmon River")]).toEqual([
      `Salmon River and its tributaries${salmon.text}${note}`, `${salmon.text}${note}`]);
  });
  it("(T1167, owner 2026-11-26) in force: the warning amber and the caution mark, hidden from a screen reader; upcoming: grey, no mark", () => {
    const rgb = (hex: string) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(", ")})`;
    // (T1513) one box: the header and its notices share the box's ground and bar
    const look = (id: string) => { const st = getComputedStyle(screen.getAllByTestId(id)[0]!); return [st.backgroundColor, st.borderLeftColor]; };
    for (const palette of [LIGHT, DARK]) {
      render(<InSeasonBanners banners={[inSeasonBanner(change, { where: null })]} palette={palette} />);
      expect(look("inseason-banners")).toEqual([rgb(palette.noAccessBand), rgb(palette.warning)]);
      expect([screen.getByTestId("inseason-line").textContent, screen.getByTestId("inseason-warn").getAttribute("aria-hidden")])
        .toEqual(["⚠In-season change (Oct 15–Nov 30)Hide", "true"]);
      cleanup();
      render(<InSeasonBanners banners={[inSeasonBanner({ ...change, dated: true, phase: "upcoming" }, { where: null })]} palette={palette} />);
      expect(look("inseason-banners")).toEqual([rgb(palette.tint), rgb(palette.sub)]);
      expect([screen.getByTestId("inseason-line").textContent, screen.queryByTestId("inseason-warn"), screen.queryByTestId("inseason-banner-warn")])
        .toEqual(["Upcoming in-season change (Oct 15–Nov 30)Hide", null, null]);
      cleanup();
    }
  });
  it("<InSeasonBanners>: several changes say the count, every notice open; a press folds them, a second opens them", () => {
    const b = (id: string) => inSeasonBanner({ ...change, id }, { where: null });
    render(<InSeasonBanners banners={[b("a"), b("b"), b("c")]} palette={LIGHT} />);
    expect(screen.getByTestId("inseason-summary").textContent).toBe("3 in-season changes");
    expect(screen.getAllByTestId("inseason-banner")).toHaveLength(3);
    fireEvent.click(screen.getByTestId("inseason-line"));
    expect(screen.getByTestId("inseason-line").getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByTestId("inseason-banner")).toBeNull();
    expect(screen.getByTestId("inseason-toggle").textContent).toBe("Show");   // (T1513) the header says what a press does
    fireEvent.click(screen.getByTestId("inseason-line"));
    expect(screen.getAllByTestId("inseason-banner")).toHaveLength(3);
  });
  it("<InSeasonBanners>: open, the owner's line whole, then the note and the source link", () => {
    render(<InSeasonBanners banners={[inSeasonBanner(change, { where: null })]} palette={LIGHT} />);
    expect(screen.getByTestId("inseason-line").getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByTestId("inseason-banner").textContent).toBe(
      "No fishing July 30 to September 15."
      + "Shown as posted; the answers on this page do not include it yet.SourceB.C. in-season changes ↗");
  });
  it("(T1658) <InSeasonMissing>: the changes came without their waters: the page says it may miss one, with the province's page", () => {
    render(<InSeasonMissing url={SRC} palette={LIGHT} />);
    expect(screen.getByTestId("inseason-missing").textContent).toBe(
      "⚠In-season changes did not load"
      + "This page may miss a change or a closure. The app will try again soon.SourceB.C. in-season changes ↗");
    expect(screen.getByRole("alert").textContent).toBe("In-season changes did not load");
  });
  it("(T1967) <InSeasonOtherDay>: the line, whole", () => {
    render(<InSeasonOtherDay line="This notice is for July 30 to September 15" palette={LIGHT} />);
    expect(screen.getByTestId("inseason-other-day").textContent).toBe("This notice is for July 30 to September 15");
  });
  it("(T518) <InSeasonBanners>: a change on part of the water says where, in its own ends", () => {
    render(<InSeasonBanners banners={[inSeasonBanner(change, { where: "From Hell's Gate to Spuzzum Creek confluence" })]} palette={LIGHT} />);
    expect(screen.getByTestId("inseason-where").textContent).toBe("Where: From Hell's Gate to Spuzzum Creek confluence");
  });
  it("<InSeasonBanners>: nothing to draw, nothing drawn", () => {
    render(<InSeasonBanners banners={[]} palette={LIGHT} />);
    expect(screen.queryByTestId("inseason-banners")).toBeNull();
  });
  it("(T694) <InSeasonBanners>: an unread notice's mark on the line and on its card", () => {
    render(<InSeasonBanners banners={[inSeasonBanner(change, { where: null }, "updated")]} palette={LIGHT} />);
    expect(screen.getByTestId("inseason-summary").textContent).toBe("Updated · In-season change (Oct 15–Nov 30)");
    expect(screen.getByTestId("inseason-mark").textContent).toBe("Updated");
  });
  it("(T700) <InSeasonBanners>: opened from an inbox row at this notice, the notices are open", () => {
    let asked: readonly string[] = [];
    const reads = { markOf: () => null, read: () => {}, takeFocus: (ids: readonly string[]) => { asked = ids; return ids.includes("is-a"); } };
    render(<InSeasonInboxContext.Provider value={reads}>
      <InSeasonBanners banners={[inSeasonBanner(change, { where: null })]} palette={LIGHT} />
    </InSeasonInboxContext.Provider>);
    expect(asked).toEqual(["is-a"]);
    expect(screen.getByTestId("inseason-line").getAttribute("aria-expanded")).toBe("true");
    expect(screen.getAllByTestId("inseason-banner")).toHaveLength(1);
  });
  it("<TopBar>: the bell with its count opens the notice; no count, the bell without a badge (owner 2026-10-29)", () => {
    let opened = 0;
    const bar = (count: number) => (
      <TopBar palette={LIGHT} placeholder="p" sync={null} open={false} query="" onQuery={() => {}} onOpen={() => {}}
              onClose={() => {}} notices={{ count, label: `${count} unread notifications`, onPress: () => { opened++; } }} />);
    const { rerender } = render(bar(3));
    expect(screen.getByTestId("inseason-count").textContent).toBe("3");
    fireEvent.click(screen.getByLabelText("3 unread notifications"));
    expect(opened).toBe(1);
    rerender(bar(0));
    expect(screen.getByTestId("inseason-bell")).toBeTruthy();
    expect(screen.queryByTestId("inseason-count")).toBeNull();
  });
  it("(T1549) <InSeasonNotice>: a satellite download shows in the bell with its bar and its line, then its end", () => {
    const row = { id: "a", water: "Cowichan River", view: "running" as const, tag: "Downloading", line: "42% · 18 of 43 MB", share: 0.42,
                  label: "Downloading: Cowichan River. 42% · 18 of 43 MB" };
    render(<InSeasonNotice open palette={LIGHT} onClose={() => {}} downloads={{ section: "Downloads", rows: [row] }} />);
    expect(screen.getByTestId("download-row").getAttribute("aria-label")).toBe("Downloading: Cowichan River. 42% · 18 of 43 MB");
    expect(screen.getByTestId("download-row-bar").getAttribute("aria-valuenow")).toBe("42");
    cleanup();
    const end = { ...row, view: "done" as const, tag: "Saved", line: "100% · 43.2 MB", share: 1, label: "Saved: Cowichan River. 100% · 43.2 MB" };
    render(<InSeasonNotice open palette={LIGHT} onClose={() => {}} downloads={{ section: "Downloads", rows: [end] }} />);
    expect(screen.getByTestId("download-row-line").textContent).toBe("100% · 43.2 MB");
    expect(screen.queryByTestId("notice-empty-sub")).toBeNull();
  });

  it("(T2144) <InSeasonNotice>: \"Alert settings\" is in the bell where the app has alerts, and nowhere else", () => {
    const go = vi.fn();
    const { rerender } = render(<InSeasonNotice open palette={LIGHT} onClose={() => {}} onAlerts={go} />);
    fireEvent.click(screen.getByTestId("notice-alerts"));
    expect(go).toHaveBeenCalledTimes(1);
    rerender(<InSeasonNotice open palette={LIGHT} onClose={() => {}} />);
    expect(screen.queryByTestId("notice-alerts")).toBeNull();
  });

  it("<InSeasonNotice>: opened with nothing pending, it says so", () => {
    render(<InSeasonNotice open palette={LIGHT} onClose={() => {}} sync={{ failed: [], checking: false, onRetry: () => {} }} />);
    expect(screen.getByTestId("notice-empty").textContent).toBe("No notifications");
    expect(screen.getByText("Notifications")).toBeTruthy();
    expect(screen.getAllByRole("button").map((b) => b.textContent).filter(Boolean)).toEqual(["Done"]);   // (T2122) one way out, not two
    expect(bellLabel(null, 0)).toBe("No notifications");
  });
});

describe("T263: the bell's Data update row", () => {
  const MB = 1_000_000;
  const vm = (phase: "waiting-wifi" | "downloading" | "ready", progress: { bytes: number; of: number } | null = null, queued = true) =>
    releaseNoticeVM({ phase, progress, queued })!;
  const draw = (v: ReturnType<typeof vm>, onAction: (k: string) => void = () => {}) =>
    render(<InSeasonNotice open palette={LIGHT} onClose={() => {}} release={{ vm: v, onAction }} />);

  it("words and counting, per state", () => {
    expect(vm("waiting-wifi", { bytes: 0, of: 120 * MB }).text).toBe("New regulations waiting for Wi-Fi (120.0 MB). They download by themselves on Wi-Fi, even with the app closed.");
    // (T1992) an iPhone stops it when the app is swiped away; what is held in the app says the same on both
    const ios = (queued: boolean) => releaseNoticeVM({ phase: "waiting-wifi", progress: { bytes: 0, of: 120 * MB }, queued }, true)!.text;
    expect([ios(true), ios(false)]).toEqual([
      "New regulations waiting for Wi-Fi (120.0 MB). They download by themselves on Wi-Fi, unless you swipe the app away from the list of open apps.",
      "New regulations ready to download — waiting for Wi-Fi (120.0 MB)."]);
    // (T1310 review) HELD in the app (a slow line, no system downloader): nothing is queued, so it never says "by themselves"
    expect(vm("waiting-wifi", { bytes: 0, of: 120 * MB }, false).text).toBe("New regulations ready to download — waiting for Wi-Fi (120.0 MB).");
    expect(vm("downloading", { bytes: 30, of: 100 }).text).toBe("Downloading new regulations… 30%");
    expect(vm("ready").text).toBe("New regulations are downloaded. The app uses the new regulations the next time you leave the app and come back.");
    expect([vm("waiting-wifi").counts, vm("downloading").counts, vm("ready").counts]).toEqual([true, false, true]);
    expect(releaseNoticeVM({ phase: "current", progress: null })).toBeNull();
    // (T390) a release refused for an old app is the App update section's strong prompt, not this row
    expect(releaseNoticeVM({ phase: "app-too-old", progress: null })).toBeNull();
    expect(bellLabel("2 in-season changes", 1, vm("ready"))).toBe("New regulations ready to apply; 2 in-season changes; 1 update failed");
  });
  it("waiting for Wi-Fi: Download now asks first, then acts; Not now does not", () => {
    const seen: string[] = [];
    draw(vm("waiting-wifi", { bytes: 0, of: 120 * MB }), (k) => seen.push(k));
    fireEvent.click(screen.getByLabelText("Download now"));
    expect(screen.getByTestId("notice-release-text").textContent).toContain("Download 120.0 MB over mobile data?");
    fireEvent.click(screen.getByLabelText("Not now"));
    expect(seen).toEqual([]);
    fireEvent.click(screen.getByLabelText("Download now"));
    fireEvent.click(screen.getByLabelText("Download"));
    expect(seen).toEqual(["download"]);
  });
  it("(T1698) closed with the question unanswered, or the state moved on: the question is gone and the next state has its button", () => {
    const at = (v: ReturnType<typeof vm>, open: boolean) =>
      <InSeasonNotice open={open} palette={LIGHT} onClose={() => {}} release={{ vm: v, onAction: () => {} }} />;
    const waiting = vm("waiting-wifi", { bytes: 0, of: 120 * MB });
    const { rerender } = render(at(waiting, true));
    fireEvent.click(screen.getByLabelText("Download now"));
    rerender(at(waiting, false));
    rerender(at(waiting, true));
    expect(screen.getByTestId("notice-release-action").textContent).toBe("Download now");
    fireEvent.click(screen.getByLabelText("Download now"));
    rerender(at(vm("ready"), true));
    expect(screen.getByTestId("notice-release-action").textContent).toBe("Apply now");
  });
  it("downloading: progress, no button; ready: Apply now", () => {
    const { unmount } = draw(vm("downloading", { bytes: 1, of: 4 }));
    expect(screen.getByTestId("notice-release-text").textContent).toBe("Downloading new regulations… 25%");
    expect(screen.queryByTestId("notice-release-action")).toBeNull();
    unmount();
    const seen: string[] = [];
    const r = draw(vm("ready"), (k) => seen.push(k));
    fireEvent.click(screen.getByLabelText("Apply now"));
    r.unmount();
    expect(seen).toEqual(["apply"]);
  });
});

describe("T390: the bell's App update section", () => {
  const draw = (app: Parameters<typeof InSeasonNotice>[0]["app"], extra: Partial<Parameters<typeof InSeasonNotice>[0]> = {}) =>
    render(<InSeasonNotice open palette={LIGHT} onClose={() => {}} app={app} {...extra} />);

  it("the strong prompt: its words, the data kept, one Update button", () => {
    let pressed = 0;
    draw({ vm: appUpdateVM({ channel: "play", check: { state: "available", version: null }, tooOld: true, start: "idle" })!,
           onUpdate: () => { pressed++; } });
    expect(screen.getByText("App update")).toBeTruthy();
    expect(screen.getByTestId("notice-app-text").textContent).toBe("New data needs the latest app.");
    expect(screen.getByText("The app keeps using the data it has until it is updated.")).toBeTruthy();
    fireEvent.click(screen.getByLabelText("Update"));
    expect(pressed).toBe(1);
  });
  it("(T1073) the strong prompt while the store does not offer the app: whole words, no Update button", () => {
    draw({ vm: appUpdateVM({ channel: "play", check: { state: "current" }, tooOld: true, start: "idle" })!, onUpdate: () => {} });
    expect(screen.getByTestId("notice-app-text").textContent).toBe("New data needs a newer app. It is not available for your phone yet.");
    expect(screen.getByText("The app keeps using the old data. The app checks the app store again each time you open the app.")).toBeTruthy();
    expect(screen.queryByTestId("notice-app-action")).toBeNull();
  });
  it("the gentle prompt sits first, above the data update; a failed start is said under the button", () => {
    draw({ vm: appUpdateVM({ channel: "play", check: { state: "available", version: "0.6.0" }, tooOld: false, start: "failed" })!,
           onUpdate: () => {} },
         { release: { vm: releaseNoticeVM({ phase: "ready", progress: null })!, onAction: () => {} } });
    expect(screen.getByText("Notices")).toBeTruthy();
    expect(screen.getByTestId("notice-app-text").textContent).toBe("Version 0.6.0 of the app is available.");
    expect(screen.getByTestId("notice-app-said").textContent).toBe("The update could not start.");
    expect(screen.getByLabelText("Update")).toBeTruthy();
    const order = screen.getAllByTestId(/^notice-(app|release)$/).map((e) => e.getAttribute("data-testid"));
    expect(order).toEqual(["notice-app", "notice-release"]);
  });
  it("downloading: said, no button; the staging test build: its own label", () => {
    const r = draw({ vm: appUpdateVM({ channel: "play", check: { state: "available", version: null }, tooOld: false, start: "downloading" })!,
                     onUpdate: () => {} });
    expect(screen.queryByTestId("notice-app-action")).toBeNull();
    expect(screen.getByTestId("notice-app-said").textContent).toBe("Downloading the update. The app restarts when it is ready.");
    r.unmount();
    draw({ vm: appUpdateVM({ channel: "apk-page", check: { state: "current" }, tooOld: true, start: "idle" })!, onUpdate: () => {} });
    expect(screen.getByLabelText("Get the new test build")).toBeTruthy();
  });
});

describe("T234 v1.1: what's new in the incoming version, under the bell's App update", () => {
  const draw = (app: Parameters<typeof InSeasonNotice>[0]["app"]) =>
    render(<InSeasonNotice open palette={LIGHT} onClose={() => {}} app={app} />);
  it("the version file's bullets, before the update is installed", () => {
    draw({ vm: appUpdateVM({ channel: "apk-page", check: { state: "available", version: "0.6.0", notes: ["Gauge alerts", "A changelog"] },
                             tooOld: false, start: "idle" })!, onUpdate: () => {} });
    expect(screen.getByText("What's new in 0.6.0")).toBeTruthy();
    expect(screen.getAllByTestId("notice-app-note").map((e) => e.textContent)).toEqual(["• Gauge alerts", "• A changelog"]);
  });
  it("a version with no notes anywhere is said missing, never a blank list", () => {
    draw({ vm: appUpdateVM({ channel: "apk-page", check: { state: "available", version: "9.9.9" }, tooOld: false, start: "idle" })!,
           onUpdate: () => {} });
    expect(screen.getByTestId("notice-app-notes-missing").textContent).toBe("No notes were published for version 9.9.9.");
    expect(screen.queryAllByTestId("notice-app-note")).toEqual([]);
  });
});

describe("the in-season line on the page (T472, T565)", () => {
  it("is first on the Regulations page, collapsed, and not inside the Keep tab (order: RegsScreen.test)", async () => {
    const { KeepTab } = await import("./regs/KeepTab");
    const vedder = (await import("./regs/fixtures/vedder_1010.json")).default as unknown as { keep: import("@app/core").KeepVM };
    render(<KeepTab troutSources={TEST_TROUT_SOURCES} keep={vedder.keep} palette={LIGHT} actions={{ onSheet() {}, onBook() {} } as never} />);
    expect(screen.queryByTestId("inseason-banners")).toBeNull();
  });
});

describe("T700: the bell's in-season inbox", () => {
  const TODAY = "2026-11-13";
  const row = (id: string, water: string, o: Partial<InSeasonRow> = {}): InSeasonRow =>
    ({ id, region: "4", water, effective: "", from: null, to: null, change: `No fishing on ${water}`, status: "unchanged",
       firstSeen: "2026-11-12T20:00:00Z", ...o });
  const feed = (rows: InSeasonRow[]): InSeasonFeed => ({ format: "inseason-feed/1", fetchedAt: "x", source: SRC, rows, removed: [] });
  const links = { format: "inseason-links/4" as const, notices: { "is-a": { waters: { "gnis:1": { all: true as const } } } } };
  const s0 = inboxMerge(null, feed([]), { matched: [], unmatched: [], ended: [] }, TODAY);
  const f = feed([row("is-a", "Kaslo River"), row("is-b", "Okanagan River", { region: "8", firstSeen: "2026-11-13T20:00:00Z" }),
                  row("is-c", "Slocan River", { firstSeen: "2026-11-01T20:00:00Z" })]);
  const state = inboxRead(inboxMerge(s0, f, joinInSeason(f, links, TODAY), TODAY), ["is-c"]);
  const draw = (o: { detail?: string; failure?: string | null; vm?: ReturnType<typeof inboxVM> } = {}) => {
    const seen: string[] = [];
    const inbox = { vm: o.vm ?? inboxVM(state, TODAY), detail: o.detail ? inboxDetail(state, o.detail, TODAY) : null,
                    failure: o.failure ?? null, pick: (id: string) => { seen.push(`pick ${id}`); },
                    back: () => { seen.push("back"); } };
    render(<InSeasonNotice open palette={LIGHT} onClose={() => {}} inbox={inbox} />);
    return seen;
  };

  it("New (unread) ahead of Earlier, newest first: each row's mark, date, water, region, text; aloud whole", () => {
    draw();
    expect(screen.getByText("Notifications")).toBeTruthy();
    expect(screen.getAllByTestId("inbox-group").map((g) => g.textContent)).toEqual(["New", "Earlier"]);
    expect(screen.getAllByTestId("inbox-row").map((r) => r.textContent)).toEqual([
      "Newfirst seen Nov 13Okanagan River · Region 8No fishing on Okanagan RiverNot on the map yet",
      "Newfirst seen Nov 12Kaslo River · Region 4No fishing on Kaslo River",
      "Postedfirst seen Nov 1Slocan River · Region 4No fishing on Slocan RiverNot on the map yet"]);
    expect(screen.getAllByTestId("inbox-unread-dot")).toHaveLength(2);
    expect(screen.getAllByTestId("inbox-row")[0]!.getAttribute("aria-label"))
      .toBe("Unread. New: Okanagan River, Region 8, first seen Nov 13. Not on the map yet. No fishing on Okanagan River");
  });
  it("a row's tap goes to the hook; there is no Mark all as read (opening reads, T867)", () => {
    const seen = draw();
    fireEvent.click(screen.getAllByTestId("inbox-row")[1]!);
    expect(seen).toEqual(["pick is-a"]);
    expect(screen.queryByLabelText("Mark all as read")).toBeNull();
  });
  it("(T867) the app's own updates are rows: the data release and the app version, no empty region or text line", () => {
    const s = inboxObserve(inboxObserve(null, { release: { id: "r-1", day: "2026-11-10" }, app: "0.8.5" }, TODAY),
                           { release: { id: "r-2", day: "2026-11-12", changed: 3, changedFrom: "r-1" }, app: "0.9.0" }, TODAY);
    const seen = draw({ vm: inboxVM(s, TODAY) });
    expect(screen.getAllByTestId("inbox-row").map((r) => r.textContent)).toEqual([
      "App updateNov 13Updated to 0.9.0",
      "Data updateRegulations data updated Nov 123 waters changed"]);
    fireEvent.click(screen.getAllByTestId("inbox-row")[1]!);
    expect(seen).toEqual(["pick data:r-2"]);
  });
  it("nothing unread: only Earlier", () => {
    draw({ vm: inboxVM({ ...state, items: state.items.map((i) => ({ ...i, read: true })) }, TODAY) });
    expect(screen.getAllByTestId("inbox-group").map((g) => g.textContent)).toEqual(["Earlier"]);
  });
  it("a notice opened with no one page: its text in the list's place, and back", () => {
    const seen = draw({ detail: "is-b" });
    expect(screen.queryByTestId("inbox")).toBeNull();
    expect(screen.getByTestId("inbox-detail-text").textContent).toBe("No fishing on Okanagan River");
    expect(screen.getByTestId("inbox-detail-note").textContent).toBe("I have not put this change on the map yet. Read the notice before you fish.");
    // (T1031 item 3) its page as the one Source line, a link that leaves the app
    expect(screen.getByTestId("inbox-detail-source").textContent).toBe("SourceB.C. in-season changes ↗");
    expect(within(screen.getByTestId("inbox-detail-source")).getByRole("link").textContent).toBe("B.C. in-season changes ↗");
    fireEvent.click(screen.getByLabelText("Back to all notifications"));
    expect(seen).toEqual(["back"]);
  });
  it("empty: says so, and what will appear here", () => {
    draw({ vm: inboxVM(null, TODAY) });
    expect(screen.getByTestId("notice-empty").textContent).toBe("No notifications");
    expect(screen.getByTestId("notice-empty-sub").textContent).toBe("In-season changes posted by BC Fish and Wildlife appear here.");
  });
  it("the feed could not be read: the line, as an alert", () => {
    draw({ failure: "This version of the app could not read the newest in-season notices. The app shows the last notices it could read." });
    expect(screen.getByTestId("inbox-failure").getAttribute("role")).toBe("alert");
  });
});
