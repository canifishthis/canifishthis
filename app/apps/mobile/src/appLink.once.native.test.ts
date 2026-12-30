/** (T625, T1694) A tapped link opens the app once: the launch link, a later link, one read again after a new screen. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const phone = { first: null as string | null, listeners: [] as Array<(e: { url: string }) => void> };
const answers = new Map<string, unknown>();
const failed = vi.fn();
vi.mock("react-native", () => ({ Linking: {
  getInitialURL: async () => phone.first,
  addEventListener: (_: "url", f: (e: { url: string }) => void) => {
    phone.listeners.push(f);
    return { remove: () => phone.listeners.splice(phone.listeners.indexOf(f), 1) };
  },
} }));
/** (T2127) Android's module (null: the iPhone): `task` is the task's number, `tapped` a link that came by a tap on a standing task */
const android = { on: false, task: 1, tapped: false, note: { task: 0, urls: [] as string[] } };
vi.mock("expo", () => ({ requireOptionalNativeModule: () => (android.on ? {
  wasOpened: (url: string) => !android.tapped && android.note.task === android.task && android.note.urls.includes(url),
  opened: (url: string) => { if (url === phone.first) android.tapped = false; const had = android.note.task === android.task ? android.note.urls.slice(0, 1) : []; android.note = { task: android.task, urls: [...had, url] }; },
} : null) }));
vi.mock("@app/ui", () => ({
  AppLinkGone: class extends Error {},
  holdLink: () => () => {},
  reportFailure: (e: unknown) => failed(String(e)),
  linkCanRetry: (e: unknown) => !/refused/.test(String(e)),
  resolveAppLink: async (url: string) => {
    if (!answers.has(url)) throw new Error(`no such water: ${url}`);
    return answers.get(url);
  },
}));
const flush = () => new Promise((r) => setTimeout(r, 0));

