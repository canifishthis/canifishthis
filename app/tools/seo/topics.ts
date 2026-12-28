/**
 * "Specific regulation" search: queries like "vedder river steelhead regulations", "<river> bait ban", "is <river> closed",
 * "<lake> trout limit". A TOPIC is a list of the waters whose rules, in the release, are about it: nothing here writes a rule,
 * and a list carries names and links only. Every water on a list has the rule on its own page.
 *
 * (T1705) A LIST IS THE SAME WHATEVER DAY THE SITE IS BUILT ON, and in a region it reads only the parts of a water that lie in
 * that region. Each topic reads the thing that answers it:
 * - bait ban, fly only (T672): the year strip's states (`PartModel.marks`), the stored bits the app's year bar draws;
 * - steelhead, trout and char, boats: the page's own sentences, on EVERY stretch of the book year (`yearSentenceTopics`), not
 *   on the build day's;
 * - closures: a closure of the water's own (`ownClosureKeys`). A rule for a whole region or zone (most of B.C.'s streams close
 *   in spring) is no closure of the water's own: with those, 19,776 of 19,777 waters were on the list;
 * - salmon: a place in DFO's salmon tables on the water (`salmonSections`). The pages draw the salmon from DFO's feed when they
 *   open, so the build's sentences hold none: reading them listed one water, for the "Salmon" in a place name.
 */
import type { AkeyRow, SalmonFacts } from "@app/core";
import { regsPage, type RegsStore } from "@app/data/regs";
import { sectionsOf, type BuildDay, type PartModel, type Section } from "./model";

export type TopicKey = "steelhead" | "salmon" | "trout" | "bait-ban" | "fly-only" | "closed" | "boat";

export interface TopicDef {
  readonly key: TopicKey;
  /** the hub's name: "Steelhead regulations" */
  readonly hub: string;
}

export const TOPICS: readonly TopicDef[] = [
  { key: "steelhead", hub: "Steelhead regulations" },
  { key: "salmon", hub: "Salmon fishing regulations" },
  { key: "trout", hub: "Trout and char limits" },
  { key: "bait-ban", hub: "Bait ban waters" },
  { key: "fly-only", hub: "Fly fishing only waters" },
  { key: "closed", hub: "Fishing closures" },
  { key: "boat", hub: "Boat and motor rules" },
];

/** The strip states a year-read topic stands on: the release's strip bits (the answers' `display.strip` legend:
 *  fly_only 4, artificial_fly_only 8, bait_ban 16; held to the release's own legend by topics.test.ts). */
export const YEAR_TOPICS: Readonly<Partial<Record<TopicKey, readonly number[]>>> = { "fly-only": [4, 8], "bait-ban": [16] };

/** (T1920, r45-website-1, Dawson 2026-12-24: "yes") Steelhead named only to leave it out is no steelhead rule: "Trout and char other than
 *  steelhead you kept anywhere else count toward that 2" put 21 Kootenay waters on a steelhead list. "Anything other than a hatchery steelhead" is
 *  a rule on hatchery steelhead, and stays. */
const LEFT_OUT = /\b(?:other than|not counting) (?:[^.;,]*? or )?steelhead\b|^.*\bno steelhead rule applies\b.*$/gi;
/** The topics read from a page's sentences, and the words that name each. Boats are `isBoatRule`'s. */
const SENTENCE_TOPICS: readonly (readonly [TopicKey, RegExp])[] = [
  ["steelhead", /steelhead/i],
  ["trout", /\b(trout|char|dolly varden)\b/i],
];
/** (T1812, Dawson 2026-12-23: "Only waters with a real boat rule") a boat named elsewhere is no rule for boats: "1 line (2 while alone in a
 *  boat)" under Gear put 7,000 waters on the boat list, a boat launch in a closure's bounds one more. A rule
 *  stands under Boats, whatever its words ("Speed limit 8 km/h"), or under Methods, naming a boat; Methods' own label "Boats" is no rule, and
 *  how many lines a boat's anglers have is a line count wherever it stands. */
const isBoatRule = (title: string, text: string): boolean => !/\blines \(rods\)/i.test(text) &&
  (title === "Boats" || (title === "Methods" && text !== "Boats" && /\b(boats?|motors?|engines?)\b/i.test(text)));
/** sections that are about the angler's licence or the bag-limit bookkeeping, not the water's topic rules */
const SKIP_SECTION = /licen[cs]e|possession/i;

