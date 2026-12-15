// (T1582, owner 2026-12-14 "D: every part named") iPHONE: THE OFFLINE MAPS PAGE'S TOTAL AGAINST THE PHONE. More > Offline maps: the
// page's "Storage used" and the rows read from the screen, then the app container's files measured from the Mac (every file's bytes,
// less tmp and Library/Caches, as the app counts): the page within 1 MB. Writes offline-total.json. Not in `all`.
//   node app/tools/testbed/run-ios.mjs offline-total-ios      (session-ios.sh: n1_iphone_mapbox, installed over only)
import fs from 'node:fs';
import path from 'node:path';
import { dataDir } from '../lib/device-ios.mjs';
import { pageRows, pageTotalMb, within } from '../lib/offline-total.mjs';

/** Bytes of every file under `dir` (no links followed), leaving out the folders named in `skip` (paths). */
function bytes(dir, skip, out = { n: 0 }) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (skip.includes(p)) continue;
    if (e.isDirectory()) bytes(p, skip, out); else if (e.isFile()) out.n += fs.statSync(p).size;
  }
  return out.n;
}

export const offlineTotalIos = {
  id: 'offline-total-ios',
  inAll: false,
  title: 'T1582: Offline maps "Storage used" within 1 MB of the app container on the iPhone',
  async run(ctx) {
    const d = ctx.device;
    const words = () => [...d.screenText()];
    let seen;
    await ctx.step('More > Offline maps: the total and the list', async () => {
      await ctx.ios.coldStart(ctx, { ms: 300_000 }); await d.sleep(3000);
      for (let i = 0; i < 3 && !words().includes('Refresh data'); i++) { ctx.flow('tab', { TAB: 'More' }); await d.sleep(2500); }   // the tap sometimes lands before the tab bar answers
      if (!words().includes('Refresh data')) throw new Error('the More page did not open after 3 taps');
      ctx.flow('scroll-to', { TEXT: 'Offline maps' });
      ctx.flow('tap-text', { TEXT: 'Offline maps' });
      await ctx.until(() => d.hasId('offline-breakdown'), { ms: 30_000, what: 'the list "Where the storage goes" (offline-breakdown)' });
      await d.sleep(2000);
      const rows = [];
      const take = () => { for (const r of pageRows(words())) if (!rows.some((x) => x.name === r.name)) rows.push(r); };
      take();
      const totalMb = pageTotalMb(words());      // the total is at the top: read it before scrolling
      ctx.flow('scroll-to', { TEXT: '(?i)map by region' }); await d.sleep(1000); take();
      seen = { totalMb, rows };
      return `page: ${seen.totalMb.toFixed(1)} MB; ${rows.length} rows seen: ${rows.map((r) => `${r.name} ${r.mb}`).join(', ')}`;
    });
    await ctx.step('the container measured: within 1 MB of the page', async () => {
      d.stop(); await d.sleep(3000);
      const container = dataDir();           // the app's container: Documents, Library, tmp
      const phoneMb = bytes(container, [path.join(container, 'tmp'), path.join(container, 'Library', 'Caches')]) / 1e6;
      const stores = [];
      const find = (dir) => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name);
        if (e.isDirectory()) { if (e.name === '.mapbox') stores.push(path.relative(container, p)); else find(p); } } };
      find(container);
      const gap = Math.abs(seen.totalMb - phoneMb);
      fs.writeFileSync(path.join(ctx.dir, 'offline-total.json'), JSON.stringify({ page: seen, phoneMb, gapMb: gap, mapboxStores: stores }, null, 2));
      within(seen.totalMb, phoneMb);
      return `page ${seen.totalMb.toFixed(1)} MB, container ${phoneMb.toFixed(1)} MB (${gap.toFixed(2)} MB apart); Mapbox store at: ${stores.join(', ') || 'none found'}`;
    });
  },
};
