/**
 * (T1911) THE PHONE'S SAVED DEPTH CHARTS: the one saver (`@app/data/release` `chartSaver`) over the phone's files, and a chart's file out of a
 * saved region (`savedChartFile`), so a lake of that region needs no line. Imported only by `*.native.ts` files.
 */
import { File, FileMode, Paths } from "expo-file-system";
import { depthChartFile, reportOnce, type ChartPack } from "@app/core";
import { fetchResilient, type DepthChartSource } from "@app/data";
import { chartSaver, packPath, tablePath, type ChartSaver } from "@app/data/release";
import { device } from "@app/data/release/platform";
import { chartHasher } from "../chartHasher";
import { connectivity } from "../../connectivity";

let one: ChartSaver | null = null;
const subs = new Set<() => void>();
export const savedCharts = { subscribe(f: () => void): () => void { subs.add(f); return () => { subs.delete(f); }; } };

/** the saver, made and started at the first ask: with the app, so what was not finished goes on */
export function startChartSaver(source: DepthChartSource): ChartSaver {
  if (one) return one;
  const dev = device(fetch, chartHasher())!;                  // a phone always has one; the native module hashes, off the screen's thread
  one = chartSaver({
    dev, fetchBytes: (url) => fetchResilient(url, { attempts: 3 }),
    url: (region, what) => source.url(depthChartFile[what](region)),
    offered: async () => (await source.latest(true))?.packs ?? null,
    net: { metered: () => connectivity.metered?.() ?? false, online: () => connectivity.online(),
           watch: (on) => { connectivity.watchMetered?.(on); if (connectivity.watches) connectivity.subscribe(on); } },
  });
  one.subscribe(() => { for (const f of subs) f(); });
  void one.start();
  return one;
}

type Table = Readonly<Record<string, readonly [at: number, bytes: number]>>;
/** the tables read this run, by their own sha: one file never changes */
const tables = new Map<string, Table>();
const inDocuments = (path: string) => new File(Paths.document, path);
function tableOf(p: ChartPack): Table {
  const known = tables.get(p.table);
  if (known) return known;
  const t = (JSON.parse(inDocuments(tablePath(p)).textSync()) as { files: Table }).files;
  tables.set(p.table, t);
  return t;
}

/** A chart's file out of a saved region, laid in the cache folder: its address; null: no saved region holds it. */
export function savedChartFile(name: string): string | null {
  for (const [, s] of one?.get() ?? []) {
    if (!s.had) continue;
    try {
      const at = tableOf(s.had)[name];
      if (!at) continue;
      // named by its region's copy, so a newer copy's file is another one
      const f = new File(Paths.cache, `depth-chart-${s.had.sha256.slice(0, 12)}-${name.replace("/", "-")}`);
      if (f.exists && f.size === at[1]) return f.uri;
      const from = inDocuments(packPath(s.had)).open(FileMode.ReadOnly);
      try {
        from.offset = at[0];
        const bytes = from.readBytesSync(at[1]);
        if (bytes.length !== at[1]) throw new Error(`${name}: ${bytes.length} of ${at[1]} bytes in the saved region`);
        f.writeSync(bytes);
      } finally { from.close(); }
      return f.uri;
    } catch (e) { reportOnce(`charts ${s.had.sha256}`, e); }                         // then it comes over the line, as for a region not saved
  }
  return null;
}
