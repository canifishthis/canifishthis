/**
 * (T1367 part 1, from T1361) EVERY ACCESSIBILITY ROLE THE APP WRITES IS ONE ANDROID ACCEPTS.
 *
 * React Native on Android turns `accessibilityRole` into an enum when the native view is created and THROWS on a value it does
 * not know ("Invalid accessibility role value: listitem"). The throw is on the UI thread, outside any JS handler: the whole app
 * ends (T1361: the add page, builds 47 and 48). Jest and the web build accept any string, so nothing else catches it.
 *
 * The accepted lists are read from the PINNED React Native's own Android source (`ReactAccessibilityDelegate.kt`:
 * `enum class AccessibilityRole` for `accessibilityRole`, `enum class Role` for `role`), never typed here, so an upgrade
 * moves them. (The TypeScript `AccessibilityRole` type ends in `| string`, so it cannot serve.) `accessibilityRole` is the
 * strict one; `role` maps an unknown value to no role, but a value that is not a `Role` says nothing to a screen reader, so it
 * is held to the same list.
 *
 * Scanned: every non-test source file of the app that imports `react-native` or writes `accessibilityRole`. Each literal in an `accessibilityRole` /
 * `role` prop (a plain string, either side of a `?:`, an object property) is checked; a bare identifier
 * (`accessibilityRole={role}`) is resolved through the string-literal union its parameter declares in the same file and each
 * member checked; one that cannot be resolved FAILS (nothing passes unread).
 *
 * The other props Android validates at view creation, pinned: `importantForAccessibility` and `accessibilityLiveRegion` (both
 * compared in React Native's own `BaseViewManager.java`, which this checks still names each value).
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const APP = join(dirname(fileURLToPath(import.meta.url)), "..");
const RN = join(APP, "node_modules/react-native/ReactAndroid/src/main/java/com/facebook/react/uimanager");
const SOURCE_ROOTS = ["packages", "apps"];
const SKIP_DIR = /(^|\/)(node_modules|dist|build|android|ios|\.expo|coverage)(\/|$)/;
const SKIP_FILE = /\.(test|spec)\.tsx?$|\.d\.ts$/;

/** The names of a Kotlin `enum class <name> { A, B, C; companion … }`, lower-cased as the app writes them. */
export function enumMembers(kt: string, name: string): string[] {
  const m = new RegExp(`enum class ${name}\\s*\\{([^;]*?);`).exec(kt);
  if (!m) throw new Error(`enum class ${name} not found in React Native's ReactAccessibilityDelegate.kt: the pinned version moved it; read the new table`);
  return m[1].split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
}

const delegate = readFileSync(join(RN, "ReactAccessibilityDelegate.kt"), "utf8");
export const ANDROID_ACCESSIBILITY_ROLES = enumMembers(delegate, "AccessibilityRole");
export const ANDROID_ROLES = enumMembers(delegate, "Role");

/** Pinned (checked against BaseViewManager.java below): the values the app may give these two props. */
export const IMPORTANT_FOR_ACCESSIBILITY = ["auto", "yes", "no", "no-hide-descendants"];
export const LIVE_REGION = ["none", "polite", "assertive"];

function* walk(dir: string): Generator<string> {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (SKIP_DIR.test(relative(APP, p))) continue;
    if (statSync(p).isDirectory()) yield* walk(p);
    else if (/\.tsx?$/.test(f) && !SKIP_FILE.test(f)) yield p;
  }
}

export type Use = { file: string; line: number; prop: string; value: string };
export type Unresolved = { file: string; line: number; prop: string; expr: string };

// `=` is a JSX prop; `accessibilityRole: ` is an object holding one (a bare `role: ` is some other record's field: a route's, not a prop)
const PROP = /(?:\b(accessibilityRole|importantForAccessibility|accessibilityLiveRegion)(?:=|\s*:\s)|\b(role)=)(\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}|"[^"]*"|'[^']*')/g;
const STRING = /"([^"]*)"|'([^']*)'/g;

