/**
 * The word table: frozen, and every fixed word a presenter may say is in ALL_WORDS (the set the no-hand-facts render
 * test subtracts against). The tab labels are also compared with every golden state in
 * conformance/src/regs/line.golden.test.ts (retired, T439) (core cannot read files).
 */
import { describe, expect, it } from "vitest";
import { MONTHS, WEEKDAYS } from "../calendar.generated";
import { ALL_WORDS, METHODS, MONTH1, WD3, WORDS, pageWaterNoun, waterNoun, wordsIn } from "./words";

describe("WORDS", () => {
  it("is frozen, and every value is a non-empty string, a function or a frozen list", () => {
    expect(Object.isFrozen(WORDS)).toBe(true);
    for (const [k, v] of Object.entries(WORDS)) {
      if (typeof v === "string") expect(v.length, k).toBeGreaterThan(0);
      else if (Array.isArray(v)) expect(Object.isFrozen(v), k).toBe(true);
      else expect(typeof v, k).toBe("function");
    }
  });

  it("names the four tabs in the page's order", () => {
    expect([WORDS.TAB_KEEP, WORDS.TAB_GEAR, WORDS.TAB_METHODS, WORDS.TAB_LICENCE])
      .toEqual(["Keep", "Gear", "Methods", "Licence"]);
  });
});

describe("ALL_WORDS", () => {
  it("holds every string constant, the short weekdays and the month initials", () => {
    expect(ALL_WORDS.has("What you can keep")).toBe(true);
    expect(ALL_WORDS.has("B.C. Synopsis")).toBe(true);
    expect(ALL_WORDS.has("Fri")).toBe(true);
    expect(ALL_WORDS.has("J")).toBe(true);
    for (const v of Object.values(WORDS)) if (typeof v === "string") expect(ALL_WORDS.has(v), v).toBe(true);
  });

  it("holds the fixed fragments of every function word, never the data put into it (T06)", () => {
    for (const w of ["under ", " cm", "over ", " + ", " more", "(no words in the answers for ", ")", "(rule ",
      ": missing from the page’s data)", "Missing from the page’s data: rule "]) expect(ALL_WORDS.has(w), w).toBe(true);
    expect(ALL_WORDS.has("")).toBe(false);
    expect([...ALL_WORDS].some((w) => w.includes("\u0000"))).toBe(false);
  });

  it("says describe()'s words (T06)", () => {
    expect(WORDS.UNDER(50)).toBe("under 50 cm");
    expect(WORDS.OVER(50)).toBe("over 50 cm");
    expect(WORDS.MORE(3)).toBe(" + 3 more");
    expect(WORDS.NO_WORDS("z2:a::a.r1")).toBe("(no words in the answers for z2:a::a.r1)");
    expect(WORDS.MISSING_RULE(7)).toBe("(rule 7: missing from the page’s data)");
    expect(WORDS.MISSING_DATA(7)).toBe("Missing from the page’s data: rule 7");
    expect(WORDS.LC_KEEP).toEqual(["Dolly", "Arctic", "Nooksack", "Salish", "Cultus", "Enos", "Coastal", "Westslope", "Misty",
      "Vananda", "Paxton", "Hadley", "Morrison", "Rocky", "Speckled", "Charlotte"]);
    expect(ALL_WORDS.has("Dolly")).toBe(false);   // a proper-noun prefix is a match key, not a word the page says
  });

  it("holds the Gear tab's words and fragments (T30)", () => {
    for (const w of ["Lines", "Hooks", "Weight on the line", "Next", "Now", "· applies {day}", "Sources", "›", "No fishing here until ",
      ".", "No fishing here on any day of the year.", "B.C. rule", "Region ", " rule", " · "]) expect(ALL_WORDS.has(w), w).toBe(true);
  });

  it("holds the Bait item's words and fragments (T31)", () => {
    for (const w of ["Bait", "No natural bait", "Bait ban", " — all year", " · applies {day}", " · not {day}", "Roe (fish eggs)", "on streams", "allowed · not part of the ",
      " ban", "carry up to ", " kg", " is still OK", "Allowed", "Not allowed", "✓", "✕"]) expect(ALL_WORDS.has(w), w).toBe(true);
  });

  it("holds the Methods tab's words and fragments (T32)", () => {
    for (const w of ["Ways to fish", "Boats", "Reference", "Handling fish", " rules that apply everywhere", ". For fish that are not game fish, such as carp, suckers and northern pikeminnow.",
      "not for ", " allowed", "must be ", "with a ", ": ", "release anything in the trap that isn’t a crayfish", "When you catch a fish",
      "Never", "Single point only (no trebles)", "up to ", "within ", " m of the hook", "Hook, lure or fly per line"]) expect(ALL_WORDS.has(w), w).toBe(true);
  });

  it("derives the short weekdays and month initials from the generated calendar", () => {
    expect(WD3).toEqual(WEEKDAYS.map((w) => w.slice(0, 3)));
    expect(WD3.join(" ")).toBe("Mon Tue Wed Thu Fri Sat Sun");
    expect(MONTH1).toEqual(MONTHS.map((m) => m[0]));
    expect(MONTH1.join("")).toBe("JFMAMJJASOND");
  });
});

