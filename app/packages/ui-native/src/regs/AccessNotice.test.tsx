/**
 * T54 on screen: a page's access notices (T387: its part's) on its Regulations page — (T367) slim strips pinned under the header, outside
 * the scroll: the no-access banner in the warning amber, the gentle note in the accent, both when both apply. Words are
 * core's (`pageAccessNotices`), pinned whole there; this pins where they land, their colours, and that a tap opens the text.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { PixelRatio } from "react-native";
import { pageAccessNotices, type AccessFrame, type RegsPage } from "@app/core";
import vectors from "../../../../fixtures/access/expected.json";
import { LIGHT, NO_ACCESS_BAND, laid } from "../theme";
import { LAND_TAG_TINT } from "./AccessNoticeBlock";
import { RegsScreen } from "./RegsScreen";
import vedder1010 from "./fixtures/vedder_1010.json";
import { TEST_SOURCES, TEST_TROUT_SOURCES } from "./testing/sources";

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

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
  // MUTATION: `copies` taken off the day, a fish row or the parts of a table -> its words are "none", lost from a copied page
  it("(T2081) every word of the day, the fish rows and Possession can be selected in a browser", () => {
    render(<RegsScreen troutSources={TEST_TROUT_SOURCES} sources={TEST_SOURCES} page={page} palette={LIGHT} actions={NOOP} onDate={() => {}} access={legacy([{ area: COQ, share: 1 }])} />);
    const lost = (root: Element) => [...root.querySelectorAll("*")].filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && /[^›\s]/.test(n.textContent!)) && getComputedStyle(e).userSelect === "none").map((e) => e.textContent);
    const rows = [...document.querySelectorAll('[data-testid^="glance:"] button[aria-expanded], [data-testid^="otherfish-src:"], [data-testid^="pic:"]')];
    expect([screen.getByTestId("regs-date"), screen.getByTestId("keep-possession"), ...rows].flatMap(lost)).toEqual([]);
    expect(rows.length).toBeGreaterThan(2);
  });

  it("the no-access strip: one line, amber, pinned outside the scroll; a tap opens the sentence", () => {
    render(<RegsScreen troutSources={TEST_TROUT_SOURCES} sources={TEST_SOURCES} page={page} palette={LIGHT} actions={NOOP} onDate={() => {}} access={legacy([{ area: COQ, share: 1 }])} />);
    const banner = screen.getByTestId("access-banner");
    expect(screen.getByTestId("access-title").textContent).toBe("No public access · Coquitlam Watershed");
    // (T2081) a page copied in a browser keeps the line
    expect(getComputedStyle(screen.getByTestId("access-title")).userSelect).toBe("text");
    // (T405) its name starts with its line as drawn (WCAG 2.5.3), then the sentence
    expect(banner.getAttribute("aria-label")).toBe("No public access · Coquitlam Watershed. All of this part of the water is in "
      + "Coquitlam Watershed. That land is closed to the public. The fishing rules below do not give you the right to enter that land.");
    expect(screen.queryByTestId("access-text")).toBeNull();
    expect([banner.style.borderLeftColor, banner.style.backgroundColor]).toEqual([rgb(LIGHT.warning), rgb(LIGHT.noAccessBand)]);
    expect(LIGHT.warning).toBe(LIGHT.waterStatus.own);
    // (T367 round 4) no dotted swatch before the title: it read as "…"
    expect(screen.queryByTestId("access-swatch")).toBeNull();
    // pinned: not in the scroll's content
    expect(screen.getByTestId("regs-content").contains(banner)).toBe(false);
    expect(screen.getByTestId("regs-scroll").contains(banner)).toBe(false);
    fireEvent.click(banner);
    expect(screen.getByTestId("access-text").textContent).toBe("All of this part of the water is in Coquitlam Watershed. That land is closed to the public. "
      + "The fishing rules below do not give you the right to enter that land.");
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
  // the shared vectors (app/fixtures/access/expected.json): Blaney Creek part 5, and Coquitlam River part 4
  const vector = (name: string) => (vectors.cases.find((c) => c.name === name)!.frame) as AccessFrame;
  const BLANEY = vector("blaney-part-5");
  const COQUITLAM = vector("coquitlam-part-4");
  const draw = (frame: AccessFrame) => render(<RegsScreen troutSources={TEST_TROUT_SOURCES} sources={TEST_SOURCES} page={page}
    palette={LIGHT} actions={NOOP} onDate={() => {}} access={{ kind: "tags", frame }} />);

  it("a chip row in the header, outside the scroll; the plain chips plain; a tap opens the sentence, a second closes it", () => {
    draw(BLANEY);
    expect([...screen.getAllByTestId("access-tag")].map((e) => e.textContent)).toEqual(BLANEY.tags.map((t) => t.tag));
    expect(screen.queryByTestId("access-tag-warn")).toBeNull();
    expect(screen.queryByTestId("access-banner")).toBeNull();
    const row = screen.getByTestId("access-tags");
    expect(screen.getByTestId("regs-scroll").contains(row)).toBe(false);
    // a screen reader says the chips, then the sentence
    expect(row.getAttribute("aria-label")).toBe(`${BLANEY.tags.map((t) => t.tag).join(", ")}. ${BLANEY.text}`);
    expect(row.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByTestId("access-text")).toBeNull();
    fireEvent.click(row);
    expect(row.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByTestId("access-text").textContent).toBe(BLANEY.text);
    fireEvent.click(row);
    expect(screen.queryByTestId("access-text")).toBeNull();
  });

  // (T1558, owner 2026-12-13: "extra line for the expand button wasting space") closed, the chips are one line and the chevron
  // shares it; the last chip gives way (one line, "…"), the earlier ones hold; opened, the chips wrap and show their words whole
  it("the chevron stays on the chips' line: closed is one line and the last chip gives way; opened wraps", () => {
    draw(BLANEY);
    const chips = screen.getAllByTestId("access-tag");
    const line = chips[0]!.parentElement as HTMLElement;
    expect(line.style.flexWrap).toBe("nowrap");
    expect(line.lastElementChild?.tagName).toBe("DIV"); // the chevron's box, a sibling of the chips, last in the line
    expect(line.lastElementChild?.querySelector("svg")).not.toBeNull();
    expect(chips.map((c) => c.style.flexShrink)).toEqual([...chips.slice(0, -1).map(() => "0.01"), "1"]);
    fireEvent.click(screen.getByTestId("access-tags"));
    expect((screen.getAllByTestId("access-tag")[0]!.parentElement as HTMLElement).style.flexWrap).toBe("wrap");
    expect(screen.getAllByTestId("access-tag").map((c) => c.style.flexShrink)).toEqual(chips.map(() => ""));
  });

  // (T1489, owner: "tint plus bar ... the colors match the colors in map") each kind wears the map's own colour: a tint and a 4 px bar
  it("`No public access` wears the map's closed red, a tint and a bar", () => {
    draw(COQUITLAM);
    const chip = screen.getByTestId("access-tag-warn");
    expect(chip.textContent).toBe(COQUITLAM.tags[0]!.tag);
    expect([chip.style.borderLeftColor, chip.style.backgroundColor]).toEqual([rgb(LIGHT.closed), rgb(laid(LIGHT.closed, LIGHT.card, LAND_TAG_TINT))]);
  });

  it("each land kind wears the colour the map uses for it", () => {
    const tag = (tier: "reserve" | "private" | "permit", t: string) => ({ tier, tag: t, warn: false, areas: [] });
    draw({ tags: [tag("reserve", "Crosses Indigenous land"), tag("private", "Crosses private land"), tag("permit", "Permit needed")], text: "x" });
    expect([...screen.getAllByTestId("access-tag")].map((e) => e.style.borderLeftColor))
      .toEqual([rgb(LIGHT.indigenous), rgb(LIGHT.parcelPrivate), rgb(LIGHT.restricted)]);
  });

  it("(T1489) at a large text size two land tags fold into one tag that opens the list; at normal size they stay apart", () => {
    const tag = (tier: "reserve" | "private", t: string) => ({ tier, tag: t, warn: false, areas: [] });
    const frame = { tags: [tag("reserve", "Crosses Indigenous land"), tag("private", "Crosses private land")], text: "x" };
    draw(frame);
    expect(screen.queryByTestId("access-tag-folded")).toBeNull();
    cleanup();
    vi.spyOn(PixelRatio, "getFontScale").mockReturnValue(1.3);
    draw(frame);
    expect(screen.getByTestId("access-tag-folded").textContent).toBe("Crosses 2 kinds of land");
    expect(screen.queryByTestId("access-tag")).toBeNull();
    fireEvent.click(screen.getByTestId("access-tags"));
    expect([...screen.getAllByTestId("access-tag")].map((e) => e.textContent)).toEqual(["Crosses Indigenous land", "Crosses private land"]);
  });

  it("no tags: nothing drawn", () => {
    draw({ tags: [], text: "" });
    expect(screen.queryByTestId("access-notices")).toBeNull();
  });
});

describe("(T1418, owner 2026-12-06 \"keep today but the land notes scroll\") the land notes at a large text size", () => {
  const COQUITLAM = (vectors.cases.find((c) => c.name === "coquitlam-part-4")!.frame) as AccessFrame;
  const drawAt = (scale: number) => {
    vi.spyOn(PixelRatio, "getFontScale").mockReturnValue(scale);
    render(<RegsScreen troutSources={TEST_TROUT_SOURCES} sources={TEST_SOURCES} page={page} palette={LIGHT} actions={NOOP}
                       onDate={() => {}} access={{ kind: "tags", frame: COQUITLAM }} />);
  };
  it.each([1, 1.3])("%sx: pinned under the header, outside the scroll (as before)", (scale) => {
    drawAt(scale);
    const notes = screen.getByTestId("access-notices");
    expect(screen.getByTestId("regs-scroll").contains(notes)).toBe(false);
    expect(screen.getByTestId("regs-view").contains(notes)).toBe(true);
  });
  it("2x: the first thing in the scrolled page, and drawn once", () => {
    drawAt(2);
    expect(screen.getAllByTestId("access-notices")).toHaveLength(1);
    const notes = screen.getByTestId("access-notices");
    expect(screen.getByTestId("regs-content").firstElementChild).toBe(notes);
    // still opens its sentence where it now sits
    fireEvent.click(screen.getByTestId("access-tags"));
    expect(screen.getByTestId("access-text").textContent).toBe(COQUITLAM.text);
  });
});