/** Every value written into the four props of one source text; a bare identifier is resolved through its declared union. */
export function usesIn(src: string, file = "x.tsx"): { uses: Use[]; unresolved: Unresolved[] } {
  const uses: Use[] = [];
  const unresolved: Unresolved[] = [];
  for (const m of src.matchAll(PROP)) {
    const prop = m[1] ?? m[2];
    const rhs = m[3];
    const line = src.slice(0, m.index).split("\n").length;
    const inner = rhs.startsWith("{") ? rhs.slice(1, -1).trim() : rhs;
    const bare = /^[A-Za-z_$][\w$]*$/.exec(inner);
    if (bare) {
      const decl = new RegExp(`\\b${bare[0]}\\??\\s*:\\s*((?:"[^"]*"\\s*\\|?\\s*|'[^']*'\\s*\\|?\\s*)+)`).exec(src);
      if (decl) for (const s of decl[1].matchAll(STRING)) uses.push({ file, line, prop, value: s[1] ?? s[2] });
      else unresolved.push({ file, line, prop, expr: inner });
      continue;
    }
    const lits = [...inner.matchAll(STRING)];
    // a call or a lookup (`roleFor(x)`) with no literal in it cannot be read here
    if (!lits.length && inner !== "undefined") { unresolved.push({ file, line, prop, expr: inner }); continue; }
    for (const s of lits) uses.push({ file, line, prop, value: s[1] ?? s[2] });
  }
  return { uses, unresolved };
}

export const ALLOWED: Record<string, string[]> = {
  accessibilityRole: ANDROID_ACCESSIBILITY_ROLES,
  role: ANDROID_ROLES,
  importantForAccessibility: IMPORTANT_FOR_ACCESSIBILITY,
  accessibilityLiveRegion: LIVE_REGION,
};

/** What is wrong with one use, or null. */
export function problem(u: Use): string | null {
  return ALLOWED[u.prop].includes(u.value.toLowerCase()) ? null : `${u.file}:${u.line} ${u.prop}="${u.value}" is not one Android accepts`;
}

const sources = SOURCE_ROOTS.flatMap((r) => [...walk(join(APP, r))])
  .map((p) => ({ file: relative(APP, p), src: readFileSync(p, "utf8") }))
  .filter((f) => /from ["']react-native["']/.test(f.src) || /\baccessibilityRole\b/.test(f.src));

describe("accessibility roles Android accepts (T1361, T1367)", () => {
  it("reads its lists from the pinned React Native, and they hold what the app relies on", () => {
    expect(ANDROID_ACCESSIBILITY_ROLES).toEqual(expect.arrayContaining(["button", "header", "list", "tablist", "radiogroup", "progressbar", "adjustable"]));
    expect(ANDROID_ACCESSIBILITY_ROLES).not.toContain("listitem");   // the T1361 crash: only the `role` prop knows listitem
    expect(ANDROID_ROLES).toEqual(expect.arrayContaining(["listitem", "group", "dialog", "slider", "img"]));
    expect(sources.length).toBeGreaterThan(100);
  });

  it("every accessibilityRole / role / importantForAccessibility / accessibilityLiveRegion in the app is accepted", () => {
    const bad: string[] = [];
    const open: string[] = [];
    let n = 0;
    for (const f of sources) {
      const { uses, unresolved } = usesIn(f.src, f.file);
      n += uses.length;
      for (const u of uses) { const p = problem(u); if (p) bad.push(p); }
      for (const u of unresolved) open.push(`${u.file}:${u.line} ${u.prop}={${u.expr}} cannot be read: write a literal or declare its string union beside it`);
    }
    expect(n).toBeGreaterThan(50);
    expect(bad).toEqual([]);
    expect(open).toEqual([]);
  });

  it("a role Android rejects is caught, in each way it can be written", () => {
    const bad = (src: string) => usesIn(src).uses.filter((u) => problem(u)).map((u) => u.value);
    expect(bad(`<View accessibilityRole="listitem" />`)).toEqual(["listitem"]);
    expect(bad(`<View accessibilityRole={on ? "listitem" : undefined} />`)).toEqual(["listitem"]);
    expect(bad(`const p = { accessibilityRole: "row" };`)).toEqual(["row"]);
    expect(bad(`<View accessibilityRole={'cell'} />`)).toEqual(["cell"]);
    expect(bad(`function C({ r }: { r?: "radio" | "listitem" }) { return <View accessibilityRole={r} />; }`)).toEqual(["listitem"]);
    expect(bad(`<View role="listitem" accessibilityRole="button" importantForAccessibility="no-hide-descendants" />`)).toEqual([]);
    expect(bad(`<View importantForAccessibility="hidden" accessibilityLiveRegion="loud" />`)).toEqual(["hidden", "loud"]);
    expect(usesIn(`<View accessibilityRole={roleFor(x)} />`).unresolved).toHaveLength(1);
  });

  it("the pinned value lists still match what React Native's own view manager compares", () => {
    const base = readFileSync(join(RN, "BaseViewManager.java"), "utf8");
    for (const v of [...IMPORTANT_FOR_ACCESSIBILITY, ...LIVE_REGION].filter((x) => x !== "auto" && x !== "none" && x !== "yes" && x !== "no")) expect(base).toContain(`"${v}"`);
    expect(base).toContain("no-hide-descendants");
  });
});
