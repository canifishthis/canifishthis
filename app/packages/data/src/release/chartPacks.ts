/**
 * (T1911, owner 2026-12-24: "users should have to download the bathy maps maybe by region") THE DEPTH CHARTS A READER SAVED, by region, on a
 * phone. A region is one file (`charts/region/<r>.pack`) and a table that says where each chart's files stand in it.
 *
 *   on the phone   release/charts/<sha of the table>.json, <sha of the pack>.pack, and saved.json (the record: per region the copy that is whole,
 *                  `had`, and the one being downloaded, `want`). Not a release's: its sweeps name neither this folder nor these files.
 *   download       the table, then the pack, each held to the index's sha256, then the record names it `had`; only then is an older copy deleted.
 *                  So a newer copy that fails, or is stopped, leaves the one a reader has.
 *   app closed     the download stops with the app; what came stays (to the last whole piece, 8 MB), and it goes on at the next start (`start`).
 *   Wi-Fi only     the reader's "Download over mobile data" not on Always holds it too; until that is known (null) it is held.
 *   failure        the row says so and it is reported (W46); it goes on by itself when the line is back, or when the reader presses "Try again".
 *   new charts     the server's files change under the same names, and the index in hand is up to a day old: when what came is not what it names,
 *                  and at "Try again", the server is asked what it holds now (`offered`), and that is what is downloaded.
 */
import { loadOnce, now, reportFailure, type ChartAction, type ChartPack, type ChartSave } from "@app/core";
import { utf8 } from "../regs/blob";
import { sha256HexAsync } from "../sha256";
import type { Device } from "./drivers/install";

const DIR = "release/charts", RECORD = `${DIR}/saved.json`;
export const packPath = (p: ChartPack): string => `${DIR}/${p.sha256}.pack`;
export const tablePath = (p: ChartPack): string => `${DIR}/${p.table}.json`;
/** how often the screen hears of a download's bytes, ms */
const TICK_MS = 500;

export interface ChartSaverNet {
  metered(): boolean;
  /** the line changed: metered or not, up or down */
  watch(on: () => void): void;
  online(): boolean;
}
export interface ChartSaver {
  get(): ReadonlyMap<string, ChartSave>;
  subscribe(on: () => void): () => void;
  /** how often files have been deleted this run: the phone's folders are read again when it moves (the rows change first) */
  freed(): number;
  /** read the record, and go on with what was not finished (once) */
  start(): Promise<void>;
  setWifiOnly(on: boolean | null): void;
  /** `offered`: the region's file as the index names it now (save, update, retry) */
  act(region: string, action: ChartAction, offered: ChartPack | null): Promise<void>;
}

