/**
 * (T1458, owner 2026-12-08 "B: its own step") THE UNITS CHOICE (More > Settings > Display, "Units": Metric | Imperial;
 * first chosen at first open, after "I understand"): kept on the device in a small text store ("metric" | "imperial"; the
 * store T1397's Depth units used, so an older "feet" reads as Imperial: core `parseUnits`). Read at start, so it works
 * offline and survives a restart. Every number the reader sees in a unit follows it (`useUnits`); every depth follows it
 * through `useDepthUnit` (Imperial: feet).
 */
import { DEFAULT_UNITS, depthUnitOf, parseUnits, reportFailure, type DepthUnit, type Units } from "@app/core";
import { createContext, createElement, useContext, useEffect, useState, type ReactNode } from "react";

interface TextStore { read(): string | null; write(text: string): void }

export interface UnitsSetting {
  get(): Units;
  set(units: Units): void;
  subscribe(on: () => void): () => void;
}

export function createUnitsSetting(store: TextStore): UnitsSetting {
  let units: Units = DEFAULT_UNITS;
  try { units = parseUnits(store.read()); } catch (e) { reportFailure(e); }   // unreadable: Metric, the default, and reported (W46)
  const subs = new Set<() => void>();
  return {
    get: () => units,
    set(v) {
      if (v === units) return;
      units = v;
      try { store.write(v); } catch (e) { reportFailure(e); }   // a refused write costs the next start the choice: reported (W46)
      for (const s of [...subs]) s();
    },
    subscribe(f) { subs.add(f); return () => { subs.delete(f); }; },
  };
}

const Ctx = createContext<UnitsSetting | null>(null);
export function UnitsRoot({ setting, children }: { setting: UnitsSetting | null; children?: ReactNode }) {
  return createElement(Ctx.Provider, { value: setting }, children);
}

/** The setting's `units` and `set`, or null where the app keeps none (a screen mounted alone in a test): no row, no step. */
export function useUnitsSetting(): { units: Units; set: (units: Units) => void } | null {
  const s = useContext(Ctx);
  const [, bump] = useState(0);
  useEffect(() => (s ? s.subscribe(() => bump((n) => n + 1)) : undefined), [s]);
  return s ? { units: s.get(), set: (v) => s.set(v) } : null;
}

/** The units every number is written in: the saved choice, Metric where none is kept. */
export function useUnits(): Units {
  return useUnitsSetting()?.units ?? DEFAULT_UNITS;
}

/** The unit every depth is written in (T1397): feet under Imperial, metres under Metric. */
export function useDepthUnit(): DepthUnit {
  return depthUnitOf(useUnits());
}
