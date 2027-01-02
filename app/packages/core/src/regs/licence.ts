/**
 * T33 — the Licence tab for one angler (`Who`): the question, the two choices, the profile's label, then the answer in draw
 * order (classified-water boxes, the under-16 box, the "You need" list, the paper-licence line, the not-yet-mapped box,
 * the guiding fold drawn open). No source line: the prototype's `licsrc:` sheet ("Where each one comes from") only restated
 * the items and is removed (owner 2026-11-04).
 *
 * Ports (inventory names @ 7fb6809f, regs v38): page v36 LX, DOC, AXES, whoTxt, actTxt, priceTxt, pathHtml,
 * otherCard, licParts (+ whenTxt, alsoTxt, docGi, fishOf); prototype licence (+ one,
 * asNeeds), render (the licence-list patches).
 *
 * OWNER RULE 2026-10-21: nothing here decides a regulation. Which documents an angler needs, every requirement, exemption,
 * designation, price and path is the stored licence answer (`licence_frame` → holds / profiles / under_16); this module
 * SELECTS the angler's profile (and, under 16, the stored `under_16` entry of their residency — what the youth buys and
 * who they fish with, never re-derived from the 16+ answer), GROUPS the answer into blocks and WORDS it. Licensing never affects open / closed (memory "licensing rewrite decisions"); the
 * angler is whoever the reader says (D8). The prototype's render-time steelhead-stamp DROP (a stamp removed from the list
 * where the card says steelhead are closed, round 20i O3) DECIDES a requirement and is NOT ported: the pipeline ships it
 * (licence 7, `stamps.drop_closed_steelhead_stamp`: the stored documents already leave the stamp out; decisions D21 (b)).
 * An under-16's document is named with its stored alternatives (licence 7 `under_16[].buy[].or`), as the 16+ list names
 * its own.
 */
import { classBadgeOf } from "./classBadge";
import type { DocumentNeed, Path_, Prices, PrintedRequirement, When } from "../answers.generated";
import type { Holds, LicenceValue, MayNeed, ProfileAnswer, RegsInputs } from "./inputs";
import type { LicenceBlockVM, LicenceVM, NeedItemVM, PriceVM, Who } from "./model";
import { cap, expand, join, lc, lcNames, SALMON_GROUP, type SpeciesBook } from "./names";
import { AGE_DIM, profileIndex } from "./tap";
import { rangeTxt, whenDates, type RuleWhen } from "./time";
import { LIC, WORDS } from "./words";


// ── the angler ──────────────────────────────────────────────────────────────────────────────────────────────────────

/** The profile's index into `static licence.profiles` (guidance non_guided, status none — the app asks neither). */
export function profileOf(who: Who, s: RegsInputs["statics"]): number {
  return profileIndex(who, s.profileDims, s.profiles);
}

// ── the export licensing words ──────────────────────────────────────────────────────────────────────────────────────

export interface LicWords {
  readonly key: string; readonly kind: string; readonly label: string; readonly verbatim: string; readonly placement: string;
  readonly fields: Readonly<Record<string, any>>; readonly parts?: Readonly<Record<string, string>>;
  readonly prov: { readonly entry_name?: string; readonly why?: string | null; readonly uncertain?: boolean };
  readonly period?: { readonly says: string; readonly dates?: readonly unknown[] } | null;
  readonly stamp_waiver?: { readonly says: string } | null;
  /** (T801 item 2) the book's separate-licence line for non-residents, one whole sentence, on a classified designation whose
   *  entry prints it (the Skeena River 2 and Section 4, p.53); absent or null = no line */
  readonly non_resident_note?: { readonly says: string } | null;
  readonly not_yet_mapped?: { readonly part: string; readonly says: string } | null;
}

/** page v36 LX: the licensing record `lix` (export words), keyed `${entry_id}::${record_id}`; a stand-in when absent. */
export function lx(inp: RegsInputs, lix: number): LicWords {
  const l = inp.lics.get(lix) as (Omit<LicWords, "key"> & { entry_id: string; record_id: string }) | undefined;
  if (!l) return { key: `#L${lix}`, kind: "?", label: LIC.MISSING_LIC(lix), verbatim: "", placement: "", fields: {}, prov: {} };
  return { ...l, key: `${l.entry_id}::${l.record_id}`, fields: l.fields ?? {}, prov: l.prov ?? {}, verbatim: l.verbatim ?? "" };
}

/** page v36 DOC: a document's name (export.licences), else its code in words. */
const docName = (inp: RegsInputs, d: string): string =>
  (inp.statics.exportLicences as Record<string, { name?: string }> | null)?.[d]?.name || d.replace(/_/g, " ");

// ── words ───────────────────────────────────────────────────────────────────────────────────────────────────────────

type AxisName = keyof typeof LIC.AXES;
/** page v36 whoTxt: a licence `who` in words ("16 or older", "canadian, other province"); null = every angler. */
export function whoTxt(who: Readonly<Record<string, unknown>> | null | undefined): string {
  if (!who) return LIC.EVERY_ANGLER;
  return Object.entries(who).map(([a, l]) => (Array.isArray(l) ? l : [l]).map((v) => {
    const t = String((LIC.AXES as Record<string, readonly (readonly [string, string])[]>)[a as AxisName]?.find((x) => x[0] === v)?.[1] ?? v);
    return a === "status" ? (v === "indian_bc_resident" ? LIC.WHO_STATUS_FN : t) : t.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase());
  }).join(WORDS.OR)).join(LIC.SEP);
}

