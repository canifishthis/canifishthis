/** The SEO tests' shared fixture: the committed regs fixture release (43 waters, not the province) on a fixed day. */
import { decodeSalmonHead } from "@app/core";
import { openRegsStore, type RegsStore } from "@app/data/regs";
import { openRegsFixture } from "@app/data/release/node";
import { buildDayOf, type SalmonOf } from "./model";

/** Tuesday 2026-10-27, noon local. */
export const TODAY_DATE = new Date(2026, 9, 27, 12);
export const TODAY = buildDayOf(TODAY_DATE);

export async function openFixture() {
  const loader = openRegsFixture();
  const store: RegsStore = await openRegsStore(loader);
  return { loader, store };
}

/** (T1780) DFO's words of `dfoClosing`'s closure to all fishing */
export const DFO_FINFISH = "Finfish closure (Jun 1–Aug 31)";
/** (T1780) An invented DFO salmon file (the regs fixture ships none): Jun 1 to Aug 31 (file days 152 to 243, a leap year's) the
 *  sections `finfish` names are closed to all fishing, every other one to salmon alone. */
export function dfoClosing(finfish: (sid: number) => boolean): NonNullable<SalmonOf> {
  const five = <T>(x: T) => [x, x, x, x, x], HANDLES = "0123456789abcdef";
  const chain = (verdict: number) => ({ r: ["2"], w: "A river", l: ["dfo:a"], sp: five([0, 0, 152, verdict, 244, 0]), g: [0, -1], m: [0, 2], a: five([0, 0]) });
  const json = new TextEncoder().encode(JSON.stringify({
    format: "salmon/4", credit: "Fisheries and Oceans Canada (DFO), freshwater salmon sport fishing regulations", default: 0,
    regions: { "2": { name: "R2", asof: null, url: "https://www.pac.dfo-mpo.gc.ca/", notes: [], shared: [], sizes: [] } }, scopes: {}, unmapped: [], gears: [],
    verdicts: [{ s: "closed", t: "Not opened by DFO: closed to salmon fishing", d: 1 }, { s: "closed", t: DFO_FINFISH, f: 1 }, { s: "closed", t: "No fishing for salmon" }],
    chains: [chain(1), chain(2)], p: { "dfo:a": { r: "2", water: "A river" } } }));
  const b = new Uint8Array(17 + json.length);
  b.set([0x42, 0x43, 0x53, 0x41, 4]);
  for (let i = 0; i < 8; i++) b[5 + i] = parseInt(HANDLES.slice(2 * i, 2 * i + 2), 16);
  new DataView(b.buffer).setUint32(13, json.length, true);
  b.set(json, 17);
  const payload = decodeSalmonHead(b, HANDLES);
  return { regionsOf: async () => [], salmon: async () => ({ handles: HANDLES, chains: 2, payload, chainOf: (sid) => (finfish(sid) ? 0 : 1), loaded: [] }) };
}
