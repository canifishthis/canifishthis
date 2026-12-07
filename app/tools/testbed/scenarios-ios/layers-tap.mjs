// (T1436) iPHONE TWIN of scenarios/layers-tap.mjs: does a tap on the layers sheet reach the map under it? A river is put
// under the sheet's Done, then under its Satellite tile; each way the sheet is opened and tapped LT_TRIES times (default
// 10): a ground tile, then Done. The test-bed build logs `[tap] {…}` for every press that reaches the map's water hit test and
// `[open] {…}` for every water opened: after a tap on the sheet there must be neither, and no water page. A CONTROL at
// the end of each way taps the same point with the sheet closed: it must reach the map (`[tap]` with a hit). Points are
// iOS points (the app's dp). Not in `all`.
//
//   node app/tools/testbed/run-ios.mjs layers-tap      (LT_TRIES=n; LT_Q / LT_ROW pick another river)
import path from 'node:path';
import { runYaml, swipeYaml } from '../lib/ios-flow.mjs';

const TRIES = Number(process.env.LT_TRIES ?? 10);
const Q = process.env.LT_Q ?? 'Vedder River';
const ROW = process.env.LT_ROW ?? 'Show Vedder River,.*';

const mid = (n) => ({ x: Math.round((n.box.x0 + n.box.x1) / 2), y: Math.round((n.box.y0 + n.box.y1) / 2) });
const tagged = (ctx, tag) => ctx.device.logcatJs().split('\n').filter((l) => l.includes(`[${tag}] `))
  .map((l) => { try { return JSON.parse(l.slice(l.indexOf(`[${tag}] `) + tag.length + 3)); } catch { return null; } }).filter(Boolean);
/** The press lines the map logged since the mark: `[tap]` (the handler reached) and `[open]` (a water opened). */
const reached = (ctx) => ctx.device.logcatJs().split('\n').filter((l) => l.includes('[tap] ') || l.includes('[open] '))
  .map((l) => l.slice(l.indexOf('[', l.indexOf('javascript]') + 1)).slice(0, 160));

