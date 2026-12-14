/**
 * (T1563 PROPOSAL) THE STAMP LINES ON THE TROUT TABLE AND THE SALMON CARD: the data the four options draw (a look, built in
 * the app behind one switch; the owner picks, the rest is deleted). Today only the White sturgeon "Other fish" row says
 * "You need <licence ›> <when>"; a steelhead or Shuswap rainbow row in the trout table, and the Salmon card, say nothing
 * and the Licence tab alone names the stamp.
 *
 * STAND-IN: the stored `stamps` of the trout table's rows are not per fish and the Salmon card has none (the pipeline's
 * `stamps.py` words rows and groups, not the table or the DFO card), so here the stamp of a fish is the Licence tab's own
 * item for the document that names it (`licence.ts` `stampDocsOf`, the stored licence answer for a B.C. resident adult).
 * The shipped build moves this to the release (a `stamps` list on the trout table's rows, a group stamp on the Salmon
 * card, `stamps.py`); the words (`tree.ts` `stampLine`) do not change. No word is new but the tag (`STAMP_WORDS.TAG`).
 */
import type { RegsInputs } from "./inputs";
import { stampDocsOf } from "./licence";
import type { Line } from "./line";
import type { TroutVM } from "./model";
import { stampLine } from "./tree";
import { STAMP_WORDS } from "./words";

/** The group the Salmon card's stamp is asked for by: the licence answer's own group code for salmon. */
const SALMON = "SALMON";

export interface StampProposalVM {
  /** a trout table row (its key) -> its stamp lines, "You need <stamp ›> <when>"; a row with none is absent */
  readonly rows: Readonly<Record<string, readonly Line[]>>;
  /** every distinct stamp of the table's rows, once each (option B: under the table) */
  readonly table: readonly Line[];
  /** the Salmon card's stamp lines (the card is the host's: DFO's); [] where the licence answer names none */
  readonly salmon: readonly Line[];
  /** the short tag (option C): "Licence ›" opening the Licence tab */
  readonly tag: Line;
}

export function stampProposalOf(inp: RegsInputs, trout: TroutVM | null): StampProposalVM | null {
  const docs = stampDocsOf(inp);
  if (!docs.length) return null;
  const rows: Record<string, readonly Line[]> = {};
  const seen = new Set<string>(), table: Line[] = [];
  for (const b of trout?.boxes ?? []) {
    if (b.kind === "closed") continue;                                  // a closed fish may not be fished: no document
    for (const r of b.rows) {
      // a fish-for document where the fish may be fished, a keep document only where it may be kept (stamps.py `pick`)
      const got = docs.filter((d) => d.fish.includes(r.fish) && (d.act === "targeting" || b.kind === "keep"));
      if (!got.length) continue;
      rows[r.key] = got.map(stampLine);
      for (const d of got) if (!seen.has(d.doc)) { seen.add(d.doc); table.push(stampLine(d)); }
    }
  }
  const salmon = docs.filter((d) => d.fish.includes(SALMON)).map(stampLine);
  if (!table.length && !salmon.length) return null;
  return { rows, table, salmon, tag: [{ t: "link", s: STAMP_WORDS.TAG, open: { tab: "licence" } }] };
}
