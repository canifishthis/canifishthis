// (T1418 PROPOSAL MOCK, never merged) iPhone: the water Rules tab's header in Today and the looks A, B, C at the top
// accessibility text size (capped 2x) and at the default size. The water is opened at the default size, then the content
// size is raised with the page open (the app follows it). The size is put back in `finally`.
import path from 'node:path';
const SIZE = process.env.LARGEST_SIZE ?? 'accessibility-extra-extra-extra-large';
export const rulesHeaderIos = {
  id: 'rules-header-ios', inAll: false, title: 'T1418 mock: the water Rules tab header looks at the largest text (iPhone)',
  async run(ctx) {
    const d = ctx.device;
    const set = (v) => d.simctl(['ui', d.udid(), 'content_size', v]);
    const was = d.simctl(['ui', d.udid(), 'content_size']).toString().trim().split(/\s+/).pop() || 'large';
    const look = (q) => d.openUrl(`canifishthis://testbed/rulesheader?${q}`);
    try {
      await ctx.step('open Coquitlam River on its Rules tab at the default size', async () => {
        set('large'); d.appearance('light');
        await ctx.ios.coldStart(ctx, { ms: 600_000 }); await d.sleep(4000);
        ctx.flow('search', { Q: 'Coquitlam River' }); await d.sleep(2000);
        ctx.flow('open-result', { LINE: 'Show Coquitlam River,.*' });
        await ctx.until(() => d.hasId('water-back'), { ms: 30_000, what: 'water page' });
        ctx.flow('tap-id', { ID: 'water-view-regs' });
        await d.sleep(4000);
        for (const L of ['today', 'C']) { look(`look=${L}`); await d.sleep(3000); d.screenshot(path.join(ctx.dir, `rh-ios-default-${L}.png`)); }
        return 'ok';
      });
      await ctx.step(`the top size (${SIZE}), looks Today, A, B, C`, async () => {
        set(SIZE); await d.sleep(6000);
        for (const L of ['today', 'A', 'B', 'C']) {
          look(`look=${L}`); await d.sleep(5000);
          d.screenshot(path.join(ctx.dir, `rh-ios-large-${L}.png`));
          // the reader scrolls into the rules: what stays fixed, and how much of the screen the rules get
          ctx.swipe([200, 650], [200, 350], 600); await d.sleep(1800);
          d.screenshot(path.join(ctx.dir, `rh-ios-large-${L}-down.png`));
          ctx.swipe([200, 300], [200, 750], 300); await d.sleep(400); ctx.swipe([200, 300], [200, 750], 300); await d.sleep(1200);
        }
        look('look=today');
        return 'ok';
      });
    } finally { set(was); ctx.finding(`content size put back to ${was}`); }
  },
};
