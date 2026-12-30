/**
 * The shared declaration for `./install` (P11): the device a release is INSTALLED on, or null.
 *
 *   install.native.ts   expo-file-system under `documentDirectory` (not the cache directory, which the OS may purge):
 *                       the `ReleaseFs` `install`/`update` swap a pointer in, `fetchVerified` for the data files, and
 *                       `rangedDownload` into `.part` files for the tiles (resumable across a crash).
 *   install.web.ts      null: the web installs nothing. It reads lazily over the network into Cache Storage, and a
 *                       browser cannot reliably hold 1.45 GB of map (MINIMAL-PACKAGING §5).
 */
import type { Download, DownloadTo, LookBytes, ReleaseFs } from "../install";
import type { Background, BackgroundNative, BgItem } from "../bgDownload";
import type { DeviceSpace } from "../boot";
import type { Rebuild } from "../patch";

export interface Device {
  fs: ReleaseFs;
  /** A data file's raw bytes, verified (they are small: ≤ 7 MB). */
  download: Download;
  /** A file too big to hold, streamed to disk by ranges and verified off it. */
  toDisk: DownloadTo;
  /** (T1911) `toDisk` for a file the reader chose to save, by the app itself: it can be stopped, and goes on from what came. */
  stoppable(signal: AbortSignal): DownloadTo;
  /** The file:// uri of a folder under the install root (the opener opens files in place there). */
  dirUri(path: string): string;
  /** The file:// uri of a file under the install root (the map reads the installed tiles and mask from it). */
  fileUri(path: string): string;
  /**
   * (T298) The system's downloader, when the app has one (Android): `queue` hands it every big file of a set at once,
   * so they download with the app closed. `metered` false: they wait for an unmetered network.
   */
  background?: { queue(items: BgItem[], metered: boolean, fresh?: boolean): Promise<void>; forget?(): Promise<void>;
                 /** (T1109) a file on its way, and the reader's "Try again now" (`Background`) */
                 state?: Background["state"]; tryNow?: Background["tryNow"] };
  /** (T2091) `download` and `toDisk` from what the system's downloader finished, and nothing else: a start with no signal. */
  finished?: { download: Download; toDisk: DownloadTo };
  /**
   * (T738) What the device holds of each big file now (the finished file, its `.part`, its system download): the install
   * counts the big files' bytes from the first moment with it, not from each one's turn (`tally.ts`).
   */
  look?: LookBytes;
  /** (T722 F9) free bytes and what a file holds: the space check before a release download */
  space?: DeviceSpace;
  /** (T1447) rebuild the new tile archive from the held one and a patch, held to the manifest's sha256 (`patch.ts`) */
  rebuild?: Rebuild;
}

export declare function device(fetchImpl?: typeof fetch, bg?: BackgroundNative | null): Device | null;
