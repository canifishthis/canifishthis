// T1691: a DFO page that stops half way, a change whose notice or whose later save failed, and a limit nobody could read
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { runDfo } from "../src/dfo";
import { FetchError, fetchRegion } from "../src/dfo/fetch";
import type { RenderCtx } from "../src/email";
import { compose } from "../src/events";
import worker, { dfoEvents } from "../src/index";
import { MemStore, privStore, REGISTRY_TEXT } from "./dfo.scenario";
import { MemBucket } from "./membucket";

const FIX = join(__dirname, "fixtures/dfo");
const read = (p: string) => readFileSync(join(FIX, p), "utf-8");
const entries = async (slug: string) => read(`entries/region-${slug}.json`);

describe("a page that stops half way (T1691)", () => {
  it("counts as a failed try: the limit covers the page's text, not only its headers", async () => {
    let asked = 0;
    const server = createServer((_q, r) => { asked++; r.writeHead(200, { "Content-Type": "text/html" }); r.write("<html>"); });
    await new Promise<void>((r) => server.listen(0, r));
    const at = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
    try {
      const e = await fetchRegion((_u, i) => fetch(at, i), "4", { timeoutMs: 60, maxAttempts: 2, sleep: async () => {} }).catch((x) => x as Error);
      expect(e).toBeInstanceOf(FetchError);
      expect((e as Error).message).toMatch(/^region 4: AbortError: /);
      expect(asked).toBe(2);
    } finally {
      server.closeAllConnections();
      server.close();
    }
  });
});

const OUTBOX = "private/feeds/notify/state.json";
/** a bucket that fails some reads too */
class Bucket extends MemBucket {
  failGet = new Set<string>();
  override async get(k: string) { if (this.failGet.has(k)) throw new Error(`R2 GET ${k} 500`); return super.get(k); }
}
const seeded = () => {
  const b = new Bucket();
  b.m.set("private/feeds/dfo/wording.json", REGISTRY_TEXT);
  b.m.set("private/feeds/dfo/entries/region-8.json", read("entries/region-8.json"));
  return b;
};
const WAS = "<td>4 per day, only 2 over 50&nbsp;cm.</td>";
const changed = read("pages/region8-eng.html").replace(WAS, "<td>2 per day, only 1 over 50&nbsp;cm.</td>");

const start = () => {
  expect(changed).not.toBe(read("pages/region8-eng.html"));
  const page = { html: read("pages/region8-eng.html") };
  vi.stubGlobal("fetch", async () => new Response(page.html));
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "log").mockImplementation(() => {});
  const b = seeded();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const run = async (q = "") => (await worker.fetch(new Request(`https://w/run/dfo?regions=8${q}`, { method: "POST", headers: { Authorization: "Bearer t" } }), { BUCKET: b, RUN_TOKEN: "t" } as never)).json() as Promise<any>;
  const told = () => { const s = JSON.parse(b.m.get(OUTBOX)!) as { told: Record<string, string>; pending: { key: string }[] };
    return [...Object.keys(s.told), ...s.pending.map((e) => e.key)].filter((k) => k.startsWith("dfo-rows:")); };
  return { page, b, run, told };
};

describe("a DFO change when storage fails (T1691)", () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  it("the changed rows are told by the next run when the outbox could not take them", async () => {
    const { page, b, run, told } = start();
    await run();
    page.html = changed;
    b.failGet.add(OUTBOX);
    expect((await run()).stepErrors.join("\n")).toContain("they are raised again next run");
    b.failGet.clear();
    expect(told()).toEqual([]);
    await run();
    expect(told()).toEqual([expect.stringMatching(/^dfo-rows:8:/)]);
    await run();
    expect(told()).toHaveLength(1);
  });

  it("the phones are told of a published change though a later save failed", async () => {
    for (const k of ["feeds/dfo/unplaced.json", "private/feeds/dfo/state.json"]) {
      const { page, b, run } = start();
      await run();
      page.html = changed;
      b.failPut.add(k);
      expect([k, (await run()).push?.reason]).toEqual([k, "dfo"]);
      b.failPut.clear();
      expect([k, (await run()).push?.reason ?? null]).toEqual([k, null]);
      vi.unstubAllGlobals();
    }
  });
});

