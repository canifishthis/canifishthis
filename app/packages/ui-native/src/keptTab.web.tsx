/** (T1152) the web twin: see `keptTab.d.ts` */
import { useEffect, useLayoutEffect, useRef, useState, type ReactElement } from "react";
import type { ItemId } from "@app/data";
import { DEFAULT_UNITS, type Units } from "@app/core";
import type { KeptFace, KeptFor } from "./keptTab";
import { THEMES, type Palette } from "./theme";

const find = (face: KeptFace, item: ItemId): HTMLElement | null => {
  const el = typeof document === "undefined" ? null : document.getElementById(`kept-${face}`);
  return el?.dataset.item === item ? el : null;
};

/** The node itself, moved into the tab while it is shown and put back, hidden, when the app's own is up: never a copy. */
function Kept({ node, face, bare }: { node: HTMLElement; face: KeptFace; bare: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    box.current!.append(node);
    node.toggleAttribute("data-bare", bare);
    // it can be scrolled and read, and its links to other pages work; it is a drawing, so nothing else in it can be pressed yet
    for (const c of node.querySelectorAll<HTMLElement>("button,a:not([href]),[role=button],[role=radio],[role=tab]")) { c.tabIndex = -1; c.setAttribute("aria-disabled", "true"); }
    node.hidden = false;
    return () => { node.hidden = true; document.body.append(node); };
  }, [node, bare]);
  return <div ref={box} data-testid={`kept-${face}`} style={{ display: "flex", flexDirection: "column", flex: 1, minHeight: 0 }} />;
}

/** (jasij 2027-01-02, "we dont want it to flash when loading") How long the tab's own loading sign stands first: Facts are the same cards in the
 *  same place as the live tab's, Conditions are not, so they show only on a line slower than this. */
const AFTER: Readonly<Record<KeptFace, number>> = { info: 0, conditions: 2000 };
/** the tab's code and then its reads wait in two components, one after the other: the second goes on with the first one's clock */
const HANDED_ON = 100;
let last = { key: "", from: 0, left: 0 };

export function useKeptTab(face: KeptFace, item: ItemId | null, palette: Palette, units: Units, { side, reach }: KeptFor = {}): ReactElement | null {
  const key = `${face}|${item ?? ""}`, [due, setDue] = useState<string | null>(null);
  useEffect(() => {
    const now = performance.now();
    last = last.key === key && now - last.left <= HANDED_ON ? { ...last, left: 0 } : { key, from: now, left: 0 };
    const t = setTimeout(() => setDue(key), last.from + AFTER[face] - now);
    return () => { clearTimeout(t); if (last.key === key) last.left = performance.now(); };
  }, [face, key]);
  // (read at the draw too: the second component is drawn before the first has left (`left` 0), and must not show the sign again for a moment)
  const now = performance.now(), goesOn = last.key === key && now - last.from >= AFTER[face] && (last.left === 0 || now - last.left <= HANDED_ON);
  const on = AFTER[face] === 0 || due === key || goesOn;
  return on ? keptTab(face, item, palette, units, side, reach) : null;
}

function keptTab(face: KeptFace, item: ItemId | null, palette: Palette, units: Units, side: KeptFor["side"], reach: KeptFor["reach"]): ReactElement | null {
  const node = item === null || side === "map" ? null : find(face, item);
  // the gauge is the one of the reach the page opens on: never told of another part or of a place pressed on the map
  const of = node?.querySelector<HTMLElement>("[data-section]")?.dataset.section;
  if (of !== undefined && (reach?.section == null ? reach?.asked : String(reach.section) !== of)) return null;
  if (units !== DEFAULT_UNITS) return null;   // the page is built in the units of a reader who chose none
  // the page's colours follow the device's setting: a reader who chose others in the app gets the loading sign, never a flash of the wrong ones
  if (!node || palette.card !== THEMES[matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"].card) return null;
  return <Kept node={node} face={face} bare={side === "facts"} />;
}
