// @vitest-environment jsdom
/**
 * (T1191 P3, T1425 pick B) the owner's pictures of the place words (not a test: skipped unless `T1191_SHOTS=1`). The real
 * components under react-native-web, laid out by headless Chrome (`wide-measure.mjs`) with the app's fonts, at 390, 900 and
 * 1280 px, light, dark and cvd, into `$T1191_SHOTS_DIR` (never docs/):
 *   - head-*: the Regulations header as drawn (the name row with the shared-name line, the place row, the chip row: the access
 *     tags, then the place chips from core `placeChips`), for four example pages;
 *   - search-*: the search sheet with three Moose Lakes, today's rows beside the built rows;
 *   - row-options-*: the search row's four options (A built) for the owner's pick, with today's row.
 *
 *   T1191_SHOTS=1 T1191_SHOTS_DIR=<dir> pnpm vitest run tools/place-words-shots.test.ts
 *
 * The words are EXAMPLES composed by the real composer over hand-made facts (no release on this machine ships the place
 * facts yet); the shared-name lines are the T1425 proposal's examples.
 */
import "./render-setup.ts";
import { createElement as h } from "react";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { act, cleanup, render } from "@testing-library/react";
import { Text, View } from "react-native";
import { placeChips, waterRowWords, type AccessDraw, type AreasTable, type PlaceFact } from "@app/core";
import { AccessNoticeBlock } from "../packages/ui-native/src/regs/AccessNoticeBlock";
import { Place } from "../packages/ui-native/src/regs/RegsHeader";
import { WaterTitle } from "../packages/ui-native/src/WaterFrame";
import { WaterWhereContext } from "../packages/ui-native/src/waterWhere";
import { SearchSheet } from "../packages/ui-native/src/SearchSheet";
import { Hit } from "../packages/ui-native/src/search/Hit";
import { CVD, DARK, LIGHT, WATER_FRAME, type Palette } from "../packages/ui-native/src/theme";
import { TYPE } from "../packages/ui-native/src/type";
import { snapshot } from "./wide-snapshot";

