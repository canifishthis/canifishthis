/**
 * T54 on screen: a page's access notices (T387: its part's) on its Regulations page — (T367) slim strips pinned under the header, outside
 * the scroll: the no-access banner in the warning amber, the gentle note in the accent, both when both apply. Words are
 * core's (`pageAccessNotices`), pinned whole there; this pins where they land, their colours, and that a tap opens the text.
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { pageAccessNotices, type AccessFrame, type RegsPage } from "@app/core";
import { LIGHT, NO_ACCESS_BAND, laid } from "../theme";
import { RegsScreen } from "./RegsScreen";
import vedder1010 from "./fixtures/vedder_1010.json";
import { TEST_SOURCES, TEST_TROUT_SOURCES } from "./testing/sources";

afterEach(cleanup);

const page = { ...(vedder1010 as unknown as RegsPage), sheet: () => null } as RegsPage;
/** a release with no access-tags file: the 0.10 strips (the only path that still words them) */
const legacy = (rows: Parameters<typeof pageAccessNotices>[0]) => ({ kind: "banner", notices: pageAccessNotices(rows, "part") }) as const;
const NOOP = { onSheet() {}, onBook() {} };
const rgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
};
const COQ = { tier: "no_access", name: "Coquitlam Watershed" } as const;
const CAP5 = { tier: "reserve", name: "Capilano 5" } as const;

describe("T54/T367: the access strips on the Regulations page", () => {
  it("the no-access strip: one line, amber, pinned outside the scroll; a tap opens the sentence", () => {
    render(<RegsScreen troutSources={TEST_TROUT_SOURCES} sources={TEST_SOURCES} page={page} palette={LIGHT} actions={NOOP} onDate={() => {}} access={legacy([{ area: COQ, share: 1 }])} />);
    const banner = screen.getByTestId("access-banner");
    expect(screen.getByTestId("access-title").textContent).toBe("No public access · Coquitlam Watershed");
    // (T405) its name starts with its line as drawn (WCAG 2.5.3), then the sentence
    expect(banner.getAttribute("aria-label")).toBe("No public access · Coquitlam Watershed. All of this part of the water is in "
      + "Coquitlam Watershed, closed to the public. The regulations below don't give you access.");
    expect(screen.queryByTestId("access-text")).toBeNull();
    expect([banner.style.borderLeftColor, banner.style.backgroundColor]).toEqual([rgb(LIGHT.warning), rgb(LIGHT.noAccessBand)]);
    expect(LIGHT.warning).toBe(LIGHT.waterStatus.own);
    // (T367 round 4) no dotted swatch before the title: it read as "…"
    expect(screen.queryByTestId("access-swatch")).toBeNull();
    // pinned: not in the scroll's content
    expect(screen.getByTestId("regs-content").contains(banner)).toBe(false);
    expect(screen.getByTestId("regs-scroll").contains(banner)).toBe(false);
    fireEvent.click(banner);
    expect(screen.getByTestId("access-text").textContent).toBe("All of this part of the water is in Coquitlam Watershed, "
      + "closed to the public. The regulations below don't give you access.");
    fireEvent.click(banner);
    expect(screen.queryByTestId("access-text")).toBeNull();
    expect(screen.queryByTestId("access-map")).toBeNull();
  });

  it("both apply: the banner, then the reserve's note in the accent — not the warning", () => {
    render(<RegsScreen troutSources={TEST_TROUT_SOURCES} sources={TEST_SOURCES} page={page} palette={LIGHT} actions={NOOP} onDate={() => {}}
                       access={legacy([{ area: COQ, share: 0.5 }, { area: CAP5, share: 0.2 }])} />);
    expect([...screen.getByTestId("access-notices").children].map((e) => e.getAttribute("data-testid")))
      .toEqual(["access-banner", "access-note"]);
    const note = screen.getByTestId("access-note");
    expect(note.textContent).toBe("Access may be restricted · Indian reserve (Capilano 5)");
    expect([note.style.borderLeftColor, note.style.backgroundColor])
      .toEqual([rgb(LIGHT.accent), rgb(laid(LIGHT.accent, LIGHT.card, NO_ACCESS_BAND))]);
    expect(LIGHT.accent).not.toBe(LIGHT.warning);
    fireEvent.click(note);
    expect(note.textContent).toBe("Access may be restricted · Indian reserve (Capilano 5)"
      + "This part of the water crosses an Indian reserve (Capilano 5, about 20% of it).");
  });

  it("nothing to say: nothing drawn", () => {
    render(<RegsScreen troutSources={TEST_TROUT_SOURCES} sources={TEST_SOURCES} page={page} palette={LIGHT} actions={NOOP} onDate={() => {}} />);
    expect(screen.queryByTestId("access-notices")).toBeNull();
  });
});

describe("T1358: the tags, drawn as Python wrote them (the shared vectors' frames)", () => {
  // app/fixtures/access/expected.json: Blaney Creek part 5, and Coquitlam River part 4
  const BLANEY: AccessFrame = {
    tags: [{ tier: "permit", tag: "Permit needed", warn: false, areas: ["UBC Malcolm Knapp Research Forest"] },
           { tier: "private", tag: "On private land", warn: false, areas: [] }],
    text: "About 88% of this part is in UBC Malcolm Knapp Research Forest. You need a permit to go there. All of this part is on private land." };
  const COQUITLAM: AccessFrame = {
    tags: [{ tier: "no_access", tag: "No public access", warn: true, areas: ["Coquitlam Watershed"] }],
    text: "All of this part is in Coquitlam Watershed. The public may not go there. These rules do not let you in." };
  const draw = (frame: AccessFrame) => render(<RegsScreen troutSources={TEST_TROUT_SOURCES} sources={TEST_SOURCES} page={page}
    palette={LIGHT} actions={NOOP} onDate={() => {}} access={{ kind: "tags", frame }} />);

  it("a chip row in the header, outside the scroll; the plain chips plain; a tap opens the sentence, a second closes it", () => {
    draw(BLANEY);
    expect([...screen.getAllByTestId("access-tag")].map((e) => e.textContent)).toEqual(["Permit needed", "On private land"]);
    expect(screen.queryByTestId("access-tag-warn")).toBeNull();
    expect(screen.queryByTestId("access-banner")).toBeNull();
    const row = screen.getByTestId("access-tags");
    expect(screen.getByTestId("regs-scroll").contains(row)).toBe(false);
    // a screen reader says the chips, then the sentence
    expect(row.getAttribute("aria-label")).toBe(`Permit needed, On private land. ${BLANEY.text}`);
    expect(row.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByTestId("access-text")).toBeNull();
    fireEvent.click(row);
    expect(row.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByTestId("access-text").textContent).toBe(BLANEY.text);
    fireEvent.click(row);
    expect(screen.queryByTestId("access-text")).toBeNull();
  });

  it("`No public access` is the warning amber chip", () => {
    draw(COQUITLAM);
    const chip = screen.getByTestId("access-tag-warn");
    expect(chip.textContent).toBe("No public access");
    expect([chip.style.borderTopColor, chip.style.backgroundColor]).toEqual([rgb(LIGHT.warning), rgb(LIGHT.noAccessBand)]);
  });

  it("no tags: nothing drawn", () => {
    draw({ tags: [], text: "" });
    expect(screen.queryByTestId("access-notices")).toBeNull();
  });
});
