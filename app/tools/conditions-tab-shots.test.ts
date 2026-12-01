// @vitest-environment jsdom
/**
 * (T1342) the owner's pictures of the water view strip where no gauge fits (not a test: skipped unless `T1342_SHOTS=1`). The real
 * FaceBar / ViewTabs under a water's name ("Hart Lake"), Conditions "fits" (as today) and "none" (grey), light and dark, at the
 * LARGEST system text the app allows (`CAPPED_SCALE`, the header's cap; the labels' own cap is `LABEL_SCALE`), 390 px wide; and the
 * Conditions view body of a no-gauge water as it shows today (its refusal line, core's `noGaugeSentence`). Photographed by headless
 * Chrome (`wide-measure.mjs`) into `$T1342_SHOTS_DIR` (never docs/).
 *
 *   T1342_SHOTS=1 T1342_SHOTS_DIR=/some/dir pnpm vitest run tools/conditions-tab-shots.test.ts
 */
import "./render-setup.ts";
import { createElement as h, forwardRef } from "react";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it, vi } from "vitest";
import { act, cleanup, render } from "@testing-library/react";

const SCALE = vi.hoisted(() => ({ v: 1 }));
vi.mock("react-native", async (importOriginal) => {
  const rn = await importOriginal<typeof import("react-native")>();
  type P = React.ComponentProps<typeof rn.Text>;
  const Text = forwardRef<unknown, P>(function Text(p, ref) {
    const m = p.allowFontScaling === false ? 1 : Math.min(SCALE.v, p.maxFontSizeMultiplier ?? Infinity);
    const flat = (rn.StyleSheet.flatten(p.style) ?? {}) as { fontSize?: number; lineHeight?: number };
    const scaled = m === 1 ? p.style : [p.style, {
      ...(flat.fontSize != null ? { fontSize: flat.fontSize * m } : {}),
      ...(flat.lineHeight != null ? { lineHeight: flat.lineHeight * m } : {}),
    }];
    return h(rn.Text as never, { ...p, ref, style: scaled });
  });
  return { ...rn, Text, useWindowDimensions: () => ({ width: 390, height: 844, scale: 1, fontScale: SCALE.v }) };
});
const { PixelRatio, Text, View } = await import("react-native");
vi.spyOn(PixelRatio, "getFontScale").mockImplementation(() => SCALE.v);
const { snapshot } = await import("./wide-snapshot");
const { DARK, LIGHT } = await import("../packages/ui-native/src/theme");
const { CAPPED_SCALE } = await import("../packages/ui-native/src/type");
const { FaceBar } = await import("../packages/ui-native/src/Faces");
const { WaterViewsContext } = await import("../packages/ui-native/src/ViewSwipe");
const { ConditionsPanel } = await import("../packages/ui-native/src/ConditionsPanel");

const ON = process.env.T1342_SHOTS === "1";
const OUT = process.env.T1342_SHOTS_DIR ?? "";
const dir = mkdtempSync(join(tmpdir(), "t1342-shots-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const noGaugeSource = {
  panelsFor: async () => new Map(), lakeStationsFor: async () => new Map(), panelRoutes: async () => [],
  gaugeForSection: async () => null, traceToGauge: async () => [], gaugeSeries: async () => null,
  gaugeParameters: async () => [], gaugeNow: async () => null, gaugePoints: async () => [],
} as never;

describe.skipIf(!ON)("T1342 conditions tab shots", () => {
  it("photographs the strip (fits / none) and the no-gauge Conditions body, light and dark, at the largest text", async () => {
    mkdirSync(OUT, { recursive: true });
    const jobs: { page: string; size: [number, number]; shot: string }[] = [];
    const page = (name: string, size: [number, number], dark: boolean) => {
      const file = join(dir, `${name}.html`);
      writeFileSync(file, snapshot().replace("<body>", `<body style="background:${(dark ? DARK : LIGHT).card}">`));
      cleanup();
      jobs.push({ page: file, size, shot: join(OUT, `${name}.png`) });
    };
    for (const dark of [false, true]) {
      const palette = dark ? DARK : LIGHT, theme = dark ? "dark" : "light";
      SCALE.v = CAPPED_SCALE;
      for (const fit of ["fits", "none"] as const) {
        const ctx = { views: ["regs", "conditions", "info", "map"], conditionsFit: fit, on: "regs", onView() {}, onBack() {}, backLabel: "Map",
                      close() {}, closeLabel: "Close", swipe: null, bodySwipe: null } as never;
        render(h(View, { style: { padding: 16, backgroundColor: palette.card } },
          h(WaterViewsContext.Provider, { value: ctx },
            h(Text, { style: { fontSize: 22, fontWeight: "700", color: palette.ink, marginBottom: 8 } }, "Hart Lake"),
            h(FaceBar, { palette, face: "regulations", onFace() {} }))));
        page(`strip-${fit}-${theme}`, [390, 220], dark);
      }
      SCALE.v = 1;
      render(h(View, { style: { padding: 16, backgroundColor: palette.card } },
        h(ConditionsPanel, { source: noGaugeSource, section: 7 as never, palette, scroll: false, feed: { index: async () => ({ stations: {} }) } as never })));
      await act(async () => { await new Promise((r) => setTimeout(r, 300)); });
      page(`body-nogauge-${theme}`, [390, 700], dark);
    }
    const out = execFileSync(process.execPath, [join(process.cwd(), "tools", "wide-measure.mjs"), JSON.stringify({ jobs })],
                             { encoding: "utf8", timeout: 180_000 });
    expect((JSON.parse(out) as unknown[]).length).toBe(jobs.length);
  }, 240_000);
});