describe("a page that goes back to what it was (T1691)", () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
  /** the published feed without its check time */
  const feed = (b: Bucket) => ({ ...(JSON.parse(b.m.get("feeds/dfo/index.json")!) as { regions: Record<string, object>; locs: object; verdicts: object }), at: null });

  it("is published again, also when the outbox failed on the run between", async () => {
    const { page, b, run } = start();
    const first = page.html;
    await run();
    const was = feed(b);
    page.html = changed;
    b.failGet.add(OUTBOX);
    await run();
    expect(feed(b).verdicts).not.toEqual(was.verdicts);
    b.failGet.clear();
    page.html = first;
    await run();
    expect([feed(b).locs, feed(b).verdicts]).toEqual([was.locs, was.verdicts]);
  });

  it("nothing is published while the old comparison cannot be dropped; the next run publishes and wakes the phones", async () => {
    const { page, b, run } = start();
    await run();
    const was = feed(b);
    page.html = changed;
    b.failPut.add("private/feeds/dfo/inputs.json");
    expect((await run()).push?.reason ?? null).toBe(null);
    expect(feed(b)).toEqual(was);
    b.failPut.clear();
    expect((await run()).push?.reason).toBe("dfo");
  });
});

describe("a limit in known words that reads as no number (T1691)", () => {
  it("is told at once, with DFO's words", async () => {
    const html = read("pages/region8-eng.html").replace(WAS, "<td>2 per day, only 1 65cm or less and 1 over 65 cm.</td>"); // as DFO's Region 6 page of 2017
    const got = await runDfo({ fetch: async () => new Response("ok"), feed: new MemStore(), priv: privStore(), entries, now: "2026-10-31T12:00:00Z", regions: ["8"], fetcher: async () => [html, null] });
    const mine = got.notices.filter((n) => n.key.startsWith("dfo-unread:"));
    expect(mine.map((n) => n.text)).toMatchInlineSnapshot(`
      [
        "DFO Region 8: a limit could not be read on 8:mabel-lake:northerly-of-a-line-drawn-from-a-w (Chinook, Aug 16 to Sep 12): '2 per day, only 1 65cm or less and 1 over 65 cm.' — the card shows DFO's words and no number; read the row, then add the wording to data/curated/dfo_salmon/wording.json",
      ]
    `);
    const ev = dfoEvents(mine, "2026-10-31T12:00:00Z");
    expect(ev.map((e) => [e.urgent, e.text])).toEqual(mine.map((n) => [true, n.text]));
    const [m] = compose(ev, false, { env: "staging", statusUrl: null } as RenderCtx);
    expect(m!.subject).toMatchInlineSnapshot(`"ACTION [staging] DFO: 1 limit the app could not read (Region 8)"`);
    expect(m!.text).toMatchInlineSnapshot(`
      "DFO salmon: 1 limit the app could not read — Region 8
      =====================================================

      WHAT TO DO
        1. Read each limit below on DFO's page. The app shows DFO's own words, so
           anglers are not misled. Then ask Claude to teach the feed to read it
           (data/curated/dfo_salmon/wording.json).

      REGION 8
        * 8:mabel-lake:northerly-of-a-line-drawn-from-a-w
          2 per day, only 1 65cm or less and 1 over 65 cm.
          → Chinook, Aug 16 to Sep 12 · the card shows DFO's words and no number

      -- 
      Why you got this: DFO's salmon pages changed in a way the feed will not
      publish on its own (new or reworded places, or a held region). DFO items are
      emailed at once.
      Environment: STAGING
      "
    `);
  });
});
