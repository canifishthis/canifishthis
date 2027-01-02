/** (T1152) the web twin: see `keptTab.d.ts` */
import { useLayoutEffect, useRef, type ReactElement } from "react";
import type { ItemId } from "@app/data";
import { DEFAULT_UNITS, type Units } from "@app/core";
import { THEMES, type Palette } from "./theme";

const find = (item: ItemId): HTMLElement | null => {
  const el = typeof document === "undefined" ? null : document.getElementById("kept-info");
  return el?.dataset.item === item ? el : null;
};

/** The node itself, moved into the tab while it is shown and put back, hidden, when the app's own is up: never a copy. */
function Kept({ node, bare }: { node: HTMLElement; bare: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    box.current!.append(node);
    node.toggleAttribute("data-bare", bare);
    // it can be scrolled and read, but it is a drawing: nothing in it can be pressed yet
    for (const c of node.querySelectorAll<HTMLElement>("button,a,[role=button],[role=radio],[role=tab]")) { c.tabIndex = -1; c.setAttribute("aria-disabled", "true"); }
    node.hidden = false;
    return () => { node.hidden = true; document.body.append(node); };
  }, [node, bare]);
  return <div ref={box} data-testid="kept-info" style={{ display: "flex", flexDirection: "column", flex: 1, minHeight: 0 }} />;
}

export function keptInfo(item: ItemId | null, palette: Palette, units: Units, side?: "facts" | "map"): ReactElement | null {
  const node = item === null || side === "map" ? null : find(item);
  if (units !== DEFAULT_UNITS) return null;   // the page is built in the units of a reader who chose none
  // the page's colours follow the device's setting: a reader who chose others in the app gets the loading sign, never a flash of the wrong ones
  if (!node || palette.card !== THEMES[matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"].card) return null;
  return <Kept node={node} bare={side === "facts"} />;
}