describe("waterNoun: the one noun for a kind of water (T116)", () => {
  it("says every atlas kind in a sentence and as a row label; an unknown kind as the atlas spells it", () => {
    const kinds = ["stream", "lake", "wetland", "canal"];
    expect(kinds.map((k) => waterNoun(k, "page"))).toEqual(["river", "lake", "wetland", "canal"]);
    expect(kinds.map((k) => waterNoun(k, "row"))).toEqual(["Stream", "Lake", "Wetland", "canal"]);
  });

  it("composes the page's sentences whole for every kind", () => {
    expect(["stream", "lake", "wetland"].map((k) => WORDS.BY_WATER(waterNoun(k, "page"))))
      .toEqual(["this river’s rule", "this lake’s rule", "this wetland’s rule"]);
    expect(WORDS.CALM_BOAT(waterNoun("wetland", "page"))).toBe("Fishing rules are the same everywhere on this wetland.");
  });

  it("pageWaterNoun: a page's water by its item's kind, else its key's (an unnamed section), else a river", () => {
    const of = (item: string | null, key: string | null) => pageWaterNoun({ item: item ? { kind: item } : null, key: key ? { kind: key } : null });
    expect([of("lake", "stream"), of(null, "wetland"), of(null, "lake"), of(null, null), of("wetland", null)])
      .toEqual(["lake", "wetland", "lake", "river", "wetland"]);
  });

  it("every noun it says is a word the no-hand-facts test knows", () => {
    for (const k of ["stream", "lake", "wetland"]) for (const f of ["page", "row"] as const) expect(ALL_WORDS.has(waterNoun(k, f)), `${k}/${f}`).toBe(true);
  });
});

describe("wordsIn: the fixed words of a Line, data left out", () => {
  it("returns text and link words and the fixed words of term and book runs, never a number", () => {
    expect(wordsIn([
      { t: "text", s: "Only " }, { t: "num", s: "2", size: "inline" }, { t: "term", ids: ["daily_quota"] },
      { t: "term", ids: ["a", "b"] }, { t: "book", printed: 21, pdf: 23 }, { t: "book", printed: 80, pdf: 86, bare: true },
      { t: "link", s: "How to tell ›", open: "hatch" },
    ])).toEqual(["Only ", "ⓘ", "What these words mean", "B.C. Synopsis", "How to tell ›"]);
  });
});

describe("(T1085) a terminal-attachment count's label says its clause's members", () => {
  it("the province's rule keeps the default; the ice rule's members (the owner's plain words) say the same; other slots are unchanged", () => {
    expect(METHODS.SLOT_LABEL_OF("terminal_attachments_per_line")).toBe("Hook, lure or fly per line");
    expect(METHODS.SLOT_LABEL_OF("terminal_attachments_per_line", ["hook", "artificial_lure", "artificial_fly"])).toBe("Hook, lure or fly per line");
    expect(METHODS.SLOT_LABEL_OF("terminal_attachments_per_line", ["artificial_lure", "artificial_fly", "terminal_attractor"]))
      .toBe("Hook, lure or fly per line");
    expect(METHODS.SLOT_LABEL_OF("lines_per_angler", ["x"])).toBe("Lines");
  });
});
