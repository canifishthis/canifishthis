// (T1411 step 2, PR 2) SAVING A SATELLITE CORRIDOR ON A PHONE (Mapbox; the owner's pick B, its save flow; the stretch picker
// is his pick A of 2026-12-06, "drag the rings"): a real download of a stretch of a short river, then what the reader sees
// with no connection and after a restart, then Remove.
//   the water's Map tab: "Save satellite for offline" under the parts; its window under the map, the whole river at first
//   (light, dark); the two rings DRAGGED along the river (real touches: `input swipe` from each ring's place), "From x km
//   to y km"; Download (Standard, the stretch); the saved stretch's outline on the water's map; More > Offline maps while
//   it downloads and once kept (its row names the stretch);
//   the engine's packs logged (its bytes and resources beside the estimate); airplane mode: the Rules
//   map on the river, satellite inside the outline, plain ground outside, "Satellite saved"; the app closed and opened
//   again with no connection: Offline maps still lists it (the engine's regions are the one source); Remove.
//   Pictures: out/<run>/T1411-save-*.png. Put back at the end: Wi-Fi, the Map base, light. Not in `all`.
//   node app/tools/testbed/run.mjs corridor-save        (session.sh --engine mapbox: the Mapbox AVD only)
//   CORRIDOR_Q / CORRIDOR_ROW: the water (default Mamquam River)
import path from 'node:path';
import { appUp, coldStart, openWater, toMap } from './common.mjs';
import { SAVE_SIZE_LINE } from '../lib/app-words.mjs';

const Q = process.env.CORRIDOR_Q ?? 'Mamquam';
const ROW = process.env.CORRIDOR_ROW ?? '.*Mamquam River.*';
const KEY = /^Satellite (saved|still downloading)/;
// a point on the river for the camera (the default: on the Mamquam, the `corridors` scenario's [corridor] line)
// a second river, for the no-connection pictures (never opened on the test phone, so no picture of it is cached)
// (the query is not the whole name: the row's text must not match the search box's own text, which the flow would tap first)
const OTHER_Q = process.env.CORRIDOR_Q2 ?? 'Cowichan Riv';
const OTHER_ROW = process.env.CORRIDOR_ROW2 ?? '.*Cowichan River.*';
const ON = (process.env.CORRIDOR_AT ?? '-122.926884,49.702973').split(',').map(Number);