/** page v36 actTxt: a licence `when` as its act ("To fish here", "To keep salmon", "To fish for steelhead"). */
export function actTxt(w: When, sp: SpeciesBook): string {
  const codes = w.species ?? null;
  const name = (codes ? lcNames(sp, expand(sp, codes)) || codes.map((c) => (sp.groups[c]?.name || c).toLowerCase()).join(LIC.SEP) : "") || WORDS.FISH;
  const ls = (w.lengths ?? []) as readonly { min_cm?: number | null; max_cm?: number | null }[];
  const len = ls.length ? " " + ls.map((x) => x.min_cm != null && x.max_cm != null ? LIC.LEN_RANGE(x.min_cm, x.max_cm)
    : x.min_cm != null ? LIC.LEN_OVER(x.min_cm) : LIC.LEN_UNDER(x.max_cm!)).join(LIC.SEP) : "";
  switch (w.act) {
    case "fishing": return LIC.ACT_FISHING;
    case "targeting": return LIC.ACT_TARGETING(name);
    case "retaining": return LIC.ACT_RETAINING(name + len);
    case "retaining_recorded": return LIC.ACT_RECORDED;
    case "guiding": return LIC.ACT_GUIDING;
    default: return String(w.act);
  }
}

/** page v36 priceTxt: "$41.15 a year · $11.43 a day · $22.86 for 8 days". */
export function priceTxt(p: Prices): string {
  return pricesOf(p).map((x) => `${x.amount} ${x.per}`).join(LIC.DOT);
}

/** (T2205) the same prices in pieces, in the same order: the year's, a day's, 8 days' */
function pricesOf(p: Prices): readonly PriceVM[] {
  const of = (x: number, per: string): PriceVM => ({ amount: LIC.AMOUNT(x.toFixed(2)), per });
  return [...(p.year != null ? [of(p.year, LIC.A_YEAR)] : []), ...(p.day ?? []).map((x) => of(x, LIC.A_DAY)), ...(p.eight_days ?? []).map((x) => of(x, LIC.FOR_8_DAYS))];
}

/** page v36 pathHtml, in plain words: one way to meet a requirement. */
function pathTxt(inp: RegsInputs, p: Path_): string {
  const bits: string[] = [];
  if ("need" in p) bits.push(p.need?.length ? p.need.map((d) => docName(inp, d)).join(LIC.PLUS) : LIC.PATH_EXEMPT);
  if (p.accompanied_by) bits.push(LIC.PATH_WITH(whoTxt((p.accompanied_by.who ?? p.accompanied_by) as Record<string, unknown>))
    + (p.quota === "counts_to_companion" ? LIC.PATH_COUNTS : ""));
  if (p.as) bits.push(LIC.PATH_AS(whoTxt(((p.as as { who?: unknown }).who ?? p.as) as Record<string, unknown>)));
  return bits.join(" ") + (p.alt != null ? LIC.PATH_ALT : "");
}

/** the code a licence's or stamp's rule names all salmon by (the species book's own group is SALMON_GROUP) */
const ALL_SALMON = "SALMON";
const CLASSIFIED_DOC = "classified_waters_licence";
const BASIC_DOC = "basic_licence";

/** The licence_terms records `P` names on the requirements this document meets, in answer order. */
function termsOf(inp: RegsInputs, P: ProfileAnswer, doc: string): LicWords[] {
  const out: LicWords[] = [];
  for (const x of P.requirements) {
    if (!x.paths.some((p) => p.need?.includes(doc))) continue;
    for (const t of x.terms ?? []) {
      const l = lx(inp, t);
      if (l.kind === "?") throw new Error(`licence: the answer names licensing record ${t}, which the release does not hold`);
      if (l.kind !== "licence_terms" || l.fields.document !== doc) continue;
      if (!l.verbatim) throw new Error(`licence: the term ${l.key} the answer names has no words (verbatim)`);
      out.push(l);
    }
  }
  return out;
}

/**
 * (T670 G7, RULINGS Li13) THE BOOK'S TERMS OF A DOCUMENT, in the book's words, once, in answer order:
 *  - the Classified Waters Licence: every p.7 `licence_terms` record the stored answer hangs on it for this angler and water
 *    (the Kootenay booking on the Wigwam, the Dean draw on its Class I - Main Section);
 *  - the basic licence (owner 2026-11-12, "Show the fee only"): ONLY the reduced-fee term (the record that carries a
 *    `fee_cad`: the $1.14 for disabled B.C. residents), never the one-annual-licence term. The app does not ask whether the
 *    angler is disabled, so a B.C. resident adult is shown the sentence the stored answer of the DISABLED resident adult
 *    holds (`feeP`); the sentence states its own condition ("If you are a resident of B.C. and disabled: ...").
 *    (T1674, kinds-3) After it the price for people of 65 and over (p.5, $5.71 a year), read the same way from the stored
 *    answer of the resident adult of 65 and over (`oldP`), where it is not this angler's own price.
 */
function bookTerms(inp: RegsInputs, P: ProfileAnswer, doc: string, feeP: ProfileAnswer | null, oldP: ProfileAnswer | null, indianP: ProfileAnswer | null = null): readonly string[] {
  const out: string[] = [];
  const add = (v: string) => { if (!out.includes(v)) out.push(v); };
  if (doc === CLASSIFIED_DOC) for (const l of termsOf(inp, P, doc)) add(l.verbatim);
  if (doc === BASIC_DOC && feeP) for (const l of [...termsOf(inp, P, doc), ...termsOf(inp, feeP, doc)]) if (l.fields.fee_cad != null) add(l.verbatim);
  const yearly = (a: ProfileAnswer | null) => a?.documents.find((b) => b.doc === doc)?.prices?.year ?? null, old = yearly(oldP);
  if (doc === BASIC_DOC && old !== null && old !== yearly(P)) add(LIC.SENIOR_FEE(old.toFixed(2)));
  // (T2140, owner 2026-12-29) said where the stored answer for that status asks for no licence, stamp or permit here
  if (doc === BASIC_DOC && indianP && !indianP.documents.length && indianP.none_needed) add(LIC.INDIAN_NONE);
  return out;
}

