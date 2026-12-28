/**
 * (T1780) THE SITE BUILD READS THE RELEASE'S DFO CLOSURES: `buildAll` hands its loader's salmon to every page. MUTATION:
 * `salmon: null` in build.ts -> the year bars keep the book's year. (What each page then says: model.test.ts.)
 */
import { expect, it } from "vitest";
import { buildAll } from "./build";
import { dfoClosing, openFixture, TODAY } from "./fixture";

it("the region pages' year bars count a water closed in the weeks DFO closes it to all fishing", async () => {
  const zeroWeeks = async ({ salmon }: ReturnType<typeof dfoClosing>) => {
    const { loader } = await openFixture();
    const built = await buildAll({ loader: Object.assign(Object.create(Object.getPrototypeOf(loader)), loader, { salmon }), on: TODAY, gauges: null, bare: true });
    return [...built.files.values()].flatMap((f) => [...f.matchAll(/aria-label="Streams \(\d+\): \d+% open at most; fewest open in the week of (Jun 4), 0%\."/g)].map((m) => m[1]));
  };
  expect(await zeroWeeks(dfoClosing(() => false))).toEqual([]);
  expect(new Set(await zeroWeeks(dfoClosing(() => true)))).toEqual(new Set(["Jun 4"]));
}, 300_000);
