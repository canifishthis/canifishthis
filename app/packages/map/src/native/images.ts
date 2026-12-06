/** THE GENERATED IMAGES AS THE PHONE'S BINDING TAKES THEM (`../images.ts` says what they are; the web's half is `../web/images.ts`). */
import { generatedImages, isGeneratedImage } from "../images";
import { pngDataUri } from "../png";

/**
 * A generated image's name in a PHONE's style: per theme. The binding's `Images` adds a name once and never replaces
 * it, so a theme change (a style swap) must ask for new names — `nativeStyle` renames the references to match.
 */
export const nativeImageName = (id: string, theme: string): string => `${id}.${theme}`;

/** What the binding's `Images` takes for one image: a source with its scale, and a stretchable image's zones. */
export interface NativeImage {
  source: { uri: string; scale: number };
  stretchX?: [number, number][];
  stretchY?: [number, number][];
  content?: [number, number, number, number];
}

/** The generated images as the phone's `Images` takes them, under their per-theme names (`access`: with the access marks' icons). */
export function nativeImages(theme: string, access = true): Record<string, NativeImage> {
  const out: Record<string, NativeImage> = {};
  for (const g of generatedImages(theme, access)) {
    const img: NativeImage = { source: { uri: pngDataUri(g.width, g.height, g.data), scale: g.pixelRatio } };
    if (g.stretchX) img.stretchX = g.stretchX;
    if (g.stretchY) img.stretchY = g.stretchY;
    if (g.content) img.content = g.content;
    out[nativeImageName(g.id, theme)] = img;
  }
  return out;
}

/** `v` with every reference to a generated image (a string anywhere in a paint/layout value) renamed for `theme`. */
export function themedImageRefs(v: unknown, theme: string): unknown {
  if (typeof v === "string") return isGeneratedImage(v) ? nativeImageName(v, theme) : v;
  if (Array.isArray(v)) return v.map((x) => themedImageRefs(x, theme));
  return v;
}
