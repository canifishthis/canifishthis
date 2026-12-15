// (T1576) WHAT FILLS THE APP'S STORAGE, step by step, as the owner's phone got there (owner 2026-12-14: user data 610 MB,
// "Where"): the app's folders measured as root (lib/storage.mjs) as found; on the live release; with one satellite area
// saved (a whole short river, More > Offline maps); a BIG update staged beside the set in use, applied (the app restarts
// onto it), and the next launch (where the old set is pruned, boot.ts); back on the live release. Writes
// storage-steps.json + storage-steps.md in the run's folder (storage.json is storage-size's, the report's). Put back: the area removed, the Map base, the live release.
// (T1581) Remove frees an area's pictures at once: a second river saved beside the first, then removed; Mapbox's store
// (files/.mapbox/tile_store) measured right after, and the first area checked whole: its Offline maps size unchanged, and
// in airplane mode its satellite drawn as before (the same picture, not a flat fill). The last Remove (put back) leaves the
// store near 0 at once.
//   node app/tools/testbed/run.mjs storage      (a kept device: reinstall only; writes the staging test/ channel)
//   STORAGE_Q / STORAGE_ROW: the river saved and kept (default Mamquam River); STORAGE_Q2 / STORAGE_ROW2: the one saved
//   beside it and removed (default Stawamus River); STORAGE_AT: lon,lat on the first river for the airplane pictures;
//   STORAGE_UPDATE=0 skips the update steps.
import fs from 'node:fs';
import path from 'node:path';
import { checkNow, coldStart, openLog, openWater, toBackground, toMap } from './common.mjs';
import { foldersTable, measure, storageLine, tileStoreLine } from '../lib/storage.mjs';
import { SAVE_SIZE_LINE } from '../lib/app-words.mjs';
import { blankShare, BLANK_AT } from '../lib/screen.mjs';
import { changed, readPng } from '../lib/png.mjs';

