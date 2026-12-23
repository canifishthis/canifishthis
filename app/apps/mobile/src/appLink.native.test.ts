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
vi.mock("@app/ui", () => ({
  reportFailure: (e: unknown) => failed(String(e)),
  resolveAppLink: async (url: string) => {
    if (!answers.has(url)) throw new Error(`no such water: ${url}`);
    return answers.get(url);
  },
}));
const flush = () => new Promise((r) => setTimeout(r, 0));

describe("onAppLink (native)", () => {
  beforeEach(() => { vi.resetModules(); phone.first = null; phone.listeners.length = 0; answers.clear(); failed.mockClear(); });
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
  it("an address that is not a link of ours opens nothing and reports nothing", async () => {
    phone.first = "link:other";
    answers.set("link:other", null);
    expect((await start()).open.mock.calls).toEqual([]);
    expect(failed.mock.calls).toEqual([]);
  });
});