/** The topics a page's sentences name (its headings and its licence and possession sections are not read). */
export function sentenceTopics(sections: readonly Section[]): Set<TopicKey> {
  const read = sections.filter((s) => !SKIP_SECTION.test(s.title));
  const says = (rule: (title: string, text: string) => boolean) => read.some((s) => s.items.some((i) => !i.head && rule(s.title, i.text)));
  const out = new Set(SENTENCE_TOPICS.filter(([k, words]) => says((_, text) => words.test(k === "steelhead" ? text.replace(LEFT_OUT, "") : text))).map(([k]) => k));
  return says(isBoatRule) ? out.add("boat") : out;
}

/** The sentence topics of an answer key's page over the whole book year: its page is read on the first day of every stretch of
 *  the year the key answers differently on (`segStarts`), until every topic is found. `item`, `partIx`: a part with that key. */
async function yearSentenceTopics(store: RegsStore, key: AkeyRow, item: string, partIx: number, on: BuildDay): Promise<Set<TopicKey>> {
  const out = new Set<TopicKey>();
  for (const start of await store.segStarts(key.seg)) {
    const d = new Date(Date.UTC(2001, 0, start));   // a common year, as the book's; `start` counts from 1
    const page = await regsPage(store, item, partIx, { ...on, day: { month: d.getUTCMonth() + 1, day: d.getUTCDate() } });
    for (const t of sentenceTopics(sectionsOf(page))) out.add(t);
    if (out.size === SENTENCE_TOPICS.length + 1) break;   // every one, and boats
  }
  return out;
}

/**
 * Whether a rule bound to a water is a closure OF THAT WATER: it stops fishing, for some fish or for some anglers, and it is
 * the water's own row in the book (rank 0), or a closure of all fishing where the water lies set by another authority (rank -1:
 * a national park, an ecological reserve, a city park). A region's or a zone's closure (ranks 2 to 4) is not, and an entry of a zone's own
 * table ("z5:…") that some waters are bound to counts only where it stops all fishing: white sturgeon closed in the whole Fraser
 * watershed put 902 open creeks in Region 5's list.
 */
export function isOwnClosure(r: { readonly entry_id: string; readonly type: string; readonly fields: Record<string, unknown>; readonly prov: { readonly rank: number } }): boolean {
  if (r.fields.may_target !== false && r.type !== "angler_closure") return false;
  const species = r.fields.species, all = Array.isArray(species) && species.length === 1 && species[0] === "ALL_GAME_FISH";
  return r.prov.rank === 0 ? all || !/^z\d/.test(r.entry_id) : r.prov.rank === -1 && all;
}

/** Whether a section's DFO salmon names a place on this water: one DFO lists by its water, not the region's "everything else"
 *  default and not a closure of the rule book (`static`), which any stream has. */
export function salmonOn(facts: SalmonFacts, sid: number): boolean {
  const P = facts.payload, chain = P.chains[facts.chainOf(sid)];
  if (!chain) throw new Error(`seo: section ${sid} has no salmon chain`);
  return chain.l.some((id) => {
    const place = P.p?.[id] as { readonly water?: string; readonly static?: 1 } | undefined;
    return !!place?.water && place.static !== 1 && !/^[^:]+:default:/.test(id);
  });
}

/**
 * The topics of every part of a water. One reader for a build: an answer key (many waters share one) is read once.
 * `salmon`: the release's DFO salmon; null: the release has none, and no salmon list is made.
 */
export function topicReader(store: RegsStore, on: BuildDay, salmon: SalmonFacts | null): (ord: number, id: string, parts: readonly PartModel[]) => Promise<ReadonlyMap<number, ReadonlySet<TopicKey>>> {
  const byKey = new Map<number, Promise<ReadonlySet<TopicKey>>>();
  const ofKey = async (akey: number, item: string, partIx: number): Promise<ReadonlySet<TopicKey>> => {
    const key = await store.akey(akey), out = await yearSentenceTopics(store, key, item, partIx, on);
    if (key.ruleset !== null) {
      const [set, rules] = await Promise.all([store.ruleset(key.ruleset), store.rules()]);
      if ([...set.reach, ...set.trib].some((r) => isOwnClosure(rules.get(r)!.export))) out.add("closed");
    }
    return out;
  };
  return async (ord, id, parts) => {
    const out = new Map<number, Set<TopicKey>>();
    const sections = salmon ? (await store.navRows(ord)).sections : [];
    for (const p of parts) {
      let read = byKey.get(p.akey);
      if (!read) byKey.set(p.akey, read = ofKey(p.akey, id, p.partIx));
      const got = new Set(await read);
      for (const [topic, bits] of Object.entries(YEAR_TOPICS) as [TopicKey, readonly number[]][]) if (p.marks.some((k) => bits.includes(k.bit))) got.add(topic);
      if (salmon && sections.some((s) => s.partIx === p.partIx && salmonOn(salmon, s.sid))) got.add("salmon");
      out.set(p.partIx, got);
    }
    return out;
  };
}
