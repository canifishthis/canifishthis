/**
 * (T237) THE REPORT OUTBOX — a problem report the reader sent, POSTed to the report endpoint (the feeds worker's
 * `POST /report`), or kept on the device and sent later. Platform-free: the store (localStorage / a file) and the
 * network's word are injected.
 *
 *   SEND      `send(p)`: KEPT FIRST, in the store (T1961: on a line that never answers, closing the app lost the text), then
 *             POSTed with the rest of the queue, each POST cut after FEED_READ_MS. 2xx → sent and out of the store. Offline (by the device's word, or a network error), a 5xx, a 408 or a
 *             429 (too many from this address) → QUEUED: it stays in the store, and is sent by `flush()`. (T558 item 4) ONLY a
 *             400 or 413 carrying a JSON `error` body, which our worker sends, is a refusal for good (too big,
 *             malformed): said (`reportFailure`) and returned, never queued. Any other answer (a 401, 403, 404, an HTML
 *             page from a proxy or a gateway) is not our worker's word on this report: it stays queued.
 *   FLUSH     `flush()`: every queued report, oldest first; stops at the first one that cannot go yet. The update
 *             service (T231) calls it on each check and the moment the network comes back (`UpdateOptions.outbox`), so
 *             a report made offline goes out with the app's own retry, not a timer of its own.
 *   KEPT      (T558 item 4) a report refused for good while flushing, that no `send()` is waiting on (it was queued
 *             earlier, and the reader was told it would go later), is not dropped: it moves to `refused()`, with the
 *             worker's words, in a store of its own (`refusedStore`), until `dismiss(id)`. The reader's text is not lost.
 *   SHARED    (T1695) two tabs of the website share the two stores: each write reads the list again, adds or takes out only
 *             its own report, by id, and goes on from that list, so a report the other tab queued is never written over.
 *   ROOM      (T1926) a store that refuses a write is asked again at each flush; until it takes the report, `send` answers `kept: false`
 *             and the form says to keep the app open (the app's store makes room first: `spots/reportRoom.ts`).
 *   BIG       (T2171) what `big` names (an answer with a photo) goes after the rest, with longer to arrive, so a photo that can't go holds up no other
 *             answer. At most MAX_BIG wait whole: past that the oldest goes on without its photo (said), as the whole queue is one text, written at every change.
 *   ONCE      a payload carries its own id (made on the device); the endpoint stores by id, so a report re-sent after an
 *             answer was lost is stored once.
 */
import { loadOnceBy, reportFailure, type ReportPayload } from "@app/core";
import { timedFetch } from "../net/timeout";

/** (T2171) what an outbox sends: a problem report, or a clarity answer (an outbox of its own, with its own stores and address) */
export interface Outgoing { readonly id: string; readonly test?: true }

export interface ReportStore { read(): string | null; write(text: string): void }

export type ReportSendResult =
  | { kind: "sent" }
  /** `kept`: on the device, so it outlives the app; false: in memory only, the device would not store it */
  | { kind: "queued"; offline: boolean; kept: boolean }
  | { kind: "refused"; error: string };

type Posted = { kind: "sent" } | { kind: "queued"; offline: boolean } | { kind: "refused"; error: string };

/** (T558 item 4) a queued report the endpoint refused for good after the reader was told it would go later */
export interface RefusedReport<P extends Outgoing = ReportPayload> { readonly report: P; readonly error: string }

export interface ReportOutbox<P extends Outgoing = ReportPayload> {
  send(p: P): Promise<ReportSendResult>;
  /** Send what is queued, oldest first. Resolves with how many went. Never throws. */
  flush(): Promise<number>;
  /** (T2210) Is this one still waiting, and is it on the device (`kept`) or in memory only? null: it has left. */
  held(id: string): { readonly kept: boolean } | null;
  /** Reports waiting on this device. */
  pending(): number;
  /** (T558 item 4) queued reports refused for good while flushing, oldest first: kept for the reader until dismissed */
  refused(): readonly RefusedReport<P>[];
  dismiss(id: string): void;
  subscribe(on: () => void): () => void;
  /** (T1926) Is a report held in memory only, so that a restart of the app would lose it? */
  unsaved(): boolean;
}

