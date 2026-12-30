import { useEffect, type RefObject } from "react";

/** A region must stand on the page before its words change, or a screen reader misses them. */
const REGION_MS = 100;
let waiting: string[] = [];
/** The words go again once read: a reader that walks the page does not find an old line at its end. */
const CLEAR_MS = 5000;
let clear: ReturnType<typeof setTimeout> | undefined;

/** The hidden region, in the dialog in front: beside an open one a screen reader does not hear the page's own. */
function region(): HTMLElement {
  const home = [...document.querySelectorAll<HTMLElement>('[aria-modal="true"]')].at(-1) ?? document.body;
  const has = home.querySelector<HTMLElement>(":scope > [data-said]");
  if (has) return has;
  const el = document.createElement("div");
  el.setAttribute("data-said", "");
  el.setAttribute("aria-live", "polite");
  el.style.cssText = "position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap";
  home.appendChild(el);
  return el;
}

/** The page went before its timer (a test that ended; a browser stops a closed page's timers itself): nothing is left to say it on. */
const gone = (): boolean => typeof document === "undefined";

/** Lines said in one moment are one line. The same line again is cleared first, so it is a change. */
export function say(text: string): void {
  waiting.push(text);
  if (waiting.length > 1) return;
  region().textContent = "";
  clearTimeout(clear);
  setTimeout(() => {
    const all = waiting.join(". ");
    waiting = [];
    if (gone()) return;
    const at = region();
    at.textContent = all;
    clear = setTimeout(() => { if (!gone()) for (const e of document.querySelectorAll("[data-said]")) e.textContent = ""; }, CLEAR_MS);   // a dialog has its own
  }, REGION_MS);
}

let acted = false;
if (typeof document !== "undefined") for (const on of ["pointerdown", "keydown"]) document.addEventListener(on, () => { acted = true; }, { capture: true, once: true });
export const hasActed = (): boolean => acted;

/** Nothing on the page holds the keyboard: what did is gone, or stands on a page kept under this one. */
const lost = () => {
  const now = document.activeElement;
  return !now || now === document.body || now.closest("[inert]") !== null;
};

export function readFrom(view: unknown, onlyIfLost = false): void {
  if (!(view instanceof HTMLElement) || !view.isConnected || (onlyIfLost && !lost())) return;
  if (view.tabIndex < 0 && !view.hasAttribute("tabindex")) { view.tabIndex = -1; view.style.outline = "none"; }
  view.focus({ preventScroll: true });
}

export function rememberFocus(): () => boolean {
  if (typeof document === "undefined") return () => true;   // the website's pages are drawn once on a server: nothing holds the keyboard there
  const el = document.activeElement;
  if (!(el instanceof HTMLElement) || el === document.body) return () => !lost();
  const id = el.dataset.testid, label = el.getAttribute("aria-label");
  return () => {
    if (!lost()) return true;             // something on the page took it already
    const back = el.isConnected ? el
      : id === undefined ? undefined
      : [...document.querySelectorAll<HTMLElement>(`[data-testid="${CSS.escape(id)}"]`)].find((e) => e.getAttribute("aria-label") === label);
    back?.focus({ preventScroll: true });
    return !!back && document.activeElement === back;
  };
}

export function useAlone(ref: RefObject<unknown>, on: boolean, step?: unknown): void {
  useEffect(() => {
    if (!on || !(ref.current instanceof HTMLElement)) return;
    const off: Element[] = [];
    for (let at: HTMLElement = ref.current; at.parentElement && at !== document.body; at = at.parentElement)
      for (const e of at.parentElement.children)
        if (e !== at && !e.hasAttribute("inert") && !e.hasAttribute("data-said") && !["SCRIPT", "STYLE"].includes(e.tagName)) { e.setAttribute("inert", ""); off.push(e); }
    return () => { for (const e of off) e.removeAttribute("inert"); };
  }, [ref, on, step]);
}
