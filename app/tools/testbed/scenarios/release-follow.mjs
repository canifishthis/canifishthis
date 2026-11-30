// (T1330, was T1316's no-restart walk) A DATA UPDATE APPLIED BY RESTARTING THE APP: the reader is on Info > Runs; a
// release (`data-book`) is staged, and the next return from the background restarts the app onto it; then Runs draws (it
// never says "out of date" for the new map) and More > Data names the new release. Acceptance of T1330 with
// `retire-swap` (the open water comes back) and `big-update` (a release that will not open rolls back). Leaves the app
// on the live release (the last step resets the channel).
import { checkNow, coldStart, logStatus, openLog, toBackground, toMap } from './common.mjs';

const STALE = /Run timing is out of date for this map/;

export const releaseFollow = {
  id: 'release-follow',
  title: 'A data update: the app restarts onto it, Runs draws and More > Data names the new release',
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
    await ctx.step('an update (data file + rule book) is staged; the next return restarts the app onto it', async () => {
      target = ctx.updates('data-book').data_release;
      openLog(ctx);
      await checkNow(ctx, /Release, (changed|staged)/);
      await ctx.waitText(/Release, staged/, 5 * 60_000);
      await toMap(ctx);
      const pid = ctx.device.pidOf();
      await toBackground(ctx);
      ctx.device.launch();
      // the restart's boot screen (brief: a soft wait, said in the result); the applied row comes from the new launch
      const restarted = await ctx.until(() => ctx.hasId('boot-screen'), { ms: 15_000, what: 'the restart\'s boot screen (boot-screen)', soft: true });
      openLog(ctx);
      await ctx.waitText(/Release, applied/, 120_000);
      // a JS reload keeps the process: the same pid is expected (a new one would be a crash and a cold start)
      return `${target} · ${restarted ? 'boot screen seen' : 'no boot screen seen (a fast restart)'} · pid ${pid} → ${ctx.device.pidOf()}`;
    });
    await ctx.step('after the restart, Runs never says "out of date" for the new map', async () => {
      await toMap(ctx);
      ctx.flow('tab', { TAB: 'Info' });
      ctx.flow('tap-text', { TEXT: 'Runs' });
      for (let i = 0; i < 20; i++) {
        if (ctx.device.screenText().some((w) => STALE.test(w))) throw new Error('Runs says "out of date" after the restart onto the update');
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
