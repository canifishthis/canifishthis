// T1493 lane M (owner's pick C): More -> About on a staging build, scrolled to the Versions table, where a test build lists
// Version, Build, Test version, Code, Data release (and Came with data). Picture: ctx.dir/about-build-android.png.
import path from 'node:path';
import { coldStart, toMap } from './common.mjs';
import { scrollTo, tap } from '../lib/screen.mjs';
export const aboutBuild = {
  id: 'about-build', inAll: false, title: 'T1493 About lists the build facts on a test build',
  async run(ctx) {
    const d = ctx.device;
    await ctx.step('More -> About, the Versions table', async () => {
      await d.net('wifi'); d.link('full', 'none');
      await coldStart(ctx, { ms: 120_000 }); await toMap(ctx);
      ctx.flow('tab', { TAB: 'More' });
      await ctx.until(() => ctx.hasId('more-screen'), { ms: 15_000, what: 'More (more-screen)' });
      tap(d, await scrollTo(d, 'resource-id="menu-item-about"', { top: 300, bottom: 2100 }));
      await d.sleep(2500);
      await scrollTo(d, 'resource-id="about-version-Code"', { top: 300, bottom: 1900 });
      d.sh('input swipe 540 1500 540 1100 500'); await d.sleep(1200);
      d.screenshot(path.join(ctx.dir, 'about-build-android.png'));
      if (!ctx.hasId('about-version-Code')) throw new Error('About shows no Code row: not a test build, or the build states no commit');
      return 'shot';
    });
  },
};
