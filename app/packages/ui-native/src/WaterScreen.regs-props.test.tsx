/**
 * T01 → T21: the water screen draws the Regulations page from what it is handed — the release loader, the one day, the
 * part. No loader (the screen mounted alone): "Regulations unavailable", and nothing asked of a loader. A loader whose
 * store cannot open: "Regulations unavailable" with the reason, never a blank or a guess. The committed fixture release
 * (T10): the Keep tab of the part named, with its header tabs; Gear / Methods / Licence keep a placeholder.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { makeFixtureSource } from "@app/data/fixture";
import type { ItemId, SectionId } from "@app/data";
import type { ReleaseLoader } from "@app/data/release";
import { openRegsFixture } from "@app/data/release/node";
import { WaterScreen } from "./WaterScreen";
import { ERROR_LOG } from "@app/ui";
import { LIGHT } from "./theme";

/** (T369, T379) LOAD-PROOF: every wait has the same generous ceiling — a loaded machine is slow, never wrong. */
const LOADED = { timeout: 20_000 } as const;

afterEach(cleanup);

describe("<WaterScreen> regulations", () => {
  // the fixture's book is in force on this day; past its last day the page leads with the out-of-date sentence (T1652)
  beforeAll(() => { vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 11, 1, 12) }); });
  afterAll(() => { vi.useRealTimers(); });

  it("no loader: says the regulations are unavailable", async () => {
    render(<WaterScreen source={makeFixtureSource()} item={"gnis:8634" as ItemId} palette={LIGHT} />);
    await waitFor(() => expect(screen.getByText("Chilliwack River")).toBeTruthy(), LOADED);
    expect(screen.getByText("Regulations unavailable: no data release is open")).toBeTruthy();
    expect(screen.queryByTestId("keep-tab")).toBeNull();
  });

  it("a loader whose files cannot be fetched: says so in plain words with Try again, and keeps the error for the problem report (T1708)", async () => {
    const broken = { release: "r-x", manifest: {}, regionsOf: () => [], regionDb: () => Promise.reject(new Error("https://data.example/regs-2.sqlite.gz: Failed to fetch")),
                     db: () => Promise.reject(new Error("offline")) } as unknown as ReleaseLoader;
    render(<WaterScreen source={makeFixtureSource()} item={"gnis:8634" as ItemId} palette={LIGHT} loader={broken} />);
    await waitFor(() => expect(screen.getByRole("alert").textContent).toBe("The app could not load the regulations"), { timeout: 10_000 });
    expect(screen.getByTestId("regs-retry").textContent).toBe("Try again");
    expect(ERROR_LOG.recent().at(-1)).toMatch(/^\d\d:\d\d the regulations: .+/);
    expect(screen.queryByTestId("keep-tab")).toBeNull();
  });

  it("the fixture release (T23/T34/T35): the regs header fixed above ONE scroll — the Chilliwack's closed-all-year part on Oct 10; (T227) no Gear / Methods on a day nothing may be fished, and no Licence (owner 2026-11-04: nothing under it)", async () => {
    render(<WaterScreen source={makeFixtureSource()} item={"gnis:8634" as ItemId} palette={LIGHT}
                        loader={openRegsFixture()} day={new Date(2026, 9, 10, 12)} part={3} />);
    // (T517) part 3 in river order (mouth first) is the closed-all-year "100 m below the Slesse → the Ecological Reserve"
    await waitFor(() => expect(screen.getByTestId("keep-tab")).toBeTruthy(), { timeout: 20_000 });
    const header = screen.getByTestId("regs-header");
    expect(within(header).getByRole("heading").textContent).toBe("Chilliwack River");
    expect(within(header).getByRole("button", { name: "Sat Oct 10, change date" }).textContent).toBe("Sat, Oct 10");
    const tabs = within(screen.getByRole("tablist", { name: "Section" }));
    expect(tabs.getAllByRole("tab").map((t) => [t.textContent, t.getAttribute("aria-selected")]))
      .toEqual([["Keep", "true"]]);
    // the header is not in the scroll; no "unavailable" line
    expect(screen.getByTestId("regs-scroll").contains(header)).toBe(false);
    expect(screen.queryByText(/^Regulations unavailable/)).toBeNull();
    expect(screen.getByTestId("keep-strip").textContent).toMatch(/^✕Closed/);
    expect(screen.getByTestId("keep-banner").textContent).toMatch(/^Closed all year/);
    // one scroll: Keep, then the sections; (T227, owner 2026-10-28) Gear and Methods state no closure: on a part closed
    // all year with no salmon open, neither is drawn nor offered
    expect([screen.queryByTestId("gear-tab"), screen.queryByTestId("methods-tab")]).toEqual([null, null]);
    // (owner 2026-11-04) on a closed day there is no Licence section: nothing would be said under its heading
    expect(screen.queryByTestId("licence-tab")).toBeNull();
    // (T474) the water's own rule-book page is always linked, once. (T916) this part's line said "p.7" until 0.8.3: the B.C.
    // White Sturgeon Conservation Licence (the licences page, bound to the Fraser watershed at rank 0) is no row of the
    // Chilliwack's; its own row (p.22) is linked by its rules — (T991 round 3) and in the page's Source row, with every
    // other page the page cites (owner 2026-11-22: "one for each page referenced"), never p.7
    expect(screen.getByTestId("keep-tab").textContent).toMatch(/p\.22/);
    // (#63 review) only what the drawn page cites — p.21 was a rule of the every-source sheet only, never on this screen —
    // and the water's own row (p.22) marked as such (owner: "Page 9 is not the water body page")
    // (T1179) the entry that closes the ecological reserve here (`zp:superior_closures`) covers p.9 and p.10 of the December 2026 book:
    // reserves on p.9, national parks on p.10; its pages are the entry's, not each rule's
    expect(screen.getByTestId("regs-sources").textContent).toBe("SourceB.C. Synopsis p.9 ↗p.10 ↗p.22 (this water) ↗All sources ›");
    expect([...screen.getByTestId("regs-content").children].map((e) => e.getAttribute("data-testid")))
      .toEqual(["keep-tab", "regs-legal", "regs-all-sources"]);
  }, 30_000);

  it("a release past its valid_until: the page leads with core's out-of-date sentence (none on an unstamped release)", async () => {
    const live = openRegsFixture();
    const lapsed: ReleaseLoader = Object.assign(Object.create(Object.getPrototypeOf(live)), live, {
      manifest: { ...live.manifest, regulations: { ...live.manifest.regulations, valid_until: "2020-03-31" } } });
    render(<WaterScreen source={makeFixtureSource()} item={"gnis:8634" as ItemId} palette={LIGHT}
                        loader={lapsed} day={new Date(2026, 9, 10, 12)} part={0} />);
    await waitFor(() => expect(screen.getByTestId("keep-tab")).toBeTruthy(), { timeout: 20_000 });
    expect(screen.getByTestId("regs-lapsed").textContent).toBe("Out of date: these regulations were valid to Mar 31, " +
      "2020. Check the current B.C. Synopsis and the Province's notices before you fish.");
    expect(screen.getByRole("alert").textContent).toBe(screen.getByTestId("regs-lapsed").textContent);
  }, 30_000);

  /*
   * (T147 review) THE PAGE PATH IS WIRED: a water opened with no tapped section (search, a start link) carries its
   * part's no-access strip. `regsAccessNotices` and core's words are pinned in @app/ui and @app/core; this pins that
   * WaterScreen hands `useAccessNotices` the store and the page's subject — dropping them (the T54 call, section only)
   * left every other ui-native test green.
   */
  it("(T147) opened with no tapped section: the part's no-access block leads the page", async () => {
    const live = openRegsFixture();
    const inside = [{ area: { tier: "no_access", name: "Test Watershed" }, share: 1 }];
    // the fixture release carries no paint file: a paint whose no-access rows put every section inside closed land
    const closedLand: ReleaseLoader = Object.assign(Object.create(Object.getPrototypeOf(live)), live, {
      paint: async () => ({ access: { of: () => inside } }) });
    render(<WaterScreen source={makeFixtureSource()} item={"gnis:8634" as ItemId} palette={LIGHT}
                        loader={closedLand} day={new Date(2026, 9, 10, 12)} part={0} />);
    await waitFor(() => expect(screen.getByTestId("access-banner")).toBeTruthy(), { timeout: 20_000 });
    expect(screen.getByTestId("access-banner").textContent).toBe("No public access · Test Watershed");
    fireEvent.click(screen.getByTestId("access-banner"));
    expect(screen.getByTestId("access-text").textContent).toBe("All of this part of the water is in Test Watershed. That land is closed to the public. "
      + "The fishing rules below do not give you the right to enter that land.");
    // (T367) pinned under the header, outside the scroll
    expect(screen.getByTestId("regs-scroll").contains(screen.getByTestId("access-banner"))).toBe(false);
  }, 30_000);

  /*
   * (Q140, owner 2026-10-28) A TAPPED SECTION WHOLLY OUTSIDE no-access land, on a part that runs through it, leads with
   * the PART's banner — (T387) the page asks its part only (`useAccessNotices` takes no section at all).
   */
  it("(Q140) a tapped section outside no-access land: its part's banner leads the page", async () => {
    const live = openRegsFixture();
    const TAPPED = 987654321;
    const inside = [{ area: { tier: "no_access", name: "Test Watershed" }, share: 1 }];
    const partlyClosed: ReleaseLoader = Object.assign(Object.create(Object.getPrototypeOf(live)), live, {
      paint: async () => ({ access: { of: (sid: unknown) => (Number(sid) === TAPPED ? [] : inside) } }),
      access: async () => null });
    render(<WaterScreen source={makeFixtureSource()} item={"gnis:8634" as ItemId} palette={LIGHT}
                        loader={partlyClosed} day={new Date(2026, 9, 10, 12)} part={0}
                        section={TAPPED as SectionId} />);
    await waitFor(() => expect(screen.getByTestId("access-banner")).toBeTruthy(), { timeout: 20_000 });
    expect(screen.getByTestId("access-banner").textContent).toBe("No public access · Test Watershed");
    fireEvent.click(screen.getByTestId("access-banner"));
    expect(screen.getByTestId("access-text").textContent).toBe("All of this part of the water is in Test Watershed. That land is closed to the public. "
      + "The fishing rules below do not give you the right to enter that land.");
  }, 30_000);

  it("(T35) the Licence tab's pick reaches the page: Under 16 rebuilds it for that angler (useAnglerProfile, D8 a)", async () => {
    render(<WaterScreen source={makeFixtureSource()} item={"gnis:8634" as ItemId} palette={LIGHT}
                        loader={openRegsFixture()} day={new Date(2026, 9, 10, 12)} part={1} />);
    await waitFor(() => expect(screen.getByTestId("keep-tab")).toBeTruthy(), { timeout: 20_000 });
    fireEvent.click(within(screen.getByTestId("regs-view")).getByRole("tab", { name: "Licence" }));
    const checked = () => screen.getAllByRole("radio").filter((r) => r.getAttribute("aria-checked") === "true").map((r) => r.textContent);
    expect(checked()).toEqual(["16 or older", "B.C. resident"]);
    fireEvent.click(screen.getByRole("radio", { name: "Under 16" }));
    await waitFor(() => expect(checked()).toEqual(["Under 16", "B.C. resident"]), LOADED);
    expect(screen.getAllByTestId("need-name").map((e) => e.textContent)).toEqual(["No licence needed to fish here"]);   // (T2205) the answer itself: the line that named the angler is gone
    fireEvent.click(screen.getByRole("radio", { name: "16 or older" }));   // the profile is the Shell's, in memory: put it back
    await waitFor(() => expect(checked()).toEqual(["16 or older", "B.C. resident"]), LOADED);
  }, 30_000);
});
