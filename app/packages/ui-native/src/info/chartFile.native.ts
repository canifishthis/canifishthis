/**
 * (T1910, NATIVE) — a depth chart's files in the cache folder (about 100 KB each; out of a saved region when there is one, T1911), so a chart looked at once opens again with no line, and
 * a chart to read in the app's own PDF viewer (`regs/PdfViewer.native.tsx`: pinch, back closes it). `chartFile.web.ts` is the browser's.
 */
import { Directory, File, Paths } from "expo-file-system";
import { loadOnceBy, now, reportFailure } from "@app/core";
import { fetchResilient } from "@app/data";
import { showPdf } from "../regs/pdfView";
import { isChartFile } from "./chartBytes";
import { savedChartFile } from "./native/chartPacks";

/** the making its address names (core `depthChartsMade`): a chart made again is another file here */
const madeOf = (url: string): string => { const v = /[?&]v=([0-9a-f]+)$/.exec(url)?.[1]; return v ? `${v}-` : ""; };
/** a copy older than this is asked for again, and kept when it cannot be had */
const OLD_MS = 30 * 24 * 60 * 60_000;

/** one read of a file at a time: two would write the same `.part` */
const under = loadOnceBy<string, string>();
export const chartFile = (name: string, url: string): Promise<string> =>
  under.get(name, () => read(name, url).finally(() => under.forget(name)));

/** (T1911) a small picture of the menu: out of a saved region, else over the line */
export const chartPicture = (name: string, url: string): string => savedChartFile(name) ?? url;

async function read(name: string, url: string): Promise<string> {
  const saved = savedChartFile(name);
  if (saved) return saved;
  const called = `depth-chart-${madeOf(url)}${name.replace("/", "-")}`, f = new File(Paths.cache, called);
  const had = f.exists;
  /** the same file of another making, or from before the address said which */
  const others = () => new Directory(Paths.cache).list().filter((e): e is File => e instanceof File && e.name !== called
    && /^depth-chart-(?:[0-9a-f]{8}-)?(.*)$/.exec(e.name)?.[1] === name.replace("/", "-"));
  if (had && now() - (f.modificationTime ?? 0) < OLD_MS) return f.uri;
  try {
    const bytes = await fetchResilient(url, { attempts: had ? 1 : 2 });
    if (!isChartFile(name, bytes)) throw new Error(`${url}: not a chart file`);
    // written beside it, then moved: a half-written file is never taken for the chart
    const part = new File(Paths.cache, `${called}.part`);
    if (part.exists) part.delete();
    await part.write(bytes);
    await part.move(f, { overwrite: true });
    for (const o of others()) try { o.delete(); } catch (e) { reportFailure(e); }
  } catch (e) {
    const older = had ? f : others()[0];
    if (!older) throw e;
    reportFailure(e);                                        // the older copy is shown
    return older.uri;
  }
  return f.uri;
}

export async function openDepthChart({ sheet, url, title }: { readonly sheet: string; readonly url: string; readonly title: string },
                                     wanted: () => boolean): Promise<void> {
  const uri = await chartFile(`pdf/${sheet}.pdf`, url);
  if (wanted()) showPdf(uri, 1, title);
}
