/**
 * The parity harness (tests.md §1.2; T05 → T09 → T12; T439 retired golden.json): the oracles (oracles.ts: taps.json,
 * page-oracle.json), the store a parity suite reads, the per-state `RegsInputs` cache, and `cases()`.
 *
 * WHICH STORE (`paritySource`, REGS_PARITY=province|fixture|auto, default auto):
 * - province: the LIVE RELEASE on this machine (`releasePairing`): its water file must carry the answers the oracles were
 *   cut from (taps.json `meta.store.answers_sha256` — taps.py reads the release's own store, P20: no regs.sqlite).
 * - fixture: the COMMITTED regs fixture release (T10, packages/data/dev/regs-release; every state in taps.json), held to
 *   taps.json's section_handles / reach_digest / rule_ids_sha256 and answers_sha256. This is the CI path.
 * - auto: province when paired, else the fixture when paired, else none.
 * None is a SKIP with its reason, never a wall of false failures — unless REGS_STORE_REQUIRED=1 (`paritySkip`).
 *
 * Either store is a release opened the way the app opens one (`openPaired`: `@app/data/regs` `openRegsStore(loader)`,
 * every region file the oracle states read opened up front), so a release the app refuses — wrong tiles, wrong handles,
 * a region file missing or from another build — is a skip reason in the app's own words, not 134 failures.
 * `parityStore()` is tests.md §1.2's `provinceStore(): Promise<RegsStore | null>`; every parity suite reads through it.
 */
import { existsSync } from "node:fs";
import { buildRegsPage, type Day, type RegsInputs, type RegsPage, type RegsTarget, type Weekday, type Who } from "@app/core";
import type { Tap, TapsFile } from "@app/core/regs/testing";
import { loadRegsInputs, openRegsStore, RegsStoreError, type RegsLoader, type RegsStore } from "@app/data/regs";
import { regsFixtureDir } from "@app/data/release/node";
import { liveRelease, liveReleaseAt, openReleaseDir } from "../fixtureRelease";
import { tapsOnce } from "./oracles";

export { REPO, taps } from "./oracles";
export type { Tap, TapsFile } from "@app/core/regs/testing";

/** Is the release at `dir` (its water file's `answers_sha256`, `got`) the build the oracles were cut from (`want`, taps.json
 *  `meta.store.answers_sha256`)? null when it is; else why not. taps.py reads the release's own regs store (P20: no
 *  regs.sqlite is kept), so the answers digest is the pairing: a release delivered after the goldens is a stale comparison. */
export function answersVerdict(dir: string, got: string, want: string | null | undefined): string | null {
  if (!want) return "taps.json names no answers_sha256 (cut before P20): re-run app/tools/regs-recut/taps.py";
  return got === want ? null
    : `release ${dir} carries answers ${got.slice(0, 12)}, the oracles were cut from ${want.slice(0, 12)}: re-run app/tools/regs-recut/sync.mjs`;
}

/** A pairing: the paired release's path, or why there is none. */
export type Pairing = { path: string; reason: null } | { path: null; reason: string };

/** How a store-backed parity suite treats the pairing: run it, or skip it with the reason. REGS_STORE_REQUIRED=1 (a machine
 *  that is meant to prove parity) turns the skip into a failure, so a rebuilt store cannot make `pnpm check` pass silently. */
export function paritySkip(at: Pairing, env: Readonly<Record<string, string | undefined>> = process.env):
  { skip: false; fail: null } | { skip: true; fail: null; reason: string } | { skip: true; fail: string } {
  if (at.path !== null) return { skip: false, fail: null };
  const required = !!env.REGS_STORE_REQUIRED && env.REGS_STORE_REQUIRED !== "0";
  return required ? { skip: true, fail: `REGS_STORE_REQUIRED is set and the parity cannot run: ${at.reason}` }
    : { skip: true, fail: null, reason: at.reason };
}

/** golden id → the app's request (tests.md §1.2): the tap's item, part, date and weekday as taps.json gives them (never
 *  recomputed from another year); `today` is Oct 10 2026 for every state (the prototype's "today" is d=1010). */
