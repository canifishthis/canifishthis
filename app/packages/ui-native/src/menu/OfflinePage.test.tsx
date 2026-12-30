/**
 * (T238, owner 2026-10-29: regulations never per region) THE OFFLINE MAPS PAGE, drawn: on the web over the real release
 * source and a Cache Storage stand-in — the regulations' fixed row with what the browser holds, no Save / Remove; on a
 * phone the regulations always on it, the regions part of the province map, the release download's progress and Resume, the Wi-Fi-only switch (T231's setting,
 * inverted). Every press named and reaching 44 × 44 (the T40 audits). (T1154, T1411) The satellite kept by area: no row
 * while none is kept (the web, always), a whole row with its bar and its one action for each of a phone's corridors.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { parseManifest, sha256Hex, type UpdateSnapshot } from "@app/data";
import { offlineVM, type ImageryAction, type ImageryRegion, type KeptImagery, type PhoneStorage } from "@app/core";
import { releaseLoader, type ReleaseLoader } from "@app/data/release";
import { useOfflineMaps } from "@app/ui";
import { releaseCache, releaseSource } from "@app/data/release/platform";
import { LIGHT } from "../theme";
import { pressAudit } from "../regs/testing/a11yAudit";
import { OfflinePage } from "./OfflinePage";

const enc = (s: string) => new TextEncoder().encode(s);
const H = "d768d6e135e62b99";
const BODY: Record<string, string> = { core: "c".repeat(400_000), "regs-2": "r".repeat(300_000), "regs-5": "f".repeat(200_000) };
const MANIFEST = parseManifest({
  format: "app-manifest/2", data_release: "r-1",
  tiles: { compatible: [`${H}.*`], current: { id: `${H}.1`, url: "tiles/a.pmtiles", bytes: 185_000_000, sha256: "x" },
           assets: null, mask: null },
  basemap: { id: "b", url: "basemap/b.pmtiles", bytes: 274_000_000, sha256: "z" },
  files: Object.fromEntries(Object.entries(BODY).map(([k, body]) => [k, {
    url: `r-1/${k}-x.bin.gz`, bytes: enc(body).length, gz: 0, sha256: sha256Hex(enc(body)), format: `${k}/1`,
    section_handles: H }])),
  regulations: { valid_until: null, versions: null },
});

const store = new Map<string, Response>();
const g = globalThis as { caches?: unknown };
let had: unknown;
beforeEach(() => {
  store.clear();
  had = g.caches;
  g.caches = { open: async () => ({ match: async (u: string) => store.get(u)?.clone(),
                                    put: async (u: string, r: Response) => { store.set(u, r); },
                                    delete: async (u: string) => store.delete(u) }) };
});
afterEach(() => { cleanup(); g.caches = had; });

async function webLoader(): Promise<ReleaseLoader> {
  const fetchImpl = (async (url: string) => new Response(enc(BODY[url.replace(/^.*\/r-1\//, "").replace(/-x\.bin\.gz$/, "")]!))) as typeof fetch;
  return releaseLoader(MANIFEST, releaseSource(MANIFEST, { base: "https://r2.test/", cache: await releaseCache(), held: null,
                                                           fetch: fetchImpl }), async () => { throw new Error("no"); });
}

/** none kept (the web's, always) unless a test hands its own */
function Harness({ imagery = null, ...p }: Omit<Parameters<typeof useOfflineMaps>[0], "imagery"> & { imagery?: KeptImagery | null }) {
  const c = useOfflineMaps({ ...p, imagery });
  return c ? <OfflinePage c={c} palette={LIGHT} /> : null;
}
const text = (id: string) => screen.getByTestId(id).textContent;

describe("the web: the regulations kept so far, never an action", () => {
  it("the fixed first row says all of B.C., always offline, and how much this browser holds; no Save / Remove anywhere", async () => {
    const L = await webLoader();
    await L.prefetch("regs-2");
    render(<Harness loader={L} open platform="web" />);
    await waitFor(() => expect(text("offline-total")).toBe("Storage used0.3 MB"));
    expect([text("offline-state-regs"), text("offline-state-map"), text("offline-state-5")]).toEqual([
      "Always available offline · 0.3 MB of 0.9 MB kept in this browser so far", "Read online as you move the map",
      "Part of the province map"]);
    expect(screen.getByTestId("offline-row-regs").getAttribute("aria-label"))
      .toBe("Regulations: all of B.C.: 0.9 MB. Always available offline · 0.3 MB of 0.9 MB kept in this browser so far.");
    expect(screen.queryAllByRole("button")).toEqual([]);
    expect(pressAudit(screen.getByTestId("offline-page")).bad).toEqual([]);
  });
});

