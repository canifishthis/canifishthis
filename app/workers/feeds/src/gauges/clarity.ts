// T2179: HOW CLEAR THE RIVERS ARE (SILT, pipeline/gauges/silt/), published for the app's reader (T2178, core riverClarity.ts). GitHub's morning run leaves one
// private file for the live release's cut of the sections, and `latest.json` last. The gauge run publishes each under a name made of its own hash, `clarity/<12 of sha256>.json`,
// and names it in the index. A new estimate is a new file, so no cache can serve an old one under the new name.
//
// (T2186) Beside them one file that says where SILT's stretches are (core clarityPlaces.ts), the same until the model changes, named in the index as `clarity_places`.
// It is no more than an extra: without it the days still go out, and the app draws sections without drops.
//
// Only while SILT_SHOW is "on" (`GaugeDeps.clarity`). Nothing here may stop the gauges: what can't be used is left out of the index, logged, and held: the gauge feed is then "degraded" on /status and in the alert.
import { FEED_FORMATS } from "../../../../packages/core/src/feedFormats.generated";
import { feedFileOf, type FeedFile } from "../../../../packages/core/src/feedFile";
import { decodeClarityPlaces } from "../../../../packages/core/src/clarityPlaces";
import { CLARITY_SET, clarityCurrent, decodeRiverClarity } from "../../../../packages/core/src/riverClarity";
import { readStored, type Store } from "../io";
import { HOUR } from "./time";

/** under `private/feeds/clarity/` */
export const CLARITY_LATEST = "latest.json";
/** which published files are still on R2, and when the index last named each */
export const CLARITY_KEPT = "published.json";
/** An app that read the index before a new file came asks for the old one a little later: a phone off the net for a day at most */
export const CLARITY_KEEP_MS = 48 * HOUR;
/** `published.json` is written anew at most this often, so a file goes 42 to 48 hours after the index last named it */
const NOTE_MS = 6 * HOUR;

export interface ClarityRef { readonly format: string; readonly section_handles: string; readonly file: FeedFile }
export interface ClarityPlacesRef { readonly format: string; readonly set: string; readonly file: FeedFile }
export interface ClarityDeps { readonly store: Pick<Store, "get" | "put">; /** is it published already */ readonly has: (key: string) => Promise<boolean>; readonly remove: (key: string) => Promise<void> }

export interface ClarityRun { readonly madeAt: string; readonly handles: readonly string[]; /** the set of stretches whose places lie beside them; not checked here: a bad one costs the places, never the days */ readonly places?: unknown }
/** SILT's `latest.json`, checked; null: no run yet. Throws on one out of shape. */
export async function readClarityRun(store: Pick<Store, "get">): Promise<ClarityRun | null> {
  const d = await readStored<Record<string, unknown>>(store, CLARITY_LATEST);
  if (d === null) return null;
  const hs = d.handles;
  if (d.format !== FEED_FORMATS.clarityRun || typeof d.madeAt !== "string" || !Number.isFinite(Date.parse(d.madeAt)) || !Array.isArray(hs) || !hs.length || !hs.every((h) => typeof h === "string" && /^[0-9a-f]+$/.test(h)))
    throw new Error(`SILT's ${CLARITY_LATEST} is not ${FEED_FORMATS.clarityRun} with a time and its files: ${JSON.stringify(d).slice(0, 120)}`);
  return { madeAt: d.madeAt, handles: hs as string[], ...((d.places ?? undefined) !== undefined ? { places: d.places } : {}) };
}

const sha256 = async (bytes: Uint8Array<ArrayBuffer>): Promise<string> => [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))].map((b) => b.toString(16).padStart(2, "0")).join("");

/** Publishes what is new and says what the index names; `refused`: why a file, or all of it, is left out. Call it before the index is written. */
export async function publishClarity(a: ClarityDeps, feed: Pick<Store, "put">, now: number, log: (s: string) => void): Promise<{ refs: ClarityRef[]; places: ClarityPlacesRef[]; refused: string[] }> {
  const refs: ClarityRef[] = [], places: ClarityPlacesRef[] = [], refused: string[] = [];
  const stumbled = (what: string, e: unknown): void => { const why = e instanceof Error ? e.message : String(e); refused.push(why.includes(what) ? why : `${what}: ${why}`); };
  try {
    const run = await readClarityRun(a.store);
    if (run === null) throw new Error("no run of SILT has been kept yet");
    const kept = (await readStored<Record<string, string>>(a.store, CLARITY_KEPT)) ?? {}, before = JSON.stringify(kept);
    const read = async (name: string): Promise<string> => {
      const text = await a.store.get(name);
      if (text === null) throw new Error(`${name} is named by ${CLARITY_LATEST} and not there`);
      return text;
    };
    /** up under its own hash, once */
    const put = async (text: string): Promise<FeedFile> => {
      const bytes = new TextEncoder().encode(text), sum = await sha256(bytes), url = `clarity/${sum.slice(0, 12)}.json`;
      const file = feedFileOf({ url, bytes: bytes.length, sha256: sum }, "the file's");   // the app refuses one that is too big
      if (!(await a.has(url))) await feed.put(url, text, { contentType: "application/json" });
      kept[url] = kept[url] && now - Date.parse(kept[url]) < NOTE_MS ? kept[url] : new Date(now).toISOString();
      return file;
    };
    /** the sets of stretches that the days speak of, and how many each has */
    const sets = new Map<string, number>();
    for (const h of run.handles) {
      try {
        const text = await read(`${h}.json`);
        // the app's own reader: what it would refuse is never published
        const c = decodeRiverClarity(JSON.parse(text), h);
        if (!clarityCurrent(c, now)) throw new Error(`${h}.json was made ${c.madeAt}: too old to show`);
        refs.push({ format: FEED_FORMATS.riverClarity, section_handles: h, file: await put(text) });
        if (c.stretches) sets.set(c.stretches.set, c.stretches.steps[0]!.length);
      } catch (e) { stumbled(`${h}.json`, e); log(`  ⚠️  clarity: ${h}.json is left out: ${String(e)}`); }
    }
    // nothing to place where no day is told
    if (refs.length && (run.places !== undefined || sets.size)) {
      const set = run.places, name = `places-${String(set)}.json`;
      try {
        if (typeof set !== "string" || !CLARITY_SET.test(set)) throw new Error(`${CLARITY_LATEST} names ${JSON.stringify(set) ?? "no set"} for the stretches' places`);
        const text = await read(name), p = decodeClarityPlaces(JSON.parse(text), set);
        // two that differ give the app no drops, without a word
        if (sets.get(set) !== p.stretches) throw new Error(`${name} has ${p.stretches} stretches, and no clarity file speaks of them`);
        places.push({ format: FEED_FORMATS.clarityPlaces, set, file: await put(text) });
      } catch (e) { stumbled(name, e); log(`  ⚠️  clarity: ${name} is left out, and with it the drops along the rivers: ${String(e)}`); }
    }
    for (const [url, last] of Object.entries(kept))
      if (![...refs, ...places].some((r) => r.file.url === url) && !(now - Date.parse(last) < CLARITY_KEEP_MS)) { await a.remove(url); delete kept[url]; }
    if (JSON.stringify(kept) !== before) await a.store.put(CLARITY_KEPT, JSON.stringify(kept), { contentType: "application/json" });
  } catch (e) { stumbled("", e); log(`  ⚠️  clarity: ${String(e)}`); }
  return { refs, places, refused };
}