export function requestOf(id: string): { target: RegsTarget; day: Day; weekday: Weekday; today: Day } {
  const t = tapsOnce().states[id];
  if (!t) throw new Error(`taps.json has no state ${id}`);
  const [, m, d] = t.date.split("-").map(Number);
  return { target: { kind: "part", item: t.item, partIx: t.partIx }, day: { month: m!, day: d! }, weekday: t.weekday,
           today: { month: 10, day: 10 } };
}

/** A release opened as the app opens it, or why it cannot be. */
export type Opened = { store: RegsStore; reason: null } | { store: null; reason: string };

/**
 * `loader`'s release opened as the app opens it (`openRegsStore`), with every region file the oracle states read
 * (`oracle`'s states and Feb 29 cases) opened — and so held to water's build — now. A refusal (`RegsStoreError`) is the
 * reason, in the app's own words; anything else (a damaged read, a bug) is thrown, never a skip.
 */
export async function openPaired(loader: RegsLoader, oracle: TapsFile = tapsOnce()): Promise<Opened> {
  const refused = (e: unknown): Opened => {
    if (e instanceof RegsStoreError) return { store: null, reason: `release ${loader.release} refused: ${e.message}` };
    throw e;
  };
  let st: RegsStore;
  try { st = await openRegsStore(loader); } catch (e) { return refused(e); }
  try { for (const a of new Set([...Object.values(oracle.states), ...oracle.leap].map((t) => t.akey))) await st.region(a); }
  catch (e) { st.close(); return refused(e); }
  return { store: st, reason: null };
}

const STORES = new Map<string, Promise<Opened>>();
/** The release folder `dir`, opened and paired once per test file. */
const storeAt = (dir: string): Promise<Opened> => {
  let p = STORES.get(dir);
  if (!p) STORES.set(dir, p = openPaired(openReleaseDir(dir)));
  return p;
};

/**
 * The LIVE RELEASE paired with the oracles: the app must accept the release (`openPaired`), and its water file must carry
 * the answers the goldens were cut from (`answersVerdict`). Else a skip with the reason: a release delivered after the
 * goldens (a pipeline answers change) would make every parity a stale comparison. REGS_STORE_REQUIRED=1 turns the skip
 * into a failure (`paritySkip`).
 */
export async function releasePairing(): Promise<Pairing> {
  const live = liveReleaseAt(), dir = live.dir;
  if (!dir) return { path: null, reason: live.reason! };
  const opened = await storeAt(dir);
  if (opened.store === null) return { path: null, reason: opened.reason };
  const why = answersVerdict(dir, opened.store.meta.answersSha256, provinceAnswers());
  return why === null ? { path: dir, reason: null } : { path: null, reason: why };
}

/** The paired LIVE release's store, or null (skip; `releasePairing()` says why). One store per test file. */
export async function regsStore(): Promise<RegsStore | null> {
  const at = await releasePairing();
  return at.path === null ? null : (await storeAt(at.path)).store;
}

// ── T12: the parity store (province, else the committed fixture) ─────────────────────────────────────────────────────

export type ParityMode = "province" | "fixture" | "auto";
type Env = Readonly<Record<string, string | undefined>>;

/** REGS_PARITY, default auto; anything else is a typo that must not silently mean auto. */
export function parityMode(env: Env = process.env): ParityMode {
  const v = env.REGS_PARITY ?? "auto";
  if (v === "province" || v === "fixture" || v === "auto") return v;
  throw new Error(`REGS_PARITY=${v}: expected province, fixture or auto`);
}

/** What the fixture release's water meta must agree with: taps.json's store digests and the answers the oracles were cut from. */
export interface FixtureFacts { readonly sectionHandles: string; readonly reachDigest: string; readonly ruleIdsSha256: string; readonly answersSha256: string }

/**
 * Why the fixture is NOT the oracles' store, or null when it is: its section_handles / reach_digest / rule_ids_sha256 must be
 * taps.json's, and — when taps.json names them (`provinceAnswers` non-null) — its answers_sha256 the answers the oracles were
 * cut from (answers are what a pipeline change moves).
 */
