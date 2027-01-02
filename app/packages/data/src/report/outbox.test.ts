/**
 * (T237) The report outbox over a mocked endpoint: sent at once; offline (the device's word, a thrown fetch), a 5xx and a
 * 429 queue it; a 4xx refuses it for good; flush sends the queue oldest first and stops at the first that cannot go; the
 * queue survives a restart; and the update service flushes it on a check and when the network comes back.
 */
import { describe, expect, it, vi } from "vitest";
import { setFailureSink, type ReportPayload } from "@app/core";
import { createUpdateService } from "../update/service";
import { FEED_READ_MS } from "../net/timeout";
import { createReportOutbox, reportId } from "./outbox";

const URL_ = "https://feeds.example/report";
const p = (id: string): ReportPayload =>
  ({ format: "report/2", id, created: "2026-10-28T20:00:00.000Z", reason: "rule", text: `t${id}`, email: null, contact: false, context: {} });

function endpoint() {
  const got: { id: string }[] = [];
  let mode: "ok" | "offline" | number = "ok";
  const fetchImpl = (async (_u: RequestInfo | URL, i?: RequestInit) => {
    if (mode === "offline") throw new TypeError("Network request failed");
    if (typeof mode === "number") return Response.json({ error: `nope ${mode}` }, { status: mode });
    got.push(JSON.parse(String(i!.body)));
    return Response.json({ ok: true }, { status: 201 });
  }) as typeof fetch;
  return { got, fetch: fetchImpl, set: (m: typeof mode) => { mode = m; } };
}
const mem = () => { const s = { text: null as string | null, read: () => s.text, write: (t: string) => { s.text = t; } }; return s; };