export const corridorSave = {
  id: 'corridor-save',
  inAll: false,
  title: 'T1411: save a satellite corridor (window, download, Offline maps, airplane mode, restart, Remove)',
  async run(ctx) {
    const d = ctx.device;
    const night = (on) => d.sh(`cmd uimode night ${on ? 'yes' : 'no'}`);
    const link = (u) => d.sh(`am start -a android.intent.action.VIEW -d '${u}' ${d.APP_ID} >/dev/null`);
    const shot = (n) => d.screenshot(path.join(ctx.dir, `T1411-save-${n}.png`));
    const seen = () => d.logcatJs().split('\n').filter((l) => l.includes('[corridor]'));
    const text = () => d.screenText();
    const offlinePage = async () => {
      await toMap(ctx);
      ctx.flow('tab', { TAB: 'More' }); await d.sleep(1500);
      ctx.flow('scroll-to', { TEXT: 'Offline maps' });                        // below the fold with the offline line
      ctx.flow('tap-text', { TEXT: 'Offline maps' }); await d.sleep(2000);
      ctx.flow('scroll-to-id', { ID: 'offline-imagery' }); await d.sleep(1000);
    };

    await ctx.step('Satellite chosen, the water open on its Map tab: "Save satellite for offline" under the parts', async () => {
      night(false); await d.net('wifi'); d.link('full', 'none');
      await coldStart(ctx);
      // an earlier run's corridor, removed first (its packs would count as held: "It is already on this device")
      ctx.flow('tab', { TAB: 'More' }); await d.sleep(1500);
      ctx.flow('scroll-to', { TEXT: 'Offline maps' });
      ctx.flow('tap-text', { TEXT: 'Offline maps' }); await d.sleep(3000);
      ctx.flow('scroll-to', { TEXT: '.*Wi-Fi only' });                       // the page's foot: its area rows are above
      for (let i = 0; i < 5 && ctx.hasId('offline-imagery'); i++) {
        ctx.flow('tap-text', { TEXT: 'Remove' }); await d.sleep(2500);
      }
      if (ctx.hasId('offline-imagery')) throw new Error('an earlier corridor could not be removed');
      await toMap(ctx);
      ctx.flow('layers-satellite');
      ctx.flow('tap-text', { TEXT: 'Done' });
      await openWater(ctx, { q: Q, row: ROW, view: 'map' });
      await ctx.until(() => ctx.hasId('satellite-home-rail'), { ms: 20_000, what: 'the save row (satellite-home-rail)' });
      await d.sleep(4000);
      shot('bar-light');
      return 'row shown';
    }, { stop: true });

    await ctx.step('the window under the map: the whole river, the two rings on it, Standard / Close-up, the size (light, dark)', async () => {
      ctx.flow('tap-id', { ID: 'satellite-home-rail' });
      ctx.flow('tap-id', { ID: 'satellite-block-main' });
      await ctx.until(() => text().some((w) => SAVE_SIZE_LINE.test(w)), { ms: 60_000, what: 'the window\'s size line' });
      await d.sleep(8000);                                         // the two pictures: the river live from Mapbox
      const whole = text().find((w) => /^Whole river: 0 km to \d+ km$/.test(w));
      if (!whole) throw new Error('the window did not open on the whole river ("Whole river: 0 km to N km")');
      shot('window-light');
      if (text().some((w) => /^The picture did not load/.test(w))) throw new Error('a picture says it did not load while online');
      night(true); await d.sleep(4000);
      shot('window-dark');
      night(false); await d.sleep(3000);
      return `${whole} · ${text().find((w) => SAVE_SIZE_LINE.test(w))}`;
    });

    await ctx.step('the two rings DRAGGED along the river (real touches): "From x km to y km", the size again', async () => {
      const ring = (re) => d.screenNodes().find((n) => re.test(n.text)) ?? null;
      const toward = (a, b, f) => [Math.round(a.cx + (b.cx - a.cx) * f), Math.round(a.cy + (b.cy - a.cy) * f)];
      let s = ring(/^Start of the part/), e = ring(/^End of the part/);
      if (!s || !e) throw new Error('the two rings are not on screen (their names: "Start of the part…", "End of the part…")');
      // a ring's name has no km in it (its value has): moved is moved on screen
      const before = [[s.cx, s.cy], [e.cx, e.cy]];
      let [x, y] = toward(s, e, 0.3);
      d.sh(`input swipe ${s.cx} ${s.cy} ${x} ${y} 1500`); await d.sleep(2500);
      s = ring(/^Start of the part/); e = ring(/^End of the part/);
      [x, y] = toward(e, s, 0.3);
      d.sh(`input swipe ${e.cx} ${e.cy} ${x} ${y} 1500`); await d.sleep(2500);
      const range = await ctx.until(() => text().find((w) => /^From [\d.]+ km to [\d.]+ km$/.test(w)), { ms: 10_000, what: '"From x km to y km"' });
      s = ring(/^Start of the part/); e = ring(/^End of the part/);
      const still = (n, [bx, by]) => !n || Math.hypot(n.cx - bx, n.cy - by) < 20;
      if (still(s, before[0]) || still(e, before[1])) throw new Error(`a ring did not move: ${JSON.stringify([before, s && [s.cx, s.cy], e && [e.cx, e.cy]])}`);
      await ctx.until(() => text().some((w) => SAVE_SIZE_LINE.test(w)), { ms: 60_000, what: 'the stretch\'s size line' });
      await d.sleep(3000);
      shot('drag-light');
      night(true); await d.sleep(4000); shot('drag-dark'); night(false); await d.sleep(3000);
      const length = text().find((w) => /^[\d.]+ km of [\d.]+ km$/.test(w));
      // (pick A, side by side) Close-up picked: its picture is the choice; then Standard again for the download
      ctx.flow('tap-id', { ID: 'option-closeup' }); await d.sleep(6000);
      shot('closeup-light');
      night(true); await d.sleep(5000); shot('closeup-dark'); night(false); await d.sleep(3000);
      ctx.flow('tap-id', { ID: 'option-standard' }); await d.sleep(2000);
      return `${range} · ${length} · ${text().find((w) => SAVE_SIZE_LINE.test(w))} · rings: ${s?.text} | ${e?.text}`;
    });

    await ctx.step('Download (Standard, the stretch); Offline maps while it downloads', async () => {
      // Download is held in sight under the window's scroll: no scroll to find it
      d.link('hsdpa', 'none');                                                // slowed: the row is seen downloading
      ctx.flow('tap-id', { ID: 'corridor-save-download' }); await d.sleep(3000);
      shot('downloading-map');
      await offlinePage();
      await ctx.until(() => ctx.hasId('offline-imagery'), { ms: 30_000, what: 'the Satellite by area rows (offline-imagery)' });
      await d.sleep(4000);
      shot('downloading-list');
      d.link('full', 'none');
      return text().filter((w) => /Downloading|Waiting|failed|Mamquam River · /.test(w)).join(' | ');
    });

    await ctx.step('kept: Offline maps lists it with its size; the engine\'s packs logged (its bytes beside the estimate)', async () => {
      await ctx.until(() => text().some((w) => /^Kept on this device · /.test(w)) || text().some((w) => /Download failed/.test(w)),
                      { ms: 15 * 60_000, every: 5000, what: 'Kept on this device' });
      if (text().some((w) => /Download failed/.test(w))) { shot('failed-list'); throw new Error('the download failed'); }
      ctx.flow('scroll-to-id', { ID: 'offline-imagery' }); await d.sleep(1000);
      shot('kept-list-light');
      const row = text().find((w) => /^.* · (lowest [\d.]+ km|highest [\d.]+ km|[\d.]+ km part)$/.test(w));
      if (!row) throw new Error('the kept row does not name a stretch ("… · lowest N km", "… · N km part")');
      night(true); await d.sleep(4000); shot('kept-list-dark'); night(false); await d.sleep(3000);
      await openWater(ctx, { q: Q, row: ROW, view: 'map' }); await d.sleep(3000);  // the seed links live on the water's Map tab
      // the saved stretch on the water's map: its outline round the part saved, not the whole river
      await d.sleep(6000);   // (T1483) the water's map frames the saved part itself; the whole-water button is gone
      shot('saved-water-light');
      night(true); await d.sleep(5000); shot('saved-water-dark'); night(false); await d.sleep(3000);
      d.logcatClear();
      link('canifishthis://testbed/corridor?packs=1');
      await ctx.until(() => seen().some((l) => l.includes('"estimate"')), { ms: 30_000, what: 'the [corridor] packs line' });
      const line = seen().find((l) => l.includes('"estimate"'));
      return `${row} · ${line.slice(line.indexOf('{'))}`;
    });

    await ctx.step('(owner 2026-12-06) the way back: the Map tab\'s card says the part saved, "Choose another part" opens the rings on it; the new part replaces the old', async () => {
      // the water's map is open, whole: the card, and the saved part's bolder outline on the satellite
      const line = await ctx.until(() => text().find((w) => /^Satellite saved: From [\d.]+ km to [\d.]+ km$/.test(w)),
                                   { ms: 20_000, what: '"Satellite saved: From x km to y km" on the card' });
      shot('card-light');
      night(true); await d.sleep(5000); shot('card-dark'); night(false); await d.sleep(3000);
      ctx.flow('tap-id', { ID: 'satellite-home-rail' });
      ctx.flow('tap-id', { ID: 'satellite-block-main' });
      await ctx.until(() => text().some((w) => SAVE_SIZE_LINE.test(w)), { ms: 60_000, what: 'the window\'s size line' });
      const range = text().find((w) => /^From [\d.]+ km to [\d.]+ km$/.test(w));
      if (`Satellite saved: ${range}` !== line) throw new Error(`the rings did not open on the part saved: ${range} (the card: ${line})`);
      if (!text().includes('When the new part is saved, the old part is removed.')) throw new Error('the window does not say the old part is removed');
      await d.sleep(6000);
      shot('again-light');
      // the end ring a little up the river: another part
      const ring = (re) => d.screenNodes().find((n) => re.test(n.text)) ?? null;
      const s = ring(/^Start of the part/), e = ring(/^End of the part/);
      if (!s || !e) throw new Error('the two rings are not on screen');
      d.sh(`input swipe ${e.cx} ${e.cy} ${Math.round(e.cx + (e.cx - s.cx) * 0.3)} ${Math.round(e.cy + (e.cy - s.cy) * 0.3)} 1500`);
      await d.sleep(2500);
      const next = await ctx.until(() => { const r = text().find((w) => /^(From [\d.]+ km to [\d.]+ km|Whole river: .*)$/.test(w)); return r && r !== range ? r : null; },
                                   { ms: 10_000, what: 'the rings on another part' });
      await ctx.until(() => text().some((w) => SAVE_SIZE_LINE.test(w)), { ms: 60_000, what: 'the new part\'s size line' });
      ctx.flow('tap-id', { ID: 'corridor-save-download' }); await d.sleep(3000);
      await offlinePage();
      // one row of the river (each row has one Remove, named for it), kept
      const rows = () => text().filter((w) => /^Remove: Mamquam River · /.test(w));
      await ctx.until(() => rows().length === 1 && text().some((w) => /^Kept on this device · /.test(w)) && !text().some((w) => /Downloading|Waiting/.test(w)),
                      { ms: 15 * 60_000, every: 5000, what: 'one Mamquam row, kept (the old part removed)' });
      shot('replaced-list');
      return `${line} → ${next} · ${rows().join(' | ')}`;
    });

    await ctx.step('airplane mode: the Rules map on the river, saved satellite inside the outline, plain outside', async () => {
      await d.net('offline'); await d.sleep(6000);
      await toMap(ctx);
      const [lon, lat] = ON;
      link(`canifishthis://testbed/camera?lon=${lon}&lat=${lat}&zoom=12`); await d.sleep(10_000);
      shot('offline-z12');
      link(`canifishthis://testbed/camera?lon=${lon}&lat=${lat}&zoom=14`); await d.sleep(10_000);
      shot('offline-z14');
      ctx.flow('tap-id', { ID: 'map-key-chip' }); await d.sleep(1500);
      const rows = text().filter((x) => KEY.test(x));
      shot('offline-z14-key');
      ctx.flow('tap-id', { ID: 'map-key-chip' }); await d.sleep(800);
      return rows.join(' | ') || '(no corridor key row on screen: the camera is off the outline?)';
    });

    await ctx.step('closed and opened again with no connection: Offline maps still lists it', async () => {
      d.stop(); await d.sleep(1500);
      await appUp(ctx);
      await offlinePage();
      await ctx.until(() => text().some((w) => /^Kept on this device · /.test(w)), { ms: 60_000, what: 'the kept row after a restart' });
      shot('restart-list');
      return text().filter((w) => /Kept on this device/.test(w)).join(' | ');
    });

    await ctx.step('Remove: the row goes (the engine\'s region with it)', async () => {
      ctx.flow('tap-text', { TEXT: 'Remove' });
      await ctx.until(() => !ctx.hasId('offline-imagery'), { ms: 30_000, what: 'the Satellite by area rows gone' });
      shot('removed-list');
      await openWater(ctx, { q: Q, row: ROW, view: 'map' }); await d.sleep(3000);
      d.logcatClear();
      link('canifishthis://testbed/corridor?packs=1'); await d.sleep(4000);
      const left = seen().filter((l) => l.includes('"estimate"')).length;
      if (left) throw new Error(`the engine still keeps ${left} region(s) after Remove`);
      return 'removed; the engine keeps none';
    });

    await ctx.step('a download under way, seeded (the engine had the packs cached): the row\'s bar, its share and Stop', async () => {
      await openWater(ctx, { q: Q, row: ROW, view: 'map' }); await d.sleep(3000);
      link('canifishthis://testbed/corridor?state=downloading&detail=standard&done=0.45'); await d.sleep(3000);
      await offlinePage();
      await ctx.until(() => text().some((w) => /^Downloading · /.test(w)), { ms: 15_000, what: 'the Downloading row' });
      shot('downloading-row-light');
      night(true); await d.sleep(4000); shot('downloading-row-dark'); night(false); await d.sleep(3000);
      const row = text().filter((w) => /^Downloading · |MB of /.test(w)).join(' | ');
      await openWater(ctx, { q: Q, row: ROW, view: 'map' }); await d.sleep(2000);
      link('canifishthis://testbed/corridor?clear=1'); await d.sleep(1500);
      return row;
    });

    await ctx.step('no connection: a river never looked at, its window\'s pictures say they did not load (never a blank)', async () => {
      try {
        await d.net('wifi'); await d.sleep(3000);
        await openWater(ctx, { q: OTHER_Q, row: OTHER_ROW, view: 'map' });         // found while online (search needs the network)
        await ctx.until(() => ctx.hasId('satellite-home-rail'), { ms: 30_000, what: 'the save row (satellite-home-rail)' });
        await d.net('offline'); await d.sleep(5000);                               // cut now: the window's pictures are not yet asked for
        ctx.flow('tap-id', { ID: 'satellite-home-rail' });
        ctx.flow('tap-id', { ID: 'satellite-block-main' });
        await ctx.until(() => text().some((w) => SAVE_SIZE_LINE.test(w)), { ms: 60_000, what: 'the window\'s size line' });
        await d.sleep(12_000);
        shot('pictures-offline');
        const said = text().filter((w) => /^The picture did not load/.test(w));
        if (said.length !== 2) throw new Error(`expected both pictures to say they did not load, read ${said.length}`);
        return said.join(' | ');
      } finally {
        await d.net('wifi');
      }
    });

    await ctx.step('put back: Wi-Fi, the Map base, light', async () => {
      night(false); await d.net('wifi');
      await toMap(ctx);
      ctx.flow('tap-text', { TEXT: 'Choose layers.*' }); await d.sleep(1200);
      ctx.flow('tap-id', { ID: 'option-ground\\.map' }); await d.sleep(800);
      ctx.flow('tap-text', { TEXT: 'Done' }); await d.sleep(1500);
      return 'Map base, light, Wi-Fi';
    });
  },
};

