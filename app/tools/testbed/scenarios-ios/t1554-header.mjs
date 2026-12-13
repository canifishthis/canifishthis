// (T1554, T1558) iPHONE: THE RULES PAGE'S PINNED HEADER, shot from the real screen: Chilliwack Lake's Rules tab (two land/place
// chips), the page scrolled so rows sit under the header edge. Light and dark at text 1, then the larger content size
// `extra-extra-extra-large` (about 1.3; the app reads it at launch, so each pass is a cold start). The header look is baked into the
// build (`EXPO_PUBLIC_HEADER_LOOK=A|D`), named by `T1554_LOOK` in the file names. Appearance and content size are PUT BACK in `finally`.
// Pictures: t1554-ios-<look>-<light|dark>-t<1|1.3>[-top].png. Not in `all`.
//   T1554_LOOK=A node app/tools/testbed/run-ios.mjs t1554-header-ios
import path from 'node:path';

const Q = 'Chilliwack Lake';
const LINE = process.env.T1554_LINE ?? `Show ${Q},.*`;
const LOOK = process.env.T1554_LOOK ?? 'A';
const BIG = 'extra-extra-extra-large';

export const t1554HeaderIos = {
  id: 't1554-header-ios', inAll: false, title: 'T1554/T1558: the Rules header over scrolled rows on the iPhone, light and dark, text 1 and 1.3',
  async run(ctx) {
    const d = ctx.device;
    const size = (s) => d.simctl(['ui', d.udid(), 'content_size', s]);
    // the normal size is `large` (a read of the simulator's current size is wrong after an aborted run left it big)
    const was = 'large';
    const TEXTS = (process.env.T1554_TEXTS ?? '1,1.3').split(',');
    // the iPhone 17 is 402 x 874 points: a 220-point drag puts a row under the header
    try {
      for (const [t, s] of [['1', was], ['1.3', BIG]].filter(([t]) => TEXTS.includes(t))) {
        await ctx.step(`text ${t}: a cold start at content size ${s}, light`, async () => {
          d.appearance('light'); size(s); await d.sleep(2500);
          await d.net('wifi');
          await ctx.ios.coldStart(ctx, { ms: 600_000 }); await ctx.ios.toMap(ctx); await d.sleep(3000);
          return 'ok';
        });
        for (const dark of (process.env.T1554_THEMES ?? 'light,dark').split(',').map((x) => x === 'dark')) {
          await ctx.step(`Chilliwack Lake: Rules, text ${t}, ${dark ? 'dark' : 'light'}, look ${LOOK}`, async () => {
            d.appearance(dark ? 'dark' : 'light'); await d.sleep(3500);
            if (!d.hasId('water-back')) {
              // a fresh install may stand on "New data has been downloaded": Later
              if (d.screenText().some((w) => /^Later$/.test(w))) { ctx.flow('tap-text', { TEXT: 'Later' }); await d.sleep(1500); }
              for (let attempt = 0; attempt < 3 && !d.hasId('water-back'); attempt++) {
                try {
                  ctx.flow('search', { Q }); await d.sleep(4000 + 3000 * attempt);   // the names index may still be loading
                  ctx.flow('tap-id', { ID: 'Search' }); await d.sleep(2500);   // the keyboard's Search key: it hides the keyboard over the row
                  ctx.flow('open-result', { LINE });
                } catch (e) {
                  // the search sheet may already stand open with the field focused: its "Recent searches" row has the water
                  try {
                    if (d.screenText().some((w) => w === Q)) { ctx.flow('tap-text', { TEXT: Q }); await d.sleep(2500); }
                    if (!d.hasId('water-back')) ctx.flow('open-result', { LINE });
                  } catch { await ctx.ios.toMap(ctx).catch(() => {}); await d.sleep(3000); }
                }
              }
              await ctx.until(() => d.hasId('water-back'), { ms: 30_000, what: `the ${Q} page` });
            }
            try { ctx.flow('tap-id', { ID: 'water-view-regs' }); } catch { /* already on Rules, the tab strip scrolled off */ }
            await ctx.until(() => d.hasId('place-chips') || d.hasId('access-tags'), { ms: 40_000, what: 'the chip row' });
            await d.sleep(3000);
            const name = `t1554-ios-${LOOK}-${dark ? 'dark' : 'light'}-t${t}`;
            d.screenshot(path.join(ctx.dir, `${name}-top.png`));
                        ctx.swipe([201, 700], [201, 480], 500); await d.sleep(1500);
            d.screenshot(path.join(ctx.dir, `${name}.png`));
            ctx.swipe([201, 480], [201, 800], 500); await d.sleep(800);
            return 'ok';
          });
        }
      }
    } finally {
      d.appearance('light'); size(was);
    }
  },
};
