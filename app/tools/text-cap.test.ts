/**
 * (T1418, owner 2026-12-06 "Cap 2x") TEXT GROWS AT MOST 2x ON BOTH PHONES. Android's largest text size is 2.0; an
 * iPhone's Larger Accessibility Sizes reach past 3x. The app's own `Text` (ui-native `Text.tsx`) caps every line at
 * `CAPPED_SCALE` unless a lower cap is given; what does not go through it must carry its own cap:
 *  - every `<TextInput>` (react-native's own: the field's words grow with the reader's setting too),
 *  - every `<Text>` the phone draws outside ui-native (the map package's phone overlays, the app's boot screens).
 * A web-only file is not read (a browser scales its own way). The map package's cap is `TEXT_GROWTH_CAP`, held equal.
 */
import { describe, expect, it } from "vitest";
import { files, read } from "./consistency";
import { CAPPED_SCALE } from "../packages/ui-native/src/type";
import { TEXT_GROWTH_CAP } from "../packages/map/src/textCap";

/** Each opening tag `<Text …>` / `<TextInput …>` in `src` that names no `maxFontSizeMultiplier`, by its first 60 chars. */
export function uncapped(src: string, tags: readonly string[]): string[] {
  const out: string[] = [];
  const open = new RegExp(`<(${tags.join("|")})(?![\\w.])`, "g");
  for (const m of src.matchAll(open)) {
    // the tag runs to the first ">" outside braces (a prop's arrow function or object holds its own)
    let depth = 0, i = m.index! + m[0].length;
    for (; i < src.length; i++) {
      const c = src[i];
      if (c === "{") depth++;
      else if (c === "}") depth--;
      else if (c === ">" && depth === 0 && src[i - 1] !== "=") break;
    }
    const tag = src.slice(m.index!, i + 1);
    if (!/\bmaxFontSizeMultiplier\b/.test(tag)) out.push(tag.replace(/\s+/g, " ").slice(0, 60));
  }
  return out;
}

const phoneOnly = (f: string) => f.endsWith(".tsx") && !/\.web\.tsx$/.test(f) && !f.includes("/web/");

describe("T1418: text grows at most 2x on both phones", () => {
  it("the map package's cap is the app's", () => {
    expect([TEXT_GROWTH_CAP, CAPPED_SCALE]).toEqual([2, 2]);
  });

  it("the app's own Text caps every line at CAPPED_SCALE unless a lower cap is given", () => {
    expect(/maxFontSizeMultiplier=\{p\.maxFontSizeMultiplier \?\? CAPPED_SCALE\}/.test(read("packages/ui-native/src/Text.tsx"))).toBe(true);
  });

  it("every TextInput in ui-native names its cap", () => {
    const bad = files(["packages/ui-native/src"]).filter(phoneOnly)
      .flatMap((f) => uncapped(read(f), ["TextInput"]).map((t) => `${f}: ${t}`));
    expect(bad).toEqual([]);
  });

  it("every Text and TextInput the phone draws outside ui-native names its cap", () => {
    const bad = files(["packages/map/src", "apps/mobile/src"]).filter(phoneOnly)
      .flatMap((f) => uncapped(read(f), ["Text", "TextInput"]).map((t) => `${f}: ${t}`));
    expect(bad).toEqual([]);
  });

  it("MUTATION PIN: an uncapped tag is found, a capped one and a longer name are not", () => {
    expect(uncapped(`<Text style={{ a: 1 }} onPress={() => go(x > 1)}>hi</Text>`, ["Text"])).toHaveLength(1);
    expect(uncapped(`<Text maxFontSizeMultiplier={2} style={{ a: 1 }}>hi</Text>`, ["Text"])).toEqual([]);
    expect(uncapped(`<TextInput value={v} />`, ["Text"])).toEqual([]);
    expect(uncapped(`<TextInput value={v} />`, ["TextInput"])).toHaveLength(1);
  });
});
