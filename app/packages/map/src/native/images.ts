/** THE GENERATED IMAGES AS THE PHONE'S BINDING TAKES THEM (`../images.ts` says what they are; the web's half is `../web/images.ts`). */
import { Platform } from "react-native";
import { generatedImages, isGeneratedImage, type GeneratedImage } from "../images";
import { accessPngs } from "../access-pngs";
import { OBSTACLE_IMAGE_PREFIX } from "../obstacle-icons";
import { RIVER_PLACE_IMAGE } from "../river-places";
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
  // (T1578) made once per theme and kept: a map that gains or loses access marks (a lake's Facts window opening and closing) asked for
  // every image to be encoded again; the access marks' come built (`accessPngs`), never drawn on the phone
  const key = `${theme}|${access}`;
  const kept = madeImages.get(key);
  if (kept) return kept;
  const out: Record<string, NativeImage> = {};
  for (const g of generatedImages(theme, false)) {
    out[nativeImageName(g.id, theme)] = g.stretchX && g.stretchY && g.content
      ? stretchBox({ ...g, stretchX: g.stretchX, stretchY: g.stretchY, content: g.content })
      : { source: { uri: pngDataUri(g.width, g.height, g.data),
                    scale: trueSize(g.id) ? obstacleScale(g.pixelRatio) : g.pixelRatio } };
  }
  if (access) for (const p of accessPngs(theme)) out[nativeImageName(p.id, theme)] = { source: { uri: p.uri, scale: p.pixelRatio } };
  madeImages.set(key, out);
  return out;
}
const madeImages = new Map<string, Record<string, NativeImage>>();

/**
 * (T2122) A FISH OBSTACLE'S MARK AT ITS DESIGNED SIZE. Both bindings multiply the scale by itself (`bindingScale` below), so the 3x mark given
 * 3 was drawn at 9x: about 5 dp for 14, a speck that read as "the switch does nothing" (owner 2026-12-31). The root makes the product the ratio.
 * Only these: the boat launch, dock and campground marks stay small (owner 2026-12-31: "I would rather keep them small on facts page").
 */
export const obstacleScale = (pixelRatio: number): number => Math.sqrt(pixelRatio);
/** (T1796) and the river places' diamond, by the same root */
const trueSize = (id: string): boolean => id.startsWith(OBSTACLE_IMAGE_PREFIX) || id === RIVER_PLACE_IMAGE;

/** `v` with every reference to a generated image (a string anywhere in a paint/layout value) renamed for `theme`. */
export function themedImageRefs(v: unknown, theme: string): unknown {
  if (typeof v === "string") return isGeneratedImage(v) ? nativeImageName(v, theme) : v;
  if (Array.isArray(v)) return v.map((x) => themedImageRefs(x, theme));
  return v;
}

/**
 * (T1471) THE `scale` THE BINDING TAKES FOR AN IMAGE DRAWN AT `pixelRatio`. (T1596: the iPhone's multiplies it too: below.) Android's
 * is given it twice (`View.tsx` `imageEntries` hands it as the entry's `scale` and inside the image, and `RNMBXImagesManager.imageInfo` multiplies
 * the two) and then applies the decoded bitmap's own density: the 2x mark images came out about 13 dp wide at 2x and 14 dp at 1.73, where 18 were meant
 * (the group mark's "2" and Parking's P, glyph cut). Measured on the Pixel emulator (density 2.625), the 36 px group face drew 243 px wide at a scale of
 * 0.76, 36 px at 1.73 and about 27 px at 2: its ratio goes as scale^2.3, so a ratio of 2 (18 dp) takes a scale of about 1.5; 1.54, `ANDROID_SCALE_FOR_2X`, drew the face 40 px (15 dp) wide with its glyph whole. Other densities are not measured.
 */
export const ANDROID_SCALE_FOR_2X = 1.54;
export function bindingScale(pixelRatio: number, os: string = Platform.select({ android: "android", ios: "ios", default: "other" })): number {
  if (os === "android") return pixelRatio * (ANDROID_SCALE_FOR_2X / 2);
  // (T1596) the iPhone's binding multiplies the two too (`RNMBXUtils.fetchImages`: the entry's `scale` times the resolved image's), then
  // decodes the PNG at that product: a 2x mark drew at 4x, half its size (the spot's face about 6 pt for 12, Parking's P cut). Each of the
  // two at the root of the ratio makes the product the ratio.
  if (os === "ios") return Math.sqrt(pixelRatio);
  return pixelRatio;
}

/**
 * (T1910, owner 2026-12-31: "Numbers overflow in depth") THE `scale` THAT DRAWS AN IMAGE AT ITS OWN SIZE, on both phones: the binding multiplies it by itself, so the root of the
 * ratio makes the ratio. `bindingScale`'s Android figure was fitted to 2x images: a 3x box round a number came out 27 dp wide for 50 (measured on rc 4's screenshots) with
 * its number at full size. Only a picture that must fit its text takes this: the single marks keep the size they have on a phone (owner: "keep them small").
 */
export const trueScale = (pixelRatio: number, os: string = Platform.select({ android: "android", ios: "ios", default: "other" })): number =>
  os === "other" ? pixelRatio : Math.sqrt(pixelRatio);

/** A stretchable image: its zones in the image's own pixels, as the web's map takes them (`pillImage`, `markBoxImage`). */
type StretchImage = Pick<GeneratedImage, "width" | "height" | "data" | "pixelRatio"> & Required<Pick<NativeImage, "stretchX" | "stretchY" | "content">>;

/**
 * (T2108) A LABEL'S BOX AS THE BINDING TAKES IT. Android's hands the zones on as they are, in the image's pixels. The iPhone's
 * (`RNMBXUtils.fetchImages`) first multiplies them by the entry's `scale`: a 24 px image's zone 3-21 became 6-42, outside the image, and the
 * engine refused the whole image, so the label had no box. There the zones are divided by that scale, and the scale is the one that draws
 * the box at its designed size (`bindingScale`).
 */
export function stretchBox(g: StretchImage): NativeImage {
  const ios = Platform.select({ ios: true, default: false });
  const scale = ios ? bindingScale(g.pixelRatio) : g.pixelRatio;
  const by = ios ? scale : 1;
  const zones = (z: [number, number][]) => z.map(([a, b]): [number, number] => [a / by, b / by]);
  const [left, top, right, bottom] = g.content;
  return { source: { uri: pngDataUri(g.width, g.height, g.data), scale },
           stretchX: zones(g.stretchX), stretchY: zones(g.stretchY), content: [left / by, top / by, right / by, bottom / by] };
}