/** (T973, owner 13:22) Why a carried unit may not apply: its unit and class, the waters with their own line it passed. */
export function mayWhyTxt(m: MayNeed): string {
  return LIC.MAY_WHY(m.unitName, m.classified, join(m.through), m.through.length > 1, m.part);
}

/**
 * (T1940, owner 2026-12-24, q-words-97 "a") Where the class comes from, when it is the law's word: the water's own book line
 * has no class ("this creek", "this river", else its name), a stream above such a water (that water's name), or the book does
 * not say it here and no line of such a water stands between (the Thompson's and Deena's streams, McKinley Creek).
 */
export function classLawOf(inp: Pick<RegsInputs, "item" | "byLaw">): string | null {
  const l = inp.byLaw;
  if (!l) return null;
  const own = l.through.some(([id]) => id === inp.item?.id), noun = /\b(creek|river)$/i.exec(inp.item?.name ?? "")?.[1]?.toLowerCase();
  const names = l.through.map(([, name]) => name);
  return !names.length ? LIC.LAW_ONLY(noun ?? null) : own && names.length === 1 && noun ? LIC.LAW_OWN(noun) : LIC.LAW_OF(join(names), names.length > 1);
}

/** What is said behind a fold about where a unit comes from, and the designation records it is about: (T973) a carried
 *  unit's why (the records its answer holds that the part's own does not), or (T1940) the law's word. */
type Carried = { readonly say: { readonly why: string } | { readonly law: string }; readonly on: (lix: number) => boolean };

// ── the answer ──────────────────────────────────────────────────────────────────────────────────────────────────────

/** `own`: (T1672) a document only the way that keeps the child's own limit needs */
type Item = NeedItemVM & { readonly docs: readonly string[]; readonly own?: boolean };

/** A stored profile answer (not a profile the frame leaves empty). */
export const isAnswer = (p: unknown): p is ProfileAnswer => !!p && typeof p === "object" && "documents" in p;
/** (T1672) The only documents this under-16 can ever need here, where the stored answer needs no adult with them (the B.C.
 *  resident: none, or the Creston Valley's permit alone); nothing on the page may ask
 *  for another. Null: the 16+ documents can apply (an adult; a visiting child, whose own limit is bought). Never decided here. */
export function onlyDocuments(inp: RegsInputs, who: Who): ReadonlySet<string> | null {
  const F = inp.frames?.licence, P = F?.profiles[profileOf(who, inp.statics)];
  if (who.age !== "u16" || !F || !isAnswer(P) || !isHolds(F.holds)) return null;
  const U = (F.under_16 ?? []).find((u) => u.residency === who.residency);
  return U && !U.with_adult ? new Set(P.documents.map((b) => b.doc)) : null;
}
/** The frame's holds of a non-tidal key. */
export const isHolds = (h: LicenceValue["holds"]): h is Holds => !("tidal" in h);

/** page v36 licParts for one stored profile answer, as typed blocks (the dropped pieces — the profile selects, "Showing
 *  the answer for:", the under-16 residency list, the "Rules for other anglers" fold, "All licence sources" — are the
 *  prototype's removals; so is the "Where each one comes from" fold and its sheet, owner 2026-11-04). */