const ON = process.env.T1191_SHOTS === "1";
const OUT = process.env.T1191_SHOTS_DIR ?? "";
const dir = mkdtempSync(join(tmpdir(), "place-words-shots-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const AREAS: AreasTable = {
  "er:skeena": { kind: "eco_reserve", long: "Skeena River Ecological Reserve", short: "Skeena River Eco Reserve" },
  "np:yoho": { kind: "national_park", long: "Yoho National Park of Canada", short: "Yoho National Park" },
  "pp:strathcona": { kind: "provincial_park", long: "Strathcona Park", short: "Strathcona Park" },
  "wma:creston": { kind: "wma", long: "Creston Valley Wildlife Management Area", short: "Creston Valley WMA" },
};
const fact = (f: Partial<PlaceFact>): PlaceFact => ({ v: 1, shape: "stem", ch: 0, areas: [], why: [], rb: { lo: null, hi: null }, ...f });
const names = (id: string) => ({ "gnis:skeena": "Skeena River" }[id] ?? id);
const tags = (t: readonly [string, boolean][], text: string): AccessDraw =>
  ({ kind: "tags", frame: { tags: t.map(([tag, warn], i) => ({ tier: (["no_access", "reserve", "private"] as const)[i]!, tag, warn, areas: [] })), text } });
const NONE: AccessDraw = tags([], "");

const PAGES: readonly { id: string; name: string; where: string | null; place: string | null; access: AccessDraw; fact: PlaceFact; closed: boolean }[] = [
  { id: "skeena-reserve", name: "Skeena River", where: null, place: "Inside Skeena River Eco Reserve (km 63.5–66.6)", access: NONE, closed: true,
    fact: fact({ areas: [{ a: "er:skeena", in: "whole", binds: "closes" }], why: [{ kind: "area", a: "er:skeena" }] }) },
  { id: "elk-park-tags", name: "Elk River", where: null, place: "Mouth → Elk Lake", closed: false,
    access: tags([["No public access", true], ["Crosses reserve land", false]], "Part of this water crosses land with no public access."),
    fact: fact({ areas: [{ a: "pp:strathcona", in: "whole", binds: null }, { a: "wma:creston", in: "part", binds: "rules" }] }) },
  { id: "moose-lake-shared", name: "Moose Lake", where: "Cariboo · near 100 Mile House", place: null, access: NONE, closed: false,
    fact: fact({ shape: "piece" }) },
  { id: "lake-partly-yoho", name: "Emerald Lake", where: "Kootenay · near Field", place: null, access: NONE, closed: true,
    fact: fact({ shape: "piece", areas: [{ a: "np:yoho", in: "part", binds: "closes" }] }) },
  { id: "side-channel-drains", name: "Kitsumkalum River", where: null, place: "2 side channels", access: NONE, closed: false,
    fact: fact({ shape: "side", ch: 2, why: [{ kind: "drains", w: "gnis:skeena" }] }) },
];

const THEMES: readonly [string, Palette][] = [["light", LIGHT], ["dark", DARK], ["cvd", CVD]];
const WIDTHS = [390, 900, 1280] as const;
const MOOSE = [
  { item: "gnis:1", near: { name: "100 Mile House", km: 20.4 }, regions: ["5"], mus: ["5-2"], line: "Cariboo · near 100 Mile House" },
  { item: "gnis:2", near: { name: "Canal Flats", km: 19.6 }, regions: ["4"], mus: ["4-20"], line: "Kootenay · near Canal Flats" },
  { item: "gnis:3", near: { name: "Fort Nelson", km: 177 }, regions: ["7B"], mus: ["7-54"], line: "Peace · 177 km W of Fort Nelson" },
].map((m) => ({ ...m, name: "Moose Lake", kind: "lake", matchedAs: null, pieces: 1, size: null, areaHa: null }));

/** the search row's options for the owner (A built: `waterRowWords`) */
const OPTIONS: readonly [string, (m: (typeof MOOSE)[number]) => { alias?: string; sub: string }][] = [
  ["Today", (m) => ({ sub: waterRowWords(m, true, null).sub })],
  ["A (built, recommended): the card's line, then the MU", (m) => ({ sub: waterRowWords(m, true, m.line).sub })],
  ["B: region name for 'Region N', distance kept", (m) => ({ sub: `Lake · ${m.line.split(" · ")[0]} · MU ${m.mus[0]} · near ${m.near.name} · ${Math.round(m.near.km)} km` })],
  ["C: today's line, the card's line above it", (m) => ({ alias: m.line, sub: waterRowWords(m, true, null).sub })],
  ["D: the card's line only, no MU", (m) => ({ sub: `Lake · ${m.line}` })],
];

describe.skipIf(!ON)("T1191 / T1425 place words shots", () => {
  it("photographs the header, the search sheet and the row options", () => {
    expect(OUT, "T1191_SHOTS_DIR names the folder for the pictures").not.toBe("");
    mkdirSync(OUT, { recursive: true });
    const jobs: { page: string; size: [number, number]; shot: string }[] = [];
    const page = (name: string, w: number, hgt: number, palette: Palette, el: ReturnType<typeof h>) => {
      for (const [k, v] of [["clientWidth", w], ["clientHeight", hgt]] as const)
        Object.defineProperty(document.documentElement, k, { value: v, configurable: true });
      act(() => { window.dispatchEvent(new Event("resize")); });
      render(el);
      const file = join(dir, `${name}.html`);
      writeFileSync(file, snapshot().replace("<body>", `<body style="background:${palette.page}">`));
      cleanup();
      jobs.push({ page: file, size: [w, hgt], shot: join(OUT, `${name}.png`) });
    };
    const column = (palette: Palette, ...kids: ReturnType<typeof h>[]) =>
      h(View, { style: { flex: 1, backgroundColor: palette.page } },
        h(View, { style: { width: "100%", maxWidth: WATER_FRAME.maxWidth, alignSelf: "center", backgroundColor: palette.card } }, ...kids));
    const label = (palette: Palette, t: string) =>
      h(Text, { style: { ...TYPE.metaBold, color: palette.sub, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 4, backgroundColor: palette.page } }, t);
    for (const [theme, palette] of THEMES) for (const w of WIDTHS) {
      page(`head-${w}-${theme}`, w, 1100, palette, column(palette, ...PAGES.flatMap((p) => [
        label(palette, p.id),
        h(WaterWhereContext.Provider, { value: p.where }, h(WaterTitle, { name: p.name, palette })),
        ...(p.place ? [h(Place, { place: { full: p.place, short: p.place }, palette, coach: null })] : []),
        h(AccessNoticeBlock, { access: p.access, palette, place: placeChips(p.fact, AREAS, p.closed, names) }),
      ])));
      const session = (same: boolean) => ({ results: { waters: MOOSE, places: [], pointers: [] }, typed: true, busy: false, failed: false,
        none: false, focus: null, town: { state: "idle" }, size: "full",
        sameNames: same ? new Map(MOOSE.map((m) => [m.item, m.line])) : null }) as never;
      for (const [k, same] of [["today", false], ["built", true]] as const)
        page(`search-${k}-${w}-${theme}`, w, 520, palette,
             h(SearchSheet, { open: true, top: 0, palette, session: session(same), pick: { selected: null, town: null } as never,
                              onAct: () => {}, onOpenWater: () => {}, onClose: () => {}, statusIndex: null }));
      if (w !== 1280) page(`row-options-${w}-${theme}`, w, 1480, palette, column(palette, ...OPTIONS.flatMap(([t, f]) => [
        label(palette, t),
        ...MOOSE.map((m) => { const o = f(m); return h(Hit, { key: `${t}:${m.item}`, palette, tone: palette.accent, name: m.name, alias: o.alias ?? null,
                                                              sub: o.sub, strongSub: true, label: m.name, onPress: () => {} }); }),
      ])));
    }
    const out = execFileSync(process.execPath, [join(process.cwd(), "tools", "wide-measure.mjs"), JSON.stringify({ jobs })],
                             { encoding: "utf8", timeout: 600_000 });
    expect((JSON.parse(out) as unknown[]).length).toBe(jobs.length);
  }, 900_000);
});
