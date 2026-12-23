/**
 * (T1695) WHAT A PRODUCTION SITE'S /changes COMPARES WITH: the release the public site is on, never the newest kept snapshot
 * (production's page was compared with a staging release and listed 2 waters where 48 had changed).
 */
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { publicPrevious } from "./build";

const SITE = "https://canifishthis.ca/site-release.json", DATA = "https://data.canifishthis.ca/release/manifest.previous.json";
let dir = "";
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), "snaps-")); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });
const keep = (id: string) => { writeFileSync(join(dir, `${id}.json`), "{}"); return join(dir, `${id}.json`); };
const pub = (site: unknown, before: unknown) => async (url: string) =>
  url === SITE ? { release: site } : url === DATA ? { data_release: before } : Promise.reject(new Error(url));

describe("publicPrevious", () => {
  it("is the public site's release; the site built again on that release compares with the one before it", async () => {
    const [live, before] = [keep("r-11"), keep("r-22")];
    keep("r-33");                                     // a staging release, kept last
    expect(await publicPrevious(dir, "r-44", pub("r-11", "r-22"))).toBe(live);
    expect(await publicPrevious(dir, "r-11", pub("r-11", "r-22"))).toBe(before);
  });

  it("stops when that release's snapshot is not kept, naming the command; when a pointer names none; when none is left", async () => {
    keep("r-33");
    await expect(publicPrevious(dir, "r-44", pub("r-11", "r-22"))).rejects.toThrow(
      `seo: --production: the public site is on r-11, and ${join(dir, "r-11.json")} is not kept, so /changes cannot say what changed. ` +
      "Make it: node app/tools/build-seo.mjs --release-dir data/release/r-11 --snapshot-only");
    await expect(publicPrevious(dir, "r-44", pub(null, "r-22"))).rejects.toThrow(`seo: --production: ${SITE} names no release`);
    await expect(publicPrevious(dir, "r-11", pub("r-11", "r-11"))).rejects.toThrow("seo: --production: every public pointer names this release (r-11): give the one before it with --previous");
    await expect(publicPrevious(dir, "r-44", async () => { throw new Error("offline"); })).rejects.toThrow("offline");
  });
});