/** Kept at most: the oldest are dropped past this (a device that never comes back online must not grow forever). */
const MAX_QUEUED = 50;
/** (T2171) big ones kept whole at most, and how long one may take to arrive. */
const MAX_BIG = 10, BIG_SEND_MS = 120_000;
/** Refused reports kept at most (T558 item 4): the oldest are dropped past this. */
const MAX_REFUSED = 20;

/**
 * (T1695) A list kept in a store another tab may also write. `edit` starts from what the store holds NOW. What this run took
 * out never comes back, and what it could not write is kept in memory, so a store that refuses writes loses nothing.
 */
function sharedList<T>(o: {
  store: ReportStore | undefined; what: string; first: T[]; readable: boolean; id: (x: T) => string;
  parse: (text: string) => T[]; onWriteFailure: (e: unknown) => void;
}) {
  let list = o.first;
  const out = new Set<string>(), unsaved = new Set<string>();
  const fresh = (): T[] => {
    let text: string | null;
    try { text = o.store?.read() ?? null; } catch (e) {
      reportFailure(new Error(`the ${o.what} could not be read again: ${String(e)}`));
      return list;
    }
    if (!text) return list;                      // never written: what is held here is all there is
    const now = o.parse(text), has = new Set(now.map(o.id));
    return [...now.filter((x) => !out.has(o.id(x))), ...list.filter((x) => unsaved.has(o.id(x)) && !has.has(o.id(x)))];
  };
  return {
    get: () => list,
    saved: (id: string) => !unsaved.has(id),
    /** what an earlier write could not store, tried again */
    retry() { if (unsaved.size && o.readable) this.edit((now) => now); },
    /** what the store holds now, another tab's entries too */
    now: () => (o.readable ? fresh() : list),
    edit(f: (now: T[]) => T[]) {
      const was = o.readable ? fresh() : list;
      list = f(was);
      const kept = new Set(list.map(o.id));
      for (const x of was) if (!kept.has(o.id(x))) out.add(o.id(x));
      if (!o.readable) { for (const x of list) unsaved.add(o.id(x)); return; }
      try { o.store?.write(JSON.stringify(list)); unsaved.clear(); } catch (e) {
        for (const x of list) unsaved.add(o.id(x));   // kept in memory for this run
        o.onWriteFailure(e);
      }
    },
  };
}

