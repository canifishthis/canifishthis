// (T1418) iPHONE: THE KEY SCREENS AT THE LARGEST ACCESSIBILITY TEXT SIZE, shot. The simulator's content size is set to
// `accessibility-extra-extra-extra-large` (the top of the Larger Accessibility Sizes) for the walk and PUT BACK to what it was
// in `finally` (the kept simulator is shared). One picture per screen (`T1418-ios-<tag>-<n>-<name>.png`); the iOS tree
// gives no pixel boxes here, so the pictures are the check: look at them. The step fails when a screen cannot be reached.
// Registered in run-ios.mjs's SCENARIOS (not in `all`).
//   node app/tools/testbed/run-ios.mjs largest-text-ios     (LARGEST_TAG=before|after, LARGEST_SIZE=<simctl size>, LARGEST_ONLY=map,search)
import path from 'node:path';

const TAG = process.env.LARGEST_TAG ?? 'run';
const SIZE = process.env.LARGEST_SIZE ?? 'accessibility-extra-extra-extra-large';
const ONLY = process.env.LARGEST_ONLY ? process.env.LARGEST_ONLY.split(',') : null;
const Q = process.env.LARGEST_Q ?? 'Coquitlam River';
const ROW = process.env.LARGEST_ROW ?? '.* · Region 2 · MU 2-8.*';
const TABS = { regs: 'Rules', conditions: 'Conditions', info: 'Facts', map: 'Map' };

export const largestTextIos = {
  id: 'largest-text-ios',
  inAll: false,
  title: 'T1418: the key screens at the largest accessibility text size',
  async run(ctx) {
    const d = ctx.device;
    const set = (v) => d.simctl(['ui', d.udid(), 'content_size', v]);
    const was = d.simctl(['ui', d.udid(), 'content_size']).toString().trim().split(/\s+/).pop() || 'large';
    let n = 0;
    const seen = async (name) => {
      await d.sleep(900);
      const f = path.join(ctx.dir, `T1418-ios-${TAG}-${String(++n).padStart(2, '0')}-${name}.png`);
      d.screenshot(f);
      return path.basename(f);
    };
    const want = (k) => !ONLY || ONLY.includes(k);
    const down = () => ctx.swipe([200, 700], [200, 250], 500);
    try {
      await ctx.step(`setup: content size ${SIZE} (was ${was}), a cold start`, async () => {
        await d.net('wifi');
        set(SIZE);
        await d.sleep(2500);
        await ctx.ios.coldStart(ctx, { ms: 600_000 });
        return `was ${was}`;
      });
      if (want('map')) await ctx.step('the map: top bar, rail, tab bar', async () => { await d.sleep(3000); return seen('map'); });
      if (want('search')) await ctx.step('search: a query and its results', async () => {
        ctx.flow('search', { Q });
        await d.sleep(2000);
        return seen('search-results');
      });
      if (want('water')) for (const [view, tab] of Object.entries(TABS)) {
        await ctx.step(`a water's page, ${view} tab (${Q})`, async () => {
          await ctx.ios.toMap(ctx);
          ctx.flow('search', { Q });
          await d.sleep(1500);
          ctx.flow('open-result', { LINE: ROW });
          await ctx.until(() => d.hasId('water-back'), { ms: 30_000, what: 'the water page (water-back)' });
          ctx.flow('tab', { TAB: tab });
          await d.sleep(view === 'regs' ? 2500 : 6000);
          const out = [await seen(`water-${view}`)];
          for (let i = 1; i <= 2; i++) { down(); await d.sleep(900); out.push(await seen(`water-${view}-down${i}`)); }
          return out.join(', ');
        });
      }
      if (want('spots')) await ctx.step('Spots tab', async () => {
        await ctx.ios.toMap(ctx);
        ctx.flow('tab', { TAB: 'Spots' });
        await d.sleep(2000);
        return seen('spots');
      });
      if (want('more')) await ctx.step('More', async () => {
        await ctx.ios.toMap(ctx);
        ctx.flow('tab', { TAB: 'More' });
        await d.sleep(2000);
        const out = [await seen('more')];
        down(); await d.sleep(900); out.push(await seen('more-down1'));
        return out.join(', ');
      });
    } finally {
      set(was);
      ctx.finding(`content size put back to ${was}`);
    }
  },
};
