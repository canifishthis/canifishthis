/**
 * THE BOOT AS A HOOK: one boot per mount (T1330: an update is applied by restarting the app, so nothing boots twice), and
 * a failed first start in the reader's own words.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { setFailureSink } from "@app/core";
import { SpaceError, UnreadableError, type BootOptions, type Booted } from "@app/data/release";

const boots: (() => Promise<Booted>)[] = [];
vi.mock("@app/data/release", async (orig) => ({
  ...(await orig<typeof import("@app/data/release")>()),
  bootRelease: () => boots.shift()!(),
}));

import { useReleaseBoot } from "./boot";

const set = (name: string) => ({ booted: { loader: { release: name } } as unknown as Booted });
const OPTS = {} as BootOptions;

describe("useReleaseBoot", () => {
  let reported: unknown[] = [];
  let unsink = () => {};
  beforeEach(() => { reported = []; unsink = setFailureSink((e) => reported.push(e)); boots.length = 0; });
  afterEach(() => { unsink(); cleanup(); });

  it("(T1330) one boot per mount: a ready launch stays on its set (a staged update is opened by the next launch)", async () => {
    const a = set("r-a");
    boots.push(async () => a.booted);
    const { result, rerender } = renderHook(() => useReleaseBoot(OPTS));
    await waitFor(() => expect(result.current.state).toBe("ready"));
    rerender();
    expect(result.current).toEqual({ state: "ready", booted: a.booted });
    expect([boots.length, reported]).toEqual([0, []]);
  });

  it("(T722 F9) a download that will not fit fails in its own words (said, reported); any other failure says none", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const words = "Not enough free space: the download needs about 482.0 MB and this phone has 120.0 MB free. "
      + "Free up some space and try again.";
    boots.push(async () => { throw new SpaceError(words); }, async () => { throw new Error("offline"); });
    const { result, rerender } = renderHook(({ a }) => useReleaseBoot(OPTS, a), { initialProps: { a: 0 } });
    await waitFor(() => expect(result.current.state).toBe("failed"));
    expect(result.current.state === "failed" && result.current.said).toBe(words);
    expect(reported.map(String)).toEqual([`Error: ${words}`]);
    rerender({ a: 1 });
    await waitFor(() => expect(result.current.state === "failed" && result.current.error.message).toBe("offline"));
    expect(result.current.state === "failed" && result.current.said).toBeNull();
  });

  it("(T845) a release this app cannot read says so plainly; the format stays in the error (the log)", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const why = "release r-old is not one this app reads: regulations trout is 1, not 5";
    boots.push(async () => { throw new UnreadableError(why); });
    const { result } = renderHook(() => useReleaseBoot(OPTS, 0));
    await waitFor(() => expect(result.current.state).toBe("failed"));
    expect(result.current.state === "failed" && [result.current.said, result.current.error.message])
      .toEqual(["This version of the app can't read the data on the server yet. Try again later, or check for an app update.", why]);
  });
});
