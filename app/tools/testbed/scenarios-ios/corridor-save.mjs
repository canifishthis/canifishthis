// (T1411 step 2, PR 2) iPHONE (Mapbox): SAVING A SATELLITE CORRIDOR, the Android `corridor-save` scenario's twin without
// the no-connection half (the simulator shares the Mac's network and cannot go offline: `device-ios.mjs` net). Mamquam
// River from search, its Map tab: "Save satellite for offline", the window (light, dark), Download (Standard, whole river),
// More > Offline maps while it downloads and once kept; the app closed and opened again: still listed (the engine's
// regions are the one source); Remove. Pictures: T1411-ios-save-*.png. Not in `all`.
//   node app/tools/testbed/run-ios.mjs corridor-save-ios      (session-ios.sh --engine mapbox: n1_iphone_mapbox only)
import path from 'node:path';

const WATER = process.env.CORRIDOR_Q ?? 'Mamquam';
const LINE = process.env.CORRIDOR_ROW ?? '.*Mamquam River.*';
const words = (d) => [...d.screenText()];
/** Remove on the first Satellite-by-area row, by its own testID (on iOS its name is its spoken words, not "Remove") */
const removeFirst = (ctx, d) => {
  const act = d.screenText().ids.find((i) => i.startsWith('offline-act-imagery-'));
  if (!act) throw new Error('no Remove button (offline-act-imagery-…) on screen');
  ctx.flow('tap-id', { ID: `offline-act-${act.slice('offline-act-'.length)}` });
};

export const corridorSaveIos = {
  id: 'corridor-save-ios',
  inAll: false,
  title: 'T1411: save a satellite corridor on the iPhone (window, download, Offline maps, restart, Remove)',
  async run(ctx) {
    const d = ctx.device;
    const shot = (n) => d.screenshot(path.join(ctx.dir, `T1411-ios-save-${n}.png`));
    const offlinePage = async () => {
      ctx.flow('tab', { TAB: 'More' }); await d.sleep(1500);
      ctx.flow('scroll-to', { TEXT: 'Offline maps' });                        // below the fold with the offline line
      ctx.flow('tap-text', { TEXT: 'Offline maps' }); await d.sleep(2000);
      ctx.flow('scroll-to-id', { ID: 'offline-imagery' }); await d.sleep(1000);
    };

    await ctx.step(`${WATER}: its Map tab, "Save satellite for offline", the window (light, dark)`, async () => {
      d.appearance('light');
      await ctx.ios.coldStart(ctx, { ms: 600_000 });
      await d.sleep(4000);
      // an earlier run's corridor, removed first (its packs would count as held: "It is already on this device")
      ctx.flow('tab', { TAB: 'More' }); await d.sleep(1500);
      ctx.flow('scroll-to', { TEXT: 'Offline maps' });
      ctx.flow('tap-text', { TEXT: 'Offline maps' }); await d.sleep(2000);
      ctx.flow('scroll-to', { TEXT: '.*Wi-Fi only' }); await d.sleep(1000);   // the page's foot: its area rows are above
      for (let i = 0; i < 5 && d.hasId('offline-imagery'); i++) { removeFirst(ctx, d); await d.sleep(2500); }
      if (d.hasId('offline-imagery')) throw new Error('an earlier corridor could not be removed');
      await ctx.ios.coldStart(ctx, { ms: 300_000 }); await d.sleep(3000);      // the page hides the tab bar: back to the map
      ctx.flow('search', { Q: WATER });
      await d.sleep(2000);
      ctx.flow('open-result', { LINE });
      await ctx.until(() => d.hasId('water-back'), { ms: 30_000, what: 'the water page (water-back)' });
      ctx.flow('tap-id', { ID: 'water-view-map' });
      await ctx.until(() => d.hasId('corridor-save-open'), { ms: 20_000, what: 'the save row (corridor-save-open)' });
      await d.sleep(3000);
      shot('bar');
      ctx.flow('tap-id', { ID: 'corridor-save-open' });
      await ctx.until(() => words(d).some((w) => /^About .* on this device$/.test(w)), { ms: 60_000, what: 'the window\'s size line' });
      await d.sleep(8000);                                                     // the two pictures: the river live from Mapbox
      shot('window-light');
      d.appearance('dark'); await d.sleep(3000); shot('window-dark'); d.appearance('light'); await d.sleep(2000);
      return words(d).find((w) => /^About .* on this device$/.test(w));
    }, { stop: true });

    await ctx.step('Download; Offline maps while it downloads, then kept', async () => {
      ctx.flow('scroll-to-id', { ID: 'corridor-save-download' });             // below the window's fold
      ctx.flow('tap-id', { ID: 'corridor-save-download' }); await d.sleep(3000);
      shot('downloading-map');
      ctx.flow('tap-id', { ID: 'water-back' }); await d.sleep(2000);
      await offlinePage();
      shot('downloading-list');
      await ctx.until(() => words(d).some((w) => /^Kept on this device · /.test(w) || /Download failed/.test(w)),
                      { ms: 15 * 60_000, every: 5000, what: 'Kept on this device' });
      if (words(d).some((w) => /Download failed/.test(w))) { shot('failed-list'); throw new Error('the download failed'); }
      shot('kept-list-light');
      d.appearance('dark'); await d.sleep(3000); shot('kept-list-dark'); d.appearance('light'); await d.sleep(2000);
      return words(d).filter((w) => /Kept on this device/.test(w)).join(' | ');
    });

    await ctx.step('closed and opened again: still listed; Remove: the row goes', async () => {
      await ctx.ios.coldStart(ctx, { ms: 300_000 });
      await d.sleep(3000);
      await offlinePage();
      await ctx.until(() => words(d).some((w) => /^Kept on this device · /.test(w)), { ms: 60_000, what: 'the kept row after a restart' });
      shot('restart-list');
      removeFirst(ctx, d);
      await ctx.until(() => !d.hasId('offline-imagery'), { ms: 30_000, what: 'the Satellite by area rows gone' });
      shot('removed-list');
      return 'listed after a restart; removed';
    });
  },
};
