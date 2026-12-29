// @vitest-environment jsdom
/**
 * (T2108) What each phone's binding is handed for the boxes behind the gauge and mark labels, and what its engine then gets.
 * The iPhone's binding (`RNMBXUtils.fetchImages`) multiplies the zones by the entry's scale, and the image's scale by it too; Android's
 * (`RNMBXImagesManager`) hands the zones on as they are. A zone outside the image's pixels and the engine refuses the image: no box.
 */
import { renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { colour } from "../chrome";
import { pillImage } from "../pill";
import { markBoxImage } from "../point-marks";
import type { NativeImage } from "./images";

const phone = vi.hoisted(() => ({ os: "ios" }));
vi.mock("react-native", async (original) => ({
  ...await original<object>(),
  Platform: { get OS() { return phone.os; }, select: (o: Record<string, unknown>) => (phone.os in o ? o[phone.os] : o.default) },
}));
afterEach(() => vi.resetModules());

const card = colour("light", "color.outside"), ink = colour("light", "color.ui.ink");
const DESIGNED = {
  pill: pillImage(colour("light", "color.outside"), colour("light", "color.ui.line")),
  mark: markBoxImage(card, ink),
};

/** The two boxes as the phone map hands them to the binding, through the hook that makes its `images`. */
async function handed(os: string): Promise<{ pill: NativeImage; mark: NativeImage }> {
  phone.os = os;
  const { usePhoneStyle } = await import("./usePhoneStyle");
  const props = { at: { atlas: "a", basemap: "b", glyphs: "g", sprite: "s", assets: "x" }, theme: "light", furniture: { card, ink }, report: () => {},
                  areaKey: "{}", valuesKey: "", values: {}, traceLines: { type: "FeatureCollection", features: [] } };
  const { result } = renderHook(() => usePhoneStyle(props as never));
  const { images, markBoxName } = result.current as unknown as { images: Record<string, NativeImage>; markBoxName: string };
  return { pill: images["gauge-pill.light"]!, mark: images[markBoxName]! };
}

const near = (got: number[], want: number[]) => { expect(got).toHaveLength(want.length); got.forEach((n, i) => expect(n).toBeCloseTo(want[i]!, 5)); };

describe("(T2108) the box behind a gauge's or a mark's label", () => {
  it("iPhone: the zones its engine gets are the image's own pixels, at the designed scale", async () => {
    const got = await handed("ios");
    for (const k of ["pill", "mark"] as const) {
      const { source: { scale }, stretchX, stretchY, content } = got[k], want = DESIGNED[k];
      near(stretchX!.flat().map((n) => n * scale), want.stretchX.flat());
      near(stretchY!.flat().map((n) => n * scale), want.stretchY.flat());
      near(content!.map((n) => n * scale), want.content);
      near([scale * scale], [want.pixelRatio]);
    }
  });

  it("Android: handed the zones and the scale as they are drawn, as before", async () => {
    const got = await handed("android");
    for (const k of ["pill", "mark"] as const) {
      const { source: { scale }, stretchX, stretchY, content } = got[k], want = DESIGNED[k];
      expect({ scale, stretchX, stretchY, content })
        .toEqual({ scale: 2, stretchX: want.stretchX, stretchY: want.stretchY, content: want.content });
    }
  });
});
