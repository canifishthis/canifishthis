// (T1431 pick A, T1420, T1428) THE BOTTOM OF THE MAP ON A MAPBOX PHONE, seen: the Mapbox logo, the SDK's (i) and the scale in
// one row over the foot line, the Game fish | Salmon switch with its painted fish, the (i) opened (it lists our credits), satellite;
// light and dark. Pictures only: `map-bottom-<look>.png`, no assertion beyond the app being up; LOOK AT THE PICTURES.
// Not in `all`.
//   scripts/heavy.sh testbed 30 -- bash app/tools/testbed/session.sh --engine mapbox -- node app/tools/testbed/run.mjs map-bottom
//   MB_TAP_I="x,y" (dp from the screen's left and bottom, default 111,146): where the SDK's (i) is tapped
import path from 'node:path';
import { coldStart, toMap } from './common.mjs';

const [TAP_X, TAP_B] = (process.env.MB_TAP_I ?? '111,146').split(',').map(Number);

export const mapBottom = {
  id: 'map-bottom',
  inAll: false,
  title: 'T1431: the bottom of the map on Mapbox: logo, (i), scale in one row; the switch with its fish; light, dark, satellite',
  async run(ctx) {
    const d = ctx.device;
    const shot = (name) => d.screenshot(path.join(ctx.dir, `map-bottom-${name}.png`));
    const night = (on) => d.sh(`cmd uimode night ${on ? 'yes' : 'no'}`);
    /** the (i): a tap `TAP_X` dp from the left and `TAP_B` dp up from the bottom */
    const tapI = () => {
      const [W, H] = d.sh('wm size').match(/(\d+)x(\d+)/).slice(1).map(Number);
      const dpi = Number(d.sh('wm density').match(/(\d+)\s*$/)[1]) / 160;
      d.tapAt(Math.round(TAP_X * dpi), Math.round(H - TAP_B * dpi));
      return { W, H, dpi };
    };
    await ctx.step('light: the map bottom, then the (i) opened', async () => {
      await d.net('wifi'); d.link('full', 'none');
      night(false);
      await coldStart(ctx, { ms: 120_000 });
      await toMap(ctx);
      await d.sleep(9000);
      shot('light');
      const px = tapI();
      await d.sleep(2500);
      shot('light-i-open');
      d.sh('input keyevent 4');
      await d.sleep(1000);
      return `screen ${px.W}x${px.H}, ${px.dpi} px per dp`;
    });
    await ctx.step('dark: the map bottom, the (i) opened', async () => {
      night(true);
      await d.sleep(6000);
      shot('dark');
      tapI();
      await d.sleep(2500);
      shot('dark-i-open');
      d.sh('input keyevent 4');
      await d.sleep(1000);
      return 'dark';
    });
    await ctx.step('satellite: dark and light', async () => {
      ctx.flow('layers-satellite');
      ctx.flow('tap-text', { TEXT: 'Done' });
      await d.sleep(9000);
      shot('dark-satellite');
      night(false);
      await d.sleep(6000);
      shot('light-satellite');
      tapI();
      await d.sleep(2500);
      shot('light-satellite-i-open');
      d.sh('input keyevent 4');
      return 'satellite';
    });
    await ctx.step('put back: the drawn map, light', async () => {
      ctx.flow('tap-text', { TEXT: 'Choose layers.*' });
      await d.sleep(1200);
      ctx.flow('tap-id', { ID: 'option-ground\\.map' });
      await d.sleep(800);
      ctx.flow('tap-text', { TEXT: 'Done' });
      night(false);
      return 'map base back';
    });
  },
};
