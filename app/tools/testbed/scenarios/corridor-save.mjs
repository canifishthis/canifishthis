// (T1411 step 2, PR 2) SAVING A SATELLITE CORRIDOR ON A PHONE (Mapbox; the owner's pick B, its save flow): a real download
// of a short river, then what the reader sees with no connection and after a restart, then Remove.
//   the water's Map tab: "Save satellite for offline" under the parts; its window (light, dark); "Part of it": the hint
//   to tap the two ends on the map (cancelled); Download (Standard); More > Offline maps while it downloads and once kept;
//   the engine's packs logged (its bytes and resources beside the estimate); airplane mode: the Rules
//   map on the river, satellite inside the outline, plain ground outside, "Satellite saved"; the app closed and opened
//   again with no connection: Offline maps still lists it (the engine's regions are the one source); Remove.
//   Pictures: out/<run>/T1411-save-*.png. Put back at the end: Wi-Fi, the Map base, light. Not in `all`.
//   node app/tools/testbed/run.mjs corridor-save        (session.sh --engine mapbox: the Mapbox AVD only)
//   CORRIDOR_Q / CORRIDOR_ROW: the water (default Mamquam River)
import path from 'node:path';
import { appUp, closeWaters, coldStart, openWater, toMap } from './common.mjs';

