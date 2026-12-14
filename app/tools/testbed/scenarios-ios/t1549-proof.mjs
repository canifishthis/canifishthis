// (T1549) iPHONE (Mapbox): a real download keeps the save window open with its thin bar and "N% · x of y MB", the one
// iPhone line (the download goes on when the app is opened again), light and dark; Close mid-download; the bell lists
// the download and then says Saved. The simulator shares the Mac's network (no airplane step). Pictures: T1549-ios-*.png
//   node app/tools/testbed/run-ios.mjs t1549-proof-ios      (session-ios.sh --engine mapbox: n1_iphone_mapbox only)
import path from 'node:path';
import { SAVE_SIZE_LINE } from '../lib/app-words.mjs';

const WATER = process.env.CORRIDOR_Q ?? 'Mamquam';
const LINE = process.env.CORRIDOR_ROW ?? '.*Mamquam River.*';
const words = (d) => [...d.screenText()];

export const t1549ProofIos = {
  id: 't1549-proof-ios',
  inAll: false,
  title: 'T1549: iPhone download keeps the window with its bar; the bell lists it',
  async run(ctx) {
    const d = ctx.device;
    const shot = (n) => d.screenshot(path.join(ctx.dir, `T1549-ios-${n}.png`));
    await ctx.step('open the save window on the river and start a Standard download', async () => {
      d.appearance('light');
      await ctx.ios.coldStart(ctx, { ms: 600_000 });
      await d.sleep(4000);
      ctx.flow('tab', { TAB: 'More' }); await d.sleep(1500);
      ctx.flow('scroll-to', { TEXT: 'Offline maps' });
      ctx.flow('tap-text', { TEXT: 'Offline maps' }); await d.sleep(2000);
      ctx.flow('scroll-to', { TEXT: '.*Wi-Fi only' }); await d.sleep(1000);
      for (let i = 0; i < 5 && d.hasId('offline-imagery'); i++) {
        const act = d.screenText().ids.find((x) => x.startsWith('offline-act-imagery-'));
        ctx.flow('tap-id', { ID: `offline-act-${act.slice('offline-act-'.length)}` }); await d.sleep(2500);
      }
      await ctx.ios.coldStart(ctx, { ms: 300_000 }); await d.sleep(3000);
      ctx.flow('search', { Q: WATER }); await d.sleep(2000);
      ctx.flow('open-result', { LINE });
      await ctx.until(() => d.hasId('water-back'), { ms: 30_000, what: 'the water page' });
      ctx.flow('tap-id', { ID: 'water-view-map' });
      await ctx.until(() => d.hasId('satellite-home-rail'), { ms: 20_000, what: 'the save row' });
      await d.sleep(3000);
      ctx.flow('tap-id', { ID: 'satellite-home-rail' });
      ctx.flow('tap-id', { ID: 'satellite-block-main' });
      await ctx.until(() => words(d).some((w) => SAVE_SIZE_LINE.test(w)), { ms: 60_000, what: 'the size line' });
      await d.sleep(6000);
      shot('1-choose-light');
      d.appearance('dark'); await d.sleep(3000); shot('1-choose-dark'); d.appearance('light'); await d.sleep(2000);
      ctx.flow('tap-id', { ID: 'corridor-save-download' });
      await ctx.until(() => d.hasId('corridor-dl'), { ms: 30_000, what: 'the download view (corridor-dl)' });
      const iosLine = words(d).includes('On iPhone the download goes on when you open the app again.');
      shot('2-running-light');
      d.appearance('dark'); await d.sleep(3000); shot('2-running-dark'); d.appearance('light'); await d.sleep(2000);
      return `iPhone line on screen: ${iosLine} · ${words(d).find((w) => /^\d+% · /.test(w)) ?? 'view shown'}`;
    });
    await ctx.step('Close mid-download; the bell lists it; later it says Saved', async () => {
      if (d.hasId('corridor-dl-close')) ctx.flow('tap-id', { ID: 'corridor-dl-close' });
      await d.sleep(2500);
      ctx.flow('tap-id', { ID: 'water-back' }); await d.sleep(2500);   // the bell is on the map
      ctx.flow('open-bell'); await d.sleep(2500);
      if (!d.hasId('download-row')) throw new Error('the bell shows no download row');
      shot('3-bell-running');
      const end = Date.now() + 15 * 60_000;
      for (;;) {
        if (words(d).some((w) => /^Saved$/.test(w))) break;
        if (Date.now() > end) throw new Error('the bell never said Saved');
        await d.sleep(15_000);
        ctx.flow('open-bell'); await d.sleep(2500);
      }
      shot('4-bell-saved');
      return 'saved';
    });
  },
};
