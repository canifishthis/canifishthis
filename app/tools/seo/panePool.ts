/**
 * T279 — THE RENDER THREADS (how many: build.ts `renderThreads`). The main thread builds the site's model and hubs; each
 * water page is handed to the next free thread (tools/seo/pane-worker.mjs → paneWorker.ts), which renders and checks it and
 * answers with its HTML. One page per thread at a time: a render owns its thread's hook answers.
 * (T917) The page is then compressed and written by the job threads (jobs.ts), and the render thread takes its next page at
 * once. A render thread is not given a page while the job threads have more than `JOB_BACKLOG` pages per thread waiting
 * (the waiting pages' HTML is held here).
 * (T1643) A pane can be drawn before its page is asked for (`draw`): the threads start while the main thread still reads the
 * waters, and `page` takes the pane that is ready.
 */
import { Worker } from "node:worker_threads";
import { storedSize, type PageFacts } from "./compressed";
import type { JobPool } from "./jobs";
import type { PaneCssParts } from "./pane";
import type { ThreadData, ToThread } from "./paneWorker";
import type { WaterMade } from "./site";

type FromThread = { t: "ready" } | { t: "css"; parts: PaneCssParts }
  | { t: "done"; pane?: string; html?: string; facts?: PageFacts; problems?: string[]; error?: string };

type Done = Extract<FromThread, { t: "done" }>;
interface Job { msg: Extract<ToThread, { t: "page" | "pane" }>; done: (m: Done) => void; fail: (e: Error) => void }
/** what an error names: the job without the page's text */
const named = ({ msg: m }: Job): string => (m.t === "page" ? `${m.id} (${m.file})` : m.id);

const JOB_BACKLOG = 4;

export class PanePool {
  private readonly threads: { w: Worker; busy: Job | null; ready: boolean }[] = [];
  private readonly queue: Job[] = [];
  /** the panes asked for ahead of their pages, by water: waiting in `queue`, being drawn, or drawn */
  private readonly ahead = new Map<string, { job: Job; pane: Promise<string> }>();
  private failed: Error | null = null;
  private made = 0;
  private closing = false;
  private told = false;
  private readonly started = Date.now();

  /** `script`: the thread's module (a test gives one that dies) */
  constructor(count: number, private readonly data: ThreadData, private readonly jobs: JobPool,
              script: URL = new URL("./pane-worker.mjs", import.meta.url)) {
    jobs.onIdle = () => this.next();
    for (let i = 0; i < count; i++) {
      const w = new Worker(script, { workerData: data });
      const t = { w, busy: null as Job | null, ready: false };
      // (T917 review) a render thread that ends before close() (no 'error' event) fails its page and every waiting one
      w.on("exit", (code: number) => {
        if (this.closing) return;
        const e = new Error(`seo: a render thread exited (code ${code})${t.busy ? ` on ${named(t.busy)}` : ""}; the build stops`);
        this.failed ??= e; t.busy?.fail(e); t.busy = null; t.ready = false;
        for (const j of this.queue.splice(0)) j.fail(e);
      });
      w.on("message", (m: FromThread) => {
        if (m.t === "ready") { t.ready = true; this.next(); return; }
        if (m.t !== "done") return;
        const job = t.busy!;
        t.busy = null;
        if (m.error) job.fail(new Error(`seo: render thread failed on ${named(job)}: ${m.error}`));
        else job.done(m);
        this.next();
      });
      w.on("error", (err: unknown) => { const e = err instanceof Error ? err : new Error(String(err)); this.failed = e; t.busy?.fail(e); t.busy = null; for (const j of this.queue.splice(0)) j.fail(e); });
      this.threads.push(t);
    }
  }

  private next(): void {
    for (const t of this.threads) {
      if (!t.ready || t.busy || !this.queue.length || this.jobs.waiting > JOB_BACKLOG * this.jobs.size) continue;
      t.busy = this.queue.shift()!;
      t.w.postMessage(t.busy.msg);
    }
  }

  /** `first`: ahead of the waiting jobs (a page whose pane is drawn: it is held here until its thread has made the page) */
  private ask(msg: Job["msg"], first = false): { job: Job; reply: Promise<Done> } {
    let job!: Job;
    const reply = new Promise<Done>((done, fail) => { job = { msg, done, fail }; });
    if (this.failed) job.fail(this.failed);
    else { if (first) this.queue.unshift(job); else this.queue.push(job); this.next(); }
    return { job, reply };
  }

  /** Draw this water's pane now; its page is asked for later (`page`). One that failed ends the build: the next call throws it. */
  draw(id: string): void {
    if (this.failed) throw this.failed;
    const { job, reply } = this.ask({ t: "pane", id });
    const pane = reply.then((m) => m.pane!);
    pane.catch((e: Error) => { this.failed ??= e; });
    this.ahead.set(id, { job, pane });
  }

  /** (T1152) `slugs`: every page's slug by its water, told to each thread once, before its first page */
  async page(id: string, region: string | null, head: string, file: string, slugs: ReadonlyMap<string, string>): Promise<WaterMade> {
    if (!this.told) { this.told = true; for (const t of this.threads) t.w.postMessage({ t: "slugs", slugs } satisfies ToThread); }
    const early = this.ahead.get(id);
    this.ahead.delete(id);
    let pane: string | undefined;
    if (early) {
      const at = this.queue.indexOf(early.job);
      if (at >= 0) this.queue.splice(at, 1);   // no thread has begun it: drawn with its page
      else pane = await early.pane;
    }
    const m = await this.ask({ t: "page", id, region, head, file, ...(pane === undefined ? {} : { pane }) }, pane !== undefined).reply;
    const z = await this.jobs.zip(this.data.out, file, m.html!);
    if (++this.made % 1000 === 0) console.log(`seo: ${this.made} water pages, ${Math.round((Date.now() - this.started) / 1000)} s`);
    return { html: null, size: storedSize(m.facts!, z), problems: m.problems ?? [] };
  }

  /** every thread's part of the shared stylesheet (asked once the pages are done) */
  css(): Promise<PaneCssParts[]> {
    if (this.failed) return Promise.reject(this.failed);
    return Promise.all(this.threads.map((t) => new Promise<PaneCssParts>((res, rej) => {
      const gone = (code: number) => { if (!this.closing) rej(new Error(`seo: a render thread exited (code ${code}) before its part of the stylesheet; the build stops`)); };
      const on = (m: FromThread) => { if (m.t === "css") { t.w.off("message", on); t.w.off("exit", gone); res(m.parts); } };
      t.w.on("message", on);
      t.w.once("exit", gone);
      t.w.postMessage({ t: "css" } satisfies ToThread);
    })));
  }

  async close(): Promise<void> { this.closing = true; await Promise.all(this.threads.map((t) => t.w.terminate())); }
}
