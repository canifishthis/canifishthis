// (0.12.1 lane A, iPhone) T1485 More's refresh line, T1486 the tour card's top line, and the add-spot page's Next button above the
// software keyboard, at the default text size and at the top accessibility size. Pictures `s0121a-ios-<TAG>-<size>-<what>.png`; the Next
// button's box is read against the keyboard's top (the keyboard's pixels, keyboard.mjs `measure`). The content size is put back after.
// Not in `all`.   SMALL_A_TAG=after node app/tools/testbed/run-ios.mjs small-0121-a
import path from 'node:path';
import { runYaml } from '../lib/ios-flow.mjs';
import { addAtMineIos, measure, softKeyboard, TABS } from './keyboard.mjs';

const TAG = process.env.SMALL_A_TAG ?? 'run';
const SIZES = ['large', 'accessibility-extra-extra-extra-large'];
const APP = 'ca.canifishthis.app';
const LAKE = { lon: -121.9870, lat: 49.0535 };

export const small0121aIos = {
  id: 'small-0121-a', inAll: false, title: '0.12.1 lane A on the iPhone: More, the tour card, the add page against the keyboard',
  async run(ctx) {
    const d = ctx.device;
    const set = (v) => d.simctl(['ui', d.udid(), 'content_size', v]);
    const was = d.simctl(['ui', d.udid(), 'content_size']).toString().trim().split(/\s+/).pop() || 'large';
    const shot = (size, what) => d.screenshot(path.join(ctx.dir, `s0121a-ios-${TAG}-${size.startsWith('acc') ? 'a11y' : 'normal'}-${what}.png`));
    const yaml = (name, body) => { const r = runYaml(ctx.dir, `${name}-${Date.now()}`, `appId: ${APP}\n---\n${body}`); if (!r.ok) throw new Error(`${name}: ${r.said}`); };
    try {
      softKeyboard(d, true);
      for (const size of SIZES) {
        await ctx.step(`setup: content size ${size}, a cold start`, async () => { await d.net('wifi'); set(size); await d.sleep(2500); await ctx.ios.coldStart(ctx, { ms: 600_000 }); return 'ok'; });
        await ctx.step(`T1485 More (${size})`, async () => {
          ctx.flow('tap-point', { POINT: TABS.more }); await d.sleep(2500); shot(size, 'more'); return 'ok';
        });
        await ctx.step(`T1486 the tour card (${size})`, async () => {
          yaml('help', '- scrollUntilVisible:\n    element: { id: "menu-item-help" }\n    centerElement: true\n    timeout: 20000\n- tapOn: { id: "menu-item-help" }\n');
          await d.sleep(1500);
          yaml('replay', '- scrollUntilVisible:\n    element: { text: "Replay the walkthrough" }\n    centerElement: true\n    timeout: 20000\n- tapOn: { text: "Replay the walkthrough" }\n');
          await ctx.until(() => d.hasId('guide-skip') || d.hasId('guide-count'), { ms: 20_000, what: 'the tour card' });
          await d.sleep(1500); shot(size, 'tour');
          try { ctx.flow('tap-id', { ID: 'guide-skip' }); } catch { /* the next step starts from the Map */ }
          await d.sleep(1000); return 'ok';
        });
        await ctx.step(`the add page's step 2: Next against the keyboard (${size})`, async () => {
          await ctx.ios.toMap(ctx);
          d.privacy('grant'); d.geo(LAKE.lon, LAKE.lat);
          ctx.flow('tap-point', { POINT: TABS.spots }); await d.sleep(1500);
          await addAtMineIos(ctx);
          yaml('name', '- tapOn: { id: "add-name" }\n- inputText: "probe"\n'); await d.sleep(1500);
          const m = measure(ctx, `s0121a-${size.startsWith('acc') ? 'a11y' : 'normal'}-next`, 'add-next');
          shot(size, 'addspot-keyboard');
          if (m.covered !== 'clear') throw new Error(`Next is not above the keyboard: ${m.note}`);
          return m.note;
        });
      }
    } finally { set(was); ctx.finding(`content size put back to ${was}`); }
  },
};