// (T1411 PR 2) WHICH GEOMETRY THE TILESTORE LOADS: the water's box, its outline's first ring, its whole outline, each made
// a region at z11-12 by the test bed's `probe=1` link, listed, deleted. The answer is the logged lines. Not in `all`.
//   node app/tools/testbed/run.mjs corridor-probe
export const corridorProbe = {
  id: 'corridor-probe',
  inAll: false,
  title: 'T1411: which geometry a Mapbox tile region loads (box, Polygon, MultiPolygon)',
  async run(ctx) {
    const d = ctx.device;
    const seen = () => d.logcatJs().split('\n').filter((l) => l.includes('[corridor]') && /probe/i.test(l));
    await ctx.step('three probe regions on the water, listed', async () => {
      await d.net('wifi');
      await coldStart(ctx);
      await openWater(ctx, { q: Q, row: ROW, view: 'map' }); await d.sleep(5000);
      d.logcatClear();
      const which = process.env.CORRIDOR_PROBE ?? '1';                         // 1: three geometries; zooms: each of z11-16
      d.sh(`am start -a android.intent.action.VIEW -d 'canifishthis://testbed/corridor?probe=${which}' ${d.APP_ID} >/dev/null`);
      await ctx.until(() => seen().some((l) => l.includes('probeDone')), { ms: 32 * 60_000, every: 5000, what: 'the probe\'s last line' });
      await d.sleep(3000);
      return seen().filter((l) => !l.includes('"link"')).map((l) => l.slice(l.indexOf('{'))).join(' | ');
    });
  },
};

