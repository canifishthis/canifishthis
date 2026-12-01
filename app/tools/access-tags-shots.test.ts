// @vitest-environment jsdom
/**
 * (T1358) the owner's pictures of the access tags (not a test: skipped unless `T1358_SHOTS=1`). The page header as the Rules
 * view draws it (the water's name row, the place line, then the real `AccessNoticeBlock`) with the frames of the shared
 * vectors (`app/fixtures/access/expected.json`): Cowichan River part 1, Tlell River part 2, Coquitlam River part 4,
 * Celistown Creek, Blaney Creek part 5 and the Cowichan parts 1-2 joined span; each closed and tapped open, light and dark, at
 * the LARGEST text the app follows (the OS scale 2, `CAPPED_SCALE`; emulated as `system-text-sweep.*` does) — and the failure
 * line. Laid out by headless Chrome (`wide-measure.mjs`) at 390 px into `$T1358_SHOTS_DIR` (never docs/).
 *
 *   T1358_SHOTS=1 T1358_SHOTS_DIR=<dir> pnpm vitest run tools/access-tags-shots.test.ts
 *
 * The place line is a stand-in ("Mouth → Upper reach"): the picture is of the header and the chips, not of a water's ends.
 */
import "./render-setup.ts";
import { createElement as h, forwardRef } from "react";
import { vi } from "vitest";

const SCALE = 2;
vi.mock("react-native", async (importOriginal) => {
  const rn = await importOriginal<typeof import("react-native")>();
  type P = React.ComponentProps<typeof rn.Text>;
  const Text = forwardRef<unknown, P>(function Text(p, ref) {
    const m = p.allowFontScaling === false ? 1 : Math.min(SCALE, p.maxFontSizeMultiplier ?? Infinity);
    const flat = (rn.StyleSheet.flatten(p.style) ?? {}) as { fontSize?: number; lineHeight?: number };
    const scaled = m === 1 ? p.style : [p.style, {
      ...(flat.fontSize != null ? { fontSize: flat.fontSize * m } : {}),
      ...(flat.lineHeight != null ? { lineHeight: flat.lineHeight * m } : {}),
    }];
    return h(rn.Text as never, { ...p, ref, style: scaled });
  });
  return { ...rn, Text };
});
const { PixelRatio } = await import("react-native");
vi.spyOn(PixelRatio, "getFontScale").mockImplementation(() => SCALE);

const { execFileSync } = await import("node:child_process");
const { mkdirSync, mkdtempSync, rmSync, writeFileSync } = await import("node:fs");
const { tmpdir } = await import("node:os");
const { join } = await import("node:path");
const { afterAll, describe, expect, it } = await import("vitest");
const { act, cleanup, fireEvent, render } = await import("@testing-library/react");
const { View } = await import("react-native");
const { ACCESS_FAILED_DRAW } = await import("@app/core");
const vectors = (await import("../fixtures/access/expected.json")).default;
const { AccessNoticeBlock } = await import("../packages/ui-native/src/regs/AccessNoticeBlock");
const { Place } = await import("../packages/ui-native/src/regs/RegsHeader");
const { WaterTitle } = await import("../packages/ui-native/src/WaterFrame");
const { DARK, LIGHT } = await import("../packages/ui-native/src/theme");
const { snapshot } = await import("./wide-snapshot");

const ON = process.env.T1358_SHOTS === "1";
const OUT = process.env.T1358_SHOTS_DIR ?? "";
const WATERS: readonly [string, string][] = [
  ["cowichan-part-1", "Cowichan River"], ["tlell-part-2", "Tlell River"], ["coquitlam-part-4", "Coquitlam River"],
  ["celistown", "Celistown Creek"], ["blaney-part-5", "Blaney Creek"], ["cowichan-parts-1-2-joined", "Cowichan River"]];

const dir = mkdtempSync(join(tmpdir(), "access-tags-shots-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe.skipIf(!ON)("T1358 access tags shots", () => {
  it("photographs the header with the tags at 390 px, light and dark, largest text, closed and tapped", async () => {
    expect(OUT, "T1358_SHOTS_DIR names the folder for the pictures").not.toBe("");
    mkdirSync(OUT, { recursive: true });
    const jobs: { page: string; size: [number, number]; shot: string }[] = [];
    const [w, hgt] = [390, 700];
    for (const [k, v] of [["clientWidth", w], ["clientHeight", hgt]] as const)
      Object.defineProperty(document.documentElement, k, { value: v, configurable: true });
    act(() => { window.dispatchEvent(new Event("resize")); });
    const shoot = (tag: string, name: string, access: Parameters<typeof AccessNoticeBlock>[0]["access"], open: boolean, dark: boolean) => {
      const palette = dark ? DARK : LIGHT, theme = dark ? "dark" : "light";
      const { getByTestId, queryByTestId } = render(h(View, { style: { flex: 1, backgroundColor: palette.card } },
        h(WaterTitle, { name, palette }),
        h(Place, { place: { full: "Mouth → Upper reach", short: "Mouth → Upper reach" } as never, palette, coach: null }),
        h(AccessNoticeBlock, { access, palette })));
      if (open && queryByTestId("access-tags")) fireEvent.click(getByTestId("access-tags"));
      const file = join(dir, `${tag}-${theme}.html`);
      writeFileSync(file, snapshot().replace("<body>", `<body style="background:${palette.card}">`));
      cleanup();
      jobs.push({ page: file, size: [w, hgt], shot: join(OUT, `access-tags-${tag}-${theme}.png`) });
    };
    for (const dark of [false, true]) {
      for (const [id, name] of WATERS) {
        const frame = vectors.cases.find((c) => c.name === id)!.frame as never;
        for (const open of [false, true]) shoot(`${id}-${open ? "open" : "closed"}`, name, { kind: "tags", frame }, open, dark);
      }
      shoot("failure", "Cowichan River", ACCESS_FAILED_DRAW, false, dark);
    }
    const out = execFileSync(process.execPath, [join(process.cwd(), "tools", "wide-measure.mjs"), JSON.stringify({ jobs })],
                             { encoding: "utf8", timeout: 240_000 });
    expect((JSON.parse(out) as unknown[]).length).toBe(jobs.length);
  }, 300_000);
});