describe("the phone: the installed set", () => {
  const snap = (release: UpdateSnapshot["release"], allowMetered = false): UpdateSnapshot =>
    ({ checking: false, manual: null, feeds: [], release, allowMetered, mobileData: allowMetered ? "always" : "ask",
       mobileDataAnswered: allowMetered });
  const status = { id: "release" as const, checkedAt: null, updatedAt: null, error: null, failedAt: null, offline: false,
                   failures: 0, target: "r-2", targetDate: null, refused: null };

  it("every region on the phone, no actions; storage is the whole set", async () => {
    render(<Harness loader={await webLoader()} open platform="phone" updates={snap(null)} />);
    expect([text("offline-total"), text("offline-state-regs"), text("offline-state-2"), screen.queryAllByRole("button")])
      .toEqual(["Storage used459.9 MB", "Always available offline", "Part of the province map · on this phone", []]);
  });

  it("(T2120) mobile data: the three choices Settings has, \"Ask\" shown as Ask, and a tap sets the one it names", async () => {
    const set: string[] = [];
    render(<Harness loader={await webLoader()} open platform="phone" updates={snap(null)} allowMetered={(on) => set.push(`metered ${on}`)}
                    setMobileData={(s) => set.push(s)} />);
    expect(text("data-updates-metered")).toBe("Download over mobile dataAlwaysAskWi-Fi only");
    expect(screen.getAllByRole("radio").map((r) => `${r.textContent} ${r.getAttribute("aria-checked")}`)).toEqual(["Always false", "Ask true", "Wi-Fi only false"]);
    fireEvent.click(screen.getByTestId("data-mobile-ask"));
    fireEvent.click(screen.getByTestId("data-mobile-wifi"));
    expect([set, screen.queryAllByRole("switch")]).toEqual([["ask", "wifi"], []]);
    expect(pressAudit(screen.getByTestId("offline-page")).bad).toEqual([]);
  });

  it("a download in progress shows its progress; one waiting for Wi-Fi offers Resume now, which asks first and then allows mobile data (T1696)", async () => {
    const L = await webLoader();
    const { rerender } = render(<Harness loader={L} open platform="phone" allowMetered={() => {}}
      updates={snap({ ...status, phase: "downloading", progress: { bytes: 1, of: 4 } })} />);
    expect(text("offline-update")).toBe("Downloading new map data · 25%");
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("25");
    const allowed: boolean[] = [];
    rerender(<Harness loader={L} open platform="phone" allowMetered={(on) => { allowed.push(on); }}
      updates={snap({ ...status, phase: "waiting-wifi", progress: { bytes: 0, of: 90_000_000 } })} />);
    fireEvent.click(screen.getByLabelText("Resume now"));
    expect([text("offline-update-ask"), allowed]).toEqual(['Download 90.0 MB over mobile data? This sets "Download over mobile data" to Always in More → Settings.DownloadNot now', []]);
    fireEvent.click(screen.getByTestId("offline-update-no"));
    expect([screen.queryByTestId("offline-update-ask"), allowed]).toEqual([null, []]);
    fireEvent.click(screen.getByLabelText("Resume now"));
    fireEvent.click(screen.getByTestId("offline-update-yes"));
    expect([screen.queryByTestId("offline-update-ask"), allowed]).toEqual([null, [true]]);
    expect(pressAudit(screen.getByTestId("offline-page")).bad).toEqual([]);
  });
});

describe("(T1154, T1411) the satellite kept by area", () => {
  it("(T2144) none kept: the heading says so, and no row", async () => {
    render(<Harness loader={await webLoader()} open platform="phone" imagery={{ regions: [], act: () => {} }} />);
    expect([!!screen.queryByText("Satellite by area"), !!text("offline-imagery-none"), screen.queryAllByTestId(/^offline-row-imagery-/), text("offline-total")])
      .toEqual([true, true, [], "Storage used459.9 MB"]);
    cleanup();
    render(<Harness loader={await webLoader()} open platform="web" />);   // the web keeps none: nothing about it
    expect(screen.queryByTestId("offline-imagery")).toBeNull();
  });

  it("a phone's corridors: each row whole, a bar while it downloads, Stop or Remove pressed with its own id", async () => {
    const pressed: [string, ImageryAction][] = [];
    const regions: ImageryRegion[] = [
      { id: "c1", name: "Cowichan River · whole river", bytes: 12_300_000, state: "kept", note: "Standard detail · 45 km" },
      { id: "c2", name: "Mamquam River · lowest 12 km", bytes: 3_600_000, of: 8_000_000, progress: 0.45, state: "downloading",
        note: "Close-up detail · 12 km" }];
    render(<Harness loader={await webLoader()} open platform="phone" imagery={{ regions, act: (id, a) => pressed.push([id, a]) }} />);
    expect([screen.getByTestId("offline-row-imagery-c1").getAttribute("aria-label"), text("offline-state-imagery-c2"),
            text("offline-total"), screen.getByRole("progressbar").getAttribute("aria-valuenow"),
            screen.getAllByRole("button").map((b) => b.getAttribute("aria-label"))])
      .toEqual(["Cowichan River · whole river: 12.3 MB. Kept on this device · Standard detail · 45 km.",
                "Downloading · Close-up detail · 12 km · 45%", "Storage used475.8 MB", "45",
                ["Remove: Cowichan River · whole river", "Stop: Mamquam River · lowest 12 km"]]);
    fireEvent.click(screen.getByLabelText("Stop: Mamquam River · lowest 12 km"));
    fireEvent.click(screen.getByLabelText("Remove: Cowichan River · whole river"));
    expect(pressed).toEqual([["c2", "stop"], ["c1", "remove"]]);
    expect(pressAudit(screen.getByTestId("offline-page")).bad).toEqual([]);
  });
});