// (T1567, asked by the rc.3 chat) THE SAVE WINDOW'S SIZE LINE ON ONE WATER: open its Map tab, the save row, the window, and
// wait up to 60 s for the size line; the answer is whether it came, the window's words and the JS log (reportFailure,
// corridorPiece) since the window opened. No download. Not in `all`.
//   CORRIDOR_Q="Vedder" CORRIDOR_ROW=".*Vedder River.*" node app/tools/testbed/run.mjs corridor-window
export const corridorWindow = {
  id: 'corridor-window',
  inAll: false,
  title: "T1567: does the save window's size line come on one water (CORRIDOR_Q), and what the log says if not",
  async run(ctx) {
    const d = ctx.device;
    await ctx.step(`${Q}: the save window's size line in 60 s`, async () => {
      d.sh(`pm grant ${d.APP_ID} android.permission.POST_NOTIFICATIONS`);   // a fresh install asks at first start
      await d.net('wifi');
      await coldStart(ctx);
      await openWater(ctx, { q: Q, row: ROW, view: 'map' });
      await ctx.until(() => ctx.hasId('satellite-home-rail'), { ms: 20_000, what: 'the save row' });
      d.logcatClear();
      ctx.flow('tap-id', { ID: 'satellite-home-rail' });
      ctx.flow('tap-id', { ID: 'satellite-block-main' });
      const t0 = Date.now();
      let got = false;
      try { await ctx.until(() => d.screenText().some((w) => SAVE_SIZE_LINE.test(w)), { ms: 60_000, what: "the window's size line" }); got = true; } catch { /* reported below */ }
      const secs = ((Date.now() - t0) / 1000).toFixed(1);
      d.screenshot(path.join(ctx.dir, `T1567-window-${got ? 'line' : 'none'}.png`));
      const words = d.screenText().filter((w) => /km|MB|GB|This save|Whole river|Download|read|could/i.test(w)).join(' | ');
      const log = d.sh('logcat -d -s ReactNativeJS:* | grep -iE "fail|error|corridor|piece|throw|Invalid|undefined" | tail -25');
      const out = `${got ? `line in ${secs} s` : 'NO line in 60 s'} · words: ${words} · log: ${log.trim().split('\n').map((l) => l.slice(l.indexOf(': ') + 2, l.indexOf(': ') + 300)).join(' || ') || '(none)'}`;
      if (!got) throw new Error(out);
      return out;
    });
  },
};

