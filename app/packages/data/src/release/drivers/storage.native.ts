/** (T1582) The phone's folders, walked: see `storage.d.ts`. */
import { Directory, File, Paths } from "expo-file-system";
import type { PhoneStorage } from "@app/core";

type Entry = Directory | File;

/**
 * What an entry takes on the phone, as the system counts it. Android counts allocated 4 KiB blocks, which is what "User data" in
 * its Storage page and `du` report. Measured on the test phones (`stat`, 783 entries of the map's pictures folder): a file takes its
 * bytes rounded up to whole blocks plus one more block (an empty file takes one block, a 3.5 KB file two, a 16 KB file five), and a
 * folder takes two blocks. The iPhone is counted in bytes, as the app's folders hold them. A phone whose file system counts
 * differently is not measured: this is Android's own rule as seen on the phones we test on.
 */
let blockOf = 4096;

/** The space under one entry (0 when it is not there). A size the phone cannot give is an error, never a zero. */
function bytesOf(e: Entry): number {
  if (!e.exists) return 0;
  const block = blockOf > 1 ? blockOf : 0;
  if (e instanceof Directory) return 2 * block + e.list().reduce((n, c) => n + bytesOf(c), 0);
  const n = (e as { size: number | null }).size;
  if (typeof n !== "number") throw new Error(`the size of ${e.uri} could not be read`);
  return blockOf > 1 ? Math.ceil(n / blockOf) * blockOf + block : n;
}

const sum = (xs: readonly Entry[]) => xs.reduce((n, e) => n + bytesOf(e), 0);
const children = (d: Directory): Entry[] => (d.exists ? d.list() : []);
const named = (e: Entry) => decodeURIComponent(e.uri.replace(/\/+$/, "").split("/").pop() ?? "");

/** Everything the app keeps: its data folder less what Android and iOS count as cache. */
function totalOf(root: Directory, iphone: boolean): number {
  const skip = iphone ? new Set(["tmp"]) : new Set(["cache", "code_cache"]);
  let n = 0;
  for (const e of children(root)) {
    if (skip.has(named(e))) continue;
    if (iphone && named(e) === "Library" && e instanceof Directory) {
      n += sum(children(e).filter((c) => named(c) !== "Caches"));
    } else n += bytesOf(e);
  }
  // Android counts the app's folder on shared storage in "User data" too (its cache is counted there as well, as the test bed does)
  if (!iphone) n += bytesOf(new Directory(`file:///storage/emulated/0/Android/data/${named(root)}`));
  return n;
}

export const readPhoneStorage: (() => PhoneStorage) | null = () => {
  const docs = new Directory(Paths.document);
  const root = docs.parentDirectory;
  const iphone = named(docs) === "Documents";
  blockOf = iphone ? 1 : 4096;
  const release = new Directory(docs, "release");
  const ofRelease = children(release);
  // the release folders (each set's manifest; an older app's set's data files too) and (T1590) the shared store of data files
  const regs = sum(ofRelease.filter((e) => /^r-/.test(named(e)) || named(e) === "data"));
  const basemap = sum(ofRelease.filter((e) => named(e) === "basemap"));
  let tiles = 0, pictures = 0;
  for (const version of children(new Directory(release, "tiles"))) {
    if (!(version instanceof Directory)) { tiles += bytesOf(version); continue; }
    for (const e of children(version)) {
      if (e instanceof Directory && /^map-assets/.test(named(e))) pictures += bytesOf(e); else tiles += bytesOf(e);
    }
  }
  const book = sum(children(docs).filter((e) => e instanceof File && /^synopsis-.*\.pdf$/.test(named(e))));
  const charts = sum(ofRelease.filter((e) => named(e) === "charts"));
  // Mapbox keeps its own store: beside the app's files on Android, in Application Support on the iPhone
  const mapbox = [new Directory(docs, ".mapbox"), new Directory(root, "Library", "Application Support", ".mapbox")]
    .filter((d) => d.exists);
  const inMapbox = (name: string) => sum(mapbox.map((d) => new Directory(d, name)));
  const reading: PhoneStorage = {
    total: totalOf(root, iphone), regs, tiles, basemap, pictures, book, charts,
    // (T1584) kept gzipped; the plain file is what an older app left until the next fetch
    runTiming: bytesOf(new File(docs, "feeds", "runtiming.json.gz")) + bytesOf(new File(docs, "feeds", "runtiming.json")),
    gauges: bytesOf(new File(docs, "spots", "gauge-history.json")),
    mapCache: inMapbox("map_data"), satellite: inMapbox("tile_store"),
  };
  // a folder counted twice, or the files changing while they are walked: said, never trimmed to fit
  const parts = reading.regs + reading.tiles + reading.basemap + reading.pictures + reading.book + reading.runTiming
    + reading.gauges + reading.charts + reading.mapCache + reading.satellite;
  if (parts > reading.total) throw new Error(`the parts hold ${parts} bytes, more than the ${reading.total} the phone holds`);
  return reading;
};
