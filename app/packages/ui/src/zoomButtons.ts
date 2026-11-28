/**
 * (T1214, owner 2026-11-27) THE "ZOOM BUTTONS" SWITCH (More > Settings > Display): off by default; on, a phone-wide map draws
 * + and − at the top of its rail, a one-finger way to zoom out (WCAG 2.2 SC 2.5.1). Kept on the device in a small text
 * store, like the crash switch ("on" | "off"; nothing stored = off). A store that cannot be read is a failure shown
 * (`reportFailure`), never a quiet default.
 */
import { reportFailure } from "@app/core";
import { createContext, createElement, useContext, useEffect, useState, type ReactNode } from "react";

interface TextStore { read(): string | null; write(text: string): void }

export interface ZoomButtonsSetting {
  get(): boolean;
  set(on: boolean): void;
  subscribe(on: () => void): () => void;
}

export function createZoomButtonsSetting(store: TextStore): ZoomButtonsSetting {
  let on = false;
  try { on = (store.read() ?? "").trim() === "on"; } catch (e) { reportFailure(e); }
  const subs = new Set<() => void>();
  return {
    get: () => on,
    set(v) {
      if (v === on) return;
      on = v;
      try { store.write(v ? "on" : "off"); } catch (e) { reportFailure(e); }
      for (const s of [...subs]) s();
    },
    subscribe(f) { subs.add(f); return () => { subs.delete(f); }; },
  };
}

const Ctx = createContext<ZoomButtonsSetting | null>(null);
export function ZoomButtonsRoot({ setting, children }: { setting: ZoomButtonsSetting | null; children?: ReactNode }) {
  return createElement(Ctx.Provider, { value: setting }, children);
}
/** `on` and `set`, or null where the app keeps no such setting (a screen mounted alone in a test): no row, no buttons. */
export function useZoomButtonsSetting(): { on: boolean; set: (on: boolean) => void } | null {
  const s = useContext(Ctx);
  const [, bump] = useState(0);
  useEffect(() => (s ? s.subscribe(() => bump((n) => n + 1)) : undefined), [s]);
  return s ? { on: s.get(), set: (v) => s.set(v) } : null;
}
