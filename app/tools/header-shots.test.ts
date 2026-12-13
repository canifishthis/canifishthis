// @vitest-environment jsdom
/**
 * (T1558, T1554) the owner's pictures of the Rules page's pinned header (not a test: skipped unless `T1558_SHOTS=1`): the real
 * `RegsHeader`-less stack the page pins (the name, the real `AccessNoticeBlock`) with one chip and with two long chips, at
 * 360 px, text 1.0 and 1.3, light, dark and colour-blind, each of the four header looks (`headerGround`: A, B, C, D Today),
 * with page rows under it. Laid out by headless Chrome (`wide-measure.mjs`) into `$T1558_SHOTS_DIR`.
 *
 *   T1558_SHOTS=1 T1558_SHOTS_DIR=<dir> pnpm vitest run tools/header-shots.test.ts
 */
import "./render-setup.ts";
import { createElement as h, forwardRef } from "react";
import { vi } from "vitest";

const SCALE = { v: 1 };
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
  return { ...rn, Text };
});
const { PixelRatio } = await import("react-native");
vi.spyOn(PixelRatio, "getFontScale").mockImplementation(() => SCALE.v);

const { execFileSync } = await import("node:child_process");
const { mkdirSync, mkdtempSync, rmSync, writeFileSync } = await import("node:fs");
const { tmpdir } = await import("node:os");
const { join } = await import("node:path");
const { afterAll, describe, expect, it } = await import("vitest");
const { act, cleanup, render } = await import("@testing-library/react");
const { View, Text } = await import("react-native");
const { AccessNoticeBlock } = await import("../packages/ui-native/src/regs/AccessNoticeBlock");
const { WaterTitle } = await import("../packages/ui-native/src/WaterFrame");
const { CVD, DARK, LIGHT } = await import("../packages/ui-native/src/theme");
const { headerGround } = await import("../packages/ui-native/src/regs/headerLook");
const { TYPE } = await import("../packages/ui-native/src/type");
const { snapshot } = await import("./wide-snapshot");

const ON = process.env.T1558_SHOTS === "1";
const OUT = process.env.T1558_SHOTS_DIR ?? "";
const dir = mkdtempSync(join(tmpdir(), "header-shots-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const PRIVATE = { tier: "private", tag: "Crosses private land", warn: false, areas: [] };
const frame = { tags: [PRIVATE], text: "Part of this water crosses private land. Ask before you cross it." };
const PLACE = [{ text: "In Sx̱ótsaqel / Chilliwack Lake Park", tone: "plain" }];
const ROWS = ["Kokanee", "Whitefish", "Bass", "Black crappie"];

describe.skipIf(!ON)("header shots", () => {
  it("photographs the pinned header over scrolled rows", async () => {
    expect(OUT).not.toBe("");
    mkdirSync(OUT, { recursive: true });
    const jobs: { page: string; size: [number, number]; shot: string }[] = [];
    const [w, hgt] = [360, 330];
    for (const [k, v] of [["clientWidth", w], ["clientHeight", hgt]] as const)
      Object.defineProperty(document.documentElement, k, { value: v, configurable: true });
    act(() => { window.dispatchEvent(new Event("resize")); });
    const looks = ["A", "B", "C", "D"] as const;
    for (const [theme, palette] of [["light", LIGHT], ["dark", DARK], ["cvd", CVD]] as const)
      for (const scale of [1, 1.3]) for (const chips of ["one", "two"] as const) for (const look of looks) {
        SCALE.v = scale;
        const g = headerGround(look, true, palette);
        const { unmount } = render(h(View, { style: { flex: 1, backgroundColor: palette.card } },
          h(View, { style: { backgroundColor: g.ground, paddingBottom: 8 } }, h(WaterTitle, { name: "Chilliwack Lake", palette })),
          h(AccessNoticeBlock, { access: { kind: "tags", frame } as never, palette, place: chips === "two" ? PLACE as never : [], row: g }),
          ...ROWS.map((r) => h(View, { key: r, style: { padding: 14, borderTopWidth: 1, borderTopColor: palette.line } },
            h(Text, { style: [TYPE.body, { color: palette.ink }] }, `${r}  5 a day`)))));
        const file = join(dir, `${theme}-${scale}-${chips}-${look}.html`);
        writeFileSync(file, snapshot().replace("<body>", `<body style="background:${palette.card}">`));
        unmount(); cleanup();
        jobs.push({ page: file, size: [w, hgt], shot: join(OUT, `after-${theme}-${String(scale).replace(".", "_")}-${chips}-${look}.png`) });
      }
    SCALE.v = 1;
    const out = execFileSync(process.execPath, [join(process.cwd(), "tools", "wide-measure.mjs"), JSON.stringify({ jobs })], { encoding: "utf8", timeout: 400_000 });
    expect((JSON.parse(out) as unknown[]).length).toBe(jobs.length);
  }, 450_000);
});
