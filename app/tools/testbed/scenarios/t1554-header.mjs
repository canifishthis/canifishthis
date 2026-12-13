// (T1554, T1558) THE RULES PAGE'S PINNED HEADER ON THE PHONE, shot from the real screen: Chilliwack Lake's Rules tab (two land/place
// chips), the page scrolled so rows sit under the header edge. Light and dark, text 1 and 1.3 (the chevron stays on the chips' line,
// T1558). The header look is baked into the build (`EXPO_PUBLIC_HEADER_LOOK=A|D`), named by `T1554_LOOK` in the file names. The
// device's night mode and font scale are PUT BACK in `finally` (the kept emulator is shared). Not in `all`.
// Pictures: t1554-android-<look>-<light|dark>-t<1|1.3>.png
//
//   T1554_LOOK=A node app/tools/testbed/run.mjs t1554-header --no-r2
import path from 'node:path';
import { coldStart, closeWaters, toMap } from './common.mjs';

const WATER = process.env.T1554_WATER ?? 'wbk:329083341';   // Chilliwack Lake
const HOST = process.env.T1554_HOST ?? 'staging.canifishthis.ca';
const LOOK = process.env.T1554_LOOK ?? 'A';
const TEXTS = (process.env.T1554_TEXTS ?? '1,1.3').split(',');   // the font scales to shoot

export const t1554Header = {
  id: 't1554-header', inAll: false, title: 'T1554/T1558: the Rules header over scrolled rows, light and dark, text 1 and 1.3',
  async run(ctx) {
    const d = ctx.device;
    const night = (on) => d.sh(`cmd uimode night ${on ? 'yes' : 'no'}`);
    const scale = (s) => d.sh(`settings put system font_scale ${s}`);
    const link = () => d.sh(`am start -a android.intent.action.VIEW -d 'https://${HOST}/?regs=${WATER}&tab=keep' ${d.APP_ID} >/dev/null`);
    try {
      await ctx.step('setup: online, light, text 1, density reset', async () => {
        night(false); scale('1'); d.sh('wm density reset'); await d.net('wifi'); d.link('full', 'none');
        return 'ok';
      }, { shot: false });
      for (const t of TEXTS) {
        // the font scale is read at launch: each scale is a cold start (data stays)
        await ctx.step(`text ${t}: a cold start`, async () => {
          night(false); scale(t); await d.sleep(4000);
          await coldStart(ctx, { ms: 300_000 }); await toMap(ctx);
          return 'ok';
        }, { shot: false });
        for (const dark of [false, true]) {
          await ctx.step(`Chilliwack Lake: Rules, text ${t}, ${dark ? 'dark' : 'light'}, look ${LOOK}`, async () => {
            night(dark); await d.sleep(4000);
            await closeWaters(ctx);
            link();
            await ctx.until(() => ctx.hasId('regs-header'), { ms: 90_000, what: 'the Rules page (regs-header)' });
            await ctx.until(() => ctx.hasId('place-chips') || ctx.hasId('access-tags'), { ms: 40_000, what: 'the chip row' });
            await d.sleep(3000);
            d.screenshot(path.join(ctx.dir, `t1554-android-${LOOK}-${dark ? 'dark' : 'light'}-t${t}-top.png`));
            d.sh('input swipe 540 1700 540 1150 500'); await d.sleep(1500);   // rows go under the header
            d.screenshot(path.join(ctx.dir, `t1554-android-${LOOK}-${dark ? 'dark' : 'light'}-t${t}.png`));
            return 'ok';
          }, { shot: false });
        }
      }
    } finally {
      night(false); scale('1'); await d.sleep(2000);
    }
  },
};
