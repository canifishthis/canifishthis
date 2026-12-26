/**
 * (T282) A part whose code cannot load is SHOWN and REPORTED, never left blank (owner: no silent fallbacks). The web's
 * lazy chunk failed as "Requiring unknown module" (Metro's importAll hands back nothing) and the part drew nothing.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Text } from "react-native";

const reported: unknown[] = [];
vi.mock("@app/ui", () => ({ reportFailure: (e: unknown) => { reported.push(e); } }));

const startOver = vi.fn();
vi.mock("./partAsk", async (real) => ({ ...(await real<typeof import("./partAsk")>()), startOver: () => startOver() }));

import { PART_FAILED } from "./part";

/** each test its own module: `preloadParts` walks every part made in the module */
async function fresh() { vi.resetModules(); return import("./part"); }

afterEach(() => { cleanup(); reported.length = 0; });

const Hello = ({ who }: { who: string }) => <Text>hello {who}</Text>;
const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

describe("part()", () => {
  it("a chunk that fails: the error line with Try again in its place, and reported; Try again loads it", async () => {
    const { part } = await fresh();
    let fail = true;
    const P = part(() => (fail ? Promise.reject(new Error("Requiring unknown module \"1057\"")) : Promise.resolve(Hello)));
    render(<P who="you" />);
    await flush();
    expect(screen.getByTestId("part-failed").textContent).toContain(PART_FAILED);
    expect(reported.map((e) => (e as Error).message)).toEqual(["Requiring unknown module \"1057\""]);
    fail = false;
    fireEvent.click(screen.getByTestId("part-retry"));
    await flush();
    expect(screen.queryByTestId("part-failed")).toBeNull();
    expect(screen.getByText("hello you")).toBeTruthy();
  });

  it("a chunk that hands back nothing (Metro's importAll after an unknown module) is a failure, not a blank part", async () => {
    const { part } = await fresh();
    const P = part(() => Promise.resolve(undefined as unknown as typeof Hello));
    render(<P who="you" />);
    await flush();
    expect(screen.getByTestId("part-failed")).toBeTruthy();
    expect(reported).toHaveLength(1);
  });

  it("an idle preload that fails is reported once, and the walk stops (every part is in the one chunk)", async () => {
    const { part, preloadParts } = await fresh();
    const second = vi.fn(() => Promise.reject(new Error("chunk 404")));
    part(() => Promise.reject(new Error("chunk 404")));
    part(second);
    await preloadParts();
    expect(reported.map((e) => (e as Error).message)).toEqual(["chunk 404"]);
    expect(second).not.toHaveBeenCalled();
  });

  it("(T391) the asking moment runs without ErrorUtils (Metro then throws the miss and fetches), restored after", async () => {
    const { unguarded } = await fresh();
    const eu = { reportFatalError: vi.fn() };
    const g: Record<string, unknown> = { ErrorUtils: eu };
    let during: unknown = "unset";
    await unguarded(() => { during = g.ErrorUtils; return Promise.resolve(1); }, g);
    expect(during).toBeUndefined();
    expect(g.ErrorUtils).toBe(eu);
    expect(() => unguarded(() => { throw new Error("sync"); }, g)).toThrow("sync");
    expect(g.ErrorUtils).toBe(eu);
  });

  it("(T910) a part with a loading face: that face while its code comes, then the part — never an empty frame", async () => {
    const { part } = await fresh();
    let arrive!: (c: typeof Hello) => void;
    const P = part(() => new Promise<typeof Hello>((r) => { arrive = r; }), undefined,
                   ({ who }) => <Text testID="part-loading">loading {who}</Text>);
    const { container } = render(<P who="you" />);
    // every DOM change: the loading face or the part, never neither
    const frames: string[] = [];
    const look = () => frames.push(container.textContent ?? "");
    const o = new MutationObserver(look);
    o.observe(container, { childList: true, subtree: true, characterData: true });
    look();
    expect(screen.getByTestId("part-loading").textContent).toBe("loading you");
    await flush();
    expect(screen.getByTestId("part-loading")).toBeTruthy();     // still coming
    arrive(Hello);
    await flush();
    o.disconnect();
    expect(screen.queryByTestId("part-loading")).toBeNull();
    expect(screen.getByText("hello you")).toBeTruthy();
    expect(frames.length).toBeGreaterThan(1);
    expect(frames.filter((f) => f !== "loading you" && f !== "hello you")).toEqual([]);
    expect(reported).toEqual([]);
  });

  it("(T910) a part already in draws itself at once, its loading face never", async () => {
    const { part } = await fresh();
    const P = part(() => Promise.resolve(Hello), undefined, () => <Text testID="part-loading">loading</Text>);
    await P.preload();
    render(<P who="me" />);
    expect(screen.queryByTestId("part-loading")).toBeNull();
    expect(screen.getByText("hello me")).toBeTruthy();
  });

  it("(T1929) a wanted page whose code failed keeps its own face (name, tabs, way back) with the error in it; an unwanted one draws nothing", async () => {
    const { part } = await fresh();
    const P = part<{ open: boolean }>(() => Promise.reject(new Error("x")), (p) => p.open,
                                    ({ trouble, failed }) => <><Text testID="part-loading">{failed ? "stopped" : "loading"}</Text>{trouble}</>);
    const { rerender } = render(<P open={false} />);
    expect(screen.queryByTestId("part-loading")).toBeNull();
    rerender(<P open />);
    expect(screen.getByTestId("part-loading").textContent).toBe("loading");
    await flush();
    expect(screen.getByTestId("part-loading").textContent).toBe("stopped");
    expect(screen.getByTestId("part-failed").textContent).toBe("⚠" + PART_FAILED + "Try again");
  });

  it("(T1929) a page's code that has not come for 20 seconds: the same line under the fish; Try again starts over", async () => {
    vi.useFakeTimers();
    try {
      const { part, LATE_MS } = await fresh();
      const P = part(() => new Promise<typeof Hello>(() => {}), undefined, ({ trouble, failed }) => <><Text testID="part-loading">{failed ? "stopped" : "loading"}</Text>{trouble}</>);
      render(<P who="you" />);
      act(() => vi.advanceTimersByTime(LATE_MS - 1));
      expect(screen.queryByTestId("part-failed")).toBeNull();
      act(() => vi.advanceTimersByTime(1));
      expect([screen.getByTestId("part-loading").textContent, screen.getByTestId("part-failed").textContent]).toEqual(["loading", "⚠" + PART_FAILED + "Try again"]);
      fireEvent.click(screen.getByTestId("part-retry"));
      expect([startOver.mock.calls.length, screen.queryByTestId("part-failed")]).toEqual([1, null]);
    } finally { vi.useRealTimers(); }
  });

  it("a closed sheet that failed draws nothing until it is opened", async () => {
    const { part } = await fresh();
    const P = part<{ open: boolean }>(() => Promise.reject(new Error("x")), (p) => p.open);
    const { rerender } = render(<P open={false} />);
    await flush();
    expect(screen.queryByTestId("part-failed")).toBeNull();
    rerender(<P open />);
    await flush();
    expect(screen.getByTestId("part-failed")).toBeTruthy();
  });
});
