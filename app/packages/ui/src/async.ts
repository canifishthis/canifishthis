/**
 * The one async primitive every hook here uses.
 *
 * Three things it has to get right, and all three are bugs you only see on a slow phone:
 *   - a resolved promise from a query you have moved on from must not overwrite the current
 *     answer (tap two rivers quickly and the first one wins the race);
 *   - unmounting mid-flight must not set state;
 *   - a failure is a STATE, not a silent empty result — "we could not check" and "nothing
 *     here" look identical if you model an error as `null`; and (T368) it is REPORTED, here, once for every hook.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { reportFailure } from "@app/core";
import { frontInterval } from "./frontTimer";

export type Async<T> =
  | { state: "loading"; value: null; error: null }
  | { state: "ready"; value: T; error: null }
  | { state: "failed"; value: null; error: Error };

// Module-private: the sentinel `useAsync` returns; callers match on `state`.
const LOADING = { state: "loading", value: null, error: null } as const;

/**
 * (T269) THE PRERENDER'S ANSWERS — set only by the SEO build (`tools/seo/pane.tsx`), never in the app (null). A server
 * render runs no effects, so a hook could only ever draw its loading frame there. With this set, a question already
 * answered is drawn in the very first render, and one not yet answered is noted in `asked` (its key and the hook's own
 * `run`): the build asks them, puts the answers here and renders again, until the page asks nothing new. The page is
 * drawn by the app's own components and hooks — nothing is answered twice, no second template.
 */
export interface PrerenderAnswers {
  readonly answers: Map<string, Async<unknown>>;
  readonly asked: Map<string, () => Promise<unknown>>;
  /** (T1140) one render's Map place line (`waterPlace.ts`): said by the view, drawn by the bar above it on the next pass */
  readonly place?: { value: string | null };
}
let prerender: PrerenderAnswers | null = null;
/** (T1342) True while the SEO build renders: a fact the page has not asked yet is "unknown" there, as in the app's first frame. */
export function isPrerendering(): boolean { return prerender !== null; }
/** (T1140) The place line of the render under way (`PrerenderAnswers.place`); null: the app is running, or none is kept. */
export function prerenderPlace(): { value: string | null } | null { return prerender?.place ?? null; }
/** @public — the SEO build's switch (tools/seo/pane.tsx); null puts every hook back to the app's behaviour. */
export function setPrerenderAnswers(p: PrerenderAnswers | null): void { prerender = p; }

/**
 * `key` is a STRING, not a dependency array, and that is deliberate.
 *
 * The array version needed `// eslint-disable-next-line react-hooks/exhaustive-deps`,
 * because the rule cannot verify a spread. Worse: this workspace has no eslint, so the
 * comment suppressed nothing while implying a check had been considered and waived —
 * a lie in a comment is harder to spot than a missing test.
 *
 * A caller now names its own identity ("water-item:gnis:8634"), the
 * dependency array is a literal, and no suppression is possible.
 *
 * WHICH IS THE WHOLE POINT OF THE REF BELOW. `run` must NOT be a dependency. Every caller
 * passes an inline arrow, so its identity changes on every render; with `run` in the array
 * the effect re-ran every render, called `setOut(LOADING)`, and re-rendered — an infinite
 * loop, in every screen that used any hook in this file. It survived a full green test run
 * and only appeared the first time a browser loaded the app, because nothing mounted a
 * component that used it. `key` is the identity; `run` is just the newest closure to call.
 */
