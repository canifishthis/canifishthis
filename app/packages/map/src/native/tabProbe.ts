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

const last: Record<string, Record<string, string>> = {};

export const tabProbe = {
  on: (): boolean => !!g.__openProbe,
  /** one step: `ev` and any facts */
  ev(ev: string, more: Record<string, unknown> = {}): void {
    if (g.__openProbe) console.log(`[tab] ${JSON.stringify({ at: clockNow(), ev, ...more })}`);
  },
  /** which of the named parts changed since this label's last call (by value), as one `[tab]` line: what made a compose */
  why(label: string, parts: Record<string, string>): void {
    if (!g.__openProbe) return;
    const was = last[label];
    last[label] = parts;
    const sub = (k: string): string => {
      try {
        const a = JSON.parse(parts[k]!) as unknown, b = JSON.parse(was![k]!) as unknown;
        if (Array.isArray(a) && Array.isArray(b)) return `${k}[${a.map((_, i) => i).filter((i) => JSON.stringify(a[i]) !== JSON.stringify(b[i])).join(",")}]`;
        if (a && b && typeof a === "object" && typeof b === "object") {
          const o = a as Record<string, unknown>, q = b as Record<string, unknown>;
          return `${k}{${[...new Set([...Object.keys(o), ...Object.keys(q)])].filter((x) => JSON.stringify(o[x]) !== JSON.stringify(q[x])).join(",")}}`;
        }
      } catch { /* plain text */ }
      return k;
    };
    const changed = was ? Object.keys(parts).filter((k) => parts[k] !== was[k]).map(sub) : ["first"];
    console.log(`[tab] ${JSON.stringify({ at: clockNow(), ev: label, changed: changed.join("+") || "none" })}`);
  },
  /** time synchronous work; a `[work]` line from 5 ms (the openProbe's own is from 20) */
  work<T>(label: string, f: () => T): T {
    if (!g.__openProbe) return f();
    const t = now(), out = f(), ms = now() - t;
    if (ms >= 5) console.log(`[work] ${label} ${r1(ms)} ms`);
    return out;
  },
};
