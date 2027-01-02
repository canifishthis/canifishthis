/**
 * (T2200, owner 2027-01-02, "C: one result + Show all 72 lakes") LAKES OF ONE NAME, SIDE BY SIDE, ARE ONE SEARCH RESULT: the 72 Jennings Lakes
 * filled the list with 72 rows that read alike. Lakes alone, of one name, each within `LAKE_GROUP_KM` of another of them, AND with the same
 * answers all year (`lakeRulesKey`): a lake whose rules differ from its neighbours' always keeps a row of its own, so one row never hides a rule.
 * What is not known yet keeps lakes apart, never together.
 */
import { noPublicAccess } from "./access";
import { areaWords } from "./lakeFacts";
import { areaPhrase } from "./searchIndex";
import { nameKey } from "./searchKey";
import { wherePhrase } from "./search";
import { salmonBankLabels, type SalmonFacts } from "./salmon";
import { YIELD_EVERY, type Steps } from "./sliced";
import type { StatusIndex } from "./statusIndex";
import { metresApart } from "./trace";

/** How near a lake is to the next one of its group, km (from point to point). */
export const LAKE_GROUP_KM = 2;

interface NearLake { readonly item: string; readonly name: string; readonly kind: string }

/** Lakes of one name each within `LAKE_GROUP_KM` of another, as steps (`sliced.ts`): item -> its cluster. A lake with no such neighbour is absent. */
export function* nearLakesSteps(waters: readonly NearLake[], points: ReadonlyMap<string, readonly [number, number]>):
    Steps<ReadonlyMap<string, readonly string[]>> {
  const names = new Map<string, { item: string; lat: number; lon: number }[]>();
  let n = 0;
  for (const w of waters) {
    if (++n % YIELD_EVERY === 0) yield;
    const p = w.kind === "lake" ? points.get(w.item) : undefined;
    if (!p) continue;
    const k = nameKey(w.name), at = { item: w.item, lon: p[0], lat: p[1] };
    const had = names.get(k);
    if (had) had.push(at); else names.set(k, [at]);
  }
  const out = new Map<string, readonly string[]>();
  for (const lakes of names.values()) {
    if (++n % 64 === 0) yield;
    const left = new Set(lakes);
    for (const first of lakes) {
      if (!left.delete(first)) continue;
      const cluster = [first];
      for (const a of cluster) for (const b of left) if (metresApart(a, b) <= LAKE_GROUP_KM * 1000) { left.delete(b); cluster.push(b); }
      if (cluster.length < 2) continue;
      const items = cluster.map((c) => c.item);
      for (const i of items) out.set(i, items);
    }
  }
  return out;
}

/** What the release says of one lake: its stretches, and the rules they stand under, DFO's salmon among them (`WaterSource.lakeRules`). Told
 *  apart only from lakes of the same read. */
export interface LakeRules { readonly sections: readonly number[]; readonly rules: string }

/**
 * What decides a lake's rules, as one key: the book's answer, its year on the map, no-access land, and DFO's salmon answer (which also carries
 * its closures of all fishing). Two lakes with one key have the same rules on every day. Not in it: private land, reserves and permits, which
 * no search row says and each lake's own page does. Null: not known.
 */
export function lakeRulesKey(lake: LakeRules | undefined, index: StatusIndex | null, facts: SalmonFacts | null): string | null {
  if (!lake?.sections.length || !index) return null;
  const banks = facts && salmonBankLabels(facts);
  const each = lake.sections.map((s) => [index.profileOf(s), noPublicAccess(index.access, s),
    index.access?.of(s).filter((r) => r.area.tier === "no_access").map((r) => r.area.name), facts && facts.chainOf(s), banks?.get(s)]);
  return JSON.stringify([lake.rules, [...new Set(each.map((e) => JSON.stringify(e)))].sort()]);
}

/** One result: a water, or (`lakes`, the biggest first) a group of lakes, whose biggest stands for it. */
export interface Folded<T> { readonly hit: T; readonly lakes?: readonly T[] }

/** A list of waters with each group as one result, where its first lake stood. `groupOf`: a lake's group, null for a water of its own. */
export function foldLakes<T extends { item: string; areaHa: number | null; matchedAs: string | null }>(
    waters: readonly T[], groupOf: (item: string) => string | null): Folded<T>[] {
  const groups = new Map<string, T[]>();
  // a lake found by another name of its own ("Found as ...") is not one of the others
  const keyOf = (w: T) => { const g = groupOf(w.item); return g === null ? null : JSON.stringify([g, w.matchedAs]); };
  for (const w of waters) {
    const k = keyOf(w);
    if (k !== null) (groups.get(k) ?? groups.set(k, []).get(k)!).push(w);
  }
  return waters.flatMap((w): Folded<T>[] => {
    const k = keyOf(w), all = k === null ? undefined : groups.get(k)!;
    if (!all || all.length < 2) return [{ hit: w }];
    if (all[0] !== w) return [];
    const lakes = [...all].sort((a, b) => (b.areaHa ?? 0) - (a.areaHa ?? 0));
    return [{ hit: lakes[0]!, lakes }];
  });
}

/** A group's words and its lakes' (T2200): what a row shows and says. */
export const LAKE_GROUP_WORDS = {
  lakes: (n: number) => `${n} lakes`,
  all: (n: number) => `Show all ${n} lakes`,
  /** the same aloud, where several groups may be listed */
  allOf: (name: string, n: number) => `Show all ${n} lakes, ${name}`,
} as const;

interface RowLake { readonly name: string; readonly areaHa: number | null; readonly regions?: readonly string[]; readonly mus?: readonly string[];
                    readonly near: { readonly name: string; readonly km: number } | null }

/**
 * The line under a group's name: "72 lakes · Skeena · 126 km W of Lower Post · MU 6-25". `same`: its biggest lake's shared-name line; the
 * decimals that told it from its own group are left out, unless another result of the name (`others`, their lines) would then read alike.
 */
export function lakeGroupWords(lakes: readonly RowLake[], same: string | null, others: readonly (string | null)[]): { sub: string; spoken: string } {
  const big = lakes[0]!, whole = (line: string) => line.replace(/(\d{1,5}\.\d{1,5}) km/, (_, km: string) => `${Math.round(Number(km))} km`);
  const where = same === null ? [areaPhrase(big.regions ?? [], []), wherePhrase(big.near)].filter(Boolean).join(" · ")
    : others.some((o) => o !== null && whole(o) === whole(same)) ? same : whole(same);
  const mus = areaPhrase([], [...new Set(lakes.flatMap((l) => l.mus ?? []))].sort((a, b) => a.localeCompare(b, "en", { numeric: true })));
  const parts = [LAKE_GROUP_WORDS.lakes(lakes.length), where, mus].filter(Boolean);
  return { sub: parts.join(" · "), spoken: [big.name, ...parts].join(", ").replace(/ · /g, ", ") };
}

/** One lake under its group: its size, then where it is ("897 ha", "126.27 km W of Lower Post"). The name and region are the group's. */
export function lakeOfGroupWords(lake: RowLake, same: string | null): { name: string; sub: string; spoken: string } {
  const where = same !== null ? same.split(" · ").slice(1).join(" · ") || same : wherePhrase(lake.near) ?? "";
  const size = lake.areaHa === null ? lake.name : areaWords(lake.areaHa).split(" · ")[0]!;
  return { name: size, sub: where, spoken: [...new Set([lake.name, size, where.replace(/ · /g, ", ")])].filter(Boolean).join(", ") };
}
