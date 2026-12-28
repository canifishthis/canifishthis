/**
 * (T1189: ONLY THE STRIP IS LEFT; the rail's stacked buttons are gone, the switch is the floating line's picker, `RulesFoot`.)
 * (T211, T425) TROUT / SALMON — the Map tab's regulations colouring switch. T211 made it Standard | Salmon under Layers;
 * T213/T367 moved it beside the day, then to the head of the legend bar; (T425, owner 2026-11-05) it lives on the map's
 * RIGHT RAIL, under locate + layers: two stacked square buttons, each a fish (the app's own fish art, the ID pane's
 * thumbnail) over a small-caps word. A radiogroup of two radios; a press moves only the map's modes (`setRegsLayer`, the
 * one handler the legend's switch had): the salmon chains are already on every tile, so it is instant. (T182) On the web
 * the first press of Salmon reads the salmon file: the strip is busy until the map can paint it (T1495: no spinner in the
 * switch, its shape never changes). Bait ban and fly only are no choice here: they are marks on Standard (`@app/map` `gearPaint`).
 * (T1428) Each one's fish is a PAINTED one (`SwitchFish`): a rainbow trout for Game fish, a sockeye for Salmon.
 */
import { SALMON_WORDS } from "@app/core";
import type { Palette } from "../theme";
import { FootTabs } from "./FootTabs";
import type { MapColouring } from "./useMapColouring";
import { usePainting, type HeldLookStore } from "@app/ui";

/**
 * THE SWITCH, at every width (T856 drew it so on a desktop; T1189 owner 2026-11-28: the floating line's picker everywhere): two of the
 * maps' tabs (`FootTabs`), a fish and the word.
 */
export function RegsLayerStrip({ col, palette, look }: {
  col: Pick<MapColouring, "regsLayer" | "setRegsLayer"> & Partial<Pick<MapColouring, "salmonLoading" | "salmonOffered">>;
  palette: Palette; look?: HeldLookStore<unknown>;
}) {
  const painting = usePainting(look);
  const W = SALMON_WORDS.toggle;
  const keys = (["standard", "salmon"] as const).filter((k) => k === "standard" || col.salmonOffered !== false);
  // (T1495, owner 2026-12-09: "we shouldn't have a spinner on the button ... It causes it to be a little jerky changing
  // shape") NO SPINNER IN THE SWITCH: each segment keeps its fish and its word in every state, so the switch never changes
  // shape. The wait is still said (W46): the strip is `aria-busy` while the salmon file loads or the map paints the asked
  // colouring, and the map key under it shows the new colouring at once (T1303 B).
  const busy = col.salmonLoading === true || painting;
  return (
    <FootTabs palette={palette} testID="regs-paint" label={W.label} coach="modes" busy={busy}
              tabs={keys.map((k) => ({ key: k, testID: `regs-paint-${k}`, chip: W.rail[k], fish: k === "standard" ? "game" as const : "salmon" as const,
                                       label: W.said[k], on: col.regsLayer === k, onPress: () => col.setRegsLayer(k) }))} />
  );
}