export function chartSaver(d: {
  dev: Pick<Device, "fs" | "stoppable" | "space">;
  /** the table's bytes, whole */
  fetchBytes: (url: string) => Promise<Uint8Array>;
  url: (region: string, what: "pack" | "table") => string;
  /** what the server holds now, asked anew (never an answer in hand); null: not known */
  offered: () => Promise<ReadonlyMap<string, ChartPack> | null>;
  net: ChartSaverNet;
  tick?: number;
}): ChartSaver {
  const { fs } = d.dev, tick = d.tick ?? TICK_MS;
  let saves: ReadonlyMap<string, ChartSave> = new Map();
  let wifiOnly: boolean | null = null;
  let freed = 0;
  /** the server's files are asked for after a restart: until they are known nothing old goes on */
  let asking = true;
  const subs = new Set<() => void>();
  /** the download of a region that runs, to stop it */
  const running = new Map<string, AbortController>();
  /** per region one thing at a time: a download that was stopped ends before the next one touches its file */
  const line = new Map<string, Promise<void>>();
  let writes: Promise<void> = Promise.resolve();

  const told = () => { for (const f of subs) f(); };
  const put = (region: string, s: ChartSave | null) => {
    const next = new Map(saves);
    if (s) next.set(region, s); else next.delete(region);
    saves = next;
    told();
  };
  /** the record as it stands now, whole beside the old one, then in its place */
  const record = (): Promise<void> => {
    const text = JSON.stringify(Object.fromEntries([...saves].map(([r, s]) => [r, { had: s.had, want: s.want }])));
    const w = writes.then(async () => {
      await fs.write(`${RECORD}.part`, new TextEncoder().encode(text));
      await fs.rename(`${RECORD}.part`, RECORD);
    });
    writes = w.catch(() => {});
    return w;
  };
  /** what no record names (a download the app was closed in between two steps): deleted */
  const sweep = async () => {
    const keep = new Set([RECORD]);
    for (const s of saves.values()) for (const p of [s.had, s.want]) if (p) { keep.add(tablePath(p)); keep.add(`${tablePath(p)}.part`); for (const x of ["", ".part", ".part.tail"]) keep.add(`${packPath(p)}${x}`); }
    for (const name of await fs.list?.(DIR) ?? []) if (!keep.has(`${DIR}/${name}`)) await fs.remove(`${DIR}/${name}`);
  };
  const drop = async (p: ChartPack | null, keep: ChartPack | null) => {
    if (!p) return;
    if (p.sha256 !== keep?.sha256) for (const x of ["", ".part", ".part.tail"]) await fs.remove(`${packPath(p)}${x}`);
    if (p.table !== keep?.table) await fs.remove(tablePath(p));
    freed += 1; told();
  };
  const held = () => wifiOnly !== false && d.net.metered();
  const inLine = (region: string, work: () => Promise<void>): Promise<void> => {
    const p = (line.get(region) ?? Promise.resolve()).then(work).catch((e: unknown) => { reportFailure(e); });
    line.set(region, p);
    return p;
  };

  const download = (region: string): Promise<void> => {
    const ctl = new AbortController();
    running.get(region)?.abort();
    running.set(region, ctl);
    return inLine(region, async () => {
      const s = saves.get(region), want = s?.want;
      if (ctl.signal.aborted || !s || !want) return;
      const say = (x: Partial<ChartSave>) => { const c = saves.get(region); if (c && !ctl.signal.aborted) put(region, { ...c, ...x }); };
      try {
        const others = [...running.keys()].reduce((n, r) => { const o = r === region ? null : saves.get(r); return n + (o?.want ? o.want.bytes - o.bytes : 0); }, 0);
        const free = await d.dev.space?.free() ?? null, came = d.dev.space ? await d.dev.space.size(`${packPath(want)}.part`) : 0;
        // room for it beside the others under way, and a little more
        if (free !== null && free < want.bytes - came + others + 30_000_000) { say({ state: "no-room" }); return; }
        say({ state: "downloading", bytes: came });
        if (!await fs.exists(tablePath(want))) {
          const table = await d.fetchBytes(d.url(region, "table"));
          if (await sha256HexAsync(table) !== want.table) throw new Error(`depth charts of region ${region}: the table is not the one the index names`);
          await fs.write(`${tablePath(want)}.part`, table);
          await fs.rename(`${tablePath(want)}.part`, tablePath(want));
        }
        if (ctl.signal.aborted) return;
        let at = 0;
        await d.dev.stoppable(ctl.signal)(d.url(region, "pack"), packPath(want), want, (n) => {
          const t = now();
          if (t - at >= tick) { at = t; say({ bytes: n }); }
        });
        if (ctl.signal.aborted) return;
        const old = saves.get(region)?.had ?? null;
        put(region, { state: "kept", had: want, want: null, bytes: 0 });
        await record();
        await drop(old, want);
      } catch (e) {
        if (ctl.signal.aborted) return;                       // stopped, or held for Wi-Fi: no failure
        say({ state: "failed" });                             // at once: the line may come back while the server is asked
        const fresh = await newer(region, want);
        if (ctl.signal.aborted) return;
        if (fresh) { void take(region, fresh).catch((x: unknown) => { reportFailure(x); }); return; }   // the server changed its files: no failure
        reportFailure(e);
      } finally {
        if (running.get(region) === ctl) running.delete(region);
      }
    });
  };
  /** every unfinished region as the line allows: held on mobile data, else going */
  const follow = () => {
    if (asking) return;
    for (const [region, s] of saves) {
      if (!s.want) continue;
      if (held()) {
        if (s.state !== "downloading") continue;
        running.get(region)?.abort();
        put(region, { ...s, state: "waiting-wifi" });
      } else if (s.state === "waiting-wifi" || (s.state === "failed" && d.net.online())) go(region);
    }
  };
  const go = (region: string) => {
    const s = saves.get(region);
    if (!s?.want) return;
    if (held()) { put(region, { ...s, state: "waiting-wifi" }); return; }
    put(region, { ...s, state: "downloading" });
    void download(region);
  };

  /** the region's file on the server now, when it is another one than `p` */
  const newer = async (region: string, p: ChartPack): Promise<ChartPack | null> => {
    const n = (await d.offered())?.get(region);
    return n && (n.sha256 !== p.sha256 || n.table !== p.table) ? n : null;
  };
  const take = async (region: string, pack: ChartPack) => {
    const s = saves.get(region) ?? null, was = s?.want ?? null;
    if (was && was.sha256 !== pack.sha256) running.get(region)?.abort();
    if (was && was.sha256 !== pack.sha256) {
      await inLine(region, () => drop(was, s!.had));
      if (saves.get(region) !== s) return;                      // stopped, or removed, meanwhile
    }
    put(region, { state: "waiting-wifi", had: s?.had ?? null, want: pack, bytes: was?.sha256 === pack.sha256 ? s!.bytes : 0 });
    await record().catch((e: unknown) => {
      put(region, { ...saves.get(region)!, state: "failed" });
      throw e;
    });
    go(region);
  };

  /** once; again only after a failed one */
  const start = loadOnce(async () => {
    try {
      // its rename deletes the old one first: killed in between, the new one stands beside it
      const at = await fs.exists(RECORD) ? RECORD : await fs.exists(`${RECORD}.part`) ? `${RECORD}.part` : null;
      if (!at) return;
      const said = JSON.parse(utf8(await fs.read(at))) as Record<string, { had: ChartPack | null; want: ChartPack | null }>;
      const size = d.dev.space?.size ?? (async () => 0);
      const read = new Map<string, ChartSave>();
      let lost = at !== RECORD;
      for (const [region, r] of Object.entries(said)) {
        let had = r.had;
        if (had && !(await size(packPath(had)) === had.bytes && await fs.exists(tablePath(had)))) {
          reportFailure(new Error(`depth charts of region ${region}: the saved file is gone or cut short`));
          had = null; lost = true;
        }
        if (had || r.want) read.set(region, { state: r.want ? "waiting-wifi" : "kept", had, want: r.want, bytes: r.want ? await size(`${packPath(r.want)}.part`) : 0 });
      }
      saves = new Map([...read, ...saves]);                   // a press while this was read stands
      told();
      if (lost) await record();
      await sweep().catch((e: unknown) => { reportFailure(e); });
      const open = [...read].filter(([, s]) => s.want).map(([region]) => region);
      if (open.length === 0) return;
      // the server may hold a newer file under the same name: that one is asked for
      const offered = await d.offered();
      for (const region of open) {
        const w = saves.get(region)?.want, n = offered?.get(region);
        if (w && n && n.sha256 !== w.sha256) await take(region, n);
      }
    } finally {
      // whatever came of it, what waits goes on with the line and the setting from here
      asking = false;
      d.net.watch(follow);
      follow();
    }
  });

  return {
    get: () => saves,
    freed: () => freed,
    subscribe: (f) => { subs.add(f); return () => { subs.delete(f); }; },
    start: () => start().catch((e: unknown) => { reportFailure(e); }),
    setWifiOnly: (on) => { if (on !== wifiOnly) { wifiOnly = on; follow(); } },
    act: async (region, action, offered) => {
      try {
        const s = saves.get(region) ?? null;
        if (action === "stop" || action === "remove") {
          if (!s) return;
          running.get(region)?.abort();
          const had = action === "stop" ? s.had : null;
          put(region, had ? { state: "kept", had, want: null, bytes: 0 } : null);
          await record();
          await inLine(region, async () => { await drop(s.want, had); if (!had) await drop(s.had, null); });
          return;
        }
        let pack = offered ?? s?.want;
        if (action === "retry" && s && pack) {
          const asked: ChartSave = { ...s, state: "downloading" };
          put(region, asked);                                   // the press is seen while the server is asked
          pack = await newer(region, pack) ?? pack;
          if (saves.get(region) !== asked) return;              // stopped, or removed, meanwhile
        }
        if (pack) await take(region, pack);
      } catch (e) { reportFailure(e); }
    },
  };
}