export function createReportOutbox<P extends Outgoing = ReportPayload>(o: {
  url: string;
  /** (T2171) what it sends, for the words of a failure said to the log; "report" when left out */
  what?: string;
  store?: ReportStore;
  /** (T558 item 4) where reports refused while flushing are kept for the reader (none: kept for this run only) */
  refusedStore?: ReportStore;
  fetch?: typeof fetch;
  online?: () => boolean;
  /** (T291) a tool's build: every report it sends is tagged `test` (the staging worker stores those apart and ignores them) */
  test?: boolean;
  /** (T2171) which are big, and one without what makes it so */
  big?: { is(p: P): boolean; slim(p: P): P };
}): ReportOutbox<P> {
  const it = o.what ?? "report";
  const raw: typeof fetch = o.fetch ?? ((u: RequestInfo | URL, i?: RequestInit) => fetch(u, i));
  const f = timedFetch(raw), slow = timedFetch(raw, BIG_SEND_MS), isBig = (p: P) => o.big?.is(p) ?? false;
  /** a store's text, or `undefined` when the read itself failed (said): then that store is never written this run, so
   *  what it holds is not overwritten with an empty list (T558 W3's rule, here on the device) */
  const readStore = (s: ReportStore | undefined, what: string): string | null | undefined => {
    try { return s?.read() ?? null; } catch (e) { reportFailure(new Error(`the ${it} ${what} could not be read: ${String(e)}`)); return undefined; }
  };
  /** a stored list, or [] when the text is not one (said: it is not a list the outbox wrote, so it is replaced) */
  const parseList = (t: string | null | undefined, what: string): unknown[] => {
    if (!t) return [];
    try {
      const v: unknown = JSON.parse(t);
      if (Array.isArray(v)) return v;
    } catch { /* not JSON: said below */ }
    reportFailure(new Error(`the ${it} ${what} held no list; it is started again`));
    return [];
  };
  const dropped = (what: string, ids: readonly string[]) => {
    if (ids.length) reportFailure(new Error(`the ${it} ${what} was full: dropped ${ids.join(", ")}`));
  };
  const queueText = readStore(o.store, "outbox");
  const refusedText = readStore(o.refusedStore, "refused list");
  const queued = (t: string | null | undefined) => parseList(t, "outbox")
    .filter((p): p is P => !!p && typeof (p as P).id === "string");
  const refusals = (t: string | null | undefined) => parseList(t, "refused list").filter((x): x is RefusedReport<P> =>
    !!x && typeof (x as RefusedReport<P>).error === "string" && !!(x as RefusedReport<P>).report && typeof (x as RefusedReport<P>).report.id === "string");
  const queue0 = queued(queueText), refused0 = refusals(refusedText);
  dropped("outbox", queue0.slice(0, -MAX_QUEUED).map((p) => p.id));
  dropped("refused list", refused0.slice(0, -MAX_REFUSED).map((x) => x.report.id));
  const queue = sharedList({ store: o.store, what: `${it} outbox`, first: queue0.slice(-MAX_QUEUED), readable: queueText !== undefined,
    id: (p) => p.id, parse: queued, onWriteFailure: () => { /* kept in memory for this run */ } });
  const refused = sharedList({ store: o.refusedStore, what: `${it} refused list`, first: refused0.slice(-MAX_REFUSED), readable: refusedText !== undefined,
    id: (x) => x.report.id, parse: refusals, onWriteFailure: reportFailure });
  const listeners = new Set<() => void>();
  const tell = () => { for (const l of [...listeners]) l(); };

  /** one POST: sent, retry later, or refused for good */
  async function post(p: P): Promise<Posted> {
    if (o.online && !o.online()) return { kind: "queued", offline: true };
    let r: Response;
    try {
      r = await (isBig(p) ? slow : f)(o.url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(p) });
    } catch {
      return { kind: "queued", offline: true };
    }
    if (r.ok) return { kind: "sent" };
    if (r.status !== 400 && r.status !== 413) return { kind: "queued", offline: false };
    try {
      const j = (await r.json()) as { error?: unknown };
      if (typeof j?.error === "string") {
        const error = j.error;
        reportFailure(new Error(`the ${it} endpoint refused ${it} ${p.id} for good (HTTP ${r.status}): ${error}`));
        return { kind: "refused", error };
      }
    } catch { /* no JSON body: not our worker's refusal */ }
    return { kind: "queued", offline: false };
  }

  /** ids a `send()` is waiting on while it flushes the queue: a refusal of one of these is answered by that send */
  const waiting = new Set<string>();
  /** refused for good while flushing, by report id, for a waiting `send` (the report is no longer queued) */
  const refusedNow = new Map<string, string>();
  /** the reports being POSTed right now: never dropped by the cap under them */
  const posting = new Set<string>();
  /** past MAX_BIG the oldest big ones lose what makes them big, never the one just sent or being POSTed (said) */
  const slimOld = (keep: string) => {
    const out: string[] = [];
    queue.edit((now) => {
      let over = now.filter(isBig).length - MAX_BIG;
      return now.map((q) => {
        if (over <= 0 || !isBig(q) || q.id === keep || posting.has(q.id)) return q;
        over--; out.push(q.id);
        return o.big!.slim(q);
      });
    });
    if (out.length) reportFailure(new Error(`the ${it} outbox held too many photos: ${out.join(", ")} go without theirs`));
  };
  /** add one at the end; past MAX_QUEUED drop the oldest that no send() waits on and no POST holds (said) */
  const enqueue = (p: P) => {
    const out: string[] = [];
    queue.edit((now) => {
      let next = [...now, p];
      while (next.length > MAX_QUEUED) {
        const i = next.findIndex((q) => !waiting.has(q.id) && !posting.has(q.id) && q.id !== p.id);
        if (i < 0) break;
        out.push(next[i]!.id);
        next = [...next.slice(0, i), ...next.slice(i + 1)];
      }
      return next;
    });
    dropped("outbox", out);
    if (isBig(p)) slimOld(p.id);
    tell();
  };
  /** the run under way, of the small ones and of the big: at most one of each */
  const runs = loadOnceBy<boolean, { sent: number; stopped: boolean }>();
  /** why the last run stopped with a report still queued: no line, or an answer that says later */
  let stoppedOffline = false;
  const run = (big: boolean) => {
    const next = () => queue.get().find((q) => isBig(q) === big);
    return runs.get(big, async () => {
      if (!next()) await null;   // `forget` below must come after it is held
      let sent = 0;
      // over in the same breath as its last look at the queue: one added just after starts a run of its own
      try { for (let gone = next(); gone; gone = next()) {
        // the report POSTed is the one taken out, by id: a send() may add to the queue while it is in flight
        const { id } = gone, report = gone;
        posting.add(id);
        let r: Posted;
        try { r = await post(report); } finally { posting.delete(id); }
        if (r.kind === "queued") { stoppedOffline = r.offline; return { sent, stopped: true }; }
        // sent, or refused for good (never sendable): either way it leaves the queue
        // (written last: a stop in between leaves it queued, never lost)
        if (r.kind === "sent") sent++;
        else if (waiting.has(id)) refusedNow.set(id, r.error);
        else {
          // queued earlier: the reader was told it would go later, so it is kept for them, never dropped
          const error = r.error;
          refused.edit((now) => {
            const all = [...now.filter((x) => x.report.id !== id), { report: big ? o.big!.slim(report) : report, error }];
            dropped("refused list", all.slice(0, -MAX_REFUSED).map((x) => x.report.id));
            return all.slice(-MAX_REFUSED);
          });
          tell();
        }
        queue.edit((now) => now.filter((q) => q.id !== id));
        tell();
      }
      return { sent, stopped: false }; } finally { runs.forget(big); }
    });
  };
  return {
    async send(p0) {
      const p = o.test ? { ...p0, test: true as const } : p0;
      // after the reports already queued, in order
      waiting.add(p.id);
      enqueue(p);
      // answered once it has left the queue: what still goes after it (another's photo) is not waited for
      let off = () => {};
      const left = new Promise<void>((ok) => { off = this.subscribe(() => { if (!queue.get().some((q) => q.id === p.id)) ok(); }); });
      try {
        await Promise.race([this.flush(), left]);
      } finally {
        off();
        waiting.delete(p.id);
      }
      const why = refusedNow.get(p.id);
      refusedNow.delete(p.id);
      if (why !== undefined) return { kind: "refused", error: why };
      // (T1695) another tab over the same store may have POSTed it, and kept its refusal
      const there = refused.now().find((x) => x.report.id === p.id);
      if (there) {
        refused.edit((now) => now.filter((x) => x.report.id !== p.id));
        return { kind: "refused", error: there.error };
      }
      return queue.get().some((q) => q.id === p.id) ? { kind: "queued", offline: stoppedOffline, kept: queue.saved(p.id) }
        : { kind: "sent" };
    },
    flush() {
      queue.retry();
      // the big ones have a run of their own, after the rest: a small one made while a photo is on its way passes it
      return run(false).then(async (small) => (small.stopped || !queue.get().some(isBig) ? small.sent : small.sent + (await run(true)).sent));
    },
    held: (id) => (queue.get().some((q) => q.id === id) ? { kept: queue.saved(id) } : null),
    pending: () => queue.get().length,
    refused: () => refused.get(),
    dismiss(id) {
      if (!refused.get().some((x) => x.report.id === id)) return;
      refused.edit((now) => now.filter((x) => x.report.id !== id));
      tell();
    },
    unsaved: () => queue.get().some((p) => !queue.saved(p.id)),
    subscribe(on) { listeners.add(on); return () => { listeners.delete(on); }; },
  };
}

/** A report id: random, 16 hex characters (the endpoint's key; not a secret). */
export function reportId(rand: () => number = Math.random): string {
  let s = "";
  for (let i = 0; i < 16; i++) s += Math.floor(rand() * 16).toString(16);
  return s;
}