const Q = process.env.CORRIDOR_Q ?? 'Mamquam';
const ROW = process.env.CORRIDOR_ROW ?? '.*Mamquam River.*';
const KEY = /^Satellite (saved|still downloading)/;
// a point on the river for the camera (the default: on the Mamquam, the `corridors` scenario's [corridor] line)
// a second river, for the no-connection pictures (never opened on the test phone, so no picture of it is cached)
const OTHER_Q = process.env.CORRIDOR_Q2 ?? 'Cowichan River';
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
      await ctx.until(() => ctx.hasId('corridor-save-open'), { ms: 20_000, what: 'the save row (corridor-save-open)' });
      await d.sleep(4000);
      shot('bar-light');
      return 'row shown';
    }, { stop: true });

    await ctx.step('the window: Whole river / Part of it, Standard / Close-up with pictures, the size, Download (light, dark)', async () => {
      ctx.flow('tap-id', { ID: 'corridor-save-open' });
      await ctx.until(() => text().some((w) => /^About .* on this device$/.test(w)), { ms: 60_000, what: 'the window\'s size line' });
      await d.sleep(8000);                                         // the two pictures: the river live from Mapbox
      shot('window-light');
      const size = text().find((w) => /^About .* on this device$/.test(w));
      const notes = text().filter((w) => /about .* MB$/.test(w));
      night(true); await d.sleep(4000);
      shot('window-dark');
      night(false); await d.sleep(3000);
      return `${size} · ${notes.join(' | ')}`;
    });

    await ctx.step('"Part of it": the hint to tap the two ends on the map, then Cancel; greyed on a water of one part', async () => {
      ctx.flow('tap-id', { ID: 'option-part' });
      const hint = await ctx.until(() => ctx.hasId('corridor-pick'), { ms: 6000, what: 'the ends hint (corridor-pick)', soft: true });
      if (!hint) {                                              // one part: nothing to choose, the window stays
        if (!ctx.hasId('corridor-save')) throw new Error('"Part of it" on a one-part water left the window');
        return text().find((w) => /is one part$/.test(w)) ?? '(greyed, no words read)';
      }
      await d.sleep(1500);
      shot('pick-light');
      ctx.flow('tap-id', { ID: 'corridor-pick-cancel' });
      await ctx.until(() => ctx.hasId('corridor-save'), { ms: 10_000, what: 'the window back (corridor-save)' });
      ctx.flow('tap-id', { ID: 'option-whole' }); await d.sleep(1500);
      return 'hint shown, cancelled';
    });

    await ctx.step('Download (Standard, whole river): the grey outline; Offline maps while it downloads', async () => {
      await ctx.until(() => text().some((w) => /^About .* on this device$/.test(w)), { ms: 60_000, what: 'the size again' });
      ctx.flow('scroll-to-id', { ID: 'corridor-save-download' });             // below the window's fold
      d.link('hsdpa', 'none');                                                // slowed: the row is seen downloading
      ctx.flow('tap-id', { ID: 'corridor-save-download' }); await d.sleep(3000);
      shot('downloading-map');
      await offlinePage();
      await ctx.until(() => ctx.hasId('offline-imagery'), { ms: 30_000, what: 'the Satellite by area rows (offline-imagery)' });
      await d.sleep(4000);
      shot('downloading-list');
      d.link('full', 'none');
      return text().filter((w) => /Downloading|Waiting|failed/.test(w)).join(' | ');
    });

    await ctx.step('kept: Offline maps lists it with its size; the engine\'s packs logged (its bytes beside the estimate)', async () => {
      await ctx.until(() => text().some((w) => /^Kept on this device · /.test(w)) || text().some((w) => /Download failed/.test(w)),
                      { ms: 15 * 60_000, every: 5000, what: 'Kept on this device' });
      if (text().some((w) => /Download failed/.test(w))) { shot('failed-list'); throw new Error('the download failed'); }
      ctx.flow('scroll-to-id', { ID: 'offline-imagery' }); await d.sleep(1000);
      shot('kept-list-light');
      night(true); await d.sleep(4000); shot('kept-list-dark'); night(false); await d.sleep(3000);
      await openWater(ctx, { q: Q, row: ROW, view: 'map' }); await d.sleep(3000);  // the seed links live on the water's Map tab
      d.logcatClear();
      link('canifishthis://testbed/corridor?packs=1');
      await ctx.until(() => seen().some((l) => l.includes('"estimate"')), { ms: 30_000, what: 'the [corridor] packs line' });
      const line = seen().find((l) => l.includes('"estimate"'));
      return line.slice(line.indexOf('{'));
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
        // found while online (search needs the network). One lone result leaves the keyboard up, and its "Open features
        // menu" key then answers the flow's "Open …" tap: the keyboard is put away first.
        await closeWaters(ctx); await toMap(ctx);
        ctx.flow('search', { Q: OTHER_Q });
        if (/mInputShown=true/.test(d.sh('dumpsys input_method') ?? '')) { d.sh('input keyevent 4'); await d.sleep(1000); }
        ctx.flow('open-result', { LINE: OTHER_ROW });
        await ctx.until(() => ctx.hasId('water-view-regs'), { ms: 20_000, what: `the water screen of ${OTHER_Q} (water-view-regs)` });
        ctx.flow('tap-id', { ID: 'water-view-map' });
        await ctx.until(() => ctx.hasId('corridor-save-open'), { ms: 30_000, what: 'the save row (corridor-save-open)' });
        await d.net('offline'); await d.sleep(5000);                               // cut now: the window's pictures are not yet asked for
        ctx.flow('tap-id', { ID: 'corridor-save-open' });
        await ctx.until(() => text().some((w) => /^About .* on this device$/.test(w)), { ms: 60_000, what: 'the window\'s size line' });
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

// (T1411 PR 2) THE LAYERS "CORRIDORS" ROW (the least change, a look question): its count with one corridor seeded as kept
// (the test bed's link: the store alone, no download), light and dark; a tap opens More > Offline maps. Not in `all`.
//   node app/tools/testbed/run.mjs corridor-layers
export const corridorLayers = {
  id: 'corridor-layers',
  inAll: false,
  title: 'T1411: the Layers "Corridors" row counts the saved corridors and opens Offline maps',
  async run(ctx) {
    const d = ctx.device;
    const night = (on) => d.sh(`cmd uimode night ${on ? 'yes' : 'no'}`);
    const link = (u) => d.sh(`am start -a android.intent.action.VIEW -d '${u}' ${d.APP_ID} >/dev/null`);
    const shot = (n) => d.screenshot(path.join(ctx.dir, `T1411-save-layers-${n}.png`));
    await ctx.step('one corridor kept: the Layers sheet\'s Corridors row (light, dark); a tap opens Offline maps', async () => {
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
      shot('opened');
      if (!opened) throw new Error('the Corridors row did not open Offline maps');
      await toMap(ctx);
      await openWater(ctx, { q: Q, row: ROW, view: 'map' }); await d.sleep(2000);
      link('canifishthis://testbed/corridor?clear=1'); await d.sleep(1500);
      return `row: ${row || '(count not read)'}; opened Offline maps`;
    });
  },
};
