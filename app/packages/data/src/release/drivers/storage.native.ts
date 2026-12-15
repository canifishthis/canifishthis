/** (T1582) The phone's folders, walked: see `storage.d.ts`. */
import { Directory, File, Paths } from "expo-file-system";
import type { PhoneStorage } from "@app/core";

type Entry = Directory | File;

/**
 * What an entry takes on the phone, as the system counts it. Android counts allocated 4 KiB blocks (a file of 100 bytes takes
 * 4096, a folder takes one block), which is what "User data" in its Storage page and `du` report: the map's 632 small glyph
 * files are 11 MB of bytes and 17 MB of blocks. The iPhone is counted in bytes, as the app's folders hold them.
 */
let blockOf = 4096;

/** The space under one entry (0 when it is not there). A size the phone cannot give is an error, never a zero. */
function bytesOf(e: Entry): number {
  if (!e.exists) return 0;
  if (e instanceof Directory) return (blockOf > 1 ? blockOf : 0) + e.list().reduce((n, c) => n + bytesOf(c), 0);
  const n = (e as { size: number | null }).size;
  if (typeof n !== "number") throw new Error(`the size of ${e.uri} could not be read`);
  return n === 0 ? 0 : Math.ceil(n / blockOf) * blockOf;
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
  return n;
}

export const readPhoneStorage: (() => PhoneStorage) | null = () => {
  const docs = new Directory(Paths.document);
  const root = docs.parentDirectory;
  const iphone = named(docs) === "Documents";
  blockOf = iphone ? 1 : 4096;
  const release = new Directory(docs, "release");
  const ofRelease = children(release);
  const regs = sum(ofRelease.filter((e) => /^r-/.test(named(e))));
  const basemap = sum(ofRelease.filter((e) => named(e) === "basemap"));
  let tiles = 0, pictures = 0;
  for (const version of children(new Directory(release, "tiles"))) {
    if (!(version instanceof Directory)) { tiles += bytesOf(version); continue; }
    for (const e of children(version)) {
      if (e instanceof Directory && /^map-assets/.test(named(e))) pictures += bytesOf(e); else tiles += bytesOf(e);
    }
  }
  const book = sum(children(docs).filter((e) => e instanceof File && /^synopsis-.*\.pdf$/.test(named(e))));
  // Mapbox keeps its own store: beside the app's files on Android, in Application Support on the iPhone
  const mapbox = [new Directory(docs, ".mapbox"), new Directory(root, "Library", "Application Support", ".mapbox")]
    .filter((d) => d.exists);
  const inMapbox = (name: string) => sum(mapbox.map((d) => new Directory(d, name)));
  const reading: PhoneStorage = {
    total: totalOf(root, iphone), regs, tiles, basemap, pictures, book,
    runTiming: bytesOf(new File(docs, "feeds", "runtiming.json")),
    gauges: bytesOf(new File(docs, "spots", "gauge-history.json")),
    mapCache: inMapbox("map_data"), satellite: inMapbox("tile_store"),
  };
  // a folder counted twice, or the files changing while they are walked: said, never trimmed to fit
  const parts = reading.regs + reading.tiles + reading.basemap + reading.pictures + reading.book + reading.runTiming
    + reading.gauges + reading.mapCache + reading.satellite;
  if (parts > reading.total) throw new Error(`the parts hold ${parts} bytes, more than the ${reading.total} the phone holds`);
  return reading;
};