export function fixtureVerdict(fx: FixtureFacts, store: { section_handles: string; reach_digest: string; rule_ids_sha256: string },
                               provinceAnswers: string | null): string | null {
  const bad = ([["section_handles", fx.sectionHandles, store.section_handles], ["reach_digest", fx.reachDigest, store.reach_digest],
                ["rule_ids_sha256", fx.ruleIdsSha256, store.rule_ids_sha256]] as const).find(([, a, b]) => a !== b);
  if (bad) return `the regs fixture release has ${bad[0]} ${bad[1]}, the oracles' store ${bad[2]}: run pnpm -C app regs-fixture (after regs-recut/sync.mjs)`;
  if (provinceAnswers !== null && provinceAnswers !== fx.answersSha256)
    return `the regs fixture release carries answers ${fx.answersSha256.slice(0, 12)}, the oracles' store ${provinceAnswers.slice(0, 12)}: run pnpm -C app regs-fixture`;
  return null;
}

/** The mode's choice between the two pairings (each a reason or null = paired). */
export function chooseSource(mode: ParityMode, province: string | null, fixture: string | null):
  { label: "province" | "fixture"; reason: null } | { label: null; reason: string } {
  if (mode === "province") return province === null ? { label: "province", reason: null } : { label: null, reason: `REGS_PARITY=province: ${province}` };
  if (mode === "fixture") return fixture === null ? { label: "fixture", reason: null } : { label: null, reason: `REGS_PARITY=fixture: ${fixture}` };
  if (province === null) return { label: "province", reason: null };
  if (fixture === null) return { label: "fixture", reason: null };
  return { label: null, reason: `no paired regs store: province — ${province}; fixture — ${fixture}` };
}

/** The answers the oracles were cut from (taps.json `meta.store.answers_sha256`); null on a taps.json cut before P20. */
const provinceAnswers = (): string | null => tapsOnce().meta.store.answers_sha256 ?? null;

type Source = { label: "province" | "fixture"; dir: string; reason: null } | { label: null; dir: null; reason: string };
/** What the fixture is held to: taps.json's store digests and answers (null: a taps.json cut before P20). */
export interface SourceFacts {
  readonly store: { section_handles: string; reach_digest: string; rule_ids_sha256: string };
  readonly provinceAnswers: () => string | null;
}

/** The store the harness reads (REGS_PARITY), unmemoised: a fixture is paired only when `fixtureVerdict` says so. */
export async function resolveSource(env: Env = process.env,
                                    facts: SourceFacts = { store: tapsOnce().meta.store, provinceAnswers }): Promise<Source> {
  const mode = parityMode(env);
  const province = mode === "fixture" ? "not asked" : (await releasePairing()).reason;
  let fixture: string | null = "not asked";
  if (mode !== "province" && province !== null) {
    const dir = regsFixtureDir();
    const opened = existsSync(`${dir}/manifest.json`) ? await storeAt(dir) : null;
    fixture = opened === null ? `no regs fixture release at ${dir}: run pnpm -C app regs-fixture`
      : opened.store === null ? opened.reason
      : fixtureVerdict(opened.store.meta, facts.store, facts.provinceAnswers());
  }
  const c = chooseSource(mode, province, fixture);
  if (c.label === null) return { label: null, dir: null, reason: c.reason };
  return { label: c.label, dir: c.label === "province" ? liveRelease()! : regsFixtureDir(), reason: null };
}

let SOURCE: Promise<Source> | undefined;
/** The store the harness reads (REGS_PARITY), decided once per test file (`resolveSource`). */
export function paritySource(env: Env = process.env): Promise<Source> {
  return (SOURCE ??= resolveSource(env));
}

/** The harness's regs store (one per test file), or null — `paritySource()` says why. */
export async function parityStore(): Promise<RegsStore | null> {
  const s = await paritySource();
  return s.dir === null ? null : (await storeAt(s.dir)).store;
}
export async function storeLabel(): Promise<"province" | "fixture" | null> {
  return (await paritySource()).label;
}
/** `paritySkip` over the harness's store: describe.skipIf(gate.skip); gate.fail under REGS_STORE_REQUIRED=1. */
export async function parityGate(env: Env = process.env): Promise<ReturnType<typeof paritySkip>> {
  const s = await paritySource(env);
  const gate = paritySkip(s.dir === null ? { path: null, reason: s.reason } : { path: s.dir, reason: null }, env);
  return gate;
}

