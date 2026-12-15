// (T1572) A SHARED SPOT'S LINK OPENED BY THE INSTALLED APP (format v1, `https://canifishthis.ca/spot/#v1.<payload>`): fired at the app's
// own activity (the emulator does not verify the site's domain). Proves on the phone: a link without visits opens the map-first
// sheet and "Add spot" saves it; a link with 10 visits lists them and saves them as the spot's visits; Share on that spot asks
// "Include my visits (10)" and, on a spot with none, shares at once; the same link again says "You already have a spot..." with "Add anyway";
// a link that cannot be read says so in one plain line. Both spots are deleted at the end.
//
//   node app/tools/testbed/run.mjs spot-link --no-r2
import { coldStart, toMap } from './common.mjs';

const LINKS = {
  "plain": "https://canifishthis.ca/spot/#v1.NY3BCsIwEER_ZdlzG5LYFptjT14E8aAH8ZCStZbWBNJoEfHf3Ra8LMzszLwPejTY2AgtjWGGdCdoY-86wgxHi6aohawrzSKgyZVWoq5KlSG_8GDjADatpc4mguDhRM5RhKMTcLbjACU8ev9MNIELs1-j7j2QgIamtJQX6o2PYKDjUS11xZxcFWzMaC7Y-X4yG1lpNv7z_YsiS7nd76RUeP3-AA",
  "v3": "https://canifishthis.ca/spot/#v1.NZBNb4QgEIb_ymTOrgG_qh7tpYc2aXpoD5s9sAWViNAArjFN_3tHN8skhBnmed-BX7TYYic8XJVxK8RRwdVrOShM0AhsiyZlTZVR4rA98YynTVXyBOkK34WfQMQDGkRU4Cx8KimVhw-ZwpcwE5Qwa7tEFUC61R6tcptUCp0KcYd31562lAwliWYsq8jnxAsqrNiecbA6tDmrMio85PVNeUpZ_fbCGMdLgjdqPfOnit1XwinwlcS_jaLnrTSfTyCHXodxH1RAmIUxYLf5Z0xJ4YBLXhcEZxT47IyE2Xmr7ZCAdXGkAyw2aqKcsw-Is7yqCcopsFvC1kLvFg_CDkb5sJsd3yo8EZe_fw",
  "v10": "https://canifishthis.ca/spot/#v1.lVC9boMwEH6V080E2QY7gTFdOrRS1aEdogxO7QCKsSsDQVHVd-8BSmfikyz_3Hffzw96LHGvI5ysCyP0tYVTbExlMUGnscyLlBVK0CVgueGCp4WSPEH6wjcdL6D7GVTp3kLw8GGNsRHeTQqf2l1AQtv4obcdmDD6udXcLjaFve36CTyxnmlLidDQUMGEIp4Nz-lhxPKAlW-6MmNK0MN9fHO1ka5s9_rMGMdjgldqPfCtYstKOBW-0PAvZ8neSPpiAhmcm66ehGroWu0c-Fv7Xac0YQZLvssJLKjwKTgDbYi-8VUCPvQ1HWDwfUOoEPwdxFmmdgTKqHA_dLcSzmGIoH3lbOwmsjlWHf8RUkpBiJzqYY2CbTNymcjJ4FqNQhZEOKVCxlZpzDhnSxTk6lGNmRK7JRIyuFZjzvPtkgoZW6UxV0ouUZCrBzQef_8A"
};
const LONG_ID = "https://canifishthis.ca/spot/#v1.HY6xDsIwDER_JfLcVHZaEpyNnYmBBTEUEtFKVSu1FRkQ_86V6eTz3bM_NFGk8zy9zJDMo1uoorGj2GrNGgTDTNGKk1p9cBVhRSdTui0vpgxbbzoz7uW_s_Y5AVODkZBz7DyqVloYheKNyvqMwmxZ1OvRHrxIUAtwgCnBM6RxSEDEN7toq8zoX3NKuHkZ3nn_ke7fHw";
const TITLE = 'Bar below the bridge';

