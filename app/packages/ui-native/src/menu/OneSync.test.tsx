/**
 * (T428, T703) ONE sync control in More → Data: the map's own sync button. Under it only what the table of sources does not
 * say: a failure, a release the app cannot use. "Checked 3 min ago" and each feed's check time are gone (the table has the ages).
 * No second thing that looks like a button (the old "Updates" row wore a sync icon and did nothing on a tap), and an
 * offline source is said in words, not left blank.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { SYNC_WORDS, syncVM, UPDATE_WORDS, type DataInput } from "@app/core";
import { LayoutWidthContext } from "@app/ui";
import { LIGHT } from "../theme";
import { MoreScreen } from "./MoreScreen";
import { reloadPage, siteNewer } from "./reloadPage";
import { drawPhoneScreensOnWeb } from "../storeShots";

vi.mock("./reloadPage", () => ({ reloadPage: vi.fn(), siteNewer: vi.fn(async () => true) }));

// (T1306) the phone's More: the update service's lines and the mobile-data setting are the app's
beforeEach(() => drawPhoneScreensOnWeb(true));
afterEach(() => { cleanup(); drawPhoneScreensOnWeb(false); });
const NOW = Date.now();
const DATA: DataInput = {
  sources: { synopsis: { title: "Synopsis", date: null }, basemap: { date: "2026-03-05" } },
  validUntil: null, tiles: "d768d6e135e62b99.c9f9604f12bf", tilesPaired: true,
  feedFetchedAt: new Date(NOW - 3.6e6).toISOString(), now: NOW, newRelease: null, forecastIssuedAt: new Date(NOW - 3.6e6).toISOString(),
  updates: {
    sources: [
      { k: "gauges", checkedAt: NOW - 60_000, updatedAt: NOW - 60_000, error: null, failedAt: null, offline: false },
      { k: "dfo", checkedAt: null, updatedAt: null, error: "network request failed", failedAt: NOW, offline: true },
      { k: "inseason", checkedAt: NOW - 60_000, updatedAt: null, error: null, failedAt: null, offline: false },
    ],
    release: null,
  },
};
const sync = syncVM({ feed: true, feedFetchedAt: DATA.feedFetchedAt!, checkedAt: NOW, checking: false, newRelease: null, now: NOW });

function more(onSync: () => void) {
  return render(
    <LayoutWidthContext.Provider value={null}>
      <MoreScreen palette={LIGHT} data={DATA} onBack={() => {}} contact={null} theme="light" onTheme={() => {}}
                  onPick={() => {}} sync={sync} onSync={onSync} />
    </LayoutWidthContext.Provider>);
}

describe("More → Data has one sync control (T428, T703)", () => {
  it("the button is the map's and a tap checks now; all well, it says only its name and no per-feed lines repeat the table", () => {
    const onSync = vi.fn();
    more(onSync);
    // (T703) a source that checked fine has no line: its age is the table's. Nothing is drawn where nothing is wrong... but
    // the offline source here is said, so the lines hold exactly that one
    const lines = screen.getByTestId("data-updates");
    expect(screen.queryByTestId("data-updates-gauges")).toBeNull();
    expect(screen.queryByTestId("data-updates-line")).toBeNull();
    expect(screen.getByTestId("more-sync-label").textContent).toBe(SYNC_WORDS.name);
    // right under the button's row, not after the list of sources
    expect(lines.previousElementSibling?.contains(screen.getByTestId("more-sync-button"))).toBe(true);
    // no second sync icon, no button, no tap target inside the lines
    expect([lines.querySelectorAll("svg").length, lines.querySelectorAll("[role=button],button,[tabindex]").length]).toEqual([0, 0]);
    fireEvent.click(lines);
    expect(onSync).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId("more-sync-button"));
    expect(onSync).toHaveBeenCalledTimes(1);
    // (T2123, owner 2026-12-28) the words are part of the button
    fireEvent.click(screen.getByTestId("more-sync-label"));
    expect(onSync).toHaveBeenCalledTimes(2);
    // the whole screen offers exactly one sync button
    expect(screen.getAllByRole("button").filter((b) => /refresh|update|sync/i.test(b.getAttribute("aria-label") ?? "")).length).toBe(1);
  });

  it("a source that could not be updated says so in words (never hidden); the ones that checked fine say nothing", () => {
    more(() => {});
    expect(screen.getByTestId("data-updates-dfo").textContent).toContain(UPDATE_WORDS.sheet.offline);
    expect(screen.queryByTestId("data-updates-inseason")).toBeNull();
  });

  it("nothing above the table when nothing is wrong: no update lines, no 'Checked' words, no new-release banner beside the button", () => {
    const quiet: DataInput = { ...DATA, updates: { sources: DATA.updates!.sources.filter((x) => x.k !== "dfo"), release: null } };
    render(<LayoutWidthContext.Provider value={null}>
      <MoreScreen palette={LIGHT} data={quiet} onBack={() => {}} contact={null} theme="light" onTheme={() => {}}
                  onPick={() => {}} sync={sync} />
    </LayoutWidthContext.Provider>);
    expect(screen.queryByTestId("data-updates")).toBeNull();
    expect(screen.getByTestId("more-data").textContent).not.toContain("Checked");
  });

  it("a release this app cannot use, or one it refused, is said above the table (the button's words never say it)", () => {
    const refused: DataInput = { ...DATA, updates: { sources: [], release: { phase: "current", progress: null, refused: "r-2" } } };
    const { unmount } = render(<LayoutWidthContext.Provider value={null}>
      <MoreScreen palette={LIGHT} data={refused} onBack={() => {}} contact={null} theme="light" onTheme={() => {}}
                  onPick={() => {}} sync={sync} />
    </LayoutWidthContext.Provider>);
    expect(screen.getByTestId("data-updates-notice").textContent).toBe(UPDATE_WORDS.row.refused);
    unmount();
    const old: DataInput = { ...DATA, updates: { sources: [], release: { phase: "app-too-old", progress: null } } };
    render(<LayoutWidthContext.Provider value={null}>
      <MoreScreen palette={LIGHT} data={old} onBack={() => {}} contact={null} theme="light" onTheme={() => {}}
                  onPick={() => {}} sync={sync} />
    </LayoutWidthContext.Provider>);
    expect(screen.getByTestId("data-updates-notice").textContent).toBe(UPDATE_WORDS.row.appTooOld);
  });

  it("(T1413) the website says reload this page, with a Reload button that does it, never the phone's update-the-app words", async () => {
    drawPhoneScreensOnWeb(false);
    const old: DataInput = { ...DATA, updates: { sources: [], release: { phase: "app-too-old", progress: null } } };
    const page = (data: DataInput) => (
      <LayoutWidthContext.Provider value={null}>
        <MoreScreen palette={LIGHT} data={data} onBack={() => {}} contact={null} theme="light" onTheme={() => {}}
                    onPick={() => {}} sync={sync} />
      </LayoutWidthContext.Provider>);
    const { rerender } = render(page(old));
    await act(async () => {});
    expect(screen.getByTestId("data-reload").textContent).toBe("New data needs a new page. Reload this page.");
    expect(screen.queryByTestId("data-updates")).toBeNull();
    expect(reloadPage).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Reload" }));
    expect(reloadPage).toHaveBeenCalledTimes(1);
    rerender(page(DATA));
    expect([screen.queryByTestId("data-reload"), screen.queryByTestId("data-reload-action")]).toEqual([null, null]);
  });

  it("(T1698) while the site still serves this page's code no reload is offered; a later check that finds new code offers it", async () => {
    drawPhoneScreensOnWeb(false);
    vi.mocked(siteNewer).mockResolvedValueOnce(false);
    const at = (checkedAt: number): DataInput => ({ ...DATA, updates: { release: { phase: "app-too-old", progress: null },
      sources: [{ k: "gauges", checkedAt, updatedAt: NOW, error: null, failedAt: null, offline: false }] } });
    const page = (data: DataInput) => (
      <LayoutWidthContext.Provider value={null}>
        <MoreScreen palette={LIGHT} data={data} onBack={() => {}} contact={null} theme="light" onTheme={() => {}}
                    onPick={() => {}} sync={sync} />
      </LayoutWidthContext.Provider>);
    const { rerender } = render(page(at(NOW - 60_000)));
    await act(async () => {});
    expect([screen.queryByTestId("data-reload-action"), screen.getByTestId("data-summary").textContent]).toEqual([null, "Newer data is available"]);
    rerender(page(at(NOW)));
    await act(async () => {});
    expect(screen.getByTestId("data-reload-action").textContent).toBe("Reload");
  });

  it("the button's state shows in words when it asks something (a newer release; a failure), once — no banner repeats it", () => {
    const newer = syncVM({ feed: true, feedFetchedAt: DATA.feedFetchedAt!, checkedAt: NOW, checking: false, newRelease: "r-9", now: NOW });
    render(<LayoutWidthContext.Provider value={null}>
      <MoreScreen palette={LIGHT} data={{ ...DATA, newRelease: "r-9" }} onBack={() => {}} contact={null} theme="light"
                  onTheme={() => {}} onPick={() => {}} sync={newer} />
    </LayoutWidthContext.Provider>);
    expect(screen.getByTestId("more-sync-label").textContent).toBe(newer.label);
    expect(screen.queryByTestId("data-new-release")).toBeNull();
  });

  it("without a sync button the newer-release banner and a download line say it instead", () => {
    const dl: DataInput = { ...DATA, newRelease: "r-9", updates: { sources: [], release: { phase: "waiting-wifi", progress: null } } };
    render(<LayoutWidthContext.Provider value={null}>
      <MoreScreen palette={LIGHT} data={dl} onBack={() => {}} contact={null} theme="light" onTheme={() => {}}
                  onPick={() => {}} />
    </LayoutWidthContext.Provider>);
    expect(screen.getByTestId("data-new-release")).toBeTruthy();
    expect(screen.getByTestId("data-updates-release").textContent).toContain(UPDATE_WORDS.row.waitingWifi);
  });
});
