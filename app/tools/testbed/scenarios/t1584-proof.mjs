// (T1584) PROOF, ANDROID: the phone's caches stop growing. Run on a kept device right after a build with T1584 is installed
// over one without (reinstall only), BEFORE the app is started, so the first launch is the upgrade:
//   1. as found: Mapbox's map cache (files/.mapbox/map_data), the satellite areas (tile_store), the rule book's marked copy
//      (cache/synopsis-open.pdf), the run timing capture (files/feeds/runtiming.json[.gz]), the clear's mark;
//   2. the first launch clears the map cache once ("[map cache] cleared once"), drops a marked copy left behind, and the
//      run timing capture is rewritten gzipped;
//   3. the WebP pictures still draw with React Native's own WebP decoder off (the coho loader at boot, the fish pictures);
//   4. the rule book's marked copy is there while the book is open and gone once it closes;
//   5. Run timing's first open reads the gzipped capture (its read time, logged by the store);
//   6. map use caches none of the app's own tiles (map_data stays small);
//   7. a kept satellite area: the clear and the satellite sweep (step 2) run again (their marks deleted as root), the
//      sweep logs what it freed, tile_store stays whole, and the area draws on the Corridors ground (T1501) in airplane
//      mode. Put back: the area removed, the Map base, Wi-Fi.
// Writes t1584.json (every reading) in the run's folder. Not in `all`.
//   TESTBED_AVD=n1_pixel_b TESTBED_PORT=5584 TESTBED_MAPBOX_AVD=n1_pixel_b HEAVY_LOCK=$HOME/.claude/heavy-job-4.lock \
//     scripts/heavy.sh t1584 30 -- bash app/tools/testbed/session.sh --build -- node app/tools/testbed/run.mjs t1584-proof
import fs from 'node:fs';
import path from 'node:path';
import { appUp, closeWaters, coldStart, openWater, toMap } from './common.mjs';
import { SAVE_SIZE_LINE } from '../lib/app-words.mjs';

const Q = 'Mamquam';
const ROW = '.*Mamquam River.*';
/** a point on the Mamquam inside the saved area (corridor-save's `ON`) */
const ON = [-122.926884, 49.702973];
const DECODE_FAIL = /unknown image format|DecodeException|Failed to decode|could not decode|ImageDecoder.*(error|fail)|Unsupported image/i;

/** The files T1584 is about, read as root (the test-bed APK is not debuggable), then unrooted again. A missing file is
 *  `|| true` (adb shell's non-zero exit throws in `d.sh`): it reads as none. */
async function facts(d) {
  const app = d.APP_ID, root = `/data/data/${app}`;
  d.adb(['root'], { timeout: 30_000 }); await d.sleep(3000); d.adb(['wait-for-device'], { timeout: 60_000 });
  try {
    const kb = (p) => { const m = /^(\d+)\s/m.exec(d.sh(`du -sk ${p} 2>/dev/null || true`)); return m ? Number(m[1]) : 0; };
    const bytes = (p) => { const t = d.sh(`stat -c %s ${p} 2>/dev/null || true`).trim(); return /^\d+$/.test(t) ? Number(t) : null; };
    return {
      map_data_kb: kb(`${root}/files/.mapbox/map_data`),
      tile_store_kb: kb(`${root}/files/.mapbox/tile_store`),
      marked_copy_bytes: bytes(`${root}/cache/synopsis-open.pdf`),
      runtiming_plain_bytes: bytes(`${root}/files/feeds/runtiming.json`),
      runtiming_gz_bytes: bytes(`${root}/files/feeds/runtiming.json.gz`),
      mark: d.sh(`cat ${root}/files/spots/map-cache-cleared.txt 2>/dev/null || true`).trim() || null,
      // (T1584 step 2) the satellite sweep's mark
      swept: d.sh(`cat ${root}/files/spots/satellite-swept.txt 2>/dev/null || true`).trim() || null,
      cache_kb: kb(`${root}/cache`),
    };
  } finally {
    try { d.adb(['unroot'], { timeout: 30_000 }); d.adb(['wait-for-device'], { timeout: 60_000 }); } catch { /* was not root */ }
  }
}

const line = (f) => `map_data ${(f.map_data_kb / 1024).toFixed(1)} MB · tile_store ${(f.tile_store_kb / 1024).toFixed(1)} MB · `
  + `marked copy ${f.marked_copy_bytes ?? 'none'} · runtiming plain ${f.runtiming_plain_bytes ?? 'none'} / gz ${f.runtiming_gz_bytes ?? 'none'} · `
  + `mark ${f.mark ?? 'none'} · swept ${f.swept ?? 'none'} · cache ${(f.cache_kb / 1024).toFixed(1)} MB`;