export function useAsync<T>(
  run: () => Promise<T>,
  key: string,
  enabled = true,
  /** A REFRESH, not a new question (P02's re-poll): when the previous run had this same `sameAs`, the last ready
   *  value stays on screen while the new one loads, and a failed refresh keeps it (its age says how old it is). */
  sameAs?: string,
  /** AN ANSWER ALREADY IN HAND (`peekAnswer`, answers.ts): returned in the very render the key changes — no loading
   *  frame — and the question is not asked again. Consulted for a new question only, never for a refresh. */
  peek?: () => { value: T } | null,
): Async<T> {
  // THE ANSWER IS TAGGED WITH THE QUESTION IT ANSWERS, so the render right after a key change knows the answer it holds
  // is the last key's — and draws a peeked answer for the new key in its place.
  const [out, setOut] = useState<Tagged<T>>({ key: null, v: LOADING as Async<T> });
  const seq = useRef(0);
  const lastSame = useRef<string | undefined>(undefined);
  // The peeked answer, kept by identity so a memo downstream does not rebuild when the effect stores it.
  const peeked = useRef<{ key: string; v: Async<T> } | null>(null);

  // Declared FIRST, so it has already run by the time the effect below fires: the effect
  // always calls the closure from the most recent render without depending on it.
  const latest = useRef(run);
  const latestPeek = useRef(peek);
  useEffect(() => { latest.current = run; latestPeek.current = peek; });

  useEffect(() => {
    if (!enabled) return;
    const mine = ++seq.current;
    let alive = true;
    const refresh = sameAs !== undefined && lastSame.current === sameAs;
    lastSame.current = sameAs;
    const known = refresh ? null : latestPeek.current?.() ?? null;
    if (known) {
      const same = peeked.current?.key === key && peeked.current.v.value === known.value;
      setOut({ key, sameAs, v: same ? peeked.current!.v : { state: "ready", value: known.value, error: null } });
      return;
    }
    // Already loading stays the SAME state object, so React bails out: a caller whose key changes every render (a
    // loader built inline) must not turn that into a render loop.
    if (!refresh) setOut((prev) => (prev.v.state === "loading" ? prev : { key, sameAs, v: LOADING as Async<T> }));
    latest.current().then(
      (value) => { if (alive && mine === seq.current) setOut({ key, sameAs, v: { state: "ready", value, error: null } }); },
      (e: unknown) => {
        // (T368 X2) THE ONE PLACE every hook's failure is reported: a failed state (or a failed refresh that keeps the
        // last answer) is also a report — the environment's (offline) excepted, in `reportFailure` itself
        reportFailure(e);
        if (alive && mine === seq.current) {
          const failed = { state: "failed", value: null, error: e instanceof Error ? e : new Error(String(e)) } as const;
          setOut((prev) => (refresh && prev.v.state === "ready" ? { ...prev, key } : { key, sameAs, v: failed }));
        }
      },
    );
    return () => { alive = false; };
  }, [key, enabled]);

  if (prerender && enabled) {
    const known = prerender.answers.get(key);
    if (known) return known as Async<T>;
    prerender.asked.set(key, run);
    return LOADING as Async<T>;
  }
  if (out.key === key) return out.v;
  const hit = enabled && !(sameAs !== undefined && out.sameAs === sameAs) ? peek?.() ?? null : null;
  if (hit) {
    if (peeked.current?.key !== key || peeked.current.v.value !== hit.value)
      peeked.current = { key, v: { state: "ready", value: hit.value, error: null } };
    return peeked.current.v;
  }
  // (T1682) NOTHING IS ASKED for this key (an unnamed creek has no named water to ask about): what a fresh mount holds, never the
  // last key's answer, which no effect would ever replace. A refresh of the same question (`sameAs`) keeps its answer as above.
  if (!enabled && !(sameAs !== undefined && out.sameAs === sameAs)) return LOADING as Async<T>;
  // Otherwise the last answer until the effect has run, as it always was: a caller whose key changes every render (a
  // loader built inline, regs.render.test 6) only ever sees an answer this way. A chart keeps its last one on purpose
  // (`useChartView`'s `pending`).
  return out.v;
}

/**
 * (T1060 items 2-3) AN ANSWER THAT NAMES ITS QUESTION. For the one render after a key changes, `useAsync` still holds the last
 * key's answer: a READY one paired with the new key's inputs (T1034's throw), a FAILED one drawn as "unavailable" for a
 * frame. A hook that must never show another question's answer asks through `askedFor` (the answer, and the failure, carry
 * the key) and reads through `answerFor` (another key's answer, ready or failed, is "loading"). The failure is still reported
 * once, by `useAsync`, when it happens.
 */
/** (T1972) every key a failure answered: two readers of one shared file get the SAME error, so one key would be the last reader's
 *  only, and the first would wait for ever. */
const FAILED_FOR = new WeakMap<Error, Set<string>>();
export function askedFor<T>(key: string, run: () => Promise<T>): () => Promise<{ key: string; v: T }> {
  return async () => {
    try { return { key, v: await run() }; }
    catch (e) {
      const err = e instanceof Error ? e : new Error(String(e));
      FAILED_FOR.set(err, (FAILED_FOR.get(err) ?? new Set()).add(key));
      throw err;
    }
  };
}
export function answerFor<T>(a: Async<{ key: string; v: T }>, key: string): Async<T> {
  if (a.state === "ready") return a.value.key === key ? { state: "ready", value: a.value.v, error: null } : LOADING as Async<T>;
  if (a.state === "failed") { const keys = FAILED_FOR.get(a.error); return !keys || keys.has(key) ? a : LOADING as Async<T>; }
  return a;
}

