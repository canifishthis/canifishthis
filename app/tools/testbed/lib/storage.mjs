// (T1576) WHAT FILLS THE APP'S STORAGE ON THE PHONE, measured as root (`adb root`: the test-bed APK is not debuggable,
// so `run-as` is refused). Android's Storage page splits it as App size (the APK and its native code, /data/app), User
// data (/data/data/<app> without its cache/ and code_cache/, plus /sdcard/Android/data/<app>) and Cache. Here each of those,
// and every folder inside user data to `DEPTH` deep that holds at least `MIN_KB`, so a step names where the megabytes are.
//   measure(device) -> { app_kb, data_kb, cache_kb, ext_kb, total_kb, folders: [{ path, kb }] }

export const DEPTH = 5;
export const MIN_KB = 1024;

/** `du -k` output ("<kb>\t<path>" per line) as rows, biggest first; a line that is not that shape is an error (never skipped). */
export function parseDu(text) {
  const rows = [];
  for (const line of text.split('\n').map((l) => l.trim()).filter(Boolean)) {
    const m = /^(\d+)\s+(\/.+)$/.exec(line);
    if (!m) throw new Error(`du: a line that is not "<kb> <path>": ${line}`);
    rows.push({ path: m[2], kb: Number(m[1]) });
  }
  return rows.sort((a, b) => b.kb - a.kb || a.path.localeCompare(b.path));
}

/** The kilobytes `du -sk` reports for one path (0 when the path is not there: said by the shell as "No such file"). */
export function kbOf(text) {
  if (/No such file/.test(text) && !/^\d+\s/m.test(text)) return 0;
  const rows = parseDu(text.split('\n').filter((l) => !/No such file/.test(l)).join('\n'));
  return rows.reduce((s, r) => s + r.kb, 0);
}

/** The split Android's Storage page shows, from the three du readings. Cache = cache/ + code_cache/; user data = the rest. */
export function split({ appKb, dataKb, cacheKb, extKb }) {
  const user = dataKb - cacheKb + extKb;
  return { app_kb: appKb, data_kb: user, cache_kb: cacheKb, ext_kb: extKb, total_kb: appKb + user + cacheKb };
}

// (T1576 review) decimal MB, as Android's Storage page and the app's Offline maps page count (du's kB are 1024 bytes)
const mb = (kb) => ((kb * 1024) / 1e6).toFixed(1);

/** One line for a report: "app 78.6 MB · user data 610.0 MB · cache 25.7 MB · total 714.3 MB". */
export function storageLine(m) {
  return `app ${mb(m.app_kb)} MB · user data ${mb(m.data_kb)} MB · cache ${mb(m.cache_kb)} MB · total ${mb(m.total_kb)} MB`;
}

/** (T1581) Mapbox's store of saved satellite (files/.mapbox/tile_store) in one reading: "tile_store 152.2 MB"; a folder
 *  under MIN_KB is not listed, so it reads "under 1.0 MB". */
export function tileStoreLine(m) {
  const f = m.folders.find((r) => r.path === `${m.root}/files/.mapbox/tile_store`);
  return f ? `tile_store ${mb(f.kb)} MB` : `tile_store under ${mb(MIN_KB)} MB`;
}

/** The folders as a markdown table (path relative to the app's data folder, MB). */
export function foldersTable(m, root) {
  const rows = m.folders.map((f) => `| ${f.path.replace(root, '.') || '.'} | ${mb(f.kb)} |`);
  return ['| folder | MB |', '|---|---|', ...rows].join('\n');
}

/** Measure, as root. `device` is lib/device.mjs; it is put back to unrooted after (other scenarios expect that). */
export async function measure(device) {
  const app = device.APP_ID;
  // (T1581) `adb root` restarts adbd, and once in a while its connection closes under it ("unable to connect for root:
  // closed", seen 2026-12-14 right after the app was stopped): tried again, said, at most three times, then the error
  for (let i = 1; ; i++) {
    try { device.adb(['root'], { timeout: 30_000 }); break; } catch (e) {
      if (i === 3) throw e;
      console.log(`  measure: adb root failed (try ${i} of 3): ${e instanceof Error ? e.message : e}; again`);
      await device.sleep(3000); device.adb(['wait-for-device'], { timeout: 60_000 });
    }
  }
  await device.sleep(3000); device.adb(['wait-for-device'], { timeout: 60_000 });
  try {
    const root = `/data/data/${app}`;
    const sh = (c) => device.sh(`${c} 2>&1`);
    const appKb = kbOf(sh(`du -sk /data/app/*/${app}-*`));
    const dataKb = kbOf(sh(`du -sk ${root}`));
    const cacheKb = kbOf(sh(`du -sk ${root}/cache`)) + kbOf(sh(`du -sk ${root}/code_cache`));
    const extKb = kbOf(sh(`du -sk /sdcard/Android/data/${app}`));
    const folders = [
      ...parseDu(sh(`du -k -d ${DEPTH} ${root}`)),
      ...(extKb ? parseDu(sh(`du -k -d ${DEPTH} /sdcard/Android/data/${app}`)) : []),
    ].filter((r) => r.kb >= MIN_KB);
    // the biggest single files (a folder total hides whether it is one file or many)
    const files = sh(`find ${root} /sdcard/Android/data/${app} -type f -size +4096k -exec ls -l {} + 2>/dev/null`).trim();
    // (T1582) how the map's pictures folder is counted: files, folders, and the bytes vs the 512-byte blocks the file system reports
    const assets = sh(`find ${root}/files/release/tiles -path '*map-assets*' \\( -type f -o -type d \\) -exec stat -c '%F %s %b %B' {} +`);
    const look = sh(`ls -laR /sdcard/Android/data/${app}/files 2>&1 | head -40`);   // (T1582) what is in the app's shared-storage folder
    return { root, ...split({ appKb, dataKb, cacheKb, extKb }), folders, files, assets, look };
  } finally {
    try { device.adb(['unroot'], { timeout: 30_000 }); device.adb(['wait-for-device'], { timeout: 60_000 }); } catch { /* was not root */ }
  }
}