const jsLines = (d, tag) => d.logcatJs().split('\n').filter((l) => l.includes(tag)).map((l) => l.slice(l.indexOf(tag))).slice(-6);

export const t1584Proof = {
  id: 't1584-proof', inAll: false,
  title: 'T1584: Mapbox keeps none of our tiles (cleared once), the marked rule book goes on close, run timing gzipped, WebP still draws',
  async run(ctx) {
    const d = ctx.device;
    const seen = [];
    const take = async (label) => {
      const f = await facts(d);
      seen.push({ label, ...f });
      fs.writeFileSync(path.join(ctx.dir, 't1584.json'), JSON.stringify(seen, null, 2));
      return f;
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
    const mapGround = async () => {
      ctx.flow('tap-text', { TEXT: 'Choose layers.*' }); await d.sleep(1200);
      ctx.flow('tap-id', { ID: 'option-ground\\.map' }); await d.sleep(800);
      ctx.flow('tap-text', { TEXT: 'Done' }); await d.sleep(1500);
    };
    // by its id: the Satellite row is a choice of ground, and a toggle flow left it off when it was on
    const satelliteGround = async () => {
      ctx.flow('tap-text', { TEXT: 'Choose layers.*' }); await d.sleep(1200);
      ctx.flow('tap-id', { ID: 'option-ground\\.satellite' }); await d.sleep(800);
      ctx.flow('tap-text', { TEXT: 'Done' }); await d.sleep(1500);
    };

    // (T1501) the saved satellite areas draw on the Corridors ground, offline too
    const corridorsGround = async () => {
      ctx.flow('tap-text', { TEXT: 'Choose layers.*' }); await d.sleep(1200);
      ctx.flow('scroll-to-id', { ID: 'option-ground\\.corridors' }); await d.sleep(800);
      ctx.flow('tap-id', { ID: 'option-ground\\.corridors' }); await d.sleep(1500);
      ctx.flow('tap-text', { TEXT: 'Done' }); await d.sleep(1500);
    };

    let found;
    await ctx.step('as found: this build installed over one without T1584, not yet started', async () => {
      d.stop();
      found = await take('as found');
      return line(found);
    }, { stop: true });

    await ctx.step('the first launch: the map cache cleared once, a left marked copy dropped', async () => {
      await d.net('wifi'); d.link('full', 'none');
      d.logcatClear();
      await coldStart(ctx, { ms: 180_000 });
      await d.sleep(20_000);
      const swept = jsLines(d, '[corridor]').filter((l) => l.includes('"sweep"'));
      const said = [...jsLines(d, '[map cache]'), ...jsLines(d, '[runtiming]'), ...swept];
      d.stop();
      const f = await take('first launch');
      if (f.mark !== 'T1584') throw new Error(`no mark after the first launch (${said.join(' / ') || 'no [map cache] line'})`);
      if (f.marked_copy_bytes !== null) throw new Error(`the marked copy is still there: ${f.marked_copy_bytes} bytes`);
      // (step 2) the sweep frees what areas removed before T1581 left, so tile_store may shrink here, by what it logged;
      // the map cache's clear alone never shrinks it (step 7 checks a kept area through both)
      if (f.swept !== 'T1584' || !swept.some((l) => /"freed":\d+/.test(l))) throw new Error(`the sweep did not free (${swept.join(' / ') || 'no line'})`);
      if (f.tile_store_kb < found.tile_store_kb * 0.98 && f.tile_store_kb < 6 * 1024) {
        said.push(`tile_store ${(found.tile_store_kb / 1024).toFixed(1)} -> ${(f.tile_store_kb / 1024).toFixed(1)} MB (no area kept: the sweep's leftovers freed)`);
      } else if (f.tile_store_kb < found.tile_store_kb * 0.98) {
        throw new Error(`tile_store shrank but is not empty: ${found.tile_store_kb} -> ${f.tile_store_kb} kB`);
      }
      return `${line(f)} · ${said.join(' / ')}`;
    }, { stop: true });

    await ctx.step('the WebP pictures draw with the extra decoder off: the coho at boot, the fish pictures', async () => {
      d.logcatClear();
      d.stop(); await d.sleep(800); d.launch();
      for (let i = 0; i < 8; i++) { d.screenshot(path.join(ctx.dir, `T1584-boot-${i}.png`)); await d.sleep(300); }
      await appUp(ctx, { launch: false });
      await openWater(ctx, { q: 'Cultus', row: 'Lake · .*Lindell Beach.*', view: 'regs' });
      await d.sleep(3000);
      d.screenshot(path.join(ctx.dir, 'T1584-fish.png'));
      const bad = d.adb(['logcat', '-d']).toString().split('\n').filter((l) => DECODE_FAIL.test(l)).slice(0, 5);
      if (bad.length) throw new Error(`image decode failures in logcat: ${bad.join(' / ')}`);
      return 'no decode failure in logcat; frames T1584-boot-*.png and T1584-fish.png to look at';
    });

    await ctx.step('the rule book: its marked copy while open, gone once it closes', async () => {
      const LINK = 'B.C. Synopsis p\\.[2-9][0-9] ↗.*';
      // the water page is on its Rules view (the step before); never tap "Rules": the header's back link says it too
      ctx.flow('scroll-to', { TEXT: LINK });
      ctx.flow('tap-text', { TEXT: LINK });
      await ctx.until(() => d.screenText().some((w) => /^Page \d+ of \d+$|Couldn.t (show|load)/.test(w)), { ms: 60_000, what: 'the viewer\'s page' });
      if (!d.screenText().some((w) => /^Page \d+ of \d+$/.test(w))) throw new Error(`the viewer did not open: ${d.screenText().slice(0, 8).join(' | ')}`);
      const open = await take('rule book open');
      d.sh('input keyevent KEYCODE_BACK');
      await d.sleep(3000);
      if (d.screenText().some((w) => /^Page \d+ of \d+$/.test(w))) throw new Error('back did not close the viewer');
      const closed = await take('rule book closed');
      if (open.marked_copy_bytes === null) throw new Error('no marked copy while the book was open (a plain page?)');
      if (closed.marked_copy_bytes !== null) throw new Error(`the marked copy stayed after close: ${closed.marked_copy_bytes} bytes`);
      return `open: ${open.marked_copy_bytes} bytes · closed: none`;
    });

    await ctx.step('Run timing\'s first open reads the gzipped capture', async () => {
      d.logcatClear();
      await coldStart(ctx);
      await d.net('offline');                       // the capture answers (no feed): its read is the open
      ctx.flow('tab', { TAB: 'Facts' }); await d.sleep(8000);
      const said = jsLines(d, '[runtiming]');
      await d.net('wifi');
      const f = await take('run timing opened');
      if (f.runtiming_gz_bytes === null || f.runtiming_plain_bytes !== null)
        throw new Error(`the capture is not gzipped alone: plain ${f.runtiming_plain_bytes} gz ${f.runtiming_gz_bytes}`);
      return `gz ${f.runtiming_gz_bytes} bytes · ${said.join(' / ') || 'no [runtiming] line'}`;
    });

    await ctx.step('map use: Mapbox caches none of the app\'s own tiles', async () => {
      const before = await take('before map use');
      await coldStart(ctx);
      await toMap(ctx);
      const { w, h } = (() => { const m = /(\d+)x(\d+)/.exec(d.sh('wm size')); return { w: Number(m[1]), h: Number(m[2]) }; })();
      for (const [dx, dy] of [[-0.3, 0], [0.3, 0], [0, -0.25], [0, 0.25], [-0.3, -0.2], [0.3, 0.2]]) {
        d.sh(`input swipe ${w / 2} ${h / 2} ${Math.round(w / 2 + w * dx)} ${Math.round(h / 2 + h * dy)} 400`); await d.sleep(2500);
      }
      await openWater(ctx, { q: Q, row: ROW, view: 'map' }); await d.sleep(6000);
      await closeWaters(ctx);
      d.stop();
      const after = await take('after map use');
      return `map_data ${(before.map_data_kb / 1024).toFixed(1)} -> ${(after.map_data_kb / 1024).toFixed(1)} MB`;
    }, { stop: true });

    try {
      await ctx.step('a kept satellite area: the clear again leaves it whole, and it draws in airplane mode', async () => {
        await coldStart(ctx);
        await removeAreas();
        await toMap(ctx);
        await satelliteGround();
        await openWater(ctx, { q: Q, row: ROW, view: 'map' });
        await ctx.until(() => ctx.hasId('satellite-home-rail'), { ms: 20_000, what: 'the save row (satellite-home-rail)' });
        ctx.flow('tap-id', { ID: 'satellite-home-rail' });
        ctx.flow('tap-id', { ID: 'satellite-block-main' });
        await ctx.until(() => d.screenText().some((w) => SAVE_SIZE_LINE.test(w)), { ms: 60_000, what: 'the save window\'s size line' });
        ctx.flow('tap-id', { ID: 'corridor-save-download' }); await d.sleep(3000);
        await offlinePage();
        ctx.flow('scroll-to-id', { ID: 'offline-imagery' }); await d.sleep(1000);
        await ctx.until(() => d.screenText().some((w) => /^Kept on this device · /.test(w) || /Download failed/.test(w)),
          { ms: 15 * 60_000, every: 5000, what: 'Kept on this device' });
        if (d.screenText().some((w) => /Download failed/.test(w))) throw new Error('the satellite download failed');
        d.stop();
        const kept = await take('area kept');
        // the control: the same offline picture BEFORE the clear, to set beside the one after it
        const offlineShot = async (name) => {
          await d.net('offline');
          await coldStart(ctx);
          await toMap(ctx);
          await corridorsGround();
          d.sh(`am start -a android.intent.action.VIEW -d 'canifishthis://testbed/camera?lon=${ON[0]}&lat=${ON[1]}&zoom=14' ${d.APP_ID} >/dev/null`);
          await d.sleep(10_000);
          d.screenshot(path.join(ctx.dir, name));
        };
        await offlineShot('T1584-satellite-offline-before-clear.png');
        await d.net('wifi'); d.stop();
        // the clear and the satellite sweep (T1584 step 2) again: their marks deleted as root, so the next launch clears the
        // map cache and frees the pictures no area holds, with the area kept
        d.adb(['root'], { timeout: 30_000 }); await d.sleep(3000); d.adb(['wait-for-device'], { timeout: 60_000 });
        d.sh(`rm -f ${'/data/data/' + d.APP_ID}/files/spots/map-cache-cleared.txt ${'/data/data/' + d.APP_ID}/files/spots/satellite-swept.txt`);
        d.adb(['unroot'], { timeout: 30_000 }); d.adb(['wait-for-device'], { timeout: 60_000 });
        d.logcatClear();
        await coldStart(ctx); await d.sleep(15_000);
        const said = jsLines(d, '[map cache]');
        const swept = jsLines(d, '[corridor]').filter((l) => l.includes('"sweep"'));
        d.stop();
        const cleared = await take('cleared with the area kept');
        if (cleared.mark !== 'T1584') throw new Error(`the clear did not run again (${said.join(' / ') || 'no line'})`);
        if (cleared.swept !== 'T1584' || !swept.some((l) => /"freed":\d+/.test(l))) throw new Error(`the sweep did not free (${swept.join(' / ') || 'no line'})`);
        if (cleared.tile_store_kb < kept.tile_store_kb * 0.98) throw new Error(`the clear took the kept area: tile_store ${kept.tile_store_kb} -> ${cleared.tile_store_kb} kB`);
        // airplane mode: the area's pictures from tile_store, on the river at z14 (the saved close-up zooms; z12 and less
        // draw the plain map), as corridor-save's own offline step looks
        // the Corridors ground (T1501: the one ground that draws the saved areas; Satellite is online-only), chosen with no
        // connection after a cold start: the kept pictures alone, from tile_store
        await offlineShot('T1584-satellite-offline.png');
        // the map's Key names the saved satellite under the camera ("Satellite saved: …", core corridorSave.ts)
        ctx.flow('tap-id', { ID: 'map-key-chip' }); await d.sleep(1500);
        const keyRows = d.screenText().filter((w) => /^Satellite (saved|still downloading)/.test(w));
        d.screenshot(path.join(ctx.dir, 'T1584-satellite-offline-key.png'));
        ctx.flow('tap-id', { ID: 'map-key-chip' }); await d.sleep(800);
        if (!keyRows.some((w) => /^Satellite saved/.test(w))) throw new Error(`offline, the Key has no "Satellite saved" row: ${keyRows.join(' | ') || 'none'}`);
        return `tile_store ${(kept.tile_store_kb / 1024).toFixed(1)} -> ${(cleared.tile_store_kb / 1024).toFixed(1)} MB after the clear; `
          + `map_data ${(kept.map_data_kb / 1024).toFixed(1)} -> ${(cleared.map_data_kb / 1024).toFixed(1)} MB · ${said.join(' / ')} · ${swept.join(' / ')} · offline Key: ${keyRows.join(' | ')} · T1584-satellite-offline*.png to look at`;
      });
    } finally {
      await ctx.step('put back: Wi-Fi, the area removed, the Map base', async () => {
        await d.net('wifi');
        await coldStart(ctx);
        await removeAreas();
        await toMap(ctx);
        await mapGround();
        d.stop();
        return line(await take('put back'));
      });
    }
  },
};