/**
 * (T1342) `useAsync` THAT DOES NOT REPORT ITS FAILURE: for a read made beside the views that read the same thing themselves (the
 * water view strip's fit), whose own hook is the one reporter ("one fault, one report"). The failure is still the returned state
 * (`failed`, with its error): not hidden, only not reported a second time. Its key is its own (`quiet:`), so a prerender's answer
 * to it is its own shape.
 */
export function useAsyncQuiet<T>(run: () => Promise<T>, key: string, enabled = true, sameAs?: string,
                                 peek?: () => { value: T } | null): Async<T> {
  type Settled = { ok: true; value: T } | { ok: false; error: Error };
  const got = useAsync<Settled>(
    () => run().then((value): Settled => ({ ok: true, value }), (e: unknown): Settled => ({ ok: false, error: e instanceof Error ? e : new Error(String(e)) })),
    `quiet:${key}`, enabled, sameAs,
    peek ? () => { const k = peek(); return k ? { value: { ok: true, value: k.value } } : null; } : undefined);
  return useMemo((): Async<T> => got.state !== "ready" ? (got as unknown as Async<T>)
    : got.value.ok ? { state: "ready", value: got.value.value, error: null } : { state: "failed", value: null, error: got.value.error }, [got]);
}

/** What `useAsync` holds: an answer, and the question (`key`) it answers — so a peeked answer can stand in for it. */
interface Tagged<T> { key: string | null; sameAs?: string; v: Async<T> }

/**
 * (T731, owner 2026-11-14: "you click upstream or downstream it is like menus briefly close at bottom and cause a flash of
 * a resize then rerender") THE LAST ANSWER KEPT ON SCREEN WHILE THE NEXT IS READ. A view that has drawn an answer and
 * is moved to a question it has not read yet (a step into the water upstream) drew its loading state for the read: its
 * controls went, the block shrank to a spinner, everything around it was laid out again, then it all came back. Here
 * the answer last drawn (`value` from the last render that was not `pending`) is returned instead, marked `kept`, so the
 * caller draws it as it was — inert, busy — until the new one is in. Nothing is kept before a first answer (the view's
 * own waiting state, as always), and never longer than `limitMs`: past it the caller's waiting state is drawn, so a slow
 * read is said, never hidden behind the old answer.
 */
export function useKeptWhilePending<T>(value: T, pending: boolean, limitMs: number): { value: T; kept: boolean } {
  const last = useRef<{ v: T } | null>(null);
  const [over, setOver] = useState(false);
  useEffect(() => {
    if (!pending) { setOver(false); return; }
    const t = setTimeout(() => setOver(true), limitMs);
    return () => clearTimeout(t);
  }, [pending, limitMs]);
  if (!pending) { last.current = { v: value }; return { value, kept: false }; }
  return last.current && !over ? { value: last.current.v, kept: true } : { value, kept: false };
}

/** True while `could`, for at most `maxMs`; `of`: what is waited for (another one starts a new wait). */
export function useBoundedHold(could: boolean, maxMs: number, of = ""): boolean {
  const [over, setOver] = useState<string | null>(null);
  useEffect(() => {
    setOver(null);
    if (!could) return;
    const t = setTimeout(() => setOver(of), maxMs);
    return () => clearTimeout(t);
  }, [could, maxMs, of]);
  return could && over !== of;
}

/** Debounce a fast-changing value — a search box, mostly. */
export function useDebounced<T>(value: T, ms: number): T {
  const [held, setHeld] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setHeld(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return held;
}

/** A counter that ticks every `intervalMs` while `enabled`: put it in a `useAsync` key to re-ask on a schedule. */
export function usePoll(intervalMs: number, enabled = true): number {
  const [tick, setTick] = useState(0);
  // (T1402) only at the front: Android ended the app for the CPU these polls used in the background; an overdue tick
  // comes at the return
  useEffect(() => (enabled ? frontInterval(() => setTick((t) => t + 1), intervalMs) : undefined), [intervalMs, enabled]);
  return tick;
}
