/**
 * (T2034) NO LOOSE WORDS ON THE WEBSITE. `Text` gives every piece of its words an element of their own, so a page being
 * translated by the browser still shows new words (`ui-native/src/textPieces.web.ts`). It sees its own children and the fragments
 * in them, not what a component returns: a component that returns loose words in a fragment must put them in `Text`. And an
 * element that is not that `Text` (the map package's own, an SVG text, a plain tag) must hold its words as ONE piece.
 * It reads the code, so it finds words WRITTEN there. A component that returns a name it was given (`<>{s}</>`) looks the same as one
 * that returns an element: that one is for the reader to see (the glossary's `Marked` was such a one).
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..");
const DIRS = ["packages/ui-native/src", "packages/map/src", "apps/mobile/src"];
const files = (dir: string): string[] => readdirSync(join(ROOT, dir), { recursive: true, encoding: "utf8" })
  .filter((f) => f.endsWith(".tsx") && !/\.test\.tsx$|\.native\.tsx$|(^|\/)native\//.test(f)).map((f) => join(dir, f));

const isJsx = (n: ts.Node): n is ts.JsxElement | ts.JsxFragment => ts.isJsxElement(n) || ts.isJsxFragment(n);
/** the children that draw something: not the line breaks between tags, not a comment */
const drawn = (n: ts.JsxElement | ts.JsxFragment) => n.children.filter((c) =>
  !(ts.isJsxText(c) && c.containsOnlyTriviaWhiteSpaces) && !(ts.isJsxExpression(c) && !c.expression));
/** words written in the code, alone or as one way of a choice */
const written = (e: ts.Expression): boolean => ts.isParenthesizedExpression(e) ? written(e.expression)
  : ts.isConditionalExpression(e) ? written(e.whenTrue) || written(e.whenFalse)
  : ts.isBinaryExpression(e) ? written(e.right) : ts.isStringLiteralLike(e) || ts.isTemplateExpression(e);
const isWords = (c: ts.JsxChild): boolean => ts.isJsxText(c) || (ts.isJsxExpression(c) && !!c.expression && written(c.expression));

/** Places in `text` with loose words. `ownText`: the file's `Text` is the app's own. */
export function looseWords(name: string, text: string): string[] {
  const src = ts.createSourceFile(name, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const ownText = /import \{[^}]*\bText\b[^}]*\} from "(\.\.?\/)+Text"|import \{[^}]*\bText\b[^}]*\} from "@app\/ui-native/.test(text);
  const found: string[] = [];
  const at = (n: ts.Node) => `${name}:${src.getLineAndCharacterOfPosition(n.getStart()).line + 1}`;
  /** the nearest element around a node, inside the same function */
  const around = (n: ts.Node): ts.JsxElement | null => {
    for (let p = n.parent; p; p = p.parent) {
      if (ts.isJsxElement(p)) return p;
      if (ts.isFunctionLike(p) && !ts.isCallExpression(p.parent)) return null;
    }
    return null;
  };
  const visit = (n: ts.Node): void => {
    if (isJsx(n)) {
      const kids = drawn(n);
      if (ts.isJsxFragment(n)) {
        if (kids.some(isWords) && !around(n)) found.push(at(n));
      } else {
        const tag = n.openingElement.tagName.getText();
        const holdsText = /Text$|^(span|p|a|b|i|div|h\d|li|td|th|label|button|text|tspan)$/.test(tag);
        if (holdsText && !(tag === "Text" && ownText) && kids.length > 1
          && kids.some((c) => isWords(c) || (/Text$/.test(tag) && ts.isJsxExpression(c)))) found.push(at(n));
      }
    }
    ts.forEachChild(n, visit);
  };
  visit(src);
  return found;
}

describe("(T2034) loose words", () => {
  it("finds them: a component's fragment, a plain tag and a Text of react-native's", () => {
    const own = 'import { Text } from "../Text";\n', rn = 'import { Text } from "react-native";\n';
    expect(looseWords("a.tsx", `${own}const A = () => <> <B /></>;`)).toEqual(["a.tsx:2"]);
    expect(looseWords("a.tsx", `${own}const A = () => <><Text> </Text><B /></>;`)).toEqual([]);
    expect(looseWords("a.tsx", `${own}const A = () => <Text>{a}{b && <> <B /></>}</Text>;`)).toEqual([]);
    expect(looseWords("a.tsx", `${own}const A = () => <>{on ? "x" : "y"}<B /></>;`)).toEqual(["a.tsx:2"]);
    expect(looseWords("a.tsx", `${own}const A = () => <span>Hello {name}</span>;`)).toEqual(["a.tsx:2"]);
    expect(looseWords("a.tsx", `${rn}const A = () => <Text>Hello {name}</Text>;`)).toEqual(["a.tsx:2"]);
    expect(looseWords("a.tsx", `${rn}const A = () => <Text>{\`Hello \${name}\`}</Text>;`)).toEqual([]);
    expect(looseWords("a.tsx", `${rn}const A = () => <Text>{a}{b}</Text>;`)).toEqual(["a.tsx:2"]);
  });
  it("the website's code has none", () => {
    const all = DIRS.flatMap(files);
    expect(all.length).toBeGreaterThan(200);
    expect(all.flatMap((f) => looseWords(relative(ROOT, join(ROOT, f)), readFileSync(join(ROOT, f), "utf8")))).toEqual([]);
  });
});
