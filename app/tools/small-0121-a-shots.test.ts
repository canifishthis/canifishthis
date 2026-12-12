// @vitest-environment jsdom
/**
 * (0.12.1 lane A: T1487, T1499, the B.C. SYNOPSIS badge) pictures of the REAL components under react-native-web, laid out by headless Chrome
 * (not a test: skipped unless `S0121A_SHOTS=1`). The gauge card's title (Coquitlam River, 2 gauges, Share), the forecast row's Now box beside the
 * "Too few gauges" note (the Level state's note), and the "B.C. SYNOPSIS" badge, at 360 and 1280 wide, text 1 and 2 (the OS largest).
 *
 *   S0121A_SHOTS=1 S0121A_SHOTS_DIR=/some/dir S0121A_TAG=before pnpm vitest run tools/small-0121-a-shots.test.ts
 */
import "./render-setup.ts";
import { createElement as h, forwardRef } from "react";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";

const SCALE = vi.hoisted(() => ({ v: 1, w: 360 }));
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
  return { ...rn, Text, useWindowDimensions: () => ({ width: SCALE.w, height: 800, scale: 1, fontScale: SCALE.v }) };
});
const { PixelRatio, View } = await import("react-native");
vi.spyOn(PixelRatio, "getFontScale").mockImplementation(() => SCALE.v);
const { snapshot } = await import("./wide-snapshot");
const { LIGHT } = await import("../packages/ui-native/src/theme");
const { Badge } = await import("../packages/ui-native/src/Badge");
const { ForecastRow } = await import("../packages/ui-native/src/shell/ForecastRow");
const { GaugeTitle } = await import("../packages/ui-native/src/ConditionsPanel");
const { forecastRowVM } = await import("@app/core");

const ON = process.env.S0121A_SHOTS === "1";
const OUT = process.env.S0121A_SHOTS_DIR ?? "";
const TAG = process.env.S0121A_TAG ?? "shot";
const dir = mkdtempSync(join(tmpdir(), "s0121a-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const SAT = new Date(2026, 10, 28, 12);
const gauges = [
  { station: "08MH141", name: "Coquitlam River at Port Coquitlam", share: "60%", quiet: false, on: true, row: 0, label: "Coquitlam River at Port Coquitlam" },
  { station: "08MH002", name: "Coquitlam River below Coquitlam Lake", share: "40%", quiet: false, on: false, row: 1, label: "Coquitlam River below Coquitlam Lake" },
];
const share = { label: "Share", said: null, busy: false, press() {} };
// Harrison River's shape: Now reads, the rest is one note (the Level state's note stands for "Too few gauges forecast flow here")
const days = Array.from({ length: 8 }, (_, d) => ({ day: d, percentile: d === 0 ? 0.5 : null, cover: d === 0 ? null : 0, steadyPercentile: d === 0 ? 0.5 : null, elsewhere: false, unweighed: false, move: null }));
const state = { state: "ready", basin: { id: "HAR", name: "Harrison River" }, vm: forecastRowVM("Harrison River", days as never, 0, "level", SAT) } as never;

describe.skipIf(!ON)("lane A shots", () => {
  it("photographs the gauge title, the forecast row and the badge", async () => {
    mkdirSync(OUT, { recursive: true });
    const jobs: { page: string; size: [number, number]; shot: string }[] = [];
    for (const w of [360, 1280]) for (const scale of [1, 2]) {
      SCALE.w = w; SCALE.v = scale;
      const frame = (...kids: unknown[]) => render(h(View, { style: { padding: 16, gap: 24, backgroundColor: LIGHT.card, width: Math.min(w, 520) } }, ...(kids as never[])));
      frame(
        h(GaugeTitle, { palette: LIGHT, title: "Coquitlam River at Port Coquitlam", gauges: gauges as never, onPick() {}, share: share as never }),
        h(ForecastRow, { state, palette: LIGHT, onPick() {} }),
        h(View, { style: { flexDirection: "row" } }, h(Badge, { palette: LIGHT, label: "B.C. SYNOPSIS" })),
      );
      const name = `${TAG}-${w}-text${scale}`;
      const file = join(dir, `${name}.html`);
      writeFileSync(file, snapshot().replace("<body>", `<body style="background:${LIGHT.card}">`));
      cleanup();
      jobs.push({ page: file, size: [w, scale === 1 ? 560 : 900], shot: join(OUT, `${name}.png`) });
    }
    const out = execFileSync(process.execPath, [join(process.cwd(), "tools", "wide-measure.mjs"), JSON.stringify({ jobs })], { encoding: "utf8", timeout: 180_000 });
    expect((JSON.parse(out) as unknown[]).length).toBe(jobs.length);
  }, 240_000);
});
