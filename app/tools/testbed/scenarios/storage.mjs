// (T1576) WHAT FILLS THE APP'S STORAGE, step by step, as the owner's phone got there (owner 2026-12-14: user data 610 MB,
// "Where"): the app's folders measured as root (lib/storage.mjs) as found; on the live release; with one satellite area
// saved (a whole short river, More > Offline maps); a BIG update staged beside the set in use, applied (the app restarts
// onto it), and the next launch (where the old set is pruned, boot.ts); back on the live release. Writes
// storage-steps.json + storage-steps.md in the run's folder (storage.json is storage-size's, the report's). Put back: the area removed, the Map base, the live release.
//   node app/tools/testbed/run.mjs storage      (a kept device: reinstall only; writes the staging test/ channel)
//   STORAGE_Q / STORAGE_ROW: the river saved (default Mamquam River); STORAGE_UPDATE=0 skips the update steps.
import fs from 'node:fs';
import path from 'node:path';
import { checkNow, coldStart, openLog, openWater, toBackground, toMap } from './common.mjs';
import { foldersTable, measure, storageLine } from '../lib/storage.mjs';
import { SAVE_SIZE_LINE } from '../lib/app-words.mjs';

const Q = process.env.STORAGE_Q ?? 'Mamquam';
const ROW = process.env.STORAGE_ROW ?? '.*Mamquam River.*';

