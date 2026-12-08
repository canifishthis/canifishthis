// (T1381) A SHEET'S DONE WITH THE NOTIFICATION SHADE PULLED DOWN (the staging report: "when the new app version is
// downloading and you have notifications open you can't click done; drag down to close the notification"). A system
// download notification is posted (`cmd notification post`, as the DownloadManager's is), the layers sheet is open, the
// shade is expanded, and Done is tapped: the shade is the SYSTEM's window above the app, so the tap shows what the app can
// and cannot do. Then the shade is collapsed and Done works. Not in `all`.
//
//   node app/tools/testbed/run.mjs shade-done
import path from 'node:path';
import { coldStart, toMap } from './common.mjs';

export const shadeDone = {
  id: 'shade-done',
  inAll: false,
  title: 'T1381: Done with the notification shade down (a download notification up)',
  async run(ctx) {
    const d = ctx.device;
    const shot = (name) => d.screenshot(path.join(ctx.dir, `T1381-${name}.png`));
    await ctx.step('the map up, the layers sheet open', async () => {
      await d.net('wifi'); d.link('full', 'none');
      await coldStart(ctx, { ms: 90_000 });
      await toMap(ctx);
      ctx.flow('tap-text', { TEXT: 'Choose layers.*' });
      await ctx.until(() => ctx.hasId('sheet-panel'), { ms: 8000, what: 'the layers sheet (sheet-panel)' });
      await d.sleep(600);
      shot('sheet');
      return 'sheet open';
    });
    await ctx.step('a download notification is up and the shade is pulled down; Done is tapped', async () => {
      d.sh('cmd notification post -S bigtext -t "Downloading" T1381 "canifishthis update 40%"');
      await d.sleep(1500);
      shot('heads-up');
      d.sh('cmd statusbar expand-notifications');
      await d.sleep(1500);
      shot('shade');
      let tapped = 'tap sent';
      try { ctx.flow('tap-text', { TEXT: 'Done' }); } catch (e) { tapped = `the tap found no Done: ${String(e).slice(0, 120)}`; }
      await d.sleep(1200);
      const stillOpen = ctx.hasId('sheet-panel');
      shot('after-done-under-shade');
      return `${tapped}; sheet still open after Done under the shade: ${stillOpen}`;
    });
    await ctx.step('the shade collapsed: Done closes the sheet', async () => {
      d.sh('cmd statusbar collapse');
      await d.sleep(1000);
      if (ctx.hasId('sheet-panel')) ctx.flow('tap-text', { TEXT: 'Done' });
      await d.sleep(1200);
      shot('after-done-collapsed');
      if (ctx.hasId('sheet-panel')) throw new Error('Done did not close the sheet with the shade collapsed');
      d.sh('cmd notification cancel T1381 2>/dev/null || true');
      return 'closed';
    });
  },
};