function answerBlocks(inp: RegsInputs, F: LicenceValue & { holds: Holds }, who: Who, P: ProfileAnswer,
                      gloss: ReadonlySet<string>, carried: Carried | null = null, noStamps = false, today: ReadonlySet<number> = new Set()): LicenceBlockVM[] {
  const sp = inp.statics.exportSpecies, H = F.holds, DOC = (d: string) => docName(inp, d);
  const gi = (id: string): string[] => gloss.has(id) ? [id] : [];
  // the B.C. resident adult's reduced-fee sentence lives on the DISABLED resident adult's answer (the app does not ask)
  const statusAnswer = (status: string): ProfileAnswer | null => {
    const at = who.age === "adult" && who.residency === "resident" ? F.profiles[profileIndex(who, inp.statics.profileDims, inp.statics.profiles, { status })] : undefined;
    return isAnswer(at) ? at : null;
  };
  const feeP = statusAnswer("disabled"), oldP = statusAnswer("aged_65_plus"), indianP = statusAnswer("indian_bc_resident");
  const out: LicenceBlockVM[] = [];
  const des = (H.designations ?? []).map((d) => lx(inp, d));
  const datesOf = (w: unknown) => whenDates(w as RuleWhen).map(([a, b]) => rangeTxt(a, b)).join(LIC.SEP);
  const stampDates = des.filter((d) => d.fields.steelhead_stamp_during).map((d) => datesOf(d.fields.steelhead_stamp_during.when))[0] || "";
  // (T973) the why goes on the Classified Waters Licence row where this angler needs one, else on the unit's box
  const whyOnRow = !!carried && P.documents.some((b) => b.doc === CLASSIFIED_DOC);
  // (T2205) in the cards the Classified Waters Licence's row says its class boxes, and the steelhead stamp's row its dates; where no row
  // says them whole (an either-or, no "at any other time", a unit with no dates or with dates of its own), both keep their full words
  const classRow = P.documents.some((b) => b.doc === CLASSIFIED_DOC && b.when.on === "classified_period" && !(b.or ?? []).length);
  const stampRow = stampDates !== "" && P.documents.some((b) => b.when.on === "steelhead_period" && !(b.or ?? []).length && (b.also_when ?? []).length > 0)
    && des.every((d) => d.fields.steelhead_stamp_during && datesOf(d.fields.steelhead_stamp_during.when) === stampDates);
  const onClassRow: string[] = [];
  for (const [i, d] of des.entries()) {
    const f = d.fields;
    const box: Extract<LicenceBlockVM, { cls: "classbox" }> = { cls: "classbox" as const, head: d.period?.says ?? LIC.CLASS_HEAD(String(f.classified)), terms: gi(LIC.CLASS_TERM),
      ...(classRow ? { onRow: true as const } : {}),
      body: LIC.UNIT(String(f.unit_name || f.unit))
        // (T1672) the stamp's dates are not said to an angler who needs no stamp
        + (f.steelhead_stamp_during && !noStamps ? LIC.STAMP_DURING(datesOf(f.steelhead_stamp_during.when)) + (H.stamp_period ? LIC.IN_FORCE : "") + LIC.STAMP_OTHER_TIME : "")
        + (noStamps ? "" : d.stamp_waiver ? LIC.STOP + " " + d.stamp_waiver.says.replace(/\.$/, "") : f.steelhead_stamp_waived ? LIC.STAMP_WAIVED : "") + LIC.STOP
        + (d.non_resident_note ? " " + d.non_resident_note.says : ""),
      ...(carried && !whyOnRow && carried.on(H.designations![i]!) ? carried.say : {}) };
    // (T672, T462 audit G11) two designation records that say the same box, word for word (one licence unit printed on two
    // rows: the Elk's tributaries, the Stellako), are said once; a box that differs in any word is still drawn
    if (out.some((o) => o.cls === "classbox" && o.head === box.head && o.body === box.body)) continue;
    out.push(box);
    const stampSaid = stampRow && f.steelhead_stamp_during && !d.stamp_waiver && !f.steelhead_stamp_waived;
    onClassRow.push(`${box.head}${LIC.STOP} ${stampSaid ? LIC.UNIT(String(f.unit_name || f.unit)) + LIC.STOP + (d.non_resident_note ? " " + d.non_resident_note.says : "") : box.body}`);
  }
  // (T1879) a licence the book does not ask for until steelhead fishing reopens: the page's top line, said here once
  const badge = who.age === "u16" ? null : classBadgeOf(inp);
  if (badge?.notNow) out.push({ cls: "scopenote", text: `${badge.line}.` });
  if (H.contested) out.push({ cls: "flag", text: LIC.CONTESTED });
  // page v36's unresolved-licensing flags ("Check: … couldn't be placed on the map") need the store's item.unresolved, which
  // T09 does not load yet (no item carries one in the current release) — not drawn
  if (P.exempt) out.push({ cls: "scopenote", text: LIC.EXEMPT_FROM(P.exempt.from.map(DOC).join(LIC.SEP)) });
  // (T789 G8, owner 2026-11-17 "Yes, ship it") "From outside Canada": each closure to the non-resident alien THIS part's
  // rule set holds (`alien_closures`, only on those parts; never province-wide), its own note in the rule's own words;
  // (T1885) one that holds on the page's day says so, as the stamp's dates do
  if (who.residency === "non_resident_alien") for (const c of F.alien_closures ?? []) out.push({ cls: "scopenote", text: c.says + (today.has(c.rule) ? LIC.IN_FORCE : "") + LIC.STOP });
  const U = who.age === "u16" ? (F.under_16 ?? []).find((u) => u.residency === who.residency) : undefined;
  if (P.none_needed) out.push({ cls: "classbox", head: LIC.NONE_HEAD, terms: [],
    // (T1672) the stored sentence: "No licence or stamp needed, and you don't have to fish with a licence holder. ..."
    body: (U?.none_needed ? U.says : who.age === "u16" ? LIC.NONE_U16 : P.exempt ? LIC.NONE_EXEMPT : LIC.NONE_ANY) + " " + LIC.NONE_TAIL });

  // whenTxt / alsoTxt / docGi
  const perSays = des.map((d) => d.period?.says).filter(Boolean)[0];
  const whenTxt = (w: When): string => {
    const t = actTxt(w, sp);
    return w.on === "classified_period" && perSays ? LIC.WHILE_CLASSIFIED(lc(perSays.replace(/^Classified \(Class (I+)\)/, "Class $1")))
      : w.on === "steelhead_period" ? LIC.NEEDED_AT_ALL + (stampDates ? " " + stampDates : "") + LIC.WHATEVER
      : t === LIC.ACT_FISHING ? LIC.NEEDED_AT_ALL
      : t.startsWith(LIC.ACT_TARGETING("")) ? LIC.ONLY_IF(lc(t.replace(/^To /, ""))) + LIC.EVEN_RELEASE
      : t.startsWith(LIC.ACT_RETAINING("")) ? LIC.ONLY_IF(lc(t.replace(/^To /, ""))) : t;
  };
  const alsoTxt = (w: When): string => {
    const t = actTxt(w, sp);
    return t.startsWith(LIC.ACT_TARGETING("")) ? LIC.OTHER_TIME(lc(t.replace(/^To /, ""))) : lc(whenTxt(w));
  };
  // a Conservation Surcharge Stamp's ⓘ opens its own term (pipeline glossary `stamp_<licence key>`, owner 2026-11-04);
  // a release built before those terms has only the general `conservation_surcharge`, which it opens instead
  const docGi = (d: string): string[] => d === "steelhead_stamp" ? gi("steelhead_stamp") : d === "classified_waters_licence" ? gi("classified_waters")
    : /conservation surcharge/i.test(DOC(d)) ? (gloss.has(`stamp_${d}`) ? [`stamp_${d}`] : gi("conservation_surcharge")) : [];
  const altsOf = (b: DocumentNeed): string[] => (b.or ?? []).map((o) => o.need.map(DOC).join(LIC.PLUS));
  // (T2205) the card's words under the name: nothing where "You need" has said it, the class boxes, the stamp's dates
  const shortOf = (b: DocumentNeed): Pick<NeedItemVM, "short"> => {
    if (altsOf(b).length) return {};
    const also = b.also_when ?? [];
    if (b.doc === CLASSIFIED_DOC && b.when.on === "classified_period" && onClassRow.length)
      return { short: [...onClassRow, ...also.map((w) => cap(alsoTxt(w)) + LIC.STOP)].join(" ") };
    if (b.when.on === "steelhead_period" && stampRow)
      return { short: [stampDates + (H.stamp_period ? LIC.IN_FORCE : "") + LIC.WHATEVER, ...also.map(alsoTxt)].join(LIC.ALSO_SEP) };
    return whenTxt(b.when) === LIC.NEEDED_AT_ALL && !also.length ? { short: null } : {};
  };
  const pricedOf = (p: Prices | null | undefined): Pick<NeedItemVM, "prices"> => {
    const prices = pricesOf(p ?? {});
    return prices.length ? { prices } : {};
  };
  const fishOfNeed = (w: When): Pick<NeedItemVM, "fish"> => {
    const code = w.act === "targeting" || w.act === "retaining" ? w.species?.[0] : undefined;
    if (!code) return {};
    return { fish: code === SALMON_GROUP || code === ALL_SALMON ? "CH" : expand(sp, [code])[0] ?? code };   // salmon as a whole names no fish of its own: a chinook stands for it
  };
  const foldOf = (doc: string, book: readonly string[]): Pick<NeedItemVM, "bookFold"> =>
    !book.length ? {} : doc === BASIC_DOC ? { bookFold: LIC.LOWER_FOLD }
      : doc === CLASSIFIED_DOC && who.residency === "resident" ? { bookFold: LIC.BOOK_FOLD } : {};
  const itemOf = (b: DocumentNeed, A: ProfileAnswer): Item => {
    const alts = altsOf(b), book = bookTerms(inp, A, b.doc, feeP, oldP, indianP);
    return { name: cap([DOC(b.doc), ...alts].join(` ${LIC.OR} `)), docs: [b.doc], terms: docGi(b.doc),
      when: [whenTxt(b.when), ...(b.also_when ?? []).map(alsoTxt)].join(LIC.ALSO_SEP) + (alts.length ? LIC.EITHER : ""),
      price: priceTxt(b.prices ?? {}) || null, book, ...shortOf(b), ...pricedOf(b.prices), ...fishOfNeed(b.when), ...foldOf(b.doc, book),
      ...(whyOnRow && b.doc === CLASSIFIED_DOC ? carried!.say : {}) };
  };
  const buy: Item[] = P.documents.map((b) => itemOf(b, P));

  // under 16: the stored under_16 entry for this residency (pipeline licence.under_16_summary: with_adult, buy, own_limit).
  // The box is drawn wherever the entry lets them fish with a licensed adult (RULINGS Li3: both ways show). (T1658) Also
  // where the youth needs a document of their own either way (the Creston Valley permit): it stays first in the list, and
  // the two ways name what is needed beside it. `own_limit` without `none_needed` is
  // "keeps their own limit by buying" — the "Or buy … yourself" clause and the "Or, for your own limit" item.
  let inlinePrices = false;
  if (U?.with_adult) {
    const own = new Set(P.documents.map((b) => b.doc)), toBuy = U.buy.filter((b) => !own.has(b.doc));
    // a document with its stored alternatives (licence 7 `or`), named as the 16+ list names its own ("… or …")
    const buyName = (b: (typeof U.buy)[number]): string => cap([b.name, ...(b.or ?? []).map((o) => o.names.join(LIC.PLUS))].join(` ${LIC.OR} `));
    // the adult holds ALL the fishing needs, the child's own permit too (the Creston Valley's is for every angler)
    const W = U.with_adult, adults = U.buy.map(buyName), names = toBuy.map(buyName), byBuying = U.own_limit && !U.none_needed;
    const withAdult = LIC.YOUTH_WITH(W.who) + (adults.length ? LIC.YOUTH_DOCS(adults.join(LIC.SEP)) : "") + LIC.STOP + (W.counts ? LIC.YOUTH_COUNTS_S : "");
    // (T2205) the rows below say both ways, so the cards leave the box out; with nothing named to buy it stays
    out.push({ cls: "classbox youth", head: LIC.YOUTH_HEAD, terms: gi(LIC.YOUTH_TERM), ...(!byBuying || names.length ? { onRow: true as const } : {}),
      body: (withAdult
        + (byBuying ? LIC.YOUTH_BUY(names.length ? LIC.YOUTH_THE(names.join(LIC.PLUS)) : LIC.YOUTH_ADULT_NEEDS) : "")).trim() });
    buy.push({ name: own.size ? LIC.YOUTH_NOTHING_ELSE : LIC.YOUTH_NOTHING, docs: [], terms: [], when: W.counts ? LIC.YOUTH_COUNTS : LIC.YOUTH_HOLD, price: null, book: [], short: withAdult });
    // (T789 G10, owner 2026-11-17 "Yes, each its own price.") one document: its price on the price line; several: each
    // document carries its own price beside its name ("Basic angling licence ($62.87 a year · …) + Steelhead stamp
    // ($68.57 a year)"), never the first one's price under all of them
    const prices = toBuy.map((b) => priceTxt(b.prices));
    // (T1672) THE OWN LIMIT IS THE 16+ ANGLER'S ANSWER (the book: "and any supplementary licences and stamps you need"), so
    // that way says what the stored 16+ answer of the same residency says: the book's terms of what is bought (the Dean
    // draw, the 8-day licence), and each document it holds beside those ("Only if you keep salmon")
    const as = byBuying ? F.profiles[profileOf({ age: "adult", residency: who.residency }, inp.statics)] : undefined, asP = isAnswer(as) ? as : null;
    const book = asP ? [...new Set(toBuy.flatMap((b) => bookTerms(inp, asP, b.doc, null, null)))] : [];
    if (byBuying && names.length === 1) buy.push({ name: names[0]!, docs: [], terms: [], when: LIC.YOUTH_OWN, price: prices[0] || null, book, ...pricedOf(toBuy[0]!.prices) });
    else if (byBuying && names.length) {
      buy.push({ name: names.map((n, i) => prices[i] ? LIC.WITH_PRICE(n, prices[i]!) : n).join(LIC.PLUS), docs: [], terms: [],
                 when: LIC.YOUTH_OWN, price: null, book, each: names.map((name, i) => ({ name, prices: pricesOf(toBuy[i]!.prices) })) });
      inlinePrices = prices.some(Boolean);
    }
    const bought = new Set([...own, ...toBuy.map((b) => b.doc)]);
    for (const b of asP?.documents ?? []) if (!bought.has(b.doc)) buy.push({ ...itemOf(b, asP!), own: true });
  }
  // (T2144) where to buy, once, right under the basic licence (or under the last row, where that one is not in the list)
  const priced = buy.some((b) => b.price) || inlinePrices, basic = buy.findIndex((b) => b.docs.includes(BASIC_DOC));
  if (priced) { const i = basic < 0 ? buy.length - 1 : basic; buy[i] = { ...buy[i]!, buy: { label: LIC.BUY_LINK, url: LIC.BUY_URL } }; }
  if (buy.length) out.push({ cls: "needs", label: LIC.YOU_NEED, items: buy, onlyIf: null,
    priceNote: priced ? LIC.PRICE_NOTE : null });

  // the paper licence: the record duties that reach this part (answers display part paper_licence)
  const paperRules = (inp.item ? inp.item.parts[inp.partIx]?.paper_licence ?? [] : sectionPaperRules(inp)).map((r) => inp.rules.get(r));
  if (P.requirements.some((x) => x.when.act === "retaining_recorded") && paperRules.length) {
    const fishOf = (f: Readonly<Record<string, any>>): string => {
      const min = ((f.lengths ?? []) as { min_cm?: number | null }[]).find((l) => l.min_cm != null);
      return `${f.life_stage === "adult" ? LIC.ADULT : ""}${f.origin ? f.origin + " " : ""}${lcNames(sp, expand(sp, f.species ?? []), WORDS.OR)}${min ? " " + LIC.LEN_OVER(min.min_cm!) : ""}`;
    };
    const fish = [...new Set(paperRules.map((r) => fishOf(r.f)))];
    out.push({ cls: "paper", lead: LIC.PAPER_LEAD(/^[aeiou]/.test(fish[0]!) ? LIC.AN : LIC.A, join(fish, WORDS.OR)), strong: LIC.PAPER_STRONG, tail: LIC.PAPER_TAIL });
  }
  for (const l of (H.not_yet_mapped ?? []).map((x) => lx(inp, x)))
    out.push({ cls: "nymbox", label: LIC.NYM_HEAD, note: LIC.NYM_NOTE,
      says: nymSays(l.parts?.in_part || l.not_yet_mapped?.part || "", l.parts?.need || DOC(l.fields.satisfied_by?.[0]?.hold?.[0] || ""), l.parts?.doing || LIC.NYM_DOING) });
  if (!P.requirements.length && !P.none_needed) out.push({ cls: "muted", text: LIC.NOTHING });
  if ((P.guiding ?? []).length) out.push({ cls: "lostlist lopen", label: LIC.GUIDING, cards: P.guiding!.map((o) => otherCard(inp, o)) });
  return out;
}