describe("onAppLink (native)", () => {
  beforeEach(() => { Object.assign(android, { on: false, task: 1, tapped: false, note: { task: 0, urls: [] } }); vi.resetModules(); phone.first = null; phone.listeners.length = 0; answers.clear(); failed.mockClear(); });
  afterEach(() => vi.restoreAllMocks());
  const start = async () => {
    const open = vi.fn();
    const { onAppLink } = await import("./appLink.native");
    const stop = onAppLink(open);
    await flush();
    return { open, stop, onAppLink };
  };

  it("the link that started the app is opened once: a screen made again does not open it a second time", async () => {
    phone.first = "link:one";
    answers.set("link:one", { water: "one" });
    const { open, stop, onAppLink } = await start();
    expect(open.mock.calls).toEqual([[{ water: "one" }]]);
    stop();
    onAppLink(open);
    await flush();
    expect(open.mock.calls.length).toBe(1);
  });
  // MUTATION: `url === started` alone -> the second start opens the old link again
  it("(T2127) Android ended the app: the task's old link is not opened again; one tapped then is, the same one too", async () => {
    android.on = true;
    phone.first = "link:one";
    answers.set("link:one", { water: "one" }); answers.set("link:two", { water: "two" });
    const again = async () => { vi.resetModules(); phone.listeners.length = 0; return (await start()).open.mock.calls; };
    expect(await again()).toEqual([[{ water: "one" }]]);
    expect(await again()).toEqual([]);                             // from Recents or the launcher
    android.tapped = true;                                         // the same link tapped on the standing task
    expect(await again()).toEqual([[{ water: "one" }]]);
    expect(await again()).toEqual([]);
    phone.first = "link:two"; android.tapped = true;               // another one tapped; then Android ends the app and hands out the FIRST again
    expect(await again()).toEqual([[{ water: "two" }]]);
    phone.first = "link:one";
    expect(await again()).toEqual([]);
    android.task = 2;                                              // swiped away, then the same link tapped
    expect(await again()).toEqual([[{ water: "one" }]]);
  });
  it("(T2127) a link tapped while the app runs is not opened again by a screen made anew", async () => {
    android.on = true;
    answers.set("link:two", { water: "two" });
    const { open, stop, onAppLink } = await start();
    phone.first = "link:two"; android.tapped = true;               // the plugin made it the activity's link
    phone.listeners[0]!({ url: "link:two" });
    await flush();
    stop();
    onAppLink(open);
    await flush();
    expect(open.mock.calls).toEqual([[{ water: "two" }]]);
  });
  it("a start link that could not be read is reported, and is tried again by the next screen", async () => {
    phone.first = "link:one";
    const { open, stop, onAppLink } = await start();
    expect([open.mock.calls, failed.mock.calls]).toEqual([[], [["Error: no such water: link:one"]]]);
    stop();
    answers.set("link:one", { water: "one" });
    onAppLink(open);
    await flush();
    expect(open.mock.calls).toEqual([[{ water: "one" }]]);
  });
  it("a link tapped while the app is open is opened; after the screen goes, none is", async () => {
    answers.set("link:two", { water: "two" });
    const { open, stop } = await start();
    const tap = phone.listeners[0]!;
    tap({ url: "link:two" });
    await flush();
    expect(open.mock.calls).toEqual([[{ water: "two" }]]);
    tap({ url: "link:two" });       // being read as the screen goes
    stop();
    await flush();
    expect([open.mock.calls.length, phone.listeners.length]).toEqual([1, 0]);
  });
  it("(T1925) a link that did not open is said, with a try that opens it; once open, nothing is said", async () => {
    const said: unknown[] = [], open = vi.fn();
    const { onAppLink } = await import("./appLink.native");
    const stop = onAppLink(open, { resumed: false, onFail: (f) => said.push(f) });
    phone.listeners[0]!({ url: "link:two" });
    await flush();
    const f = said.at(-1) as { again: () => Promise<void>; drop: () => void };
    expect([typeof f.again, failed.mock.calls.length]).toEqual(["function", 1]);
    await f.again();                                    // still no answer: said once, reported once
    expect([said.at(-1), failed.mock.calls.length, open.mock.calls.length]).toEqual([f, 1, 0]);
    answers.set("link:two", { water: "two" });
    await f.again();
    expect([said.at(-1), open.mock.calls]).toEqual([null, [[{ water: "two" }]]]);
    stop();
  });
  it("(T1925) a failed link that was let go, or followed by a newer one, never opens; the start link let go is not read again", async () => {
    phone.first = "link:one";
    const said: unknown[] = [], open = vi.fn();
    const { onAppLink } = await import("./appLink.native");
    const o = { resumed: false, onFail: (f: unknown) => { said.push(f); } };
    const stop = onAppLink(open, o);
    await flush();
    const f = said.at(-1) as { again: () => Promise<void>; drop: () => void };
    answers.set("link:one", { water: "one" });
    const late = f.again();                             // under way as the reader moves on
    f.drop();
    await late;
    expect([said.at(-1), open.mock.calls]).toEqual([null, []]);
    stop();
    onAppLink(open, o)();
    await flush();
    onAppLink(open, o);
    await flush();
    expect(open.mock.calls).toEqual([]);
    phone.listeners[0]!({ url: "link:three" });
    await flush();
    const old = said.at(-1) as { again: () => Promise<void> };
    answers.set("link:two", { water: "two" }); answers.set("link:three", { water: "three" });
    phone.listeners[0]!({ url: "link:two" });
    await flush();
    await old.again();
    expect(open.mock.calls).toEqual([[{ water: "two" }]]);
  });
  it("an address that is not a link of ours opens nothing and reports nothing", async () => {
    phone.first = "link:other";
    answers.set("link:other", null);
    expect((await start()).open.mock.calls).toEqual([]);
    expect(failed.mock.calls).toEqual([]);
  });
});
