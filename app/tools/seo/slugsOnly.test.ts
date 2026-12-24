// (T1714, website-4) `--slugs-only`: a release's new waters get their addresses in the committed map, with no page built.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, expect, it, vi } from "vitest";
import { main } from "./build";
import { regsFixtureDir } from "@app/data/release/node";
import type { SlugMap } from "./slug";

const dir = mkdtempSync(join(tmpdir(), "slugs-only-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

it("saves every new water's address, keeps the ones the map holds, and says when there is nothing to save", async () => {
  const file = join(dir, "slug-map.json"), said = vi.spyOn(console, "log").mockImplementation(() => undefined);
  const run = () => main(["--release-dir", regsFixtureDir(), "--slugs-only", "--slug-map", file]);
  const read = () => JSON.parse(readFileSync(file, "utf8")) as SlugMap;
  await run();
  const first = read(), ids = Object.keys(first.waters);
  expect(ids.length).toBeGreaterThan(20);
  expect(said.mock.lastCall![0]).toMatch(new RegExp(`^seo: ${ids.length} new address\\(es\\) of r-\\w+ saved: commit ${file}$`));
  // one address held from before, two not known yet
  const [held, a, b] = ids as [string, string, string];
  const { [a]: _a, [b]: _b, ...rest } = first.waters;
  writeFileSync(file, JSON.stringify({ version: 1, waters: { ...rest, [held]: { slug: "an-old-name", region: 2 } } }));
  await run();
  expect(read().waters).toEqual({ ...first.waters, [held]: { slug: "an-old-name", region: 2 } });
  expect(said.mock.lastCall![0]).toMatch(/^seo: 2 new address\(es\)/);
  await run();
  expect(said.mock.lastCall![0]).toMatch(/every one is in the committed map already$/);
}, 60_000);
