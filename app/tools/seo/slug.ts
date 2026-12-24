/**
 * T192 — THE SLUG MAP. A water's URL is `/water/<slug>`, assigned ONCE and kept in a committed map (`app/seo/slug-map.json`)
 * so a URL never changes between releases: a renamed water keeps its old slug (the map is keyed by the durable item id),
 * a removed one is reported so the host can 301 it to its region page (never a soft 404).
 *
 * Slug = the name folded to ASCII, lowercase, words joined by "-". Two waters that fold to the same slug BOTH take the
 * region suffix (`mill-creek-r3`), so neither URL depends on which was seen first; a slug already held by the committed map
 * is never taken from its owner. (T1837) A slug that was moved (`app/seo/moved-slugs.json`, `MovedSlugs`) is never given to a water again. A third collision (same name, same region) takes `-2`, `-3` in item-id order.
 */

import { slugOf } from "@app/core";

export interface SlugEntry { readonly slug: string; readonly region: number }
export interface SlugMap { readonly version: 1; readonly waters: Readonly<Record<string, SlugEntry>> }
/**
 * (T1837) The addresses with no page of their own, and the item whose page each one opens (one 301): an address that held another
 * creek's name (the creek got a new one, and is never given its neighbour's old one: today's right links would open the wrong creek),
 * and a lake the rules cut into named parts (`kootenay-lake` -> its main body).
 */
export type MovedSlugs = Readonly<Record<string, string>>;
/** `town`: the nearest settlement's name (the bundle's item_near), the human qualifier for a repeated name */
export interface WaterRef { readonly id: string; readonly name: string; readonly region: number; readonly town?: string | null; readonly mus?: readonly string[] }
/** how many fresh slugs stopped at each step of the chain */
export interface Steps { readonly name: number; readonly region: number; readonly mu: number; readonly town: number; readonly index: number }
export interface Assigned { readonly steps: Steps; readonly map: SlugMap; readonly removed: readonly (SlugEntry & { readonly id: string })[];
  /** (T1837) kept addresses that hold the name of another water of their region, not their own: "<slug>: <name>" */
  readonly misnamed: readonly string[] }

export const EMPTY_SLUG_MAP: SlugMap = { version: 1, waters: {} };

export { slugOf };

/** The map for `waters`: every committed slug kept, new waters assigned, waters gone reported in `removed` (and kept in the map). */
export function assignSlugs(waters: readonly WaterRef[], committed: SlugMap = EMPTY_SLUG_MAP, moved: MovedSlugs = {}): Assigned {
  const out: Record<string, SlugEntry> = { ...committed.waters };
  const taken = new Set([...Object.values(out).map((e) => e.slug), ...Object.keys(moved)]);
  const fresh = waters.filter((w) => !(w.id in out)).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const groups = new Map<string, WaterRef[]>();
  for (const w of fresh) {
    const base = slugOf(w.name) || "water";
    groups.set(base, [...(groups.get(base) ?? []), w]);
  }
  const claim = (want: string): string => {
    let s = want, n = 2;
    while (taken.has(s)) s = `${want}-${n++}`;
    taken.add(s);
    return s;
  };
  const steps = { name: 0, region: 0, mu: 0, town: 0, index: 0 };
  for (const [base, group] of [...groups].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    if (group.length === 1 && !taken.has(base)) { out[group[0]!.id] = { slug: claim(base), region: group[0]!.region }; steps.name++; continue; }
    // the owner's chain, applied only as far as needed: name -> region -> management unit(s) -> nearest town -> index.
    // Waters that are unique at a step take their slug together (so none depends on order); the rest go one step further.
    const mu = (w: WaterRef) => [...new Set(w.mus ?? [])].sort().map((m) => m.toLowerCase()).join("-");
    const chain: [keyof Steps, (w: WaterRef) => string][] = [
      ["region", (w) => `${base}-r${w.region}`],
      ["mu", (w) => (mu(w) ? `${base}-r${w.region}-${mu(w)}` : `${base}-r${w.region}`)],
      ["town", (w) => `${base}-r${w.region}${mu(w) ? `-${mu(w)}` : ""}${w.town && slugOf(w.town) ? `-near-${slugOf(w.town)}` : ""}`],
    ];
    let left = group;
    for (const [step, want] of chain) {
      const n = new Map<string, number>();
      for (const w of left) n.set(want(w), (n.get(want(w)) ?? 0) + 1);
      const rest: WaterRef[] = [];
      for (const w of left) {
        const s1 = want(w);
        if (n.get(s1) === 1 && !taken.has(s1)) { out[w.id] = { slug: claim(s1), region: w.region }; steps[step]++; } else rest.push(w);
      }
      left = rest;
    }
    for (const w of left) { out[w.id] = { slug: claim(chain[2]![1](w)), region: w.region }; steps.index++; }
  }
  const here = new Set(waters.map((w) => w.id));
  // a water that is still here but moved region keeps its slug; its entry's region follows it
  for (const w of waters) { const e = out[w.id]!; if (e.region !== w.region) out[w.id] = { slug: e.slug, region: w.region }; }
  const removed = Object.entries(out).filter(([id]) => !here.has(id)).map(([id, e]) => ({ id, ...e }))
    .sort((a, b) => (a.slug < b.slug ? -1 : 1));
  // a renamed water keeps its slug (Chilko Lake's), so only a name that another water of the region has NOW is said
  const named = new Set(waters.map((w) => `${w.region}/${slugOf(w.name)}`));
  const misnamed = waters.flatMap((w) => {
    const { slug } = out[w.id]!, own = slugOf(w.name), base = slug.replace(/-r\d.*$/, "");
    return slug !== own && !slug.startsWith(`${own}-`) && named.has(`${w.region}/${base}`) ? [`${slug}: ${w.name}`] : [];
  }).sort();
  const sorted = Object.fromEntries(Object.entries(out).sort((a, b) => (a[0] < b[0] ? -1 : 1)));
  return { map: { version: 1, waters: sorted }, removed, steps, misnamed };
}
