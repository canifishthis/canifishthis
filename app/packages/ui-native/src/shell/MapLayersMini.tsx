/**
 * (T1378, owner 2026-12-07: "a button but much smaller then normal map") THE LAYERS BUTTON OF A SMALL MAP (the Facts view's Depth
 * map and stream map card): the same icon and the same sheet as the big maps' rail button (`MapRail`), drawn at 28 px (the rail's is
 * 44) inside the map, top right. The press stays finger-sized (`hitProps`: the slop grows it to 44). Under the map's + / − stack where it draws one (the phone's 36 px ones 88 px down; the web's 44 px ones, `WEB_STACK`), its right edge on the stack's, else `MAP_EDGE` in. Absent where no Shell offers the ground.
 */
import { MAP_RAIL } from "@app/core";
import { PHONE_ZOOM } from "@app/map";
import { Platform } from "react-native";
import { Pressable } from "../Pressable";
import { Icon } from "../icons";
import { MAP_EDGE, SPACE, type Palette } from "../theme";
import { hitProps, MIN_HIT } from "../regs/hit";
import { useMapGround } from "./MapGround";

/** drawn size, px: about two thirds of the rail's 44 */
export const MINI_LAYERS_SIZE = 28;
const ON_WEB = Platform.select({ web: true, default: false });
/** (T1687) the web's + / − stack (map `controls.css`): 8 px down, two 44 px buttons, a hairline between and a 1 px frame, `MAP_EDGE` in */
const WEB_STACK = { foot: 8 + 2 * 44 + 1 + 2, edge: MAP_EDGE };
const STACK = ON_WEB ? WEB_STACK : PHONE_ZOOM;
/** where the button starts: under the stack, or alone in the map's corner */
const UNDER_STACK = { top: STACK.foot + 8, right: STACK.edge };
const ALONE = { top: MAP_EDGE, right: MAP_EDGE };
/** (T1910) where the charts' button stands, right under this one: far enough that a finger's 44 px of each do not meet. The bar of a chart that is on stands there too */
export const underLayers = (belowZoom: boolean) => {
  const at = belowZoom ? UNDER_STACK : ALONE;
  return { top: at.top + Math.max(MIN_HIT, MINI_LAYERS_SIZE + SPACE.s2), right: at.right };
};
/**
 * (T2050, Dawson 2026-12-26, isbug-facts-name-1: "The layers button can be pressed") what a name at the map's top left leaves free at its right for
 * this button, or for the + / − stack over it, and a gap; inside `MAP_EDGE`. At the largest text a name lay over the button.
 */
export const layersRoom = (belowZoom: boolean): number => (belowZoom ? STACK.edge + 44 - MAP_EDGE : MINI_LAYERS_SIZE) + SPACE.s2;

export function MapLayersMini({ palette, testID = "map-layers-mini", belowZoom = true }: {
  palette: Palette; testID?: string;
  /** the map draws its + / − stack top right (the web's MapLibre stack; the phone's own): the button starts under it. False: `MAP_EDGE` in, at the top. */
  belowZoom?: boolean;
}) {
  const open = useMapGround()?.open;
  if (!open) return null;
  return (
    <Pressable testID={testID} onPress={() => open("water")} accessibilityRole="button" accessibilityLabel={MAP_RAIL.layersLabel}
               {...hitProps({ w: MINI_LAYERS_SIZE, h: MINI_LAYERS_SIZE })}
               style={({ pressed }) => ({ position: "absolute", ...(belowZoom ? UNDER_STACK : ALONE), width: MINI_LAYERS_SIZE,
                                          height: MINI_LAYERS_SIZE, alignItems: "center", justifyContent: "center", borderWidth: 1,
                                          borderColor: palette.line2, borderRadius: palette.r.box, backgroundColor: pressed ? palette.tint : palette.card,
                                          ...palette.lift })}>
      <Icon name="layers" colour={palette.ink} size={16} />
    </Pressable>
  );
}
