// (T1582, owner 2026-12-14 "D: every part named") THE OFFLINE MAPS PAGE'S TOTAL AGAINST THE PHONE: More > Offline maps, the page's
// "Storage used" and the rows of "Where the storage goes" read from the screen, then the app stopped and its folders measured as
// root (lib/storage.mjs, as Android's Storage page counts User data): the page within 1 MB of the phone, and the rows adding up to the
// page's total (each row is rounded to 0.1 MB: within 0.1 MB per row). Writes offline-total.json. Not in `all`.
//   node app/tools/testbed/run.mjs offline-total      (a kept device: reinstall only)
import fs from 'node:fs';
import path from 'node:path';
import { coldStart, toMap } from './common.mjs';
import { measure, storageLine } from '../lib/storage.mjs';
import { pageRows, pageTotalMb, within } from '../lib/offline-total.mjs';

export const offlineTotal = {
  id: 'offline-total',
  inAll: false,
  title: 'T1582: Offline maps "Storage used" within 1 MB of the phone\'s User data, the rows adding up to it',
  async run(ctx) {
    const d = ctx.device;
    let seen;
    await ctx.step('More > Offline maps: the total and the list', async () => {
      await coldStart(ctx); await toMap(ctx);
      ctx.flow('tab', { TAB: 'More' }); await d.sleep(1500);
      ctx.flow('scroll-to', { TEXT: 'Offline maps' });
      ctx.flow('tap-text', { TEXT: 'Offline maps' });
      await ctx.until(() => ctx.hasId('offline-breakdown'), { ms: 30_000, what: 'the list "Where the storage goes" (offline-breakdown)' });
      await d.sleep(1500);
      const rows = [];
      for (let i = 0; i < 6; i++) {            // the list is longer than the screen: read it while scrolling, each row once
        for (const r of pageRows([...d.screenText()])) if (!rows.some((x) => x.name === r.name)) rows.push(r);
        d.sh('input swipe 540 2000 540 900 400'); await d.sleep(700);
      }
      for (let i = 0; i < 6; i++) { d.sh('input swipe 540 900 540 2200 300'); await d.sleep(300); }
      seen = { totalMb: pageTotalMb([...d.screenText()]), rows };
      return `page: ${seen.totalMb.toFixed(1)} MB; ${rows.length} rows: ${rows.map((r) => `${r.name} ${r.mb}`).join(', ')}`;
    });
    await ctx.step('the app stopped, its folders measured: within 1 MB, the rows add up', async () => {
      d.stop();
      const m = await measure(d);
      const phoneMb = (m.data_kb * 1024) / 1e6;
      const sum = seen.rows.reduce((n, r) => n + r.mb, 0);
      const gap = Math.abs(seen.totalMb - phoneMb);
      const A = { file: [0, 0, 0], dir: [0, 0, 0] };      // count, bytes, blocks
      for (const l of String(m.assets || '').split('\n')) { const t = l.trim().split(' '); const n = t.length; const k = t.slice(0, n - 3).join(' ').startsWith('regular') ? 'file' : t.slice(0, n - 3).join(' ') === 'directory' ? 'dir' : null; if (k) { A[k][0]++; A[k][1] += +t[n - 3]; A[k][2] += +t[n - 2] * +t[n - 1]; } }
      console.log('map-assets: ' + JSON.stringify(A));
      fs.writeFileSync(path.join(ctx.dir, 'offline-total.json'), JSON.stringify({ page: seen, phone: m, phoneMb, gapMb: gap, rowsSumMb: sum }, null, 2));
      try { within(seen.totalMb, phoneMb); } catch (e) { throw new Error(`${e.message} (${storageLine(m)}; external ${m.ext_kb} kB)`); }
      const rowGap = Math.abs(sum - seen.totalMb);
      if (rowGap > 0.1 * seen.rows.length) throw new Error(`the rows add up to ${sum.toFixed(1)} MB, the total says ${seen.totalMb.toFixed(1)} MB`);
      return `page ${seen.totalMb.toFixed(1)} MB, phone ${phoneMb.toFixed(1)} MB (${gap.toFixed(2)} MB apart); rows add up to ${sum.toFixed(1)} MB; ${storageLine(m)}`;
    });
  },
};
