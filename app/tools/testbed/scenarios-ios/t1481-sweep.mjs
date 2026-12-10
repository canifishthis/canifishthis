// (T1481, scratch: NOT committed) THE UI SWEEP ON iOS. SWEEP_NIGHT=1 dark appearance (put back after). SWEEP_PART:
//   keys   the largest-text walk at LARGEST_SIZE (default the top accessibility size)
//   extra  Layers, salmon / Conditions / Facts maps and keys, a gauge, and the app's "Simulate offline": map, Layers,
//          a water page, More
//   node app/tools/testbed/run-ios.mjs t1481-sweep-ios
import path from 'node:path';
import { runYaml } from '../lib/ios-flow.mjs';

const NIGHT = process.env.SWEEP_NIGHT === '1';
const PARTS = (process.env.SWEEP_PART ?? 'keys,extra').split(',');
const TAG = process.env.LARGEST_TAG ?? 'sweep';
const yaml = (ctx, name, body) => runYaml(ctx.dir, `${name}-${Date.now()}`, `appId: ca.canifishthis.app\n---\n${body}`);

export const t1481SweepIos = {
  id: 't1481-sweep-ios',
  inAll: false,
  title: `T1481 sweep on iOS (${NIGHT ? 'dark' : 'light'}; ${PARTS.join('+')})`,
  async run(ctx) {
    const d = ctx.device;
    let n = 0;
    const seen = async (name) => {
      await d.sleep(900);
      const f = path.join(ctx.dir, `T1481-ios-${TAG}-x${String(++n).padStart(2, '0')}-${name}.png`);
      d.screenshot(f);
      return path.basename(f);
    };
    const closeSearch = () => yaml(ctx, 'cs', '- tapOn: { text: "Close search", optional: true }\n- waitForAnimationToEnd: { timeout: 2000 }\n');
    const done = () => yaml(ctx, 'done', '- tapOn: { text: "Done", optional: true }\n- waitForAnimationToEnd: { timeout: 2000 }\n');
    const tapText = (t) => { const r = yaml(ctx, 'tt', `- tapOn: { text: "${t}", index: 0 }\n- waitForAnimationToEnd: { timeout: 4000 }\n`); if (!r.ok) throw new Error(`tap "${t}": ${r.said}`); };
    const tapId = (id) => { const r = yaml(ctx, 'ti', `- tapOn: { id: "${id}" }\n- waitForAnimationToEnd: { timeout: 4000 }\n`); if (!r.ok) throw new Error(`tap #${id}: ${r.said}`); };
    const down = () => ctx.swipe([200, 700], [200, 250], 500);
    const toMap = async () => { await ctx.ios.toMap(ctx); closeSearch(); await d.sleep(600); };
    const openWater = async (q, row, tab) => {
      await toMap();
      const r = yaml(ctx, 'find', `- tapOn: { id: "search-field" }
- runFlow:
    when: { visible: "Clear search text" }
    commands:
      - tapOn: "Clear search text"
- tapOn: { id: "search-field" }
- inputText: "${q}"
- tapOn: { id: "Search" }
- waitForAnimationToEnd: { timeout: 4000 }
- tapOn: { text: "${row}", index: 0 }
- waitForAnimationToEnd: { timeout: 4000 }
- tapOn: { text: "Open ([^s]|s[^p]|sp[^o]|spo[^t]|spot[^ ]).*", index: 0 }
- waitForAnimationToEnd: { timeout: 4000 }
`);
      if (!r.ok) throw new Error(`open ${q}: ${r.said}`);
      await ctx.until(() => d.hasId('water-back'), { ms: 30_000, what: 'the water page (water-back)' });
      if (tab) { ctx.flow('tab', { TAB: tab }); await d.sleep(5000); }
    };
    const leaveWater = async () => { for (let i = 0; i < 3 && d.hasId('water-back'); i++) { yaml(ctx, 'wc', '- tapOn: { id: "water-close", optional: true }\n- waitForAnimationToEnd: { timeout: 2000 }\n'); await d.sleep(800); } };
    try {
      await ctx.step(`setup: ${NIGHT ? 'dark' : 'light'} appearance, a cold start`, async () => {
        d.appearance(NIGHT ? 'dark' : 'light');
        await d.sleep(1500);
        await ctx.ios.coldStart(ctx, { ms: 600_000 });
        return 'ok';
      });
      if (PARTS.includes('water')) {
        // Vedder River's page by its link (search fails for the walk at the top size): each view at WATER_SIZE, top + down
        const size = process.env.WATER_SIZE ?? 'accessibility-extra-extra-extra-large';
        const was = d.simctl(['ui', d.udid(), 'content_size']).toString().trim().split(/\s+/).pop() || 'large';
        try {
          d.simctl(['ui', d.udid(), 'content_size', size]); await d.sleep(1500);
          d.simctl(['ui', d.udid(), 'content_size', was]); await d.sleep(1500);
          await openWater('Vedder', 'Show Vedder River,.*');
          d.simctl(['ui', d.udid(), 'content_size', size]); await d.sleep(3000);
          for (const [view, label] of [['regs', 'Rules'], ['conditions', 'Conditions'], ['info', 'Facts'], ['map', 'Map']]) await ctx.step(`Vedder River ${view} at ${size}`, async () => {
            for (let i = 0; i < 4; i++) { ctx.swipe([200, 300], [200, 750], 300); await d.sleep(400); }
            const r = yaml(ctx, 'wt', `- tapOn: { text: "${label}", index: 0 }\n- waitForAnimationToEnd: { timeout: 4000 }\n`);
            if (!r.ok) ctx.finding(`tab ${label}: ${String(r.said).slice(0, 120)}`);
            await d.sleep(4000);
            const a = await seen(`w-${view}`);
            const out = [a];
            if (view !== 'map') for (let i = 1; i <= 3; i++) { down(); await d.sleep(900); out.push(await seen(`w-${view}-down${i}`)); }
            return out.join(', ');
          });
        } finally { d.simctl(['ui', d.udid(), 'content_size', was]); ctx.finding(`content size put back to ${was}`); }
      }
      if (PARTS.includes('keys')) {
        const { largestTextIos } = await import('./largest-text.mjs');
        await largestTextIos.run(ctx);
      }
      if (PARTS.includes('extra')) {
        await ctx.step('Layers sheet', async () => {
          await leaveWater(); await toMap();
          tapText('Choose layers');
          const a = await seen('layers'); down(); await d.sleep(800); const b = await seen('layers-down'); done();
          return `${a}, ${b}`;
        });
        await ctx.step('salmon map and its key', async () => {
          await toMap();
          tapText('Colour by salmon openings'); await d.sleep(2500);
          const a = await seen('salmon-map');
          tapId('map-key-chip'); await d.sleep(1200); const b = await seen('salmon-key'); tapId('map-key-chip');
          tapText('Colour by game fish rules');
          return `${a}, ${b}`;
        });
        for (const t of ['Conditions', 'Facts']) await ctx.step(`${t} tab map and key`, async () => {
          await toMap(); ctx.flow('tab', { TAB: t }); await d.sleep(3500);
          const a = await seen(`${t.toLowerCase()}-map`);
          tapId('map-key-chip'); await d.sleep(1200); const b = await seen(`${t.toLowerCase()}-key`); tapId('map-key-chip');
          ctx.flow('tab', { TAB: 'Rules' });
          return `${a}, ${b}`;
        });
        await ctx.step('Vedder River: Rules down the page, Conditions, a gauge', async () => {
          await openWater('Vedder River', 'Show Vedder River,.*', 'Rules');
          const out = [await seen('vedder-regs')];
          for (let i = 1; i <= 3; i++) { down(); await d.sleep(800); out.push(await seen(`vedder-regs-down${i}`)); }
          ctx.flow('tab', { TAB: 'Conditions' }); await d.sleep(5000); out.push(await seen('vedder-cond'));
          if (d.hasId('gauge-card')) { tapId('gauge-card'); await d.sleep(4000); out.push(await seen('gauge')); down(); await d.sleep(800); out.push(await seen('gauge-down')); }
          else ctx.finding('no gauge card on Vedder Conditions');
          ctx.flow('tab', { TAB: 'Map' }); await d.sleep(5000); out.push(await seen('vedder-map'));
          await leaveWater();
          return out.join(', ');
        });
        await ctx.step('Simulate offline: map, Layers, a water page, More', async () => {
          await toMap(); await ctx.ios.openLog(ctx);
          ctx.flow('updates-log-action', { ACTION: 'offline' }); await d.sleep(1500);
          if (!d.screenText().some((x) => /Simulate offline: on/i.test(x))) throw new Error('Simulate offline did not go on');
          await toMap(); await d.sleep(2500);
          const out = [await seen('off-map')];
          tapText('Choose layers'); out.push(await seen('off-layers')); done();
          await openWater('Vedder River', 'Show Vedder River,.*', 'Rules'); out.push(await seen('off-vedder-regs'));
          ctx.flow('tab', { TAB: 'Conditions' }); await d.sleep(4000); out.push(await seen('off-vedder-cond'));
          await leaveWater(); await toMap();
          ctx.flow('tab', { TAB: 'More' }); await d.sleep(2000); out.push(await seen('off-more'));
          await toMap(); await ctx.ios.openLog(ctx);
          if (d.screenText().some((x) => /Simulate offline: on/i.test(x))) ctx.flow('updates-log-action', { ACTION: 'offline' });
          await toMap();
          return out.join(', ');
        });
      }
    } finally {
      d.appearance('light');
      ctx.finding('appearance put back to light');
    }
  },
};