describe("the report outbox (T237)", () => {
  it("(T2171) sends clarity answers too, and names them in what it logs", async () => {
    const e = endpoint(), failed = vi.spyOn(console, "error").mockImplementation(() => {});
    const box = createReportOutbox<{ id: string; clarity: number; test?: true }>({ what: "clarity answer", url: "https://feeds.example/clarity", fetch: e.fetch, store: mem() });
    expect(await box.send({ id: "a", clarity: 2 })).toEqual({ kind: "sent" });
    expect(e.got).toEqual([{ id: "a", clarity: 2 }]);
    e.set(400);
    expect(await box.send({ id: "b", clarity: 3 })).toEqual({ kind: "refused", error: "nope 400" });
    failed.mockRestore();
  });

  describe("(T2171) big ones: an answer with a photo", () => {
    type A = { id: string; photo?: string; test?: true };
    const big = { is: (a: A) => a.photo !== undefined, slim: ({ photo: _, ...a }: A): A => a };
    it("go after the rest, and one that can't go holds up no other", async () => {
      const got: string[] = [], store = mem(); let photos = 429;
      const box = createReportOutbox<A>({ url: URL_, store, big, fetch: (async (_u: unknown, i?: RequestInit) => {
        const a = JSON.parse(String(i!.body)) as A;
        if (a.photo && photos !== 201) return new Response("later", { status: photos });
        got.push(a.id);
        return Response.json({}, { status: 201 });
      }) as typeof fetch });
      expect((await box.send({ id: "p", photo: "x" })).kind).toBe("queued");
      expect(await box.send({ id: "a" })).toEqual({ kind: "sent" });
      expect([got, box.pending()]).toEqual([["a"], 1]);
      await box.flush();   // the photo's own try ends
      photos = 201;
      expect(await box.flush()).toBe(1);
      expect(got).toEqual(["a", "p"]);
    });
    it("do not keep a small one waiting for its answer while they are on their way", async () => {
      let go = () => {}, posted = false;
      const box = createReportOutbox<A>({ url: URL_, store: mem(), big, fetch: (async (_u: unknown, i?: RequestInit) => {
        if ((JSON.parse(String(i!.body)) as A).photo) await new Promise<void>((ok) => { go = ok; posted = true; });
        return Response.json({}, { status: 201 });
      }) as typeof fetch, online: () => on });
      let on = false;
      await box.send({ id: "p", photo: "x" });
      on = true;
      expect(await box.send({ id: "a" })).toEqual({ kind: "sent" });
      expect(box.pending()).toBe(1);
      await vi.waitFor(() => expect(posted).toBe(true));
      go();
      await vi.waitFor(() => expect(box.pending()).toBe(0));
    });
    it("put off while a small one waits do not keep it from going", async () => {
      let fail = () => {}, posted = false;
      const got: string[] = [];
      const box = createReportOutbox<A>({ url: URL_, store: mem(), big, fetch: (async (_u: unknown, i?: RequestInit) => {
        const a = JSON.parse(String(i!.body)) as A;
        if (a.photo) { await new Promise<void>((ok) => { fail = ok; posted = true; }); return new Response("later", { status: 429 }); }
        got.push(a.id);
        return Response.json({}, { status: 201 });
      }) as typeof fetch });
      const photo = box.send({ id: "p", photo: "x" });
      await vi.waitFor(() => expect(posted).toBe(true));
      expect(await box.send({ id: "a" })).toEqual({ kind: "sent" });
      fail();
      expect([(await photo).kind, got, box.pending()]).toEqual(["queued", ["a"], 1]);
    });
    it("have two minutes to arrive, where the rest have half a minute", async () => {
      vi.useFakeTimers();
      try {
        const box = createReportOutbox<A>({ url: URL_, store: mem(), big, fetch: () => new Promise<Response>(() => {}) });
        let done = false;
        void box.send({ id: "p", photo: "x" }).then(() => { done = true; });
        await vi.advanceTimersByTimeAsync(119_000);
        expect(done).toBe(false);
        await vi.advanceTimersByTimeAsync(2_000);
        expect(done).toBe(true);
      } finally { vi.useRealTimers(); }
    });
    it("wait ten at most: past that the oldest goes without its photo, said; a refused one is kept without it", async () => {
      const said: string[] = [], off = setFailureSink((f) => { said.push(String((f as { message?: string }).message ?? f)); });
      const e = endpoint(), store = mem(); e.set("offline");
      const box = createReportOutbox<A>({ url: URL_, store, big, fetch: e.fetch });
      for (let i = 0; i < 12; i++) await box.send({ id: `p${i}`, photo: "x" });
      expect((JSON.parse(store.text!) as A[]).map((a) => a.photo !== undefined)).toEqual([false, false, ...Array<boolean>(10).fill(true)]);
      e.set(400);
      await box.flush();
      expect([box.pending(), box.refused().length, box.refused().some((x) => x.report.photo)]).toEqual([0, 12, false]);
      expect(said.slice(0, 2)).toEqual(["p0", "p1"].map((id) => expect.stringContaining(`held too many photos: ${id} go without`)));
      off();
    });
  });

  it("(T2210) says whether one still waits, and whether the device holds it, from the press until it has left", async () => {
    const e = endpoint(), store = mem(); let full = false;
    const box = createReportOutbox({ url: URL_, fetch: e.fetch, store: { read: store.read, write: (t) => { if (full) throw new Error("full"); store.write(t); } } });
    e.set("offline");
    const going = box.send(p("a"));
    expect([box.held("a"), box.held("b")]).toEqual([{ kept: true }, null]);
    await going;
    full = true;
    await box.send(p("b"));
    expect(box.held("b")).toEqual({ kept: false });
    full = false; e.set("ok");
    const seen: unknown[] = [];
    box.subscribe(() => seen.push(box.held("a")));
    await box.flush();
    expect([seen[0], box.held("a"), box.held("b")]).toEqual([null, null, null]);
  });
  it("sends at once when it can", async () => {
    const e = endpoint();
    const box = createReportOutbox({ url: URL_, fetch: e.fetch, store: mem() });
    expect(await box.send(p("a"))).toEqual({ kind: "sent" });
    expect(e.got.map((x) => x.id)).toEqual(["a"]);
    expect(box.pending()).toBe(0);
  });

  it("queues offline (no request when the device says so), on a thrown fetch, a 5xx and a 429; sends them in order later", async () => {
    const e = endpoint();
    let online = false;
    const store = mem();
    const box = createReportOutbox({ url: URL_, fetch: e.fetch, store, online: () => online });
    expect(await box.send(p("a"))).toEqual({ kind: "queued", offline: true, kept: true });
    expect(e.got).toEqual([]);
    online = true;
    e.set("offline");
    expect((await box.send(p("b"))).kind).toBe("queued");
    e.set(503);
    expect((await box.send(p("c"))).kind).toBe("queued");
    e.set(429);
    expect((await box.send(p("d"))).kind).toBe("queued");
    expect(box.pending()).toBe(4);
    // a restart keeps them
    const again = createReportOutbox({ url: URL_, fetch: e.fetch, store, online: () => online });
    expect(again.pending()).toBe(4);
    e.set("ok");
    expect(await again.flush()).toBe(4);
    expect(e.got.map((x) => x.id)).toEqual(["a", "b", "c", "d"]);
    expect(again.pending()).toBe(0);
    expect(JSON.parse(store.text!)).toEqual([]);
  });

  it("(T1926) a device that will not store the report says so, and stores it at the first flush that can", async () => {
    const store = mem(); let full = true;
    const e = endpoint(); e.set("offline");
    const box = createReportOutbox({ url: URL_, fetch: e.fetch,
      store: { read: store.read, write: (t) => { if (full) throw new Error("QuotaExceededError"); store.write(t); } } });
    expect(await box.send(p("a"))).toEqual({ kind: "queued", offline: true, kept: false });
    expect([store.text, box.unsaved()]).toEqual([null, true]);
    full = false;
    await box.flush();
    expect((JSON.parse(store.text!) as { id: string }[]).map((x) => x.id)).toEqual(["a"]);
    expect(box.unsaved()).toBe(false);
    e.set("ok");
    await box.flush();
    expect([e.got.map((x) => x.id), store.text]).toEqual([["a"], "[]"]);
  });

  it("(T1961) on a line that never answers the report is on the device from the press, and the wait ends; it goes later, once", async () => {
    vi.useFakeTimers();
    try {
      const store = mem(), never = (() => new Promise(() => {})) as unknown as typeof fetch;
      const said: unknown[] = [];
      const kept = () => (JSON.parse(store.text ?? "[]") as { id: string }[]).map((x) => x.id);
      const box = createReportOutbox({ url: URL_, fetch: never, store, online: () => true });
      void box.send(p("a")).then((r) => said.push(r));
      expect(kept()).toEqual(["a"]);                       // the app closed here loses nothing
      await vi.advanceTimersByTimeAsync(FEED_READ_MS - 1);
      expect(said).toEqual([]);
      await vi.advanceTimersByTimeAsync(1);
      expect([said, kept()]).toEqual([[{ kind: "queued", offline: true, kept: true }], ["a"]]);
      const e = endpoint(), again = createReportOutbox({ url: URL_, fetch: e.fetch, store, online: () => true });
      expect([await again.flush(), e.got.map((x) => x.id), kept()]).toEqual([1, ["a"], []]);
    } finally { vi.useRealTimers(); }
  });

  it("a 4xx refuses the report for good, saying why; it is never queued", async () => {
    const e = endpoint();
    e.set(400);
    const box = createReportOutbox({ url: URL_, fetch: e.fetch, store: mem() });
    expect(await box.send(p("a"))).toEqual({ kind: "refused", error: "nope 400" });
    expect(box.pending()).toBe(0);
  });

  it("(T558 item 4) only a 400 or 413 with our worker's JSON error is final; a 404, a 403 or an HTML body stays queued", async () => {
    const e = endpoint();
    for (const code of [401, 403, 404]) {
      e.set(code);
      const box = createReportOutbox({ url: URL_, fetch: e.fetch, store: mem() });
      expect(await box.send(p("a"))).toEqual({ kind: "queued", offline: false, kept: true });
      expect(box.pending()).toBe(1);
    }
    const html = (async () => new Response("<html>Bad Request</html>", { status: 400 })) as unknown as typeof fetch;
    const box = createReportOutbox({ url: URL_, fetch: html, store: mem() });
    expect((await box.send(p("b"))).kind).toBe("queued");
    expect(box.pending()).toBe(1);
  });

  it("(T558 item 4) a refusal found while flushing is reported, and send() answers it instead of 'sent'", async () => {
    const e = endpoint();
    e.set("offline");
    const box = createReportOutbox({ url: URL_, fetch: e.fetch, store: mem() });
    await box.send(p("a"));
    e.set(413);
    expect(await box.send(p("b"))).toEqual({ kind: "refused", error: "nope 413" });
    expect(box.pending()).toBe(0);
  });

  it("(T558 item 4) a queued report refused while flushing in the background is kept for the reader, never dropped", async () => {
    const e = endpoint();
    e.set("offline");
    const refusedStore = mem();
    const box = createReportOutbox({ url: URL_, fetch: e.fetch, store: mem(), refusedStore });
    expect(await box.send(p("a"))).toEqual({ kind: "queued", offline: true, kept: true });
    let told = 0;
    box.subscribe(() => { told++; });
    e.set(400);
    expect(await box.flush()).toBe(0);
    expect(box.pending()).toBe(0);
    expect(told).toBe(2);                     // the refused list, then the queue
    expect(box.refused()).toEqual([{ report: p("a"), error: "nope 400" }]);
    // a restart keeps it
    const again = createReportOutbox({ url: URL_, fetch: e.fetch, store: mem(), refusedStore });
    expect(again.refused()).toEqual([{ report: p("a"), error: "nope 400" }]);
    again.dismiss("a");
    expect(again.refused()).toEqual([]);
    expect(JSON.parse(refusedStore.text!)).toEqual([]);
  });

  it("(T558 item 4) a refusal a send() answers is not also kept; one behind it in the queue is", async () => {
    const e = endpoint();
    e.set("offline");
    const box = createReportOutbox({ url: URL_, fetch: e.fetch, store: mem() });
    await box.send(p("a"));
    e.set(413);
    expect(await box.send(p("b"))).toEqual({ kind: "refused", error: "nope 413" });
    expect(box.refused()).toEqual([{ report: p("a"), error: "nope 413" }]);
  });

  it("(T558 item 4) a send() behind a report that cannot go yet answers queued, not sent", async () => {
    const e = endpoint();
    e.set("offline");
    const box = createReportOutbox({ url: URL_, fetch: e.fetch, store: mem(), online: () => true });
    await box.send(p("a"));
    e.set(503);
    expect(await box.send(p("b"))).toEqual({ kind: "queued", offline: false, kept: true });
    expect(box.pending()).toBe(2);
    expect(box.refused()).toEqual([]);
  });

  it("the queue holds at most 50, on a send behind the queue and after a restart", async () => {
    const e = endpoint();
    e.set("offline");
    const store = mem();
    const box = createReportOutbox({ url: URL_, fetch: e.fetch, store });
    for (let i = 0; i < 55; i++) await box.send(p(String(i)));
    const ids = (text: string) => (JSON.parse(text) as { id: string }[]).map((q) => q.id);
    expect(ids(store.text!)).toEqual(Array.from({ length: 50 }, (_, i) => String(i + 5)));
    store.text = JSON.stringify([...JSON.parse(store.text!), p("x"), p("y")]);
    const again = createReportOutbox({ url: URL_, fetch: e.fetch, store });
    expect(again.pending()).toBe(50);
    again.dismiss("none");                    // no write: the store still holds what was read
    await again.send(p("z"));                 // offline: queued behind, the oldest dropped
    expect(ids(store.text!)).toEqual([...Array.from({ length: 47 }, (_, i) => String(i + 8)), "x", "y", "z"]);
  });

  it("(T558 item 4) a send() while a background flush is in flight, with the queue full, drops neither the report in flight nor itself", async () => {
    let release: (() => void) | null = null;
    const got: string[] = [];
    let mode: "hold" | "offline" | "ok" = "offline";
    const fetchImpl = (async (_u: RequestInfo | URL, i?: RequestInit) => {
      const id = (JSON.parse(String(i!.body)) as { id: string }).id;
      if (mode === "offline") throw new TypeError("Network request failed");
      if (mode === "hold") { mode = "ok"; await new Promise<void>((r) => { release = r; }); }
      got.push(id);
      return Response.json({ ok: true }, { status: 201 });
    }) as typeof fetch;
    const box = createReportOutbox({ url: URL_, fetch: fetchImpl, store: mem() });
    for (let i = 0; i < 50; i++) await box.send(p(String(i)));
    mode = "hold";
    const bg = box.flush();                   // the update service's flush: "0" is in flight
    await Promise.resolve();
    const fg = box.send(p("new"));            // the reader sends while it waits
    await Promise.resolve();
    release!();
    expect(await fg).toEqual({ kind: "sent" });
    await bg;
    expect(got).toEqual([...Array.from({ length: 50 }, (_, i) => String(i)).filter((id) => id !== "1"), "new"]);
    expect(box.pending()).toBe(0);
  });

  it("(T558 item 4) the refused list keeps the newest 20", async () => {
    const e = endpoint();
    e.set("offline");
    const refusedStore = mem();
    const box = createReportOutbox({ url: URL_, fetch: e.fetch, store: mem(), refusedStore });
    for (let i = 0; i < 22; i++) await box.send(p(String(i)));
    e.set(400);
    await box.flush();
    expect(box.refused().map((x) => x.report.id)).toEqual(Array.from({ length: 20 }, (_, i) => String(i + 2)));
  });

  it("(T558 item 4) a store whose read fails is never written over with an empty list", async () => {
    const e = endpoint();
    e.set("offline");
    const broken = (text: string) => ({ text, read: (): string | null => { throw new Error("disk"); }, write: (t: string) => { broken.last = t; } });
    broken.last = null as string | null;
    const box = createReportOutbox({ url: URL_, fetch: e.fetch, store: broken("q"), refusedStore: broken("r") });
    await box.send(p("a"));
    e.set(400);
    await box.flush();
    expect(box.refused()).toEqual([{ report: p("a"), error: "nope 400" }]);
    expect(broken.last).toBe(null);
  });

  it("a new report waits behind the queue, and goes with it", async () => {
    const e = endpoint();
    e.set("offline");
    const box = createReportOutbox({ url: URL_, fetch: e.fetch, store: mem() });
    await box.send(p("a"));
    e.set("ok");
    expect(await box.send(p("b"))).toEqual({ kind: "sent" });
    expect(e.got.map((x) => x.id)).toEqual(["a", "b"]);
  });

  describe("(T1695) two tabs over one store", () => {
    const two = () => {
      const e = endpoint(), store = mem(), refusedStore = mem();
      const tab = () => createReportOutbox({ url: URL_, fetch: e.fetch, store, refusedStore });
      return { e, store, refusedStore, tab, a: tab(), b: tab(), ids: () => (JSON.parse(store.text!) as { id: string }[]).map((x) => x.id) };
    };
    it("each keeps the other's queued report; one the other sent does not come back", async () => {
      const t = two();
      t.e.set("offline");
      await t.a.send(p("a"));
      await t.b.send(p("b"));
      expect(t.ids()).toEqual(["a", "b"]);
      t.e.set("ok");
      expect(await t.b.flush()).toBe(2);
      expect([t.ids(), t.a.pending()]).toEqual([[], 1]);
      t.e.set("offline");
      await t.a.send(p("c"));
      expect(t.ids()).toEqual(["c"]);
      t.e.set("ok");
      expect(await t.tab().flush()).toBe(1);
      expect(t.e.got.map((x) => x.id)).toEqual(["a", "b", "c"]);
    });
    it("the refused list is shared the same way: one dismissed in a tab stays dismissed", async () => {
      const t = two();
      t.e.set("offline");
      await t.a.send(p("a"));
      t.e.set(400);
      await t.a.flush();
      const b = t.tab();                       // opened now: it holds the refusal of a
      t.e.set("offline");
      await b.send(p("b"));
      t.a.dismiss("a");
      t.e.set(400);
      await b.flush();
      expect(JSON.parse(t.refusedStore.text!)).toEqual([{ report: p("b"), error: "nope 400" }]);
      expect(b.refused()).toEqual([{ report: p("b"), error: "nope 400" }]);
    });
    it("a report the other tab POSTed and had refused is answered as refused, not as sent", async () => {
      const t = two();
      t.e.set("offline");
      await t.a.send(p("a"));
      t.e.set(400);
      let letGo = () => {};
      const held = new Promise<void>((r) => { letGo = r; });
      const slow = createReportOutbox({ url: URL_, store: t.store, refusedStore: t.refusedStore,
        fetch: async (u, i) => { const r = await t.e.fetch(u, i); await held; return r; } });
      const mine = slow.send(p("b"));           // behind a, which this tab is POSTing
      await t.tab().flush();                    // the other tab POSTs both: refused, kept
      letGo();
      expect(await mine).toEqual({ kind: "refused", error: "nope 400" });   // MUTATION PIN: { kind: "sent" }
      expect((JSON.parse(t.refusedStore.text!) as { report: { id: string } }[]).map((x) => x.report.id)).toEqual(["a"]);
    });
    it("a store that stops taking writes: what was queued stays for this run, and what was sent is not sent again", async () => {
      const e = endpoint(), kept = mem();
      const box = createReportOutbox({ url: URL_, fetch: e.fetch, store: { read: kept.read, write: (x) => { if (kept.text !== null) throw new Error("full"); kept.write(x); } } });
      e.set("offline");
      await box.send(p("a"));
      await box.send(p("b"));
      expect(box.pending()).toBe(2);
      e.set("ok");
      expect(await box.flush()).toBe(2);
      expect([e.got.map((x) => x.id), box.pending()]).toEqual([["a", "b"], 0]);
    });
  });

  it("makes 16-hex ids", () => {
    expect(reportId()).toMatch(/^[0-9a-f]{16}$/);
  });

  it("the update service flushes it on a check and the moment the network comes back (T231's retry)", async () => {
    const e = endpoint();
    let online = false;
    let tell: ((o: boolean) => void) | null = null;
    const box = createReportOutbox({ url: URL_, fetch: e.fetch, store: mem(), online: () => online });
    await box.send(p("a"));
    const svc = createUpdateService({
      feeds: [], outbox: box, fetch: e.fetch,
      timers: { set: () => 0, clear: () => {} },
      network: { online: () => online, subscribe: (on) => { tell = on; return () => {}; } },
    });
    svc.start();
    await svc.check({});
    expect(box.pending()).toBe(1);            // offline: nothing tried
    online = true;
    tell!(true);
    await box.flush();
    expect(e.got.map((x) => x.id)).toEqual(["a"]);
    expect(box.pending()).toBe(0);
    await box.send(p("b"));                   // sent at once
    e.set("offline");
    await box.send(p("c"));
    e.set("ok");
    await svc.check({});
    await box.flush();
    expect(e.got.map((x) => x.id)).toEqual(["a", "b", "c"]);
    svc.stop();
  });
});

describe("a tool's build tags its reports (T291)", () => {
  it("test: true adds `test` to what is POSTed; an ordinary build adds nothing", async () => {
    const bodies: any[] = [];
    const fetch = (async (_u: unknown, i?: RequestInit) => { bodies.push(JSON.parse(String(i?.body))); return new Response("{}", { status: 201 }); }) as never;
    const p = { format: "report/1", id: "0123456789abcdef", created: "2026-10-29T00:00:00Z", reason: "rule", text: "x", email: null, context: {} } as never;
    await createReportOutbox({ url: "u", fetch, test: true }).send(p);
    await createReportOutbox({ url: "u", fetch }).send(p);
    expect(bodies[0].test).toBe(true);
    expect(bodies[1].test).toBeUndefined();
  });
});
