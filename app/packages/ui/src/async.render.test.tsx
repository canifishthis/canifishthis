/**
 * Mounted, because the bug this file exists to prevent is invisible to a unit test.
 *
 * `useAsync` had `run` in its dependency array. Every caller passes an inline arrow, so
 * the effect re-ran every render and set state, forever. 122 tests passed over it; the
 * first browser to load the app printed "Maximum update depth exceeded" and spun.
 *
 * `.render.test.tsx` rather than `.test.ts` so vitest puts it in the jsdom project — the
 * rest of @app/ui is arithmetic and belongs in node.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render } from "@testing-library/react";
import { useState } from "react";
import { setFailureSink } from "@app/core";
import { answerFor, askedFor, useAsync, useKeptWhilePending, type Async } from "./async";

afterEach(cleanup);

/**
 * Counts renders and lets a test force one without changing the query.
 *
 * The arrow handed to `useAsync` is built INSIDE the component, which is what every real
 * caller does — `useWater` and friends close over their arguments on every render.
 * An earlier version of this probe took the arrow as a prop, so its identity only changed
 * when the parent re-rendered, and the test passed against the very bug it was written
 * for. A probe that does not reproduce the caller's shape proves nothing.
 */
function Probe({ impl, queryKey, enabled = true, onRender }: {
  impl: () => Promise<string>; queryKey: string; enabled?: boolean; onRender: () => void;
}) {
  const out = useAsync(() => impl(), queryKey, enabled);
  const [, bump] = useState(0);
  onRender();
  return (
    <button onClick={() => bump((n) => n + 1)}>
      {out.state}:{out.value ?? out.error?.message ?? ""}
    </button>
  );
}

const settle = () => act(async () => { await Promise.resolve(); await Promise.resolve(); });

describe("useAsync", () => {
  it("runs the query once, not once per render", async () => {
    const run = vi.fn(async () => "one");
    let renders = 0;
    const { getByRole } = render(
      <Probe impl={run} queryKey="a" onRender={() => { renders++; }} />,
    );
    await settle();
    expect(run).toHaveBeenCalledTimes(1);
    expect(getByRole("button").textContent).toBe("ready:one");

    // force re-renders that change nothing about the query
    const before = renders;
    await act(async () => { getByRole("button").click(); });
    await act(async () => { getByRole("button").click(); });
    expect(run).toHaveBeenCalledTimes(1);
    // and each click settles, rather than triggering a render storm
    expect(renders - before).toBeLessThan(6);
  });

  it("re-runs when the key changes, because that is what the key is for", async () => {
    const run = vi.fn(async (k: string) => k);
    const { rerender, getByRole } = render(
      <Probe impl={() => run("a")} queryKey="a" onRender={() => {}} />,
    );
    await settle();
    rerender(<Probe impl={() => run("b")} queryKey="b" onRender={() => {}} />);
    await settle();
    expect(run).toHaveBeenCalledTimes(2);
    expect(getByRole("button").textContent).toBe("ready:b");
  });

  it("calls the newest closure, not the one captured when the key changed", async () => {
    // The ref exists so that dropping `run` from the deps does not staple the hook to a
    // stale closure — which would be a quieter bug than the loop it replaced.
    const seen: string[] = [];
    const { rerender } = render(
      <Probe impl={async () => { seen.push("first"); return "x"; }} queryKey="a"
             onRender={() => {}} />,
    );
    rerender(<Probe impl={async () => { seen.push("second"); return "x"; }} queryKey="b"
                    onRender={() => {}} />);
    await settle();
    expect(seen.at(-1)).toBe("second");
  });

  it("does not run at all while disabled", async () => {
    const run = vi.fn(async () => "no");
    const { getByRole } = render(
      <Probe impl={run} queryKey="a" enabled={false} onRender={() => {}} />,
    );
    await settle();
    expect(run).not.toHaveBeenCalled();
    expect(getByRole("button").textContent).toBe("loading:");
  });

  it("reports a failure as a state, not as an empty result", async () => {
    const { getByRole } = render(
      <Probe impl={async () => { throw new Error("feed down"); }} queryKey="a"
             onRender={() => {}} />,
    );
    await settle();
    expect(getByRole("button").textContent).toBe("failed:feed down");
  });

  it("(T368 X2) reports every failure once, here — the environment's (offline) excepted", async () => {
    const got: unknown[] = [];
    const undo = setFailureSink((e) => got.push(e));
    try {
      render(<Probe impl={async () => { throw new Error("bad file"); }} queryKey="r1" onRender={() => {}} />);
      const offline = Object.assign(new Error("no line"), { environment: true });
      render(<Probe impl={async () => { throw offline; }} queryKey="r2" onRender={() => {}} />);
      await settle();
      expect(got.map((e) => (e as Error).message)).toEqual(["bad file"]);
    } finally { undo(); }
  });
});

/** P02's re-poll: a refresh of the same question keeps the last reading on screen, and a failed refresh keeps it too. */
function Polled({ impl, queryKey, sameAs }: { impl: () => Promise<string>; queryKey: string; sameAs?: string }) {
  const out = useAsync(() => impl(), queryKey, true, sameAs);
  return <p>{out.state}:{out.value ?? out.error?.message ?? ""}</p>;
}

