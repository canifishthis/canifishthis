/**
 * (T1706) THE WEBSITE STARTS ON AN OLDER SAFARI. A regular expression with a lookbehind (`(?<=` or `(?<!`) is a SYNTAX error
 * on Safari before 16.4: the whole script is refused, and a person there saw only the opening picture, with no word. One was
 * in the closed banner's words. No app source holds one.
 */
import { expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const APP = fileURLToPath(new URL("..", import.meta.url));
const ROOTS = ["packages/core/src", "packages/data/src", "packages/ui/src", "packages/ui-native/src", "packages/map/src", "apps/mobile/src"];

it("no app source has a lookbehind in a regular expression", () => {
  const files = ROOTS.flatMap((root) => readdirSync(join(APP, root), { recursive: true, encoding: "utf8" }).map((f) => join(APP, root, f)))
    .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f));
  expect(files.length).toBeGreaterThan(500);
  expect(files.filter((f) => /\(\?<[=!]/.test(readFileSync(f, "utf8"))).map((f) => relative(APP, f))).toEqual([]);
});