/**
 * (T1970) The record duties of a water with NO NAME. A named water's part stores them (`paper_licence`, RULINGS P45); a
 * section has no part facts, so the same rule is read from the answer it does have: its set's rules with
 * `record_retention` whose fish some day of the year may be KEPT here (the stored rows' status). A fish the book gives no
 * limit for anywhere in the year (adult chinook: DFO sets it) has no status, so its duty stays.
 */
function sectionPaperRules(inp: Pick<RegsInputs, "ruleset" | "rules" | "year">): number[] {
  if (!inp.ruleset || !inp.year) return [];
  const rows = inp.year.rowsBySeg;
  return [...new Set([...inp.ruleset.reach, ...inp.ruleset.trib])].filter((rix) => {
    const r = inp.rules.get(rix);
    if (!r.f.record_retention) return false;
    const origins = r.f.origin ? [r.f.origin as "hatchery" | "wild"] : ["hatchery", "wild"] as const;
    const states = rows.flatMap((seg) => r.species.flatMap((fish) => origins.map((o) => seg?.fish[fish]?.[o]?.status)))
      .filter((x) => x !== undefined);
    return !states.length || states.some((x) => x === "keep" || x === "no_limit");
  });
}

/** A curated undrawn part that already starts by saying where it is: a preposition, a compass side followed by "of"
 *  ("north of the signs", "easterly of a line"; "south half" is a place) or a distance ("500 m upstream of the road"). */
