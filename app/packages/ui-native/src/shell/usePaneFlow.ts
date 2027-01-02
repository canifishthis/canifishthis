/**
 * (T2196, jasij 2027-01-01 "New: flow colours") THE MAP BESIDE A RIVER'S CONDITIONS TAB IS THE CONDITIONS MAP: the flow of every river now, the gauges,
 * the big changes coming and the drops, on the same map that shows the rules beside the Rules tab. Nothing of the rules is drawn on it: no day's
 * status, no closures. The part the card is about keeps its pink edge, and no other water is greyed.
 */
import { useEffect, useMemo, type ComponentProps } from "react";
import type { GaugeFeed, SectionId, WaterSource } from "@app/data";
import type { Camera } from "@app/map";
import { hiddenLayers, shownLayers } from "@app/map/colours";
import { flowLook, plainDots, useConditionsColour, useConditionsMap, useGaugeGeoJSON, type ViewCover } from "@app/ui";
import type { MapScreen } from "../MapScreen";

const BARE: ViewCover = { top: 0, bottom: 0, width: 0, height: 0 };
const NOTHING_SEEN: readonly SectionId[] = [];
const HIDE = hiddenLayers("conditions"), SHOW = shownLayers("conditions");

export type PaneFlow = Pick<ComponentProps<typeof MapScreen>, "modes" | "standing" | "known" | "conditions" | "gauges" | "hide" | "show"> & {
  /** the day's clarity is drawn: its drops and dashes */
  clarity: boolean;
  /** told where the map rests: the arrows in view come first */
  note: ReturnType<typeof useConditionsMap>["note"];
};

/** null while `on` is false: the map shows the rules. `paired`: the proven pair (P11), anything less colours nothing. */
export function usePaneFlow({ source, feed, paired, on, epoch, camera }: {
  source: WaterSource; feed: GaugeFeed | undefined; paired: boolean; on: boolean; epoch: number; camera: Camera;
}): PaneFlow | null {
  const look = flowLook(paired);
  const { standing } = useConditionsColour({ source, feed, paired, onConditions: on, quantity: look.standingParam, horizon: 0, visible: NOTHING_SEEN, epoch });
  const { known, marks, clarity, note } = useConditionsMap({ source, feed, paired, on, day: 0, temperature: false, epoch, initial: camera, cover: BARE });
  // the map may have been moved beside the Rules tab since the water opened: it is told where it stands as the flow comes on
  // eslint-disable-next-line react-hooks/exhaustive-deps -- once per opening; every later move is told by the map itself
  useEffect(() => { if (on) note(camera); }, [on, note]);
  const dots = useGaugeGeoJSON(source, feed, on, look.quantity, 0);
  const gauges = useMemo(() => plainDots(dots, null) ?? undefined, [dots]);
  return useMemo(() => (on ? { modes: look.modes, standing, known, conditions: marks, gauges, hide: HIDE, show: SHOW, clarity: clarity === "shown", note } : null),
    [on, look, standing, known, marks, clarity, gauges, note]);
}