export const spotLink = {
  id: 'spot-link', inAll: false, title: 'T1572 a shared spot link (v1): the map-first question, visits, Include my visits, a twin, a bad link',
  async run(ctx) {
    const d = ctx.device;
    const focus = () => { try { console.log('[focus] ' + String(d.sh("dumpsys window | grep -m1 mCurrentFocus") ?? '').trim()); } catch {} };
    const fire = (url) => d.sh(`am start -a android.intent.action.VIEW -d '${url}' -n ${d.APP_ID}/.MainActivity >/dev/null`);
    const has = (re) => d.screenText().some((t) => re.test(t));
    const asked = (ms = 30_000) => ctx.waitText(/Add this spot to your spots\?|You already have a spot/, ms);
    const add = async (label = 'Add spot') => { ctx.flow('tap-text', { TEXT: label }); await ctx.until(() => ctx.hasId('spot-title'), { ms: 20_000, what: 'the spot page' }); await d.sleep(1500); };
    const del = async () => { ctx.flow('spot-delete'); await d.sleep(2000); };
    await ctx.step('setup: online, cold start, the map', async () => { await d.net('wifi'); await coldStart(ctx); await toMap(ctx); await d.sleep(2000); }, { shot: false, stop: true });
    await ctx.step('setup: no leftover test spot from an earlier run', async () => {
      for (const name of [TITLE, 'Long id bar']) {
        for (let i = 0; i < 4; i++) {
          await toMap(ctx); ctx.flow('tab', { TAB: 'Spots' }); await d.sleep(1500);
          if (!has(new RegExp(name))) break;
          ctx.flow('tap-text', { TEXT: name }); await ctx.until(() => ctx.hasId('spot-title'), { ms: 8000, what: 'the spot page' }); await del();
        }
      }
      await toMap(ctx);
    }, { shot: false });
    await ctx.step('A link without visits: the map-first question', async () => {
      fire(LINKS.plain); await asked(); await d.sleep(3000);
      if (!has(/Bar below the bridge/) || !has(/49\.09620, -121\.96510/) || !has(/Vedder River/)) throw new Error('the spot, its place or its water is not on the screen');
      if (has(/Visits \(/)) throw new Error('visits are listed on a link with none');
    });
    await ctx.step('Not now saves nothing', async () => { ctx.flow('tap-text', { TEXT: 'Not now' }); await d.sleep(1500); if (has(/Add this spot to your spots\?/)) throw new Error('still up'); }, { shot: false });
    await ctx.step('Add spot: the saved spot, no visits', async () => { fire(LINKS.plain); await asked(); await add(); if (!has(/0 visits/)) throw new Error('not a spot with no visit'); }, { stop: true });
    await ctx.step('Share on a spot with no visits asks nothing', async () => { ctx.flow('tap-text', { TEXT: 'Share' }); await d.sleep(2500); if (has(/Include my visits/)) throw new Error('asked about visits that are not there'); d.sh('input keyevent 4'); await d.sleep(1500); }, { shot: false });
    await ctx.step('The same link again: the twin is said, with Add anyway', async () => {
      focus(); fire(LINKS.plain); await asked(); await d.sleep(2500);
      if (!has(/You already have a spot with this name at this place\./) || !has(/Add anyway/)) throw new Error('the twin is not said');
    });
    await ctx.step('Not now', async () => { ctx.flow('tap-text', { TEXT: 'Not now' }); await d.sleep(1500); }, { shot: false });
    await ctx.step('A link with a long water id (wsc:, 52 characters) is read, not refused', async () => {
      fire(LONG_ID); await asked(); await d.sleep(2500);
      if (!has(/Long id bar/) || !has(/Vedder River/)) throw new Error('the long-id link did not show its spot and water');
    });
    await ctx.step('Add it, then delete it', async () => { await add(); await del(); await d.sleep(1500); }, { shot: false });
    await ctx.step('A link with 10 visits: listed, with the refill line', async () => {
      fire(LINKS.v10); await asked(); await d.sleep(2500);
      if (!has(/Visits \(10\)/) || !has(/The app fills in the flow and weather/)) throw new Error('the visits are not listed');
    });
    await ctx.step('Add anyway: the spot with its 10 visits', async () => { await add('Add anyway'); if (!has(/10 visits/)) throw new Error('the visits are not on the spot'); }, { stop: true });
    await ctx.step('Share on a spot with visits: Include my visits (10)', async () => {
      ctx.flow('tap-text', { TEXT: 'Share' }); await ctx.waitText(/Include my visits \(10\)/, 15_000); await d.sleep(1000);
    });
    await ctx.step('The visits switch reopens off', async () => {
      const chip = () => { const x = d.sh('uiautomator dump /sdcard/tb-ui.xml >/dev/null 2>&1; cat /sdcard/tb-ui.xml'); const m = /<node[^>]*(?:text|content-desc)="Include my visits \(10\)"[^>]*>/.exec(x); return m ? (/checkable="true"/.test(m[0]) ? /checked="true"/.test(m[0]) : null) : undefined; };
      ctx.flow('tap-text', { TEXT: 'Include my visits (10)' }); await d.sleep(800);
      const on = chip();
      ctx.flow('tap-text', { TEXT: 'Cancel' }); await d.sleep(1200);
      ctx.flow('tap-text', { TEXT: 'Share' }); await ctx.waitText(/Include my visits \(10\)/, 15_000); await d.sleep(800);
      const again = chip();
      console.log('[switch] after turning on: ' + on + ', after reopening: ' + again);
      if (on === undefined || again === undefined) throw new Error('the switch was not found on screen');
      if (on === true && again !== false) throw new Error('the visits switch kept its last answer');
      if (on !== true) console.log('[switch] the node reports no checked state: only the reopening was seen');
    });
    await ctx.step('Turn it on and share: the system share sheet opens', async () => {
      ctx.flow('tap-text', { TEXT: 'Include my visits (10)' }); await d.sleep(500);
      ctx.flow('tap-text', { TEXT: 'Share' }); await d.sleep(3000);
      if (has(/Include my visits/)) throw new Error('the question is still up');
    });
    await ctx.step('back to the spot', async () => { d.sh('input keyevent 4'); await d.sleep(2000); }, { shot: false });
    await ctx.step('A link that cannot be read: one plain line', async () => {
      fire('https://canifishthis.ca/spot/#v1.@@@@'); await ctx.waitText(/This link does not show a spot/, 30_000); await d.sleep(1500);
    });
    await ctx.step('closed', async () => { ctx.flow('tap-text', { TEXT: 'OK' }); await d.sleep(1000); }, { shot: false });
    await ctx.step('Clean up: both spots deleted', async () => {
      await del();
      await toMap(ctx); ctx.flow('tab', { TAB: 'Spots' }); await ctx.waitText(new RegExp(TITLE), 15_000);
      ctx.flow('tap-text', { TEXT: TITLE }); await ctx.until(() => ctx.hasId('spot-title'), { ms: 8000, what: 'the spot page' }); await del();
    }, { shot: false });
  },
};
