/**
 * (T994 finding 8) A FETCH THAT CANNOT HANG: React Native's `fetch` has no timeout, so a half-open socket leaves the
 * held promise pending for ever (and the TTL re-ask never fires for a promise that never settles). `timedFetch` wraps
 * a fetch once: the request is aborted `ms` after it starts, headers AND body (the timer is left running once the
 * headers arrive, so a body that stalls is cut too; aborting a finished request is a no-op). The rejection is the
 * environment's (the line: shown, never reported, core `isEnvironment`). One helper for every small JSON read (salmon,
 * in-season, run timing, HYDAT day, weather, the manifest recovery); the release files have `fetchResilient`.
 */
import { environmentError, reportFailure } from "@app/core";

export const FEED_READ_MS = 30_000;

export function timedFetch(f: typeof fetch, ms = FEED_READ_MS): typeof fetch {
  return (async (u: Parameters<typeof fetch>[0], i?: Parameters<typeof fetch>[1]) => {
    const ctl = new AbortController();
    let cut = false;
    const timer = setTimeout(() => { cut = true; ctl.abort(); }, ms);
    (timer as { unref?: () => void }).unref?.();
    const outer = i?.signal;
    if (outer?.aborted) ctl.abort(); else outer?.addEventListener("abort", () => ctl.abort(), { once: true });
    // the transport may not honour the signal (the whole point): the abort rejects on its own, racing the request
    const cutWith = new Promise<never>((_, fail) => {
      const stop = () => fail(cut
        ? environmentError(new Error(`timed out after ${Math.round(ms / 1000)} s`))
        : Object.assign(new Error("aborted"), { name: "AbortError" }));
      if (ctl.signal.aborted) stop(); else ctl.signal.addEventListener("abort", stop, { once: true });
    });
    return Promise.race([f(u, { ...i, signal: ctl.signal }), cutWith]);
  }) as typeof fetch;
}

/**
 * (T1692) A BODY THAT CANNOT HANG: the whole of `res`, or the environment's failure `ms` from now. Behind `shareFetch` a
 * request's signal stops at the headers, so `timedFetch` cannot cut a body that stalls; the reader's cancel reaches it.
 */
export async function bodyWithin(res: Response, ms = FEED_READ_MS): Promise<Uint8Array> {
  const reader = res.body?.getReader?.();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const cut = new Promise<never>((_, fail) => {
    timer = setTimeout(() => fail(environmentError(new Error(`timed out after ${Math.round(ms / 1000)} s`))), ms);
  });
  try {
    if (!reader) return new Uint8Array(await Promise.race([res.arrayBuffer(), cut]));
    const parts: Uint8Array[] = [];
    let got = 0;
    for (;;) {
      const { done, value } = await Promise.race([reader.read(), cut]);
      if (done) break;
      parts.push(value); got += value.length;
    }
    const all = new Uint8Array(got);
    let at = 0;
    for (const p of parts) { all.set(p, at); at += p.length; }
    return all;
  } catch (e) {
    // a body that failed by itself answers the cancel with that same failure
    reader?.cancel(e).catch((x: unknown) => { if (x !== e) reportFailure(x); });
    throw e;
  } finally { clearTimeout(timer); }
}
