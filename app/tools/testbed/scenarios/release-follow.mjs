// (T1316) A DATA UPDATE WITH THE APP OPEN: every reader follows the new release with no restart. The reader is on Info >
// Runs; a release (`data-book`) is installed and applied at the next pause; then, with the app NOT restarted, Runs must
// not say "out of date" (it loads for the new map and draws, or says nothing wrong) and More > Data names the new release.
// Acceptance of T1316. Leaves the app on the live release (the last step resets the channel).
import { checkNow, coldStart, logStatus, openLog, toBackground, toMap } from './common.mjs';

const STALE = /Run timing is out of date for this map/;

export const releaseFollow = {
  id: 'release-follow',
  title: 'A data update with the app open: Runs, the map and More > Data follow the new release, no restart',
  async run(ctx) {
    let target = null;
    await ctx.step('test channel reset; app up on Wi-Fi, holding the live release', async () => {
      const live = (await ctx.resetChannel()).release.data_release;
      await ctx.device.net('wifi');
      await coldStart(ctx);
      return live;
    });
    await ctx.step('Info > Runs is open (no "out of date" before the update)', async () => {
      ctx.flow('tab', { TAB: 'Info' });
      ctx.flow('tap-text', { TEXT: 'Runs' });
      await ctx.until(() => !ctx.device.screenText().some((w) => STALE.test(w)), { ms: 20_000, what: 'Runs without the out-of-date line' });
      return 'Runs open';
    });
    await ctx.step('an update (data file + rule book) is staged and applied at the next pause, the app not restarted', async () => {
      target = ctx.updates('data-book').data_release;
      openLog(ctx);
      await checkNow(ctx, /Release, (changed|staged)/);
      await ctx.waitText(/Release, staged/, 5 * 60_000);
      await toMap(ctx);
      await toBackground(ctx);
      ctx.device.launch();   // the same process: a return to the foreground, never a cold start
      openLog(ctx);
      await ctx.waitText(/Release, applied/, 60_000);
      return target;
    });
    await ctx.step('with no restart, Runs never says "out of date" for the new map', async () => {
      await toMap(ctx);
      ctx.flow('tab', { TAB: 'Info' });
      ctx.flow('tap-text', { TEXT: 'Runs' });
      // "Loading run timing for the new map" may show first; the wrong message never does
      for (let i = 0; i < 20; i++) {
        if (ctx.device.screenText().some((w) => STALE.test(w))) throw new Error('Runs says "out of date" after the update, with no restart');
        await ctx.device.sleep(1000);
      }
      return 'no out-of-date line for 20 s';
    });
    await ctx.step('More > Data names the new release', async () => {
      ctx.flow('tab', { TAB: 'More' });
      openLog(ctx);
      const head = ctx.device.screenText().find((w) => /release r-/.test(w)) ?? '';
      if (!head.includes(target)) throw new Error(`in use: ${head} (wanted ${target}); ${logStatus(ctx)}`);
      return head;
    });
    await ctx.step('channel reset (the app goes back to the live release)', async () => { await ctx.resetChannel(); });
  },
};
