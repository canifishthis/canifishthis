/**
 * (T237) The report outbox over a mocked endpoint: sent at once; offline (the device's word, a thrown fetch), a 5xx and a
 * 429 queue it; a 4xx refuses it for good; flush sends the queue oldest first and stops at the first that cannot go; the
 * queue survives a restart; and the update service flushes it on a check and when the network comes back.
 */
import { describe, expect, it } from "vitest";
import type { ReportPayload } from "@app/core";
import { createUpdateService } from "../update/service";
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
    expect(await box.send(p("a"))).toEqual({ kind: "queued", offline: true });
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
      expect(await box.send(p("a"))).toEqual({ kind: "queued", offline: false });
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
    expect(await box.send(p("a"))).toEqual({ kind: "queued", offline: true });
    let told = 0;
    box.subscribe(() => { told++; });
    e.set(400);
    expect(await box.flush()).toBe(0);
    expect(box.pending()).toBe(0);
    expect(told).toBeGreaterThan(0);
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
    expect(await box.send(p("b"))).toEqual({ kind: "queued", offline: false });
    expect(box.pending()).toBe(2);
    expect(box.refused()).toEqual([]);
  });

  it("the queue holds at most 50, on a send behind the queue and after a restart", async () => {
    const e = endpoint();
    e.set("offline");
    const store = mem();
    const box = createReportOutbox({ url: URL_, fetch: e.fetch, store });
    for (let i = 0; i < 55; i++) await box.send(p(String(i)));
    expect(box.pending()).toBe(50);
    store.text = JSON.stringify([...JSON.parse(store.text!), p("x"), p("y")]);
    expect(createReportOutbox({ url: URL_, fetch: e.fetch, store }).pending()).toBe(50);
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
