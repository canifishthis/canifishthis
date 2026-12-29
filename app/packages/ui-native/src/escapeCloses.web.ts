import { useContext, useEffect, useRef } from "react";
import { PaneShownContext } from "@app/ui";

/**
 * ESCAPE CLOSES IT, wherever the focus is (owner 2026-10-22 late, desktop search). A dialog over the page (a Modal:
 * the Layers sheet, a menu page) hears its own Escape first and is left to it. Web only: a phone has no Escape key
 * (escapeCloses.native.ts is the no-op twin).
 */
export function useEscapeCloses(open: boolean, onClose: () => void): void {
  const active = useContext(PaneShownContext) && open;   // (T2105) nothing of a hidden pane
  const ref = useRef(onClose);
  ref.current = onClose;
  useEffect(() => {
    if (!active || typeof window === "undefined") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      if (typeof document !== "undefined" && document.querySelector('[aria-modal="true"]')) return;
      ref.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active]);
}

/**
 * (T2001) ESCAPE CLOSES THIS FIRST: a list that opens in the page itself (the gauges to pick from), which is no layer to
 * the back's Escape (`useEscapeBack`), so that one closed the whole water under it. Heard before every other (capture)
 * and taken (`preventDefault`), which the back leaves alone.
 */
export function useEscapeClosesFirst(open: boolean, onClose: () => void): void {
  const active = useContext(PaneShownContext) && open;   // (T2105) nothing of a hidden pane
  const ref = useRef(onClose);
  ref.current = onClose;
  useEffect(() => {
    if (!active || typeof window === "undefined") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented || document.querySelector('[aria-modal="true"]')) return;
      e.preventDefault();
      ref.current();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [active]);
}

/**
 * (T410) ESCAPE, PLAINLY: `onEscape` on every Escape while `active`, whatever is open — a surface that is no Modal (the
 * spot pick banner) and so hears no Escape of its own. Web only (the native twin is a no-op).
 */
export function useEscapeKey(open: boolean, onEscape: () => void): void {
  const active = useContext(PaneShownContext) && open;   // (T2105) nothing of a hidden pane
  useEffect(() => {
    if (!active || typeof window === "undefined") return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onEscape(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, onEscape]);
}