describe("useAsync refresh (P02)", () => {
  it("a refresh keeps the last value while it loads; a new question does not", async () => {
    let resolve: (v: string) => void = () => {};
    const slow = () => new Promise<string>((r) => { resolve = r; });
    const { container, rerender } = render(<Polled impl={async () => "first"} queryKey="s#0" sameAs="s" />);
    await settle();
    expect(container.textContent).toBe("ready:first");
    rerender(<Polled impl={slow} queryKey="s#1" sameAs="s" />);
    await settle();
    expect(container.textContent).toBe("ready:first");               // not "loading:"
    await act(async () => { resolve("second"); });
    expect(container.textContent).toBe("ready:second");
    rerender(<Polled impl={slow} queryKey="t#0" sameAs="t" />);       // another station: a new question
    await settle();
    expect(container.textContent).toBe("loading:");
  });

  it("a failed refresh keeps the last reading (its age says how old it is)", async () => {
    const { container, rerender } = render(<Polled impl={async () => "first"} queryKey="s#0" sameAs="s" />);
    await settle();
    rerender(<Polled impl={async () => { throw new Error("offline"); }} queryKey="s#1" sameAs="s" />);
    await settle();
    expect(container.textContent).toBe("ready:first");
  });
});

/** The gauge switch (owner 2026-10-21: "flickers a millisecond before showing the chart"). */
function Peeked({ impl, queryKey, known, seen }: {
  impl: () => Promise<string>; queryKey: string; known: Record<string, string>; seen: string[];
}) {
  const out = useAsync(() => impl(), queryKey, true, undefined,
                       () => (queryKey in known ? { value: known[queryKey]! } : null));
  seen.push(`${out.state}:${out.value ?? ""}`);
  return <p>{out.state}:{out.value ?? ""}</p>;
}

describe("useAsync with an answer in hand", () => {
  it("draws a known answer in the same render the key changes, and does not ask again", async () => {
    const run = vi.fn(async () => "asked");
    const seen: string[] = [];
    const known = { b: "known-b" };
    const { rerender } = render(<Peeked impl={run} queryKey="a" known={known} seen={seen} />);
    await settle();
    seen.length = 0;
    rerender(<Peeked impl={run} queryKey="b" known={known} seen={seen} />);
    await settle();
    expect(seen).toEqual(["ready:known-b", "ready:known-b"]);       // never "loading:", never "ready:asked"
    expect(run).toHaveBeenCalledTimes(1);                            // only for "a"
  });

  it("without one, a new key loads as before (the last answer only until the effect runs)", async () => {
    const seen: string[] = [];
    const { rerender } = render(<Peeked impl={async () => "a-answer"} queryKey="a" known={{}} seen={seen} />);
    await settle();
    seen.length = 0;
    rerender(<Peeked impl={() => new Promise<string>(() => {})} queryKey="b" known={{}} seen={seen} />);
    await settle();
    expect(seen).toEqual(["ready:a-answer", "loading:"]);
  });

  it("a key that changes every render while loading settles, rather than looping (a loader built inline)", async () => {
    let renders = 0;
    function Fresh() {
      renders++;
      const out = useAsync(() => new Promise<string>(() => {}), `fresh:${renders}`);
      return <p>{out.state}</p>;
    }
    render(<Fresh />);
    await settle();
    expect(renders).toBeLessThan(5);
  });
});

describe("useKeptWhilePending (T731: a step draws its bar in place, never a loading frame between two answers)", () => {
  function Kept({ value, pending, seen }: { value: string; pending: boolean; seen: string[] }) {
    const k = useKeptWhilePending(value, pending, 1000);
    seen.push(`${k.value}${k.kept ? " (kept)" : ""}`);
    return null;
  }
  it("nothing drawn yet: the caller's own waiting state; an answer drawn: kept while the next is read; the next drawn once in", () => {
    const seen: string[] = [];
    const { rerender } = render(<Kept value="loading" pending seen={seen} />);
    rerender(<Kept value="A" pending={false} seen={seen} />);
    rerender(<Kept value="loading" pending seen={seen} />);
    rerender(<Kept value="B" pending={false} seen={seen} />);
    expect([...new Set(seen)]).toEqual(["loading", "A", "A (kept)", "B"]);
  });
  it("never past its limit: a slow read then says it is loading", async () => {
    vi.useFakeTimers();
    try {
      const seen: string[] = [];
      const { rerender } = render(<Kept value="A" pending={false} seen={seen} />);
      rerender(<Kept value="loading" pending seen={seen} />);
      await act(async () => { vi.advanceTimersByTime(1001); });
      expect(seen.at(-1)).toBe("loading");
      rerender(<Kept value="B" pending={false} seen={seen} />);
      rerender(<Kept value="loading" pending seen={seen} />);
      expect(seen.at(-1)).toBe("B (kept)");                              // a new read keeps again, its own limit
    } finally { vi.useRealTimers(); }
  });
});

describe("askedFor / answerFor: a failure is its own question's", () => {
  const failed = (error: Error): Async<{ key: string; v: string }> => ({ state: "failed", value: null, error });
  const failureOf = (ask: () => Promise<unknown>): Promise<Error> => ask().then(() => { throw new Error("it did not fail"); }, (e: Error) => e);

  it("(T1972) two readers of one lost file share its error: each sees its own failure, a third question does not", async () => {
    const lost = Promise.reject(new Error("the salmon file is lost"));
    const [a, b] = await Promise.all(["closures", "card"].map((key) => failureOf(askedFor(key, () => lost))));
    expect(a).toBe(b);
    expect([answerFor(failed(a!), "closures").state, answerFor(failed(a!), "card").state, answerFor(failed(a!), "map").state])
      .toEqual(["failed", "failed", "loading"]);
  });
});