export const storage = {
  id: 'storage',
  inAll: false,
  title: 'T1576: the app\'s storage by folder, through a satellite save and a big release update',
  async run(ctx) {
    const d = ctx.device;
    const seen = [];
    const take = async (label) => {
      const m = await measure(d);
      seen.push({ label, ...m });
      fs.writeFileSync(path.join(ctx.dir, 'storage-steps.json'), JSON.stringify(seen, null, 2));
      fs.writeFileSync(path.join(ctx.dir, 'storage-steps.md'), seen.map((s) =>
        `## ${s.label}\n\n${storageLine(s)}\n\n${foldersTable(s, s.root)}\n\nFiles over 4 MB:\n\n\`\`\`\n${s.files}\n\`\`\`\n`).join('\n'));
      return storageLine(m);
    };
    const offlinePage = async () => {
      await toMap(ctx);
      ctx.flow('tab', { TAB: 'More' }); await d.sleep(1500);
      ctx.flow('scroll-to', { TEXT: 'Offline maps' });
      ctx.flow('tap-text', { TEXT: 'Offline maps' }); await d.sleep(3000);
    };
    const removeAreas = async () => {
      await offlinePage();
      ctx.flow('scroll-to', { TEXT: '.*Wi-Fi only' });
      for (let i = 0; i < 5 && ctx.hasId('offline-imagery'); i++) { ctx.flow('tap-text', { TEXT: 'Remove' }); await d.sleep(2500); }
      if (ctx.hasId('offline-imagery')) throw new Error('a saved area could not be removed');
    };
    const applyStaged = async () => {
      await ctx.waitText(/Release, staged/, 20 * 60_000);
      const staged = await take('update staged beside the set in use (not yet applied)');
      await toMap(ctx); await toBackground(ctx); d.launch();
      openLog(ctx);
      await ctx.waitText(/Release, applied/, 60_000);
      return staged;
    };

    await ctx.step('as found (the app not started)', async () => { d.stop(); return take('as found'); }, { stop: true });

    await ctx.step('opened on Wi-Fi, holding the live release', async () => {
      await d.net('wifi'); d.link('full', 'none');
      await ctx.resetChannel();
      await coldStart(ctx, { ms: 180_000 });
      openLog(ctx);
      await checkNow(ctx, /Release, (unchanged|changed)/);
      if (ctx.device.screenText().some((w) => /Release, changed/.test(w))) await applyStaged();
      d.stop(); return take('live release, no area saved');
    }, { stop: true });

    await ctx.step('one satellite area saved (a whole river)', async () => {
      await coldStart(ctx);
      await removeAreas();
      await toMap(ctx);
      ctx.flow('layers-satellite');
      ctx.flow('tap-text', { TEXT: 'Done' });
      await openWater(ctx, { q: Q, row: ROW, view: 'map' });
      await ctx.until(() => ctx.hasId('satellite-home-rail'), { ms: 20_000, what: 'the save row (satellite-home-rail)' });
      ctx.flow('tap-id', { ID: 'satellite-home-rail' });
      ctx.flow('tap-id', { ID: 'satellite-block-main' });
      await ctx.until(() => d.screenText().some((w) => SAVE_SIZE_LINE.test(w)), { ms: 60_000, what: 'the save window\'s size line' });
      const estimate = d.screenText().find((w) => SAVE_SIZE_LINE.test(w));
      ctx.flow('tap-id', { ID: 'corridor-save-download' }); await d.sleep(3000);
      await offlinePage();
      ctx.flow('scroll-to-id', { ID: 'offline-imagery' }); await d.sleep(1000);   // the area rows are under the region list
      await ctx.until(() => ctx.hasId('offline-imagery'), { ms: 30_000, what: 'the satellite area rows (offline-imagery)' });
      await ctx.until(() => d.screenText().some((w) => /^Kept on this device · /.test(w) || /Download failed/.test(w)),
        { ms: 15 * 60_000, every: 5000, what: 'Kept on this device' });
      if (d.screenText().some((w) => /Download failed/.test(w))) throw new Error('the satellite download failed');
      const row = d.screenText().filter((w) => /^Kept on this device · |MB/.test(w)).join(' | ');
      d.stop();
      return `estimate "${estimate}" · ${row} · ${await take(`one satellite area saved (${Q})`)}`;
    }, { stop: true });

    if (process.env.STORAGE_UPDATE !== '0') {
      await ctx.step('a BIG update (the basemap moves): staged, then applied', async () => {
        const target = ctx.updates('big').data_release;
        await coldStart(ctx);
        openLog(ctx);
        // a cold start checks by itself: the update may be staged before Check now is pressed (seen 2026-12-14)
        await checkNow(ctx, /Release, (changed|staged)/, 20 * 60_000);
        const staged = await applyStaged();
        d.stop();
        return `${target} · staged: ${staged} · applied: ${await take(`big update ${target} applied (first launch on it)`)}`;
      });
      await ctx.step('the next launch (the old set pruned)', async () => {
        await coldStart(ctx); await d.sleep(20_000); d.stop();
        return take('next launch after the update');
      });
      await ctx.step('back on the live release (a second big download)', async () => {
        ctx.updates('reset');
        await coldStart(ctx);
        openLog(ctx);
        ctx.flow('updates-log-action', { ACTION: 'clear' });
        await checkNow(ctx, /Release, (changed|staged)/, 20 * 60_000);
        await applyStaged();
        await coldStart(ctx); await d.sleep(20_000); d.stop();
        return take('back on the live release, next launch');
      });
    }

    await ctx.step('put back: the area removed, the Map base', async () => {
      await coldStart(ctx);
      await removeAreas();
      await toMap(ctx);
      ctx.flow('tap-text', { TEXT: 'Choose layers.*' }); await d.sleep(1200);
      ctx.flow('tap-id', { ID: 'option-ground\\.map' }); await d.sleep(800);
      ctx.flow('tap-text', { TEXT: 'Done' }); await d.sleep(1500);
      d.stop();
      return take('put back (area removed)');
    });
    // (T1576) measured 2026-12-14: Remove drops the engine's region, but its tiles stayed in files/.mapbox/tile_store (145 MB);
    // the next launch says whether they go later by themselves
    await ctx.step('the next launch after Remove: are the area\'s tiles still kept?', async () => {
      await coldStart(ctx); await d.sleep(30_000); d.stop();
      return take('next launch after Remove');
    });
  },
};

// (T1576) THE APP'S SIZE FOR THE RELEASE SPEED REPORT: one reading, as the app stands, after the bench (`make rc` step speed runs
// `run.mjs tab-times speed storage-size` on a fresh install of the live release). Writes storage.json (one entry), which
// speed-report.mjs turns into the size rows. The app is stopped first, so nothing is mid-write.
export const storageSize = {
  id: 'storage-size',
  inAll: false,
  title: 'T1576: the app\'s size on the phone (app, user data, cache), for the release report',
  async run(ctx) {
    await ctx.step('the app\'s size, as it stands', async () => {
      ctx.device.stop();
      const m = await measure(ctx.device);
      fs.writeFileSync(path.join(ctx.dir, 'storage.json'), JSON.stringify([{ label: 'after the bench', ...m }], null, 2));
      return storageLine(m);
    });
  },
};
