/**
 * (T2006, r84-said-1) WHAT AN IPHONE'S SCREEN READER CAN REACH. VoiceOver stops only at a part marked `accessible`; a role, a value and
 * steps alone are never read. Presses and text carry the mark by themselves, a `View` drawn as a slider does not. No test page shows it: the
 * mark does nothing in a browser, so the source is read.
 *
 * MUTATION: `accessible` taken off the chart's date handle, the Runs slider or the chart's picture -> its line is listed here.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = join(__dirname, "../packages/ui-native/src");
const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? files(join(dir, e.name)) : /\.tsx$/.test(e.name) && !/\.test\.tsx$/.test(e.name) ? [join(dir, e.name)] : []);

/** each `<View`'s own props: what stands before its first child or the next element */
const views = (text: string): string[] => text.split(/<(?:Animated\.)?View\b/).slice(1).map((s) => s.split(/>\s*(?:\n|<|\{)/)[0]!);
const role = (props: string): string | null => /(?:accessibilityRole|role)="(slider|adjustable)"/.exec(props)?.[1] ?? null;
const marked = (props: string): boolean => /(?:^|\s)accessible(?=\s|$)/.test(props);

describe("(T2006) VoiceOver reaches what a finger drags", () => {
  const sliders = files(SRC).flatMap((f) => views(readFileSync(f, "utf8")).filter(role).map((v) => ({ file: f.slice(SRC.length + 1), marked: marked(v) })));

  it("every slider drawn as a View is marked", () => {
    expect(sliders.filter((s) => !s.marked)).toEqual([]);
    expect([...new Set(sliders.map((s) => s.file))]).toEqual(expect.arrayContaining(["Hydrograph.tsx", "RunsControls.tsx"]));
  });

  it("the river chart is one picture with a name", () => {
    const pictures = views(readFileSync(join(SRC, "Hydrograph.tsx"), "utf8")).filter((v) => /accessibilityRole="image"/.test(v));
    expect(pictures.map(marked)).toEqual([true]);
  });
});
