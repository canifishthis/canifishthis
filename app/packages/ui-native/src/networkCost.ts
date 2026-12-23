/**
 * (T1765) THE SYSTEM'S OWN WORD ON THE CONNECTION COSTING DATA, handed in by the app (this package names no native module):
 * on an iPhone `apps/mobile` `bgDownload.ts` (the module that already follows the network path). NetInfo's iPhone half calls
 * another phone's hotspot plain Wi-Fi. Null on Android (NetInfo says it itself), on the web, and in a development client
 * built before the module had it: NetInfo alone is then read, as before.
 */
export interface NetworkCost {
  /** does the connection the phone is on now cost data (mobile data, a hotspot, Low Data Mode)? */
  costsData(): boolean;
  /** hear each change; the returned function stops it */
  watch(on: (costsData: boolean) => void): () => void;
}

let cost: NetworkCost | null = null;

/** Set once, as the app starts, before anything asks `connectivity`. */
export function setNetworkCost(c: NetworkCost | null): void { cost = c; }

export const networkCost = (): NetworkCost | null => cost;
