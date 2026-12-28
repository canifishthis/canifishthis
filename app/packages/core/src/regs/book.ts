/**
 * A rule's Rule book pages as Line runs (prototype `bookLinks` / `citeBooks`: one "Rule book p.N ↗" link per page the data
 * names, one space between them). The pages are the store's (`RuleFacts.book` [[printed, pdf]]); nothing is computed.
 *
 * Ports (regs-v11.html @ 7fb6809f, inventory names): bookLinks.
 */
import type { BookBox } from "../answers.generated";
import type { RegsInputs, RuleView } from "./inputs";
import { text, type Line, type Run } from "./line";

/** The book runs of a page list, a " " text run between two links. No pages: []. */
export function bookLine(pages: readonly (readonly [number, number])[], boxes?: readonly BookBox[] | null): Line {
  const out: Run[] = [];
  pages.forEach(([printed, pdf], i) => {
    if (i) out.push(text(" "));
    const box = boxes?.filter((b) => b.pdf === pdf);   // T215: the entry's row(s) on that PDF page, to highlight
    out.push(box?.length ? { t: "book", printed, pdf, box } : { t: "book", printed, pdf });
  });
  return out;
}

/** (T981) A local authority's closure cites no book page: its one "<site> ↗" run to the page that says so (`facts.cited`). */
const citedLine = (r: RuleView | null): Line | null => {
  const c = r?.facts?.cited;
  return c ? [{ t: "web", s: c.link, url: c.url }] : null;
};

/** A rule's book runs (`facts.book`), or its cited page (T981); a rule with no facts (the noRule stand-in) has none. */
export const ruleBook = (r: RuleView): Line => citedLine(r) ?? bookLine(r.facts?.book ?? [], r.facts?.book_box);

/** A rule's book runs, or none for no rule (the banner's and group head's "Rule book p.N ↗"); a cited page (T981). */
export const ruleBookLine = (r: RuleView | null): Line => citedLine(r) ?? bookLine(r?.facts?.book ?? [], r?.facts?.book_box);

/** `[...line, " ", ...book]` — a sentence and its book links as separate elements (contracts.md §1: one space); no book: the line. */
export function withBook(line: Line, book: Line): Line {
  return book.length ? [...line, text(" "), ...book] : line;
}

/** (T1881, owner 2026-12-24) a sentence that names a page's map, "the Liard River watershed (map p.63)" (Python's words,
 *  `rows/groups.py scope_words`): the page is a link to the book. Null: the sentence names none. */
export function mapPageLine(says: string, pdfPages: RegsInputs["statics"]["pdfPages"]): Line | null {
  const m = /^(.*\(map )p\.(\d+)(\).*)$/.exec(says);
  if (!m) return null;
  const printed = Number(m[2]);
  return [text(m[1]!), { t: "book", printed, pdf: pdfPages[printed] ?? null, bare: true }, text(m[3]!)];
}

/** The B.C. Freshwater Fishing Regulations Synopsis the "Rule book p.N ↗" links open (prototype SYNOPSIS_PDF). */
export const SYNOPSIS_PDF = "https://www2.gov.bc.ca/assets/gov/sports-recreation-arts-and-culture/outdoor-recreation/fishing-and-hunting/freshwater-fishing/fishing_synopsis.pdf";
/**
 * A book run's link (decisions D6 a): on web the synopsis at its PDF page (`#page=`); on native (`os` = Platform.OS, any
 * value but "web") the bare PDF URL — a native viewer ignores the fragment and the link's label names the printed page.
 */
export const bookUrl = (pdf: number, os: string = "web"): string => (os === "web" ? `${SYNOPSIS_PDF}#page=${pdf}` : SYNOPSIS_PDF);
