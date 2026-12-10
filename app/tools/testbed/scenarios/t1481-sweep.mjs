// (T1481, scratch: NOT committed) THE UI SWEEP ON ANDROID. SWEEP_NIGHT=1 dark mode (put back after). SWEEP_PART:
//   keys   the largest-text walk (its node read) at the font/density set by LARGEST_FONT / LARGEST_DENSITY
//   extra  screens largest-text does not reach: Layers (online, offline), salmon + Conditions + Facts maps and keys, a gauge,
//          the offline map, water page and More
//   node app/tools/testbed/run.mjs t1481-sweep
import path from 'node:path';
import { closeWaters, coldStart, openWater, toMap } from './common.mjs';
import { find, look, shown, squeezed, tap } from '../lib/screen.mjs';

const NIGHT = process.env.SWEEP_NIGHT === '1';
const PARTS = (process.env.SWEEP_PART ?? 'keys,extra').split(',');
const TAG = process.env.LARGEST_TAG ?? 'sweep';

export const t1481Sweep = {
  id: 't1481-sweep',
  inAll: false,
  title: `T1481 sweep (${NIGHT ? 'dark' : 'light'}; ${PARTS.join('+')})`,
  async run(ctx) {
    const d = ctx.device;
    let n = 0;
    const [W] = d.sh('wm size').match(/(\d+)x(\d+)/).slice(1).map(Number);
    const seen = async (name) => {
      const file = path.join(ctx.dir, `T1481-${TAG}-x${String(++n).padStart(2, '0')}-${name}.png`);
      d.screenshot(file);
      try {
        const ns = await look(d, { busyOk: true });
        const bad = [];
        for (const x of ns) {
          if (!shown(x) || !(x.text || x.desc)) continue;
          if (x.box.x0 < -1 || x.box.x1 > W + 1) bad.push(`"${(x.text || x.desc).slice(0, 40)}" runs off the side`);
          else if (x.text && x.box.x1 - x.box.x0 >= 24 && squeezed(x, { minPerChar: 8 })) bad.push(`"${x.text.slice(0, 40)}" squeezed`);
        }
        if (bad.length) ctx.finding(`${name}: ${bad.slice(0, 6).join('; ')}`);
      } catch (e) { ctx.finding(`${name}: not read (${e.message.slice(0, 120)})`); }
      return path.basename(file);
    };
    const tapRe = async (re) => {
      const ns = await look(d, { busyOk: true });
      const x = ns.find((y) => shown(y) && re.test(y.desc || '') ) ?? ns.find((y) => shown(y) && re.test(y.text || ''));
      if (!x) throw new Error(`nothing matches ${re}`);
      tap(d, x); await d.sleep(1800);
    };
    const back = async () => { d.sh('input keyevent 4'); await d.sleep(900); };
    const swipeUp = async () => { d.sh('input swipe 540 1900 540 700 500'); await d.sleep(900); };
    const was = d.sh('cmd uimode night').trim();
    try {
      await ctx.step(`setup: ${NIGHT ? 'dark' : 'light'} mode, Wi-Fi`, async () => {
        d.sh(`cmd uimode night ${NIGHT ? 'yes' : 'no'}`);
        await d.net('wifi'); d.link('full', 'none');
        await coldStart(ctx);
        // 0.12.0's first run: notice, the units step (new; the testbed's dismiss-first-run does not know it), the tour
        const done = [];
        for (let i = 0; i < 10; i++) {
          const ns = await look(d, { busyOk: true });
          const has = (re) => ns.find((y) => shown(y) && (re.test(y.text || '') || re.test(y.desc || '')));
          const x = (has(/Choose your units/) && has(/^Continue$/)) || has(/^I understand$/) || has(/^Skip$/) || has(/^Got it$/)
            || (has(/Before you fish/) && has(/^Next$/));
          if (!x) break;
          done.push(x.text || x.desc); tap(d, x); await d.sleep(1500);
        }
        await closeWaters(ctx); await toMap(ctx);
        return `${was}; closed: ${done.join(', ') || 'nothing'}`;
      }, { shot: false, stop: true });

      if (PARTS.includes('keys')) {
        const { largestText } = await import('./largest-text.mjs');
        await largestText.run(ctx);
        await closeWaters(ctx); await toMap(ctx);
      }
      if (PARTS.includes('extra')) {
        await ctx.step('Layers sheet, online', async () => {
          await toMap(ctx);
          await tapRe(/^Choose layers/);
          const a = await seen('layers'); await swipeUp(); const b = await seen('layers-down'); await back(); return `${a}, ${b}`;
        });
        await ctx.step('salmon map and its key', async () => {
          await toMap(ctx);
          await tapRe(/^Colour by salmon/); await d.sleep(2500);
          const a = await seen('salmon-map');
          ctx.flow('tap-id', { ID: 'map-key-chip' }); await d.sleep(1500);
          const b = await seen('salmon-key');
          ctx.flow('tap-id', { ID: 'map-key-chip' }); await d.sleep(800);
          await tapRe(/^Colour by game fish/);
          return `${a}, ${b}`;
        });
        for (const t of ['Conditions', 'Facts']) await ctx.step(`${t} tab map and key`, async () => {
          await toMap(ctx); ctx.flow('tab', { TAB: t }); await d.sleep(3500);
          const a = await seen(`${t.toLowerCase()}-map`);
          ctx.flow('tap-id', { ID: 'map-key-chip' }); await d.sleep(1500);
          const b = await seen(`${t.toLowerCase()}-key`);
          ctx.flow('tap-id', { ID: 'map-key-chip' }); await d.sleep(800);
          return `${a}, ${b}`;
        });
        await ctx.step('a gauge page (Vedder River, Conditions)', async () => {
          await openWater(ctx, { q: 'Vedder River', row: 'Stream · .*', view: 'conditions' });
          await d.sleep(5000);
          const a = await seen('water-cond-vedder');
          const card = find(await look(d, { busyOk: true }), 'resource-id="gauge-card"');
          if (!card) { ctx.finding('no gauge card on Vedder Conditions'); return a; }
          tap(d, card); await d.sleep(4000);
          const b = await seen('gauge'); await swipeUp(); const c = await seen('gauge-down');
          await back();
          return `${a}, ${b}, ${c}`;
        });
        await ctx.step('a salmon water page (Vedder River, Rules, salmon card)', async () => {
          await openWater(ctx, { q: 'Vedder River', row: 'Stream · .*', view: 'regs' });
          await d.sleep(3000);
          const a = await seen('vedder-regs');
          await swipeUp(); const b = await seen('vedder-regs-down1');
          await swipeUp(); const c = await seen('vedder-regs-down2');
          await swipeUp(); const e = await seen('vedder-regs-down3');
          await closeWaters(ctx);
          return `${a}, ${b}, ${c}, ${e}`;
        });
        await ctx.step('offline: map, banner, Layers, water page, More', async () => {
          await d.net('offline');
          await coldStart(ctx); await closeWaters(ctx); await toMap(ctx); await d.sleep(4000);
          const out = [await seen('off-map')];
          await tapRe(/^Choose layers/); out.push(await seen('off-layers')); await back();
          await openWater(ctx, { q: 'Vedder River', row: 'Stream · .*', view: 'regs' }); await d.sleep(3000);
          out.push(await seen('off-vedder-regs'));
          ctx.flow('tap-id', { ID: 'water-view-conditions' }); await d.sleep(3500); out.push(await seen('off-vedder-cond'));
          ctx.flow('tap-id', { ID: 'water-view-map' }); await d.sleep(3500); out.push(await seen('off-vedder-map'));
          await closeWaters(ctx); await toMap(ctx);
          ctx.flow('tab', { TAB: 'More' }); await d.sleep(2000); out.push(await seen('off-more'));
          return out.join(', ');
        });
      }
    } finally {
      await d.net('wifi').catch(() => {});
      d.sh(`cmd uimode night ${/yes/.test(was) ? 'yes' : 'no'}`);
      ctx.finding(`put back: Wi-Fi, ${was}`);
    }
  },
};
