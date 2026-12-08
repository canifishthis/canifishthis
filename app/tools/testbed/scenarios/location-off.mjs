// (T1093) MY LOCATION WITH THE PHONE'S LOCATION SWITCHED OFF: the app holds the permission, the system's own "turn on
// location" prompt comes FIRST; declined → the existing note ("The app could not find your location...") and no crash;
// a tap on the note puts it away; the prompt accepted → the blue dot.
//
//   node app/tools/testbed/run.mjs location-off          (LOCATE_AT="-121.95,49.1")
import path from 'node:path';
import { coldStart, toMap } from './common.mjs';

const [LON, LAT] = (process.env.LOCATE_AT ?? '-121.95,49.1').split(',').map(Number);
const PERMS = ['android.permission.ACCESS_FINE_LOCATION', 'android.permission.ACCESS_COARSE_LOCATION'];
const NOTE = /^The app could not find your location/;
const hasWord = (w, re) => w.some((x) => re.test(x));

export const locationOff = {
  id: 'location-off',
  title: 'Location off (T1093): the system prompt first; declined → the existing note, closed by a tap; accepted → the dot',
  async run(ctx) {
    const shot = (name) => ctx.device.screenshot(path.join(ctx.dir, `T1093-${name}.png`));
    await ctx.step('permission held, the phone\'s Location OFF, the map up', async () => {
      for (const p of PERMS) ctx.device.sh(`pm grant ${ctx.device.APP_ID} ${p}`);
      ctx.device.sh('cmd location set-location-enabled false');
      ctx.device.geo(LON, LAT);
      await ctx.device.net('wifi'); ctx.device.link('full', 'none');
      await coldStart(ctx, { ms: 90_000 });
      await toMap(ctx);
      await ctx.device.sleep(3000);
      return 'location-enabled false';
    });
    await ctx.step('tap My location: the system\'s turn-on prompt is asked first; "No thanks" → the existing note', async () => {
      ctx.flow('tap-text', { TEXT: 'My location' });
      await ctx.device.sleep(3000);
      const w = ctx.device.screenText();
      shot('prompt');
      if (!hasWord(w, /^(No thanks|Cancel)$/i)) throw new Error(`no system prompt (saw: ${w.slice(0, 14).join(' | ').slice(0, 400)})`);
      ctx.flow('tap-text', { TEXT: '(No thanks|Cancel)' });
      await ctx.device.sleep(2500);
      const after = ctx.device.screenText();
      shot('declined-note');
      if (!hasWord(after, NOTE)) throw new Error(`declined: no note (saw: ${after.slice(0, 14).join(' | ').slice(0, 400)})`);
      return 'prompt shown; note shown after No thanks';
    });
    await ctx.step('a tap on the note puts it away', async () => {
      ctx.flow('tap-text', { TEXT: 'The app could not find your location.*' });
      await ctx.device.sleep(1200);
      shot('note-closed');
      if (hasWord(ctx.device.screenText(), NOTE)) throw new Error('the note stayed after a tap');
      return 'closed';
    });
    await ctx.step('tap again, accept the prompt (OK): Location comes on and the dot shows', async () => {
      ctx.flow('tap-text', { TEXT: 'My location' });
      await ctx.device.sleep(3000);
      const w = ctx.device.screenText();
      if (!hasWord(w, /^OK$/i)) throw new Error(`no prompt the second time (saw: ${w.slice(0, 14).join(' | ').slice(0, 400)})`);
      ctx.flow('tap-text', { TEXT: 'OK' });
      await ctx.device.sleep(6000);
      shot('accepted');
      const l = ctx.device.screenText().find((x) => /^(Follow my location|Stop following my location)$/.test(x)) ?? null;
      if (l === null) throw new Error('after OK the button did not turn to Follow');
      return `button: ${l}`;
    });
    await ctx.step('put back: Location on, permission revoked', async () => {
      ctx.device.stop();
      ctx.device.sh('cmd location set-location-enabled true');
      for (const p of PERMS) { try { ctx.device.sh(`pm revoke ${ctx.device.APP_ID} ${p}`); } catch { /* fine */ } }
    });
  },
};