describe("(T1582, owner 2026-12-14 \"D: every part named\") the phone's whole figure and the list that adds up to it", () => {
  const MB = 1_000_000;
  const STORAGE: PhoneStorage = { total: 610 * MB, regs: 50.2 * MB, tiles: 144.5 * MB, basemap: 118.5 * MB, pictures: 17.4 * MB,
                                  book: 11.7 * MB, runTiming: 5.8 * MB, gauges: 3.6 * MB, mapCache: 40 * MB, satellite: 205 * MB, charts: 0 };
  const page = (storage: PhoneStorage | "failed" | null) => render(
    <OfflinePage palette={LIGHT} c={{ resume() {}, mobileData: null, imagery() {}, charts() {},
      vm: offlineVM({ platform: "phone", regions: ["2"], regs: { bytes: 50.2 * MB, held: null },
                      map: { tiles: 144.5 * MB, basemap: 118.5 * MB }, book: 11.7 * MB, storage,
                      imagery: [{ id: "a", name: "Mamquam River", bytes: 188.8 * MB, state: "kept" }] }) }} />);

  it("the total is the phone's, then one list with a muted share bar on every row; the old three rows are not drawn twice", () => {
    page(STORAGE);
    expect(text("offline-total")).toBe("Storage used610.0 MB");
    expect(screen.getByTestId("offline-breakdown").textContent).toContain("Where the storage goes");
    expect(screen.getAllByTestId("offline-share")).toHaveLength(11);
    expect(screen.getByTestId("offline-row-regs").getAttribute("aria-label")).toBe("Regulations: all of B.C.: 50.2 MB. Always available offline.");
    expect(screen.getAllByTestId("offline-row-regs")).toHaveLength(1);
    expect(screen.queryByTestId("offline-row-map")).toBeNull();
    expect(pressAudit(screen.getByTestId("offline-page")).bad).toEqual([]);
  });

  it("not read yet: no total and no list; failed: the words that say so", () => {
    const { unmount } = page(null);
    expect([screen.queryByTestId("offline-total"), screen.queryByTestId("offline-breakdown")]).toEqual([null, null]);
    unmount();
    page("failed");
    expect(text("offline-unread")).toBe("Storage used could not be read on this phone.");
    expect(screen.queryByTestId("offline-total")).toBeNull();
  });
});

describe("(T1911) a phone's depth charts by region", () => {
  const pack = { lakes: 348, bytes: 50_000_000, sha256: "a".repeat(64), table: "b".repeat(64) };
  it("a row per region with its one action, each press named and 44 px; the web has none", async () => {
    const L = await webLoader(), did: string[] = [];
    const charts = { packs: new Map([["1", pack], ["2", pack]]), act: (r: string, a: string) => { did.push(`${r} ${a}`); },
                     saves: new Map([["2", { state: "downloading" as const, had: null, want: pack, bytes: 25_000_000 }]]) };
    const { rerender } = render(<Harness loader={L} open platform="phone" charts={charts} />);
    expect([text("offline-row-charts-1"), text("offline-row-charts-2")]).toEqual([
      "Region 1 · Vancouver Island348 lakes · 50.0 MB", "Region 2 · Lower MainlandDownloading · 50% of 50.0 MB"]);
    expect(screen.queryByTestId("offline-row-2")).toBeNull();                            // the regions once, not twice
    for (const r of ["1", "2"]) fireEvent.click(screen.getByTestId(`offline-act-charts-${r}`));
    expect(did).toEqual(["1 save", "2 stop"]);
    expect(screen.getByRole("button", { name: "Save: depth charts, Region 1 · Vancouver Island" })).toBeTruthy();
    expect(pressAudit(screen.getByTestId("offline-page")).bad).toEqual([]);
    rerender(<Harness loader={L} open platform="phone" charts={null} />);
    expect(screen.queryByTestId("offline-charts")).toBeNull();
    expect(screen.getByTestId("offline-row-2")).toBeTruthy();
  });
});
