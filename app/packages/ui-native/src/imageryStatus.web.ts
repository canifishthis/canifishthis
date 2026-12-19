/**
 * (T1415) The probe's one request on the web: `fetch`, `no-store` (a browser cache cannot answer for a network that is
 * gone), aborted after `timeoutMs`. Typed by `imageryStatus.d.ts`; the phone's twin is `imageryStatus.native.ts`.
 */
export async function imageryStatus(url: string, timeoutMs: number): Promise<{ status: number | undefined; why: string }> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(url, { cache: "no-store", signal: ctl.signal });
    return { status: r.status, why: `HTTP ${r.status}` };
  } catch (e) {
    return { status: undefined, why: ctl.signal.aborted ? `no answer in ${timeoutMs} ms` : e instanceof Error ? e.message : String(e) };
  } finally {
    clearTimeout(t);
  }
}
