// (T1581) PROOF, iPHONE: Remove frees a satellite area's pictures at once, the Android `storage` scenario's T1581 half.
// Two whole rivers saved (Mamquam, then Stawamus beside it), the second removed: Mapbox's store (the app container's
// `.mapbox/tile_store`, its files' bytes read from the Mac) right after, and the first area's Offline maps row unchanged; then the
// first removed: the store near 0 at once. No airplane-mode picture: the simulator shares the Mac's network and cannot go
// offline (`device-ios.mjs` net). Not in `all`.
//   node app/tools/testbed/run-ios.mjs storage-ios      (session-ios.sh: n1_iphone_mapbox, installed over only)
import fs from 'node:fs';
import path from 'node:path';
import { SAVE_SIZE_LINE } from '../lib/app-words.mjs';
import { dataDir } from '../lib/device-ios.mjs';

const KEEP = { q: process.env.STORAGE_Q ?? 'Mamquam', line: process.env.STORAGE_ROW ?? '.*Mamquam River.*' };
const DROP = { q: process.env.STORAGE_Q2 ?? 'Stawamus', line: process.env.STORAGE_ROW2 ?? '.*Stawamus River.*' };
const words = (d) => [...d.screenText()];

/** Every folder and file under `dir` (no links followed). */
function walk(dir, out = { dirs: [], bytes: 0 }) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { out.dirs.push(p); walk(p, out); } else if (e.isFile()) out.bytes += fs.statSync(p).size;
  }
  return out;
}
/** Mapbox's TileStore folder in the app's container, and its size in decimal MB (the files' bytes). */
function tileStore() {
  const found = walk(dataDir()).dirs.filter((p) => path.basename(p) === 'tile_store' && p.includes('.mapbox'));
  if (found.length !== 1) throw new Error(`Mapbox's tile_store: ${found.length} folders found in the app's container, not 1 (${found.join(', ')})`);
  return walk(found[0]).bytes / 1e6;
}
const mb = (v) => `${v.toFixed(1)} MB`;

export const storageIos = {
  id: 'storage-ios',
  inAll: false,
  title: 'T1581: Remove frees a satellite area\'s pictures at once on the iPhone; the area kept beside it stays',
  async run(ctx) {
    const d = ctx.device;
    const offlinePage = async () => {
      ctx.flow('tab', { TAB: 'More' }); await d.sleep(1500);
      ctx.flow('scroll-to', { TEXT: 'Offline maps' });
      ctx.flow('tap-text', { TEXT: 'Offline maps' }); await d.sleep(2000);
      ctx.flow('scroll-to', { TEXT: '.*Wi-Fi only' }); await d.sleep(1000);   // the page's foot: its area rows are above
    };
    /** the Satellite-by-area rows' Remove buttons (by testID; on iOS a button's name is its spoken words): "id: words" */
    const removeButtons = () => d.nodes().filter((n) => n.id.startsWith('offline-act-imagery-')).map((n) => `${n.id}: ${n.desc || n.text}`);
    const removeOf = (line) => {
      const hit = removeButtons().filter((b) => new RegExp(line).test(b.slice(b.indexOf(': ') + 2)));
      if (hit.length !== 1) throw new Error(`${hit.length} Remove buttons for ${line}, not 1: ${removeButtons().join(' | ')}`);
      ctx.flow('tap-id', { ID: hit[0].slice(0, hit[0].indexOf(': ')) });
    };
    const save = async ({ q, line }) => {
      await ctx.ios.coldStart(ctx, { ms: 300_000 }); await d.sleep(3000);
      ctx.flow('search', { Q: q }); await d.sleep(2000);
      ctx.flow('open-result', { LINE: line });
      await ctx.until(() => d.hasId('water-back'), { ms: 30_000, what: 'the water page (water-back)' });
      ctx.flow('tap-id', { ID: 'water-view-map' });
      await ctx.until(() => d.hasId('satellite-home-rail'), { ms: 20_000, what: 'the save row (satellite-home-rail)' });
      ctx.flow('tap-id', { ID: 'satellite-home-rail' });
      ctx.flow('tap-id', { ID: 'satellite-block-main' });
      await ctx.until(() => words(d).some((w) => SAVE_SIZE_LINE.test(w)), { ms: 60_000, what: 'the window\'s size line' });
      const estimate = words(d).find((w) => SAVE_SIZE_LINE.test(w));
      ctx.flow('tap-id', { ID: 'corridor-save-download' }); await d.sleep(3000);
      await d.sleep(3000);
      await ctx.ios.coldStart(ctx, { ms: 300_000 }); await d.sleep(3000);   // the water page hides the tab bar: back to the map
      await offlinePage();
      await ctx.until(() => words(d).some((w) => /^Kept on this device · /.test(w) || /Download failed/.test(w))
                            && !words(d).some((w) => /Downloading|Waiting/.test(w)),
                      { ms: 15 * 60_000, every: 5000, what: 'Kept on this device' });
      if (words(d).some((w) => /Download failed/.test(w))) throw new Error('the download failed');
      return estimate;
    };

    await ctx.step('setup: light; an earlier run\'s areas removed', async () => {
      d.appearance('light');
      await ctx.ios.coldStart(ctx, { ms: 600_000 }); await d.sleep(4000);
      await offlinePage();
      for (let i = 0; i < 5 && d.hasId('offline-imagery'); i++) {
        const act = d.screenText().ids.find((x) => x.startsWith('offline-act-imagery-'));
        if (!act) throw new Error('no Remove button (offline-act-imagery-…) on screen');
        ctx.flow('tap-id', { ID: act }); await d.sleep(4000);
      }
      if (d.hasId('offline-imagery')) throw new Error('an earlier area could not be removed');
      await d.sleep(5000);
      return `tile_store ${mb(tileStore())}`;
    }, { stop: true });

    let kept = null;
    await ctx.step(`two areas saved (${KEEP.q}, then ${DROP.q} beside it)`, async () => {
      const a = await save(KEEP);
      const b = await save(DROP);
      kept = removeButtons().filter((b) => !new RegExp(DROP.line).test(b));
      if (kept.length !== 1) throw new Error(`not one kept area beside ${DROP.q}: ${removeButtons().join(' | ')}`);
      return `estimates "${a}", "${b}" · ${removeButtons().join(' | ')} · tile_store ${mb(tileStore())}`;
    }, { stop: true });

    await ctx.step(`${DROP.q} removed: its pictures freed at once, ${KEEP.q} kept as it was`, async () => {
      const before = tileStore();
      removeOf(DROP.line);
      await ctx.until(() => removeButtons().length === kept.length, { ms: 30_000, what: `the ${DROP.q} row gone` });
      await d.sleep(5000);
      const after = tileStore();
      const rows = removeButtons();
      const line = `tile_store ${mb(before)} → ${mb(after)} · kept ${rows.join(' | ')}`;
      if (JSON.stringify(rows) !== JSON.stringify(kept)) throw new Error(`the kept area's row changed: ${kept.join(' | ')} → ${rows.join(' | ')} (${line})`);
      return line;
    }, { stop: true });

    await ctx.step(`${KEEP.q} removed too: the store near 0 at once`, async () => {
      const before = tileStore();
      removeOf(KEEP.line);
      await ctx.until(() => !d.hasId('offline-imagery'), { ms: 30_000, what: 'the Satellite by area rows gone' });
      await d.sleep(5000);
      return `tile_store ${mb(before)} → ${mb(tileStore())}`;
    });
  },
};