const Q = process.env.STORAGE_Q ?? 'Mamquam';
const ROW = process.env.STORAGE_ROW ?? '.*Mamquam River.*';
const Q2 = process.env.STORAGE_Q2 ?? 'Stawamus';
const ROW2 = process.env.STORAGE_ROW2 ?? '.*Stawamus River.*';
// a point on the first river (corridor-save's camera point, on the Mamquam)
const AT = (process.env.STORAGE_AT ?? '-122.926884,49.702973').split(',').map(Number);
/** (T1581) the kept area's picture may move this share of its pixels at most (the clock, a label redrawn), never more */
const SAME_AT = 0.05;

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
    const link = (u) => d.sh(`am start -a android.intent.action.VIEW -d '${u}' ${d.APP_ID} >/dev/null`);
    const rowsOf = (re) => d.screenText().filter((w) => re.test(w));
    /** save a whole river's satellite from its Map tab; resolves once Offline maps shows every area kept */
    const saveArea = async (q, row) => {
      await openWater(ctx, { q, row, view: 'map' });
      await ctx.until(() => ctx.hasId('satellite-home-rail'), { ms: 20_000, what: 'the save row (satellite-home-rail)' });
      ctx.flow('tap-id', { ID: 'satellite-home-rail' });
      ctx.flow('tap-id', { ID: 'satellite-block-main' });
      await ctx.until(() => d.screenText().some((w) => SAVE_SIZE_LINE.test(w)), { ms: 60_000, what: 'the save window\'s size line' });
      const estimate = d.screenText().find((w) => SAVE_SIZE_LINE.test(w));
      ctx.flow('tap-id', { ID: 'corridor-save-download' }); await d.sleep(3000);
      await offlinePage();
      ctx.flow('scroll-to-id', { ID: 'offline-imagery' }); await d.sleep(1000);   // the area rows are under the region list
      await ctx.until(() => ctx.hasId('offline-imagery'), { ms: 30_000, what: 'the satellite area rows (offline-imagery)' });
      await ctx.until(() => d.screenText().some((w) => /^Kept on this device · /.test(w) || /Download failed/.test(w))
                            && !d.screenText().some((w) => /Downloading|Waiting/.test(w)),
        { ms: 15 * 60_000, every: 5000, what: 'Kept on this device' });
      if (d.screenText().some((w) => /Download failed/.test(w))) throw new Error('the satellite download failed');
      return estimate;
    };
    /** (T1581) the first area in airplane mode, at its river: the picture file */
    const keptShot = async (name) => {
      await d.net('offline'); await d.sleep(6000);
      try {
        await toMap(ctx);
        link(`canifishthis://testbed/camera?lon=${AT[0]}&lat=${AT[1]}&zoom=13`); await d.sleep(10_000);
        return d.screenshot(path.join(ctx.dir, `T1581-${name}.png`));
      } finally { await d.net('wifi'); }
    };
    /** the map's middle (clear of the search bar above and the day bar and sheet below) */
    const mapBox = (img) => ({ x0: 0, y0: Math.round(img.h * 0.25), x1: img.w, y1: Math.round(img.h * 0.6) });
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
      const estimate = await saveArea(Q, ROW);
      const row = d.screenText().filter((w) => /^Kept on this device · |MB/.test(w)).join(' | ');
      d.stop();
      return `estimate "${estimate}" · ${row} · ${await take(`one satellite area saved (${Q})`)}`;
    }, { stop: true });

    // (T1581) a second area beside the first, removed: its pictures go at once, the first keeps every one
    let keptBefore = null;
    await ctx.step(`a second area saved beside the first (${Q2}); the first drawn in airplane mode`, async () => {
      await coldStart(ctx);
      const estimate = await saveArea(Q2, ROW2);
      keptBefore = { rows: rowsOf(/^Remove: /), shot: await keptShot('kept-before') };
      d.stop();
      const m = await take(`two areas saved (${Q}, ${Q2})`);
      return `estimate "${estimate}" · ${keptBefore.rows.join(' | ')} · ${tileStoreLine(seen.at(-1))} · ${m}`;
    }, { stop: true });

    await ctx.step(`the second area removed: its pictures freed at once, the first kept whole`, async () => {
      await coldStart(ctx);
      await offlinePage();
      ctx.flow('scroll-to', { TEXT: '.*Wi-Fi only' });
      ctx.flow('tap-text', { TEXT: `Remove: ${ROW2}` });
      await ctx.until(() => rowsOf(/^Remove: /).length === keptBefore.rows.length - 1, { ms: 30_000, what: `the ${Q2} row gone` });
      await d.sleep(5000);
      const rows = rowsOf(/^Remove: /);
      d.stop();
      const before = seen.at(-1);
      await take(`the second area removed (${Q2}), right after`);
      const after = seen.at(-1);
      await coldStart(ctx);
      const shot = await keptShot('kept-after');
      const [a, b] = [readPng(keptBefore.shot), readPng(shot)];
      const moved = changed(a, b, mapBox(a));
      const flat = blankShare(b, mapBox(b)).share;
      const kept = keptBefore.rows.filter((r) => !new RegExp(`^Remove: ${ROW2}`).test(r));
      const line = `tile_store ${tileStoreLine(before)} → ${tileStoreLine(after)} · kept rows ${rows.join(' | ')} · the kept area's picture moved ${(moved * 100).toFixed(1)} %, flat ${(flat * 100).toFixed(1)} %`;
      if (JSON.stringify(rows) !== JSON.stringify(kept)) throw new Error(`the kept area's row changed: ${kept.join(' | ')} → ${rows.join(' | ')} (${line})`);
      if (flat >= BLANK_AT) throw new Error(`the kept area does not draw in airplane mode (${line})`);
      if (moved > SAME_AT) throw new Error(`the kept area draws differently after the Remove (${line})`);
      d.stop();
      return line;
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
      const m = await take('put back (area removed)');
      return `${tileStoreLine(seen.at(-1))} · ${m}`;
    });
    // (T1576) measured 2026-12-14: Remove dropped the engine's region, but its tiles stayed in files/.mapbox/tile_store
    // (145 MB) past the next launch; (T1581) Remove now frees them at once, and the next launch keeps it so
    await ctx.step('the next launch after Remove: are the area\'s tiles still kept?', async () => {
      await coldStart(ctx); await d.sleep(30_000); d.stop();
      const m = await take('next launch after Remove');
      return `${tileStoreLine(seen.at(-1))} · ${m}`;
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
