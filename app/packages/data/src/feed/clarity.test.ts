/** (T2178) The clarity of the gauge feed: nothing at all while the index names none, kept for a reader with no signal, dropped when it is taken back. */
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { setFailureSink } from "@app/core";
import { sha256Hex } from "../sha256";
import { httpClarity } from "./clarity";
import type { RiverStore } from "./rivers";

const BASE = "https://feed.example/live", H = "0123456789abcdef", AT = "2027-01-10T13:30:00.000Z", enc = new TextEncoder();
const doc = (over: object = {}) => ({ format: "river-clarity/1", section_handles: H, made_at: AT, from: "2027-01-10", sid: [7], steps: ["1", "3"], sure: "1", ...over });

function origin() {
  const files = new Map<string, string>(), asked: string[] = [], line = { down: false };
  const file = async (url: string, d: unknown) => {
    const text = JSON.stringify(d);
    files.set(`${BASE}/${url}`, text);
    return { url, bytes: enc.encode(text).length, sha256: await sha256Hex(enc.encode(text)) };
  };
  const fetchImpl = (async (url: string) => {
    if (line.down) throw new TypeError("Network request failed");
    asked.push(String(url).slice(BASE.length + 1));
    const t = files.get(String(url));
    return t === undefined ? new Response("", { status: 404 }) : new Response(t);
  }) as unknown as typeof fetch;
  return { file, fetchImpl, asked, line };
}
const memory = (text: string | null = null): RiverStore & { text: string | null } => { const s = { text, read: async () => s.text, write: async (t: string) => { s.text = t; } }; return s; };
const names = (file: unknown, handles = H) => ({ clarity: [{ format: "river-clarity/1", section_handles: handles, file }] });
const sleep = async () => {};

const said: unknown[] = [];
beforeEach(() => { said.length = 0; setFailureSink((e) => { said.push(e); }); vi.useFakeTimers({ toFake: ["Date"], now: Date.parse(AT) + 3_600_000 }); });
afterEach(() => { setFailureSink(null); vi.useRealTimers(); });

it("asks for nothing while the index names none for these sections", async () => {
  const o = origin(), c = httpClarity(BASE, memory(), o.fetchImpl);
  expect([c.offered(H), await c.latest(H)]).toEqual([false, null]);   // no index yet
  for (const index of [{}, names(await o.file("a.json", doc()), "other")]) {
    c.note(index);
    expect([c.offered(H), await c.latest(H)]).toEqual([false, null]);
  }
  expect([o.asked, said]).toEqual([[], []]);
});

it("reads the file once, keeps it, and answers from the device with no signal until it is too old", async () => {
  const o = origin(), s = memory(), c = httpClarity(`${BASE}/`, s, o.fetchImpl, { sleep });
  c.note(names(await o.file("clarity/a.json", doc())));
  expect(c.offered(H)).toBe(true);
  const [a, b] = await Promise.all([c.latest(H), c.latest(H)]);
  expect([a!.days, b === a, await c.latest(H) === a, o.asked]).toEqual([["2027-01-10", "2027-01-11"], true, true, ["clarity/a.json"]]);

  const away = httpClarity(BASE, s, o.fetchImpl);   // the next start, the index not read
  expect((await away.latest(H))?.madeAt).toBe(AT);
  expect(await httpClarity(BASE, s, o.fetchImpl).latest("ffffffffffffffff")).toBeNull();   // another data release: not its sections
  vi.setSystemTime(Date.parse(AT) + 31 * 3_600_000);
  expect(await away.latest(H)).toBeNull();
  expect([o.asked.length, said]).toEqual([1, []]);
});

it("takes the next day's file, and keeps the one it has while the line is down", async () => {
  const o = origin(), c = httpClarity(BASE, memory(), o.fetchImpl, { sleep });
  c.note(names(await o.file("a.json", doc())));
  await c.latest(H);
  c.note(names(await o.file("b.json", doc({ made_at: "2027-01-10T14:00:00.000Z" }))));
  o.line.down = true;
  expect((await c.latest(H))?.madeAt).toBe(AT);
  o.line.down = false;
  expect((await c.latest(H))?.madeAt).toBe("2027-01-10T14:00:00.000Z");
  expect(said).toEqual([]);
});

it("drops the kept file when the feed takes it back, also at a start that never read it", async () => {
  const o = origin(), s = memory(), c = httpClarity(BASE, s, o.fetchImpl, { sleep });
  c.note(names(await o.file("a.json", doc())));
  await c.latest(H);
  expect(s.text).toContain(AT);
  const next = httpClarity(BASE, s, o.fetchImpl);
  next.note({});
  expect([await next.latest(H), s.text]).toEqual([null, ""]);
  const coming = (c.note(names(await o.file("b.json", doc({ steps: ["2"] })))), c.latest(H));
  c.note({});
  expect(await coming).toBeNull();
});

it("a file that can't be used is reported once, never kept and not asked for again; a broken store and a broken index are reported too", async () => {
  const o = origin(), s = memory(), c = httpClarity(BASE, s, o.fetchImpl, { sleep });
  c.note(names(await o.file("a.json", doc({ steps: ["9"] }))));
  expect([await c.latest(H), await c.latest(H), o.asked, said.length, s.text]).toEqual([null, null, ["a.json"], 1, null]);
  c.note({ clarity: {} });
  expect([c.offered(H), await c.latest(H), said.length]).toEqual([false, null, 2]);
  expect([await httpClarity(BASE, memory("{"), o.fetchImpl).latest(H), said.length]).toEqual([null, 3]);
});