const SAYS_WHERE = /^(?:(?:within|from|at|on|off|near|by|between|inside|outside|below|above|beyond|along|across|around|past|upstream|downstream)\b|(?:(?:north|south)(?:east|west)?|east|west)(?:erly)?\s+of\b|\d)/i;

/**
 * (T1343 row 18, and the review) The not-yet-mapped line, for every shape of curated `undrawn_part`: its leading "only"
 * and "in" dropped (the head and NYM_NOTE say only that part), then "In {part}, you need …" for a part that names a place
 * ("the drawdown area", "Big Lagoon"), or "{Part}, you need …" for one that already says where it is ("Within 100 m of the
 * dam, you need …"), never "In within …".
 */
export function nymSays(part: string, need: string, doing: string): string {
  const p = part.trim().replace(/^only\s+/i, "").replace(/^in\s+/i, "");
  return SAYS_WHERE.test(p) ? LIC.NYM_SAYS_AT(cap(p), need, doing) : LIC.NYM_SAYS(p, need, doing);
}

/** page v36 otherCard (the guiding fold, drawn open): for whom, the record's label, each way to meet it. */
function otherCard(inp: RegsInputs, o: PrintedRequirement): { forWho: string; label: string; paths: readonly string[] } {
  const l = lx(inp, o.req);
  return { forWho: LIC.FOR(whoTxt(l.fields.who) + (l.fields.who_except ? LIC.NOT_WHO(whoTxt(l.fields.who_except)) : "")), label: l.label,
           paths: o.paths.map((p) => pathTxt(inp, p)) };
}