export const layersTapIos = {
  id: 'layers-tap',
  inAll: false,
  title: `T1436: a tap on the layers sheet never reaches the map under it (iOS; ${TRIES} tries each way)`,
  async run(ctx) {
    const d = ctx.device;
    const { coldStart, toMap, pageBack } = ctx.ios;
    let at = null, done = null, sat = null;
    const tapAt = (p) => ctx.flow('ios-tap-at', { POINT: `${p.x},${p.y}` });
    const onPage = () => d.hasId('water-back');
    const openSheet = async () => {
      ctx.flow('tap-text', { TEXT: 'Choose layers.*' });
      await ctx.until(() => d.hasId('sheet-panel'), { ms: 8000, what: 'the layers sheet (sheet-panel)' });
      await d.sleep(600);
    };
    const closed = () => ctx.until(() => !d.hasId('sheet-panel'), { ms: 8000, what: 'the layers sheet gone' });
    const way = async (name, point, act) => {
      const bad = [];
      // a line logged after a try's read, before the next mark, is that try's (read here, before any flow or mark)
      const late = (i) => { const l = reached(ctx); if (l.length) bad.push(`#${i} (late): ${l.join(' ; ')}`); };
      for (let i = 1; i <= TRIES; i++) {
        if (i > 1) late(i - 1);
        await openSheet();
        d.logcatClear();
        await act(i);
        await closed();
        await d.sleep(2500);                                 // the map's click (~300 ms) and the log stream's beat
        const lines = reached(ctx);
        const page = onPage();
        if (lines.length || page) {
          bad.push(`#${i}: ${page ? 'a water page open; ' : ''}${lines.join(' ; ')}`);
          d.screenshot(path.join(ctx.dir, `T1436-ios-${name}-${i}.png`));
          if (page) { await pageBack(ctx); await d.sleep(2000); }
        }
      }
      late(TRIES);
      d.logcatClear();
      tapAt(point);
      await d.sleep(3500);
      const ctl = reached(ctx);
      const hit = ctl.find((l) => l.startsWith('[tap]') && !/"hit":null/.test(l));
      if (onPage()) { await pageBack(ctx); await d.sleep(2500); }
      if (bad.length) throw new Error(`${bad.length}/${TRIES} sheet taps reached the map: ${bad.join(' | ')}`);
      if (!hit) throw new Error(`control: a tap at ${point.x},${point.y} with the sheet closed did not hit the river (${ctl.join(' ; ') || 'no [tap] line'}): the tries prove nothing`);
      return `${TRIES}/${TRIES} sheet taps never reached the map; control at ${point.x},${point.y} hit ${hit.slice(0, 90)}`;
    };
    const panTo = async (name, from, to) => {
      runYaml(ctx.dir, `T1436-pan-${name}`, swipeYaml([from.x, from.y], [to.x, to.y], 2500));
      await d.sleep(3500);
    };

    await ctx.step('cold start', async () => { await coldStart(ctx); await d.sleep(3000); }, { stop: true });
    await ctx.step(`${Q} framed: the app's own tap point on it`, async () => {
      await toMap(ctx);
      d.logcatClear();
      ctx.flow('search', { Q });
      ctx.flow('open-result', { LINE: ROW });
      await d.sleep(3500);
      await pageBack(ctx);
      await d.sleep(3000);
      // the camera at rest: no new [target] for 5 s, then the tallest map's latest (iOS points = win + point)
      let n = -1, since = Date.now();
      const end = Date.now() + 30_000;
      while (Date.now() < end) {
        await d.sleep(1000);
        const now = tagged(ctx, 'target').length;
        if (now !== n) { n = now; since = Date.now(); continue; }
        if (n > 0 && Date.now() - since >= 5000) break;
      }
      const all = tagged(ctx, 'target');
      const tall = Math.max(0, ...all.map((x) => x.win?.h ?? 0));
      const t = all.filter((x) => (x.win?.h ?? 0) === tall).at(-1);
      if (!t || t.none || !t.win) throw new Error(`the app named no tap target for the river (${all.length} [target] lines)`);
      at = { x: Math.round(t.win.x + t.x), y: Math.round(t.win.y + t.y) };
      return `target at ${at.x},${at.y} pt`;
    }, { stop: true });
    await ctx.step('the sheet\'s Done and Satellite tile, measured', async () => {
      await openSheet();
      const n = d.nodes();
      const dn = n.find((x) => x.text === 'Done' || x.desc === 'Done');
      const st = n.find((x) => x.id === 'option-ground.satellite');
      d.screenshot(path.join(ctx.dir, 'T1436-ios-sheet.png'));
      if (!dn || !st) throw new Error(`no ${dn ? '' : 'Done '}${st ? '' : 'option-ground.satellite'} on the sheet`);
      done = mid(dn); sat = mid(st);
      tapAt(done);
      await closed();
      return `Done at ${done.x},${done.y} pt; Satellite at ${sat.x},${sat.y} pt`;
    }, { stop: true });
    await ctx.step('the river under Done: a ground tile, then Done', async () => {
      await panTo('done', at, done);
      d.screenshot(path.join(ctx.dir, 'T1436-ios-river-under-done.png'));
      return way('done', done, async (i) => {
        if (i % 2) { tapAt(sat); await d.sleep(500); }      // odd tries: Satellite (on/off) first; even: Done alone
        tapAt(done);
      });
    });
    await ctx.step('the river under the Satellite tile: Satellite, then Done', async () => {
      await panTo('satellite', done, sat);
      d.screenshot(path.join(ctx.dir, 'T1436-ios-river-under-satellite.png'));
      return way('satellite', sat, async () => { tapAt(sat); await d.sleep(500); tapAt(done); });
    });
    await ctx.step('the Map ground put back', async () => {
      await openSheet();
      ctx.flow('tap-id', { ID: 'option-ground\\.map' });
      tapAt(done);
      await closed();
    });
  },
};
