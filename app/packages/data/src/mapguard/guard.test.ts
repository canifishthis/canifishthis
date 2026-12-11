import { describe, expect, it, vi } from "vitest";
import { createMapGuard } from "./guard";

const store = (t: string | null = null) => { const s = { t, read: () => s.t, write: (x: string) => { s.t = x; } }; return s; };
const answer = (step: number, admitted = true) => async (_u: string, _i?: RequestInit) => new Response(JSON.stringify({ ok: true, step, admitted }), { status: 200 });
const URL = "https://w.example/map/start";

describe("(T1386) the phone's half of the Mapbox usage guard", () => {
  it("sends the install id and nothing else, and keeps the answer", async () => {
    const f = vi.fn(answer(3, false));
    const s = store();
    const g = createMapGuard({ url: URL, fetch: f, id: "0123456789abcdef", store: s });
    expect(g.settled()).toBe(false);
    await g.start();
    expect(f).toHaveBeenCalledTimes(1);
    expect(f.mock.calls[0]![0]).toBe(URL);
    expect(f.mock.calls[0]![1]).toMatchObject({ method: "POST", body: JSON.stringify({ id: "0123456789abcdef" }) });
    expect(g.settled()).toBe(true);
    expect(g.view()).toEqual({ map: false, held: "paused", satellite: false, saves: false });
    expect(JSON.parse(s.t!)).toMatchObject({ step: 3, admitted: false });
  });

  it("an offline phone goes on with the answer it kept; a restart reads it", async () => {
    const s = store(JSON.stringify({ step: 2, admitted: true, at: 1 }));
    const down = vi.fn(async () => { throw new TypeError("offline"); });
    const g = createMapGuard({ url: URL, fetch: down, id: "0123456789abcdef", store: s });
    expect(g.settled()).toBe(true);
    expect(g.view()).toEqual({ map: true, held: null, satellite: false, saves: false });
    await g.start(true);
    expect(g.view().satellite).toBe(false);
  });

  it("a worker that is down or busy never switches a map off, and a first run with no answer draws everything", async () => {
    for (const status of [429, 503, 500]) {
      const g = createMapGuard({ url: URL, fetch: async () => new Response("no", { status }), id: "0123456789abcdef", store: store() });
      await g.start();
      expect(g.view().map && g.view().satellite && g.view().saves).toBe(true);
      expect(g.settled()).toBe(true);
    }
  });

  it("a new install that gets no answer in time is settled after the wait, then follows the answer when it comes", async () => {
    vi.useFakeTimers();
    try {
      let release: (r: Response) => void = () => {};
      const g = createMapGuard({ url: URL, fetch: () => new Promise<Response>((ok) => { release = ok; }), id: "0123456789abcdef", store: store(), firstWaitMs: 3000 });
      const seen: boolean[] = [];
      g.subscribe(() => seen.push(g.settled()));
      const p = g.start();
      expect(g.settled()).toBe(false);
      await vi.advanceTimersByTimeAsync(3000);
      expect(g.settled()).toBe(true);
      release(new Response(JSON.stringify({ ok: true, step: 3, admitted: false }), { status: 200 }));
      await p;
      expect(g.view().held).toBe("paused");
    } finally { vi.useRealTimers(); }
  });

  it("asks at most every 30 minutes unless forced, and tells subscribers when the view changes", async () => {
    let t = 0;
    const f = vi.fn(answer(1));
    const g = createMapGuard({ url: URL, fetch: f, id: "0123456789abcdef", store: store(), now: () => t });
    const on = vi.fn(); g.subscribe(on);
    await g.start(); await g.start(); t += 29 * 60_000; await g.start();
    expect(f).toHaveBeenCalledTimes(1);
    t += 2 * 60_000; await g.start();
    expect(f).toHaveBeenCalledTimes(2);
    await g.start(true);
    expect(f).toHaveBeenCalledTimes(3);
    expect(on).toHaveBeenCalledTimes(1);   // only the first answer changed anything
  });

  it("no worker address (the web): nothing is asked, everything stays on", async () => {
    const f = vi.fn();
    const g = createMapGuard({ url: null, fetch: f, id: "x", store: store() });
    await g.start(true);
    expect(f).not.toHaveBeenCalled();
    expect(g.settled()).toBe(true);
    expect(g.view().map).toBe(true);
  });
});