// (T1411 PR 2) THE LAYERS "CORRIDORS" ROW (the least change, a look question): its count with one corridor seeded as kept
// (the test bed's link: the store alone, no download), light and dark; a tap opens More > Offline maps. Not in `all`.
//   node app/tools/testbed/run.mjs corridor-layers
export const corridorLayers = {
  id: 'corridor-layers',
  inAll: false,
  title: 'T1411, T1501: the Layers "Corridors" row counts the saved corridors and is chosen like Map (never Offline maps)',
  async run(ctx) {
    const d = ctx.device;
    const night = (on) => d.sh(`cmd uimode night ${on ? 'yes' : 'no'}`);
    const link = (u) => d.sh(`am start -a android.intent.action.VIEW -d '${u}' ${d.APP_ID} >/dev/null`);
    const shot = (n) => d.screenshot(path.join(ctx.dir, `T1411-save-layers-${n}.png`));
    await ctx.step('one corridor kept: the Layers sheet\'s Corridors row (light, dark); a tap chooses it (T1501)', async () => {
      night(false); await d.net('wifi');
      await coldStart(ctx);
      await openWater(ctx, { q: Q, row: ROW, view: 'map' }); await d.sleep(4000);
      link('canifishthis://testbed/corridor?state=kept&detail=standard'); await d.sleep(4000);
      await toMap(ctx);
      ctx.flow('tap-text', { TEXT: 'Choose layers.*' }); await d.sleep(1500);
      ctx.flow('scroll-to-id', { ID: 'option-ground\\.corridors' }); await d.sleep(800);
      const row = d.screenText().filter((w) => /saved$/i.test(w)).join(' | ');
      shot('light');
      night(true); await d.sleep(4000); shot('dark'); night(false); await d.sleep(3000);
      ctx.flow('tap-id', { ID: 'option-ground\\.corridors' }); await d.sleep(2500);
      const opened = d.screenText().includes('Offline maps');
      shot('chosen');
      if (opened) throw new Error('(T1501) the Corridors row opened Offline maps');
      ctx.flow('tap-id', { ID: 'option-ground\\.map' }); await d.sleep(1000);
      ctx.flow('tap-text', { TEXT: 'Done' }); await d.sleep(1000);
      await toMap(ctx);
      await openWater(ctx, { q: Q, row: ROW, view: 'map' }); await d.sleep(2000);
      link('canifishthis://testbed/corridor?clear=1'); await d.sleep(1500);
      return `row: ${row || '(count not read)'}; chosen, sheet stayed`;
    });
  },
};