/** prototype licence.asNeeds: with no "You need" list, every box that is not also a box of the ADULT RESIDENT's answer
 *  becomes an item of a "You need" list where the first such box was (its head the name, its body the when). */
function asNeeds(blocks: LicenceBlockVM[], adult: readonly LicenceBlockVM[] | null): LicenceBlockVM[] {
  if (blocks.some((b) => b.cls === "needs") || !adult?.some((b) => b.cls === "needs")) return blocks;
  const isBox = (b: LicenceBlockVM): b is Extract<LicenceBlockVM, { cls: "classbox" | "classbox youth" }> => b.cls === "classbox" || b.cls === "classbox youth";
  const shared = new Set(adult.filter(isBox).map((b) => licenceBlockLines(b).join(" ")));
  const own = blocks.filter((b) => isBox(b) && !shared.has(licenceBlockLines(b).join(" "))) as Extract<LicenceBlockVM, { cls: "classbox" | "classbox youth" }>[];
  if (!own.length) return blocks;
  const at = blocks.indexOf(own[0]!);
  const needs: LicenceBlockVM = { cls: "needs", label: LIC.YOU_NEED, onlyIf: null, priceNote: null,
    items: own.map((b): Item => ({ name: b.head, terms: b.terms, when: b.body, price: null, docs: [], book: [],
                                   ...("why" in b && b.why ? { why: b.why } : {}), ...("law" in b && b.law ? { law: b.law } : {}) })) };
  return [...blocks.slice(0, at), needs, ...blocks.slice(at).filter((b) => !own.includes(b as never))];
}

/** (b) below: the salmon stamp's short line with its record's "(not kokanee)" */
const withKokanee = <T extends NeedItemVM>(items: readonly T[], kokanee: (it: T) => boolean): readonly T[] =>
  items.map((it) => /salmon/i.test(it.name + " " + it.when) && !it.when.includes("not kokanee") && kokanee(it)
    ? { ...it, when: it.when.replace(/\.?$/, "") + " " + LIC.NOT_KOKANEE } : it);

/**
 * The prototype render()'s licence-list patches that WORD the list (decisions D21; isolated so a data fix deletes them):
 * (b) the salmon stamp's short line keeps its record's "(not kokanee)" — only when a stored requirement this document
 *     meets says so in its own label; (c) the conditional documents ("Only if …") move under "Also, only if…" unless none
 *     or all are conditional. The prototype's (a) — dropping the steelhead stamp where the card says steelhead are closed —
 *     decides a requirement and is NOT here (owner rule 2026-10-21): the pipeline's licence 7 documents leave it out.
 */
export function patchNeeds<T extends NeedItemVM>(items: readonly T[], kokanee: (it: T) => boolean):
  { items: readonly T[]; onlyIf: { label: string; items: readonly T[] } | null } {
  const ko = withKokanee(items, kokanee);
  const only = ko.filter((it) => /^Only if\b/i.test(it.when.trim()));
  if (!only.length || only.length === ko.length) return { items: ko, onlyIf: null };
  return { items: ko.filter((it) => !only.includes(it)), onlyIf: { label: LIC.ONLY_IF_HEAD, items: only } };
}

/** The question and the two choices (prototype licence: "Who is fishing?" ⓘ, age, then residency). */
function selectors(who: Who, gloss: ReadonlySet<string>): Pick<LicenceVM, "question" | "questionTerms" | "axes"> {
  return {
    question: LIC.QUESTION, questionTerms: gloss.has(LIC.Q_TERM) ? [LIC.Q_TERM] : [],
    axes: [
      { axis: "age", aria: LIC.QUESTION, options: LIC.AXES.age.map(([v, t]) => ({ value: v === "under_16" ? "u16" : "adult", text: t, checked: v === AGE_DIM[who.age] })) },
      { axis: "res", aria: LIC.QUESTION, options: LIC.AXES.residency.map(([v, t]) => ({ value: v, text: t, checked: v === who.residency })) },
    ],
  };
}

const EMPTY: LicenceVM = Object.freeze({ question: null, questionTerms: [], axes: [], label: "", blocks: [] });

/**
 * The Licence tab for `who`. Null outside B.C. (no key), and null on a closed day: nothing is said under it, so there is
 * no section and no tab (owner 2026-11-04: "on a page fully closed where license has no info the header should
 * disappear"; it was the prototype's empty section, D16 (a)). A tidal key, page v36's "Tidal water" box with the stored
 * tidal licence words (decisions D33 (b)).
 */
