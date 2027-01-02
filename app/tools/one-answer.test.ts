/**
 * (T620) THE SAME ANSWER ON EVERY SURFACE: one water on one day says one thing wherever the app says it. The surfaces
 * that state a water's regulation status or an instant are asked here for the pipeline's own fixture waters on a
 * closed day and the day after, and must agree: the search row (`rowStatus`), the status the map is handed
 * (`statusFeed`, then colours by `waterCodeOn` at ITS day), the core answer both read (`waterStatusOn`); a saved spot's
 * observed time and the Conditions card's time (`localStamp`). The day is always passed in: the Shell hands the search
 * sheet the map's day, and the source checks below fail if that wire is cut.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { bcFields, DAY_LABELS, decodeStatusIndex, localStamp, pentadLabel, pentadOf, spotHour, spotStamp, statusOfCode, waterStatusOn } from "@app/core";
import { statusFeed, rowStatus } from "@app/ui";
import { observedLine } from "@app/data/spots";
import { FIXTURE } from "../packages/core/src/statusIndex.fixture";

const INDEX = decodeStatusIndex(Uint8Array.from(atob(FIXTURE.bytes), (c) => c.charCodeAt(0)), FIXTURE.handles, FIXTURE.reach_digest);
const day = (iso: string) => { const [y, m, d] = iso.split("-").map(Number); return new Date(y!, m! - 1, d!); };
const ITEMS = [...new Set(FIXTURE.waters.map((w) => w[0] as string))];
const DAYS = [...new Set(FIXTURE.waters.map((w) => w[1] as string))];

describe("one water, one day, one status on every surface", () => {
  it("search row = the status the map is fed = core's answer, for every fixture water on every fixture day", () => {
    const disagree: unknown[] = [];
    for (const item of ITEMS) for (const iso of DAYS) {
      const d = day(iso);
      const feed = statusFeed({ statusOk: true, index: INDEX, day: d })!;
      const row = rowStatus(item as never, INDEX, d);
      const map = statusOfCode(feed.index.waterCodeOn(item, feed.day));
      const core = waterStatusOn(INDEX, item, d);
      if (row !== core || map !== core) disagree.push([item, iso, row, map, core]);
    }
    expect(disagree).toEqual([]);
    expect(ITEMS.length).toBeGreaterThan(1);
    // the fixture really has a water whose answer moves with the day (else the test could not see a wrong day)
    expect(new Set(DAYS.map((iso) => waterStatusOn(INDEX, "gnis:1", day(iso)))).size).toBeGreaterThan(1);
  });

  it("a saved spot's observed time is on the Conditions card's clock (one B.C. clock), in the spots' one style (T819)", () => {
    // (T819 item 10, owner-picked) a spot says every date "Sun 15 Nov, 5 pm" (`spotStamp`); the clock under it is the
    // card's: the same B.C. day and hour as `localStamp` says for the same instant
    for (const iso of ["2026-08-30T16:00:00Z", "2026-11-09T02:15:00Z"]) {
      const ms = Date.parse(iso);
      expect(observedLine(iso)).toBe(`observed ${spotStamp(ms)}`);
      const f = bcFields(ms);
      expect(localStamp(ms).startsWith(`${f.year}-${String(f.month).padStart(2, "0")}-${String(f.day).padStart(2, "0")} at ${String(f.hour).padStart(2, "0")}`)).toBe(true);
      expect(spotHour(ms)).toBe(`${f.hour % 12 || 12}${f.minute ? `:${String(f.minute).padStart(2, "0")}` : ""} ${f.hour < 12 ? "am" : "pm"}`);
    }
  });

  it("the wires: the Shell hands the search sheet the map's day, and a row's status has no day of its own", () => {
    const shell = readFileSync(new URL("../packages/ui-native/src/Shell.tsx", import.meta.url), "utf8");
    expect(/<SearchSheet[^>]*day=\{mapDay\}/s.test(shell)).toBe(true);
    // (T1733) and the salmon the map holds, whose closures of all fishing the map draws
    expect(/<SearchSheet[^>]*salmon=\{col\.salmonFacts\}/s.test(shell)).toBe(true);
    // (T1734) and whether the map is in its Salmon view, whose answers the dots then are
    expect(/<SearchSheet[^>]*salmonView=\{tab === "map" && col\.regsLayer === "salmon"\}/s.test(shell)).toBe(true);
    const row = readFileSync(new URL("../packages/ui-native/src/search/SheetRow.tsx", import.meta.url), "utf8");
    expect(row).not.toMatch(/bcNow\(|new Date\(/);
    const search = readFileSync(new URL("../packages/ui/src/search.ts", import.meta.url), "utf8");
    expect(search).toMatch(/export function rowStatus\(item: ItemId, index: StatusIndex \| null,\s*on: Date\)/);
  });
});

describe("Runs has its own day, named from the one B.C. clock (T624)", () => {
  const src = (rel: string) => readFileSync(new URL(rel, import.meta.url), "utf8");
  it("the map's day never reaches Runs' months, which are marked from B.C.'s today", () => {
    const timing = src("../packages/ui/src/runTiming.ts");
    expect(timing).not.toMatch(/mapDay/);
    // (T1673) no day held until the reader moves it: it opens on today's pentad and follows it
    expect(timing).toMatch(/const \[held, setHeld\] = useState<number \| null>\(null\);\n\s*const pentad = held \?\? today;/);
    const colouring = src("../packages/ui-native/src/shell/useMapColouring.ts");
    expect(/useRunTiming\(\{[^}]*\bmapDay\b/s.test(colouring)).toBe(false);
    expect(src("../packages/ui-native/src/info/FactsMapCard.tsx")).toMatch(/month = monthOfPentad\(r\.pentad\), now = monthOfPentad\(r\.today\)/);
  });
  it("it says which day it shows, and 'today' only for B.C.'s today", () => {
    const now = day("2026-11-10"), later = day("2026-12-02");
    expect(DAY_LABELS.runs(pentadOf(now), pentadOf(now))).toBe(`Runs: ${pentadLabel(pentadOf(now))} (today)`);
    expect(DAY_LABELS.runs(pentadOf(later), pentadOf(now))).toBe(`Runs: ${pentadLabel(pentadOf(later))}`);
  });
});
