/**
 * (T1397, owner 2026-12-04 "A: a More setting") THE DEPTH-UNIT CHOICE (More > Settings > Display, "Depth units": Metres | Feet):
 * kept on the device in a small text store ("metres" | "feet"; nothing stored, or anything else, reads as metres, `parseDepthUnit`).
 * Read at start, so it works offline and survives a restart. Every depth the reader sees follows it (`useDepthUnit`).
 */
import { DEFAULT_DEPTH_UNIT, parseDepthUnit, reportFailure, type DepthUnit } from "@app/core";
import { createContext, createElement, useContext, useEffect, useState, type ReactNode } from "react";

interface TextStore { read(): string | null; write(text: string): void }

export interface DepthUnitSetting {
  get(): DepthUnit;
  set(unit: DepthUnit): void;
  subscribe(on: () => void): () => void;
}

export function createDepthUnitSetting(store: TextStore): DepthUnitSetting {
  let unit: DepthUnit = DEFAULT_DEPTH_UNIT;
  try { unit = parseDepthUnit(store.read()); } catch (e) { reportFailure(e); }   // unreadable: metres, the default, and reported (W46)
  const subs = new Set<() => void>();
  return {
    get: () => unit,
    set(v) {
      if (v === unit) return;
      unit = v;
      try { store.write(v); } catch (e) { reportFailure(e); }   // a refused write costs the next start the choice: reported (W46)
      for (const s of [...subs]) s();
    },
    subscribe(f) { subs.add(f); return () => { subs.delete(f); }; },
  };
}

const Ctx = createContext<DepthUnitSetting | null>(null);
export function DepthUnitRoot({ setting, children }: { setting: DepthUnitSetting | null; children?: ReactNode }) {
  return createElement(Ctx.Provider, { value: setting }, children);
}

/** The setting's `unit` and `set`, or null where the app keeps none (a screen mounted alone in a test): no row. */
export function useDepthUnitSetting(): { unit: DepthUnit; set: (unit: DepthUnit) => void } | null {
  const s = useContext(Ctx);
  const [, bump] = useState(0);
  useEffect(() => (s ? s.subscribe(() => bump((n) => n + 1)) : undefined), [s]);
  return s ? { unit: s.get(), set: (v) => s.set(v) } : null;
}

/** The unit every depth is written in: the saved choice, metres where none is kept. */
export function useDepthUnit(): DepthUnit {
  return useDepthUnitSetting()?.unit ?? DEFAULT_DEPTH_UNIT;
}
