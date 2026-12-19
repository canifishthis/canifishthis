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
//   STORAGE_UPDATE=0 skips the update steps; STORAGE_DRAW=0 skips the airplane pictures (each kept-area line then says
//   so: the kept area is checked by its row and the store's size alone). (T1594) STORAGE_OUTSIDE: lon,lat far from every
//   saved area for the online check (default -122.5,49.6; off skips); STORAGE_OUTSIDE_ZOOMS: its zooms (default 11,14).
import fs from 'node:fs';
import path from 'node:path';
import { checkNow, coldStart, openLog, openWater, toBackground, toMap } from './common.mjs';
import { foldersTable, measure, storageLine, tileStoreLine } from '../lib/storage.mjs';
import { SAVE_SIZE_LINE } from '../lib/app-words.mjs';
import { changed, readPng } from '../lib/png.mjs';

const Q = process.env.STORAGE_Q ?? 'Mamquam';
const ROW = process.env.STORAGE_ROW ?? '.*Mamquam River.*';
const Q2 = process.env.STORAGE_Q2 ?? 'Stawamus';
const ROW2 = process.env.STORAGE_ROW2 ?? '.*Stawamus River.*';
// a point on the first river (corridor-save's camera point, on the Mamquam)
const AT = (process.env.STORAGE_AT ?? '-122.926884,49.702973').split(',').map(Number);
/** (T1594) a point far from every saved area, online; STORAGE_OUTSIDE=off skips; and how much the Corridors ground may differ there */
const OUTSIDE = process.env.STORAGE_OUTSIDE === 'off' ? null : (process.env.STORAGE_OUTSIDE ?? '-122.5,49.6').split(',').map(Number);
const OUTSIDE_AT = 0.05;
/** (T1594) the zooms of that check: z11, the first saved zoom (T1541 saw the url source go past its area there), and z14 */
const OUTSIDE_ZOOMS = (process.env.STORAGE_OUTSIDE_ZOOMS ?? '11,14').split(',').filter(Boolean).map(Number);
/** (T1581) the kept area's picture may move this share of its pixels at most (the clock, a label redrawn), never more */
const SAME_AT = 0.05;
/** (T1581) offline, the Corridors picture of the kept area differs from the Map ground's by at least this share of the
 *  map's middle: the saved satellite drawn (the outline alone moves a few %) */
const SAT_AT = 0.15;
/** (T1581) STORAGE_PHASE: all (default); keep (stop once the kept area is checked: it stays saved, for the next session,
 *  which boots the emulator again); after-reboot (no saves: the kept area measured as found and checked, then put back);
 *  two-out (both areas saved, then removed in a row: each Remove frees, and the store ends empty) */
