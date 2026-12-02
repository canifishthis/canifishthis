// @vitest-environment jsdom
/**
 * (T1299) the owner's pictures of the forecast row with its flow arrows (not a test: skipped unless `T1299_SHOTS=1`). The real
 * `ForecastRow` at 360 and 320 px, light and dark, over three weeks: a storm on a small river (the Elk above Campbell Lake's
 * moves on staging's 2026-12-02 forecast: +130%, -23%, -23%, -15%, 0, 0, +246%), a big river barely moving (Fraser at Hope:
 * +3%, -3%, 0, 0, -2%, -2%, -2%), and a feed from before the move (no arrows, the key's line held empty). Photographed by
 * headless Chrome (`wide-measure.mjs`) into `$T1299_SHOTS_DIR` (never docs/).
 *
 *   T1299_SHOTS=1 T1299_SHOTS_DIR=/some/dir pnpm vitest run tools/forecast-arrows-shots.test.ts
 */
import "./render-setup.ts";
import { createElement as h } from "react";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { View } from "react-native";
import { forecastRowVM, type GroupForecastDay } from "@app/core";
import { snapshot } from "./wide-snapshot";
import { DARK, LIGHT } from "../packages/ui-native/src/theme";
import { ForecastRow } from "../packages/ui-native/src/shell/ForecastRow";

const ON = process.env.T1299_SHOTS === "1";
const OUT = process.env.T1299_SHOTS_DIR ?? "";
const dir = mkdtempSync(join(tmpdir(), "t1299-shots-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const SAT = new Date(2026, 10, 28, 12);
const week = (ps: readonly number[], moves: readonly (number | null)[]): GroupForecastDay[] =>
  ps.map((p, d) => ({ day: d, percentile: p, cover: d === 0 ? null : 1, steadyPercentile: d === 0 ? p : null, elsewhere: false,
                      unweighed: false, move: d === 0 ? null : moves[d - 1] ?? null }));
const WEEKS = {
  storm: { name: "Elk River", days: week([0.55, 0.93, 0.85, 0.74, 0.62, 0.62, 0.62, 0.97], [2.3, 0.77, 0.77, 0.85, 1.0, 1.0, 3.46]) },
  big: { name: "Fraser River", days: week([0.4, 0.42, 0.4, 0.4, 0.4, 0.38, 0.37, 0.36], [1.03, 0.97, 1.0, 1.0, 0.98, 0.98, 0.98]) },
  older: { name: "Elk River", days: week([0.55, 0.93, 0.85, 0.74, 0.62, 0.62, 0.62, 0.97], []) },
};

describe.skipIf(!ON)("T1299 forecast arrows shots", () => {
  it("photographs the row: a storm, a big river, an older feed; 360 and 320 px; light and dark", () => {
    mkdirSync(OUT, { recursive: true });
    const jobs: { page: string; size: [number, number]; shot: string }[] = [];
    for (const dark of [false, true]) {
      const palette = dark ? DARK : LIGHT, theme = dark ? "dark" : "light";
      for (const [id, w] of Object.entries(WEEKS)) for (const width of [360, 320]) {
        if (width === 320 && id !== "storm") continue;
        render(h(View, { style: { padding: 14, width, backgroundColor: palette.card } },
          h(ForecastRow, { palette, theme, onPick() {},
                           state: { state: "ready", basin: { id, name: w.name }, vm: forecastRowVM(w.name, w.days, 0, "discharge", SAT) } as never })));
        const file = join(dir, `${id}-${width}-${theme}.html`);
        writeFileSync(file, snapshot().replace("<body>", `<body style="background:${palette.card}">`));
        cleanup();
        jobs.push({ page: file, size: [width, 260], shot: join(OUT, `${id}-${width}-${theme}.png`) });
      }
    }
    const out = execFileSync(process.execPath, [join(process.cwd(), "tools", "wide-measure.mjs"), JSON.stringify({ jobs })],
                             { encoding: "utf8", timeout: 180_000 });
    expect((JSON.parse(out) as unknown[]).length).toBe(jobs.length);
  }, 240_000);
});
