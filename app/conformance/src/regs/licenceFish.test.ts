/** T2205: every fish a licence row of the frozen pages names has a picture in the app (a code without one draws none, and nothing says so). */
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import type { LicenceVM } from "@app/core";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

// MUTATION: leave the salmon stamp's fish "SALMON" -> its row has no picture
it("the fish of the licence rows are ones the app has a picture of", () => {
  const has = read("../../../apps/mobile/src/fishImages.generated.ts");
  const fish = ["vedder_1010", "x5p1_1010", "klmb_1010"]
    .flatMap((id) => Object.values(JSON.parse(read(`../../../packages/ui-native/src/regs/fixtures/licence_${id}.json`)) as Record<string, LicenceVM>))
    .flatMap((vm) => vm.blocks).flatMap((b) => b.cls === "needs" ? [...b.items, ...(b.onlyIf?.items ?? [])] : []).flatMap((i) => i.fish ?? []);
  expect(new Set(fish)).toEqual(new Set(["ST", "WSG", "CH", "RB"]));
  expect(fish.filter((f) => !has.includes(`"${f}":`))).toEqual([]);
});