export function buildLicence(inp: RegsInputs, who: Who, ctx: { readonly closed: boolean; readonly glossary: ReadonlySet<string>;
  /** the rules (rix) that close the water to some anglers on the page's day (`settled.anglerclosed`) */
  readonly anglerClosed?: ReadonlySet<number> }): LicenceVM | null {
  if (!inp.key || ctx.closed) return null;
  if (!inp.frames) return EMPTY;
  const F0 = inp.frames.licence, pix = profileOf(who, inp.statics);
  // (T973, owner 2026-11-20 13:22) A CARRIED UNIT: Python's answer as if the unit held (the part's own closures to the
  // non-resident alien kept), drawn as any Classified Water's; the why behind a fold on its row
  const cm = isHolds(F0.holds) ? (inp.mayNeed ?? [])[0] : undefined;
  const F: LicenceValue = cm ? { ...cm.licence, ...(F0.alien_closures ? { alien_closures: F0.alien_closures } : {}) } : F0;
  const own = new Set(isHolds(F0.holds) ? F0.holds.designations ?? [] : []);
  const more = new Set(cm && isHolds(cm.licence.holds) ? (cm.licence.holds.designations ?? []).filter((x) => !own.has(x)) : []);
  // (T1940) the class is the law's word: said under the licence it asks for, or on that unit's box
  const law = classLawOf(inp), inForce = isHolds(F.holds) ? F.holds.designations ?? [] : [];
  const ofLaw = (lix: number): boolean => lx(inp, lix).fields.unit_name === inp.byLaw?.unitName;
  const carried: Carried | null = cm && isHolds(cm.licence.holds) ? { say: { why: mayWhyTxt(cm) }, on: (lix) => more.has(lix) }
    : law && inForce.some(ofLaw) ? { say: { law }, on: ofLaw } : null;
  const head = { ...selectors(who, ctx.glossary), label: inp.statics.profileLabels[pix] ?? "" };
  if (!isHolds(F.holds)) {
    const t = F.holds.tidal as { licence?: string; note?: string };
    return { ...head, blocks: [{ cls: "classbox", head: LIC.TIDAL, terms: [], body: t.licence || t.note || "" }] };
  }
  const P = F.profiles[pix];
  if (!isAnswer(P)) return { ...head, blocks: [] };
  const FH = F as LicenceValue & { holds: Holds };
  const adultP = F.profiles[profileOf({ age: "adult", residency: "resident" }, inp.statics)];
  const only = onlyDocuments(inp, who), noStamps = !!only && !only.has("steelhead_stamp");
  const adult = isAnswer(adultP) ? answerBlocks(inp, FH, { age: "adult", residency: "resident" }, adultP, ctx.glossary, carried, noStamps) : null;
  // (b) the "(not kokanee)" words: a stored requirement of this answer that the document meets says them in its label
  const notKokaneeIn = (A: unknown) => (it: Item): boolean => isAnswer(A) && it.docs.some((doc) => A.requirements.some((x) =>
    x.paths.some((p) => p.need?.includes(doc)) && lx(inp, x.req).label.includes(LIC.NOT_KOKANEE)));
  const bare = (it: NeedItemVM): NeedItemVM => ({ name: it.name, terms: it.terms, when: it.when, price: it.price, book: it.book,
                                                   ...(it.why ? { why: it.why } : {}), ...(it.law ? { law: it.law } : {}), ...(it.buy ? { buy: it.buy } : {}),
    ...(it.short !== undefined ? { short: it.short } : {}), ...(it.prices ? { prices: it.prices } : {}), ...(it.fish ? { fish: it.fish } : {}),
    ...(it.bookFold ? { bookFold: it.bookFold } : {}), ...(it.each ? { each: it.each } : {}) });
  // (T2205) under "Also, only if…" the card says the rest of the sentence: "You fish for steelhead, even to release them"
  const under = (it: NeedItemVM): NeedItemVM => /^Only if /.test(it.when) ? { ...it, short: cap(it.when.replace(/^Only if /, "")) } : it;
  const blocks = asNeeds(answerBlocks(inp, FH, who, P, ctx.glossary, carried, noStamps, ctx.anglerClosed), adult).map((b): LicenceBlockVM => {
    if (b.cls !== "needs") return b;
    const items = b.items as readonly Item[], mine = items.filter((it) => it.own);
    // (T1672) a visiting child's own limit: its documents are the 16+ answer's of their residency, its labels with them
    if (mine.length) return { ...b, items: items.filter((it) => !it.own).map(bare),
      onlyIf: { label: LIC.YOUTH_ALSO, items: withKokanee(mine, notKokaneeIn(F.profiles[profileOf({ age: "adult", residency: who.residency }, inp.statics)])).map(bare) } };
    const p = patchNeeds(items, notKokaneeIn(P));
    return { ...b, items: p.items.map(bare), onlyIf: p.onlyIf && { label: p.onlyIf.label, items: p.onlyIf.items.map(bare).map(under) } };
  });
  return { ...head, blocks };
}

// ── plain lines (the golden's blocks[].lines) ───────────────────────────────────────────────────────────────────────

const marks = (terms: readonly string[]): string[] => terms.map(() => WORDS.TERM_ONE);
/** One need as the golden's li text: name, ⓘ per term, when, price. */
export const needLine = (it: NeedItemVM): string => [it.name, ...marks(it.terms), it.when, it.price, it.buy?.label ?? null, ...(it.book.length ? [LIC.BOOK_TERMS, ...it.book] : [])].filter(Boolean).join(" ");

/** A block's plain lines, one per drawn element — the golden's `blocks[].lines`. */
export function licenceBlockLines(b: LicenceBlockVM): readonly string[] {
  switch (b.cls) {
    case "classbox": case "classbox youth": return [[b.head, ...marks(b.terms), b.body].filter(Boolean).join(" ")];
    case "flag": return [`${LIC.FLAG} ${b.text}`];
    case "scopenote": return [b.text];
    case "needs": return [b.label, ...b.items.map(needLine), ...(b.onlyIf ? [b.onlyIf.label, ...b.onlyIf.items.map(needLine)] : []),
      ...(b.priceNote ? [b.priceNote] : [])];
    case "paper": return [(b.lead + b.strong + b.tail).replace(/\s+/g, " ").trim()];
    case "nymbox": return [b.label, b.says, b.note];
    case "muted": return [b.text];
    case "lostlist lopen": return [b.label, ...b.cards.flatMap((c) => [c.forWho, c.label, ...c.paths.flatMap((p, i) => i ? [LIC.OR, p] : [p])])];
  }
}
