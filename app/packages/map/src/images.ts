/**
 * THE MAP'S GENERATED IMAGES — the gauge label's pill, the five hatches and the route overlay's "you are here" pin — in
 * one theme's colours. ONE list for both renderers (T74): the web adds them with `map.addImage` (`web/images.ts`), the
 * phone hands them to the binding's `Images` as PNG `data:` URIs (`native/images.ts` `nativeImages`), so the two draw the same marks.
 */
import { accessImages } from "./access-icons";
import { colour } from "./chrome";
import { hatchImage } from "./hatch";
import { hereImage } from "./here-mark";
import { pillImage } from "./pill";
import { AGE_HATCH, AGE_WEAVE } from "./paint";
import { STYLE_META } from "./style";
import { OBSTACLE_IMAGE_PREFIX, obstacleIconImage, obstacleImageId } from "./obstacle-icons";
import { RIVER_PLACE_IMAGE, riverPlaceImage } from "./river-places";
import { HERE_IMAGE } from "./trace-overlay";
import { ACCESS_IMAGE_PREFIX, OBSTACLE_ICON_KINDS } from "@app/core";

export const PILL_IMAGE = "gauge-pill";

/** One generated image: RGBA pixels at `pixelRatio`, and a stretchable image's zones (the pill). */
export interface GeneratedImage {
  id: string;
  width: number;
  height: number;
  data: Uint8Array;
  pixelRatio: number;
  stretchX?: [number, number][];
  stretchY?: [number, number][];
  content?: [number, number, number, number];
}

/** Is `id` one of the images `generatedImages` makes (what `styleimagemissing` re-adds)? */
export const isGeneratedImage = (id: string): boolean =>
  id === PILL_IMAGE || id === HERE_IMAGE || id === RIVER_PLACE_IMAGE || id.endsWith("-hatch") || id.startsWith(OBSTACLE_IMAGE_PREFIX) || id.startsWith(ACCESS_IMAGE_PREFIX);

export function generatedImages(theme: string, access = true): GeneratedImage[] {
  // The pill's border read `color.line`, which was never a token, so every theme drew
  // the light theme's hairline from a literal fallback. It is the app's hairline now.
  const out: GeneratedImage[] = [{ id: PILL_IMAGE, ...pillImage(colour(theme, "color.outside"), colour(theme, "color.ui.line")) }];
  /*
   * AND THE HATCHES, on exactly the same rails and for the same reasons. A patterned
   * layer whose image is missing draws NOTHING — not a fallback colour, nothing — so
   * a wetland would silently disappear rather than look wrong, which is the harder
   * bug to notice.
   */
  for (const [layerId, w] of Object.entries(STYLE_META.patterns ?? {}))
    out.push({ id: `${layerId}-hatch`,
               ...hatchImage(colour(theme, w.token), w.ground, w.stripe, w.darken, w.spacing, w.weight, w.cross) });
  // (T2008) AND THE STRIPES of a lake closed to most anglers 16 and over
  out.push({ id: AGE_HATCH, ...hatchImage(colour(theme, "color.status.closed"), 0, 1, 0, AGE_WEAVE.spacing, AGE_WEAVE.weight) });
  // AND THE "YOU ARE HERE" PIN of the route overlay — the accent on this theme's paper.
  out.push({ id: HERE_IMAGE, ...hereImage(colour(theme, "color.ui.accent"), colour(theme, "color.outside")) });
  // AND THE FISH OBSTACLES' ICONS (T173): one per type, neutral ink in a paper halo (`obstacle-icons.ts`)
  for (const k of OBSTACLE_ICON_KINDS)
    out.push({ id: obstacleImageId(k), ...obstacleIconImage(k, colour(theme, "color.obstacle.mark"), colour(theme, "color.obstacle.ring")) });
  // AND THE RIVER PLACES' DIAMOND (T1796): the app's ink in a paper edge
  out.push({ id: RIVER_PLACE_IMAGE, ...riverPlaceImage(colour(theme, "color.ui.ink"), colour(theme, "color.outside")) });
  // AND THE ACCESS MARKS' ICONS (T1401): a launch, a dock or marina, a campground, alone and side by side, plain and brown (`access-icons.ts`)
  if (access) out.push(...accessImages(theme));
  return out;
}