const INPUTS = new Map<string, Promise<RegsInputs | null>>();
/** The memoised `RegsInputs` of one golden state (T09 `loadRegsInputs` over `parityStore()`; calendar year = taps.json
 *  meta.year, 2026), or null when there is no paired store (skip). The same promise for the same id, per test file. */
export function inputsOf(id: string): Promise<RegsInputs | null> {
  let p = INPUTS.get(id);
  if (!p) {
    const r = requestOf(id);
    INPUTS.set(id, p = parityStore().then((st) => st && loadRegsInputs(st, r.target, r.day, r.weekday, tapsOnce().meta.year)));
  }
  return p;
}

/** The unnamed section the edge and inputs suites tap: taps.json's FIRST sampled unnamed STREAM whose section `st`
 *  answers with no tributary rule (the region's base, the page built as for a named water). Chosen by that property,
 *  never by handle: taps.py samples evenly spaced handles past `answers.unnamed.first`, so one answer key inserted or
 *  64 sections joining the unnamed range (T56, r-2f33edfe8452) shifts every handle and akey in the sample. */
export async function baseUnnamedStream(st: RegsStore): Promise<TapsFile["unnamed"][number]> {
  for (const u of tapsOnce().unnamed) {
    if (!u.name.startsWith("Unnamed stream")) continue;
    const inp = await loadRegsInputs(st, { kind: "section", handle: u.handle }, { month: 10, day: 10 }, "Saturday",
      tapsOnce().meta.year);
    // every rule a zone's (`z…`): an area's own rule (a national wildlife area's closure) is not the region's base, nor is the
    // province's closure of its reserves and parks (taps.py `base_only`, the same rule)
    if (inp.ruleset !== null && inp.ruleset.trib.length === 0
      && inp.ruleset.reach.every((r) => /^z(?!p:(?:superior_closures|national_park_reserves)::)/.test(inp.rules.get(r).key))) return u;
  }
  throw new Error("taps.json samples no unnamed stream answered by its region's base alone — regenerate taps.py's sample");
}

/** (T667) A section handle the release does not have — "outside B.C.": the first handle of the 4096-handle block after the
 *  last one the release names (a part's section, or taps.json's unnamed sample). Derived from `st`, never typed: a
 *  literal such as 2_000_000_000 is one build's idea of "past the end". */
export async function absentHandle(st: RegsStore): Promise<number> {
  const rows = await (await st.water()).all("SELECT MAX(sid) AS m FROM part_section");
  const top = Math.max(Number(rows[0]?.m ?? 0), ...tapsOnce().unnamed.map((u) => u.handle));
  return (Math.floor(top / 4096) + 1) * 4096;
}

// ── T12: cases ─────────────────────────────────────────────────────────────────────────────────────────────────────

export const ADULT_RESIDENT: Who = { age: "adult", residency: "resident" };

export interface Case {
  readonly id: string; readonly tap: Tap;
  /** = inputsOf(id), never null inside cases */
  inputs(): Promise<RegsInputs>;
  /** buildRegsPage(inputs, {today: requestOf(id).today, who, tot, pid: id}) (T21) */
  page(who?: Who, tot?: "a" | "b"): Promise<RegsPage>;
}

const caseOf = (id: string): Case => ({
  id, tap: tapsOnce().states[id]!,
  async inputs() {
    const inp = await inputsOf(id);
    if (!inp) throw new Error(`inputsOf(${id}): no paired regs store`);
    return inp;
  },
  async page(who = ADULT_RESIDENT, tot) {
    return buildRegsPage(await this.inputs(), { today: requestOf(id).today, who, tot, pid: id });
  },
});

const warned = new Set<string>();
/**
 * Every tapped state of taps.json as a case. Yields nothing when there is no paired store — the reason printed once;
 * under REGS_STORE_REQUIRED=1 that throws instead (a parity machine must not pass on zero cases).
 */
export async function* cases(): AsyncIterable<Case> {
  const gate = await parityGate();
  if (gate.fail) throw new Error(gate.fail);
  if (gate.skip) {
    const msg = `parity skipped: ${"reason" in gate ? gate.reason : ""}`;
    if (!warned.has(msg)) { warned.add(msg); console.warn(msg); }
    return;
  }
  for (const id of Object.keys(tapsOnce().states)) yield caseOf(id);
}