const PHASE = process.env.STORAGE_PHASE ?? 'all';
if (!['all', 'keep', 'after-reboot', 'two-out'].includes(PHASE)) throw new Error(`STORAGE_PHASE=${PHASE}: not all, keep, after-reboot or two-out`);
/** (T1581) an empty tile store measured 3.0 MB (Android) and 4.7-4.8 MB; a river's pictures are 80-150 MB */
const EMPTY_STORE_MB = 10;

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
    /** (T1581) what each Remove freed, as the app logs it (saver.ts: `[corridor] {"removed","freed"|"freeFailed"}`) */
    const freedLines = () => d.logcatTag('ReactNativeJS').filter((l) => /\[corridor\] \{"removed"/.test(l))
      .map((l) => l.slice(l.indexOf('{'))).join(' ');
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
      let wifiBack = 0;
      await ctx.until(async () => {
        const text = d.screenText();
        // (T1635) the emulator's Wi-Fi dropped to mobile data while the Wi-Fi-only save waits (the app is right to wait):
        // Wi-Fi back on as a reader would, at most once a minute, and said in the log
        if (text.some((w) => /Waiting for Wi-Fi/.test(w)) && d.netState() === 'MOBILE' && Date.now() - wifiBack > 60_000) {
          wifiBack = Date.now();
          console.log('[storage] the emulator fell to mobile data during the save: Wi-Fi back on (T1635)');
          await d.net('wifi').catch((e) => console.log(`[storage] Wi-Fi not back: ${e.message}`));
          return false;
        }
        return text.some((w) => /^Kept on this device · /.test(w) || /Download failed/.test(w))
               && !text.some((w) => /Downloading|Waiting/.test(w));
      }, { ms: 15 * 60_000, every: 5000, what: 'Kept on this device' });
      if (d.screenText().some((w) => /Download failed/.test(w))) throw new Error('the satellite download failed');
      return estimate;
    };
    /** the map's middle (clear of the search bar and the offline notice above, the day bar and sheet below) */
    const mapBox = (img) => ({ x0: 0, y0: Math.round(img.h * 0.3), x1: img.w, y1: Math.round(img.h * 0.8) });
    /** the two grounds this scenario picks, as literal ids (the static check reads each testID whole) */
    const GROUND_ID = { map: 'option-ground\\.map', corridors: 'option-ground\\.corridors' };
    /** (T1581, as t1541-shots does it) in airplane mode: a ground chosen, the camera sent twice to `at`, the picture file */
    const groundShot = async (name, ground, at, zoom = 14) => {
      await toMap(ctx);
      ctx.flow('tap-text', { TEXT: 'Choose layers.*' }); await d.sleep(1200);
      ctx.flow('scroll-to-id', { ID: GROUND_ID[ground] }); await d.sleep(800);
      ctx.flow('tap-id', { ID: GROUND_ID[ground] }); await d.sleep(2000);
      ctx.flow('tap-text', { TEXT: 'Done' }); await d.sleep(1500);
      const cam = () => link(`canifishthis://testbed/camera?lon=${at[0]}&lat=${at[1]}&zoom=${zoom}`);
      cam(); await d.sleep(3000); cam(); await d.sleep(12_000);
      return d.screenshot(path.join(ctx.dir, `T1581-${name}-${ground}${zoom === 14 ? '' : `-z${zoom}`}.png`));
    };
    /** (T1581) the kept area in airplane mode, drawn on the Corridors ground (T1501: the one layer that draws the saved
     *  satellite, the normal map outside) and on the Map ground at the same place: the saved satellite is what differs.
     *  With `before`, the Corridors picture must match it. Throws, naming the numbers; else { shot, line }. */
    const keptDraws = async (name, before) => {
      if (process.env.STORAGE_DRAW === '0') return { shot: null, line: 'airplane pictures SKIPPED (STORAGE_DRAW=0)' };
      // (T1594) ONLINE, away from every saved area (a point 40 km east of the river): the Corridors ground is the Map ground
      // (the saved satellite is bounded to its areas, no photo outside them: a source read by a TileJSON url once went on
      // past its area, T1541). The engine's tile requests are not logged; the picture is the measure.
      let outsideLine = '', outsideBad = false;
      if (OUTSIDE) {
        const shares = [];
        for (const z of OUTSIDE_ZOOMS) {
          const [mo, co] = [await groundShot(`${name}-outside-online`, 'map', OUTSIDE, z), await groundShot(`${name}-outside-online`, 'corridors', OUTSIDE, z)];
          const share = changed(readPng(mo), readPng(co), mapBox(readPng(co)));
          shares.push(`z${z} ${(share * 100).toFixed(1)} %`);
          outsideBad ||= share > OUTSIDE_AT;
        }
        outsideLine = `online outside the areas the Corridors ground differs from the Map's by ${shares.join(', ')}`;
      }
      await d.net('offline'); await d.sleep(6000);
      let plain, shot;
      const zoomLines = [];
      try {
        plain = await groundShot(name, 'map', AT);
        shot = await groundShot(name, 'corridors', AT);
        // (T1594) STORAGE_ZOOMS=12,13,15: the same two grounds at other zooms, each coverage said in the line (no check)
        for (const z of (process.env.STORAGE_ZOOMS ?? '').split(',').filter(Boolean).map(Number)) {
          const [pz, cz] = [await groundShot(name, 'map', AT, z), await groundShot(name, 'corridors', AT, z)];
          zoomLines.push(`z${z} ${(changed(readPng(pz), readPng(cz), mapBox(readPng(cz))) * 100).toFixed(1)} %`);
        }
        ctx.flow('tap-text', { TEXT: 'Choose layers.*' }); await d.sleep(1200);
        ctx.flow('tap-id', { ID: 'option-ground\\.map' }); await d.sleep(800);
        ctx.flow('tap-text', { TEXT: 'Done' }); await d.sleep(1000);
      } finally { await d.net('wifi'); }
      const [p, c] = [readPng(plain), readPng(shot)];
      const sat = changed(p, c, mapBox(c));
      const moved = before ? changed(readPng(before), c, mapBox(c)) : null;
      const line = `the saved satellite covers ${(sat * 100).toFixed(1)} % of the map's middle offline${zoomLines.length ? ` (other zooms: ${zoomLines.join(', ')})` : ''}`
        + (moved === null ? '' : `, moved ${(moved * 100).toFixed(1)} % from before`) + (outsideLine ? ` · ${outsideLine}` : '');
      if (outsideBad) throw new Error(`satellite draws outside the saved areas online (${line})`);
      if (sat < SAT_AT) throw new Error(`the kept area's satellite does not draw in airplane mode (${line})`);
      if (moved !== null && moved > SAME_AT) throw new Error(`the kept area draws differently from before (${line})`);
      return { shot, line };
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

    // (T1581) two Removes in a row (2.5 s apart) once left the second area's pictures (~80 MB, 2026-12-14); the frees now
    // run one after another: both areas saved, both removed, each Remove's free logged, the store empty after
    if (PHASE === 'two-out') {
      await ctx.step('two areas saved, then removed in a row: each freed, the store empty', async () => {
        await coldStart(ctx);
        await removeAreas();
        await saveArea(Q, ROW);
        await saveArea(Q2, ROW2);
        await offlinePage();
        ctx.flow('scroll-to', { TEXT: '.*Wi-Fi only' });
        const rows = rowsOf(/^Remove: /);
        if (rows.length !== 2) throw new Error(`2 areas saved, ${rows.length} listed: ${rows.join(' | ')}`);
        d.stop(); await take('two areas saved'); const both = tileStoreLine(seen.at(-1));
        await coldStart(ctx);
        d.logcatClear();
        await removeAreas();
        await d.sleep(8000);
        const freed = d.logcatTag('ReactNativeJS').filter((l) => /\[corridor\] \{"removed"/.test(l)).map((l) => l.slice(l.indexOf('{')));
        d.stop(); await take('both removed in a row');
        const after = seen.at(-1);
        const line = `${both} → ${tileStoreLine(after)} · ${freed.join(' ')}`;
        if (freed.length !== 2 || freed.some((l) => !/"freed":\d+/.test(l))) throw new Error(`2 Removes, ${freed.length} frees logged: ${line}`);
        const mb = Number((tileStoreLine(after).match(/tile_store ([\d.]+) MB/) ?? [])[1] ?? 0);
        if (mb > EMPTY_STORE_MB) throw new Error(`the store is not empty after both Removes: ${line}`);
        return line;
      });
      return;
    }
    if (PHASE !== 'after-reboot') {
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
      d.logcatClear();
      await removeAreas();
      // (T1581) every earlier area removed, one after another: measured before anything is saved again
      await d.sleep(5000);
      const freedFresh = freedLines();
      d.stop();
      await take('earlier areas removed (a fresh start)');
      const fresh = `${tileStoreLine(seen.at(-1))} ${freedFresh}`;
      await coldStart(ctx);
      await toMap(ctx);
      ctx.flow('layers-satellite');
      ctx.flow('tap-text', { TEXT: 'Done' });
      const estimate = await saveArea(Q, ROW);
      const row = d.screenText().filter((w) => /^Kept on this device · |MB/.test(w)).join(' | ');
      d.stop();
      return `earlier areas removed: ${fresh} · estimate "${estimate}" · ${row} · ${await take(`one satellite area saved (${Q})`)}`;
    }, { stop: true });

    // (T1581) a second area beside the first, removed: its pictures go at once, the first keeps every one
    let keptBefore = null;
    await ctx.step(`a second area saved beside the first (${Q2}); the first drawn in airplane mode`, async () => {
      await coldStart(ctx);
      const estimate = await saveArea(Q2, ROW2);
      const rows = rowsOf(/^Remove: /);
      const drawn = await keptDraws('kept-before', null);
      keptBefore = { rows, shot: drawn.shot };
      d.stop();
      const m = await take(`two areas saved (${Q}, ${Q2})`);
      return `estimate "${estimate}" · ${rows.join(' | ')} · ${drawn.line} · ${tileStoreLine(seen.at(-1))} · ${m}`;
    }, { stop: true });

    await ctx.step(`the second area removed: its pictures freed at once, the first kept whole`, async () => {
      await coldStart(ctx);
      await offlinePage();
      ctx.flow('scroll-to', { TEXT: '.*Wi-Fi only' });
      d.logcatClear();
      ctx.flow('tap-text', { TEXT: `Remove: ${ROW2}` });
      await ctx.until(() => rowsOf(/^Remove: /).length === keptBefore.rows.length - 1, { ms: 30_000, what: `the ${Q2} row gone` });
      await d.sleep(5000);
      const rows = rowsOf(/^Remove: /);
      const freed = freedLines();
      d.stop();
      const before = seen.at(-1);
      await take(`the second area removed (${Q2}), right after`);
      const after = seen.at(-1);
      const kept = keptBefore.rows.filter((r) => !new RegExp(`^Remove: ${ROW2}`).test(r));
      const line = `${tileStoreLine(before)} → ${tileStoreLine(after)} · ${freed} · kept rows ${rows.join(' | ')}`;
      if (JSON.stringify(rows) !== JSON.stringify(kept)) throw new Error(`the kept area's row changed: ${kept.join(' | ')} → ${rows.join(' | ')} (${line})`);
      return line;
    }, { stop: true });

    await ctx.step('the app opened again: the kept area draws as before in airplane mode, its pictures all still kept', async () => {
      await coldStart(ctx);
      const drawn = await keptDraws('kept-after', keptBefore.shot);
      fs.writeFileSync(path.join(ctx.dir, 'T1581-kept.json'), JSON.stringify({ rows: keptBefore.rows.filter((r) => !new RegExp(`^Remove: ${ROW2}`).test(r)), shot: drawn.shot }));
      d.stop();
      await take('the kept area, the app opened again');
      return `${drawn.line} · ${tileStoreLine(seen.at(-1))}`;
    }, { stop: true });
    }
    if (PHASE === 'keep') return;   // the kept area stays saved for the next session (STORAGE_PHASE=after-reboot)

    // (T1581) a new session booted the emulator again: the kept area as found, then drawn as before; STORAGE_KEPT: the
    // keep phase's T1581-kept.json (its rows and its airplane picture)
    if (PHASE === 'after-reboot') {
      const prev = JSON.parse(fs.readFileSync(process.env.STORAGE_KEPT ?? '', 'utf8'));
      await ctx.step('after an emulator reboot: the kept area as found (the app not started)', async () => {
        d.stop(); await take('after a reboot, as found');
        return tileStoreLine(seen.at(-1));
      }, { stop: true });
      await ctx.step('after an emulator reboot: the kept area listed and drawn as before in airplane mode', async () => {
        await d.net('wifi'); d.link('full', 'none');
        await coldStart(ctx, { ms: 180_000 });
        await offlinePage();
        ctx.flow('scroll-to', { TEXT: '.*Wi-Fi only' });
        const rows = rowsOf(/^Remove: /);
        if (JSON.stringify(rows) !== JSON.stringify(prev.rows)) throw new Error(`the kept area's row changed: ${prev.rows.join(' | ')} → ${rows.join(' | ')}`);
        const drawn = await keptDraws('kept-after-reboot', prev.shot);
        return `${rows.join(' | ')} · ${drawn.line}`;
      }, { stop: true });
    }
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
      d.logcatClear();
      await removeAreas();
      await d.sleep(5000);
      const freed = freedLines();
      await toMap(ctx);
      ctx.flow('tap-text', { TEXT: 'Choose layers.*' }); await d.sleep(1200);
      ctx.flow('tap-id', { ID: 'option-ground\\.map' }); await d.sleep(800);
      ctx.flow('tap-text', { TEXT: 'Done' }); await d.sleep(1500);
      d.stop();
      const m = await take('put back (area removed)');
      return `${tileStoreLine(seen.at(-1))} · ${freed} · ${m}`;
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
