// (T1518, owner 2026-12-10 "Separate, one line") THE CANADA.CA SITE BANNER IS NO REGION'S HEADER. The worker's half of
// pipeline/tests/test_dfo_site_notice_t1518.py: the page with the banner is the vectors' `site_banner` case (the saved
// Region 1 page with the live banner inserted as DFO printed it, one shared fixture: AGENTS 40). With it the header
// notes, their digest and the page's general text are the same as without it; the feed tells it as ONE quiet line.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { compose } from "../src/events";
import { dfoEvents } from "../src/index";
import { digest, parseHeader } from "../src/dfo/header";
import { pageTexts, siteLine } from "../src/dfo/live";
import { parseRegion, siteNotices } from "../src/dfo/parse";

const FIX = join(__dirname, "fixtures/dfo");
const V = JSON.parse(readFileSync(join(FIX, "python-vectors.generated.json"), "utf-8"));
const CASE = V.live.cases.site_banner as { slug: string; edits: [string, string][] };
const clean = readFileSync(join(FIX, `pages/region${CASE.slug}-eng.html`), "utf-8");
const banner = CASE.edits.reduce((h, [a, b]) => h.replace(a, b), clean);
const BANNER = "Due to an increase in cyber threats, some Government of Canada websites and online services may be temporarily unavailable. " +
  "We're taking precautionary measures and working to restore services quickly. If you can’t access a service, please try again later.";

describe("T1518: the site banner", () => {
  it("changes no header note, no digest and no general text; its words are the site notice", () => {
    expect(banner).not.toBe(clean);
    expect(parseHeader(banner, "1")).toEqual(parseHeader(clean, "1"));
    expect(digest(parseHeader(banner, "1"))).toBe(digest(parseHeader(clean, "1")));
    expect(pageTexts(banner, "1")).toEqual(pageTexts(clean, "1"));
    expect(parseRegion(banner, "1").preamble).toEqual(parseRegion(clean, "1").preamble);
    expect(siteNotices(banner)).toEqual([BANNER]);
    expect(siteNotices(clean)).toEqual([]);
  });
  it("is told by its container, not its words; DFO's own alert-info box stays page text", () => {
    const h1 = CASE.edits[0]![0];
    const odd = clean.replace(h1, `${h1}<div class="alert alert-warning"><div><p>Odd words</p></div><p>more</p></div>`);
    expect(siteNotices(odd)).toEqual(["Odd words more"]);
    expect(parseHeader(odd, "1")).toEqual(parseHeader(clean, "1"));
    expect(pageTexts(clean, "1").some((t) => t.startsWith("Unless otherwise stated in the table below"))).toBe(true);
    // a container that never closes is no site notice: DFO's prose is not swallowed (the Python's test too)
    const open = clean.replace(h1, `${h1}<div class="alert alert-warning"><p>Odd words</p>`);
    expect(siteNotices(open)).toEqual([]);
    expect(pageTexts(open, "1")).toContain("Odd words");
    expect(pageTexts(clean, "1").every((t) => pageTexts(open, "1").includes(t))).toBe(true);
  });
  it("is one quiet line for every region that carries it, keyed by the regions and the words", () => {
    const on = Object.fromEntries(["1", "3", "4", "5a", "5b", "7", "8"].map((s) => [s, [BANNER]]));
    const [line, ...more] = siteLine({ ...on, "2": [], "6": [] });
    expect(more).toEqual([]);
    expect(line!.urgent).toBe(false);
    expect(line!.text.split("\n")).toEqual(["Canada.ca site notice on 7 regions (not a fishing rule)", `- Regions 1, 3, 4, 5a, 5b, 7, 8: ${BANNER}`]);
    expect(siteLine({ "1": [], "2": [] })).toEqual([]);
    expect(siteLine(on)[0]!.key).toBe(line!.key);
    expect(siteLine({ ...on, "2": [BANNER] })[0]!.key).not.toBe(line!.key);
    // the owner's message: not urgent (the digest), no review step, one line naming the regions, no region block
    const [ev] = dfoEvents([line!], "2026-12-10T18:00:00Z");
    expect(ev!.urgent).toBe(false);
    expect(ev!.text).toBe(line!.text);
    expect(ev!.title).toBe("Canada.ca site notice on 7 regions (not a fishing rule)");
    const [m] = compose([ev!], false);
    expect(m!.subject).toContain("DFO: Canada.ca site notice on 7 regions (not a fishing rule)");
    expect(m!.text).not.toContain("header text changed");
    expect(m!.text).not.toContain("Review app");
    expect(m!.text).toContain("on Regions 1, 3, 4, 5a, 5b, 7, 8; kept out of the header and the card");
  });
});
