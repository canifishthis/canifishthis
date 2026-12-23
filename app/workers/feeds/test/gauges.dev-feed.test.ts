// T1790: the local dev feed (scripts/dev-build.sh) is the worker's own run laid out as the files an app asks for, with
// nothing private or in the worker's storage shape beside them (deploy/*/upload.sh seeds that folder's *.json).
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { devFeed } from "../parity/gauges/dev-feed";
import { fixtureFetch, loadRecording } from "../parity/gauges/node";

const FIX = join(__dirname, "fixtures/gauges");
const work = mkdtempSync(join(tmpdir(), "gauges-dev-"));
afterAll(() => rmSync(work, { recursive: true, force: true }));

describe("the local dev feed", () => {
  const rec = loadRecording(FIX);
  const deps = (out: string) => ({ out, roster: join(FIX, "roster.json"), fetch: fixtureFetch(rec).fetch, now: new Date(rec.now), log: () => {}, sleep: async () => {} });
  it("writes the index and a file per station; the shards, the archive and the temperature history stay private", async () => {
    const out = join(work, "feeds");
    cpSync(join(FIX, "seed/feed"), out, { recursive: true });
    expect((await devFeed(deps(out))).answered).toBe(21);
    const index = JSON.parse(readFileSync(join(out, "index.json"), "utf-8"));
    const files = readdirSync(out).sort();
    for (const st of Object.keys(index.stations)) expect(JSON.parse(readFileSync(join(out, `${st}.json`), "utf-8")).station).toBe(st);
    expect(files.filter((f) => !/^\d{2}[A-Z]{2}\d{3}\.json$/.test(f))).toEqual(["clim.json", "index.json", "obs.json"]);
    expect(readdirSync(`${out}.private`)).toEqual(expect.arrayContaining(["runs", "shards", "temp_history.json"]));
    // a second run reads its own shards back, and works the forecasts out again (an edit to the code must show)
    const again = await devFeed(deps(out));
    expect([again.answered, again.forecastReused ?? false]).toEqual([21, false]);
  });
  it("a run no gauge answered fails, and says so", async () => {
    const out = join(work, "offline");
    cpSync(join(FIX, "seed/feed"), out, { recursive: true });
    await expect(devFeed({ ...deps(out), fetch: async () => { throw new Error("offline"); } }))
      .rejects.toThrow(/^no gauge answered \(\d+ asked\): the feed in .* is not new\. Is this machine online\?$/);
  });
  it("without the envelope it stops and says what makes it", async () => {
    const out = join(work, "empty");
    await expect(devFeed(deps(out))).rejects.toThrow(`${join(out, "clim.json")} is missing: no gauge could be ranked. \`python -m pipeline build\` makes it (its clim stage).`);
    expect(existsSync(`${out}.private`)).toBe(false);
  });
});
