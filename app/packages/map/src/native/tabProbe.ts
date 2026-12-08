/**
 * (T1303, T733) THE TAB-SWITCH PROBE — test-bed measurement only (`globalThis.__openProbe`, set by the pan-probe build;
 * otherwise every call is a no-op). One `[tab] {"at":<epoch ms>,"ev":…}` line per step of a map tab switch (asked of the
 * map, style composed, style handed, style loaded, full frame, look said drawn), and `[work] <label> <ms>` for a piece
 * of synchronous work that held the JS thread 5 ms or more (the style compose, the Facts tab's first mount).
 */
import { now as clockNow } from "@app/core";

type G = { __openProbe?: boolean };
const g = globalThis as G;
const now = (): number => globalThis.performance?.now?.() ?? clockNow();
const r1 = (x: number) => Math.round(x * 10) / 10;

export const tabProbe = {
  on: (): boolean => !!g.__openProbe,
  /** one step: `ev` and any facts */
  ev(ev: string, more: Record<string, unknown> = {}): void {
    if (g.__openProbe) console.log(`[tab] ${JSON.stringify({ at: clockNow(), ev, ...more })}`);
  },
  /** time synchronous work; a `[work]` line from 5 ms (the openProbe's own is from 20) */
  work<T>(label: string, f: () => T): T {
    if (!g.__openProbe) return f();
    const t = now(), out = f(), ms = now() - t;
    if (ms >= 5) console.log(`[work] ${label} ${r1(ms)} ms`);
    return out;
  },
};
