// (T1658, PR 1167) DAMAGED DATA ON THE PHONE: three starts. 1. `release/current` emptied, no network: opens. 2. one file of
// `release/data/` emptied, on Wi-Fi: opens, and only that file is written again. 3. no network again: opens.
import { appUp, checkNow, openLog, toBackground, toMap } from './common.mjs';

export const damagedData = {
  id: 'damaged-data', inAll: false, title: 'T1658: damaged data is repaired, never a stuck start',
  async run(ctx) {
    const d = ctx.device;
    const root = async () => { for (let i = 1; ; i++) { try { d.adb(['root'], { timeout: 30_000 }); break; } catch (e) { if (i === 3) throw e; await d.sleep(3000); } }
      await d.sleep(3000); d.adb(['wait-for-device'], { timeout: 60_000 }); };
    let R = '';
    const read = (f) => d.sh(`cat ${R}/${f}`);
    const store = () => Object.fromEntries(d.sh(`cd ${R}/data && stat -c '%n %s %i %Y' *`).trim().split('\n').map((l) => { const [n, ...r] = l.split(' '); return [n, r.join(' ')]; }));
    const start = async (ms = 180_000) => { d.stop(); await d.sleep(1000); d.logcatClear(); const t = Date.now(); await appUp(ctx, { ms }); return `${((Date.now() - t) / 1000).toFixed(0)} s`; };
    const bootLog = () => d.logcatTag('ReactNativeJS').filter((l) => /\[boot\]|damag|unread|pointer|JSON/i.test(l)).map((l) => l.replace(/^.*?ReactNativeJS:\s*/, '').slice(0, 200)).slice(0, 5).join(' // ');
    /** a slow host line: Wi-Fi asked for up to four times, each try said */
    const wifi = async () => { for (let i = 1; ; i++) { try { return await d.net('wifi'); } catch (e) { console.log(`[damaged-data] Wi-Fi try ${i} of 4: ${e.message}`); if (i === 4) throw e; } } };
    let held;
    await ctx.step('opened once on Wi-Fi, holding the live release', async () => {
      await root(); await wifi(); d.link('full', 'none'); await ctx.resetChannel();
      await start(30 * 60_000);
      openLog(ctx); await checkNow(ctx, /Release, (unchanged|changed|staged)/, 30 * 60_000);
      if (d.screenText().some((w) => /Release, (changed|staged)/.test(w))) {
        await ctx.waitText(/Release, staged/, 30 * 60_000); await toMap(ctx); await toBackground(ctx); await start(180_000);
      }
      await d.sleep(15_000); d.stop();
      R = d.sh(`find /data/data/${d.APP_ID}/files -maxdepth 4 -path '*release/current'`).trim().replace(/\/current$/, '');
      if (!/release$/.test(R)) throw new Error(`release/current not found: "${R}"`);
      held = JSON.parse(read('current'));
      return `${held.release} · ${Object.keys(held.files).length} files in the pointer, ${Object.keys(store()).length} in the store · ${R}`;
    }, { stop: true });
    await ctx.step('1. release/current emptied, no network: it opens', async () => {
      d.sh(`: > ${R}/current`); const size = d.sh(`stat -c %s ${R}/current`).trim(); if (size !== '0') throw new Error(`not emptied: ${size}`);
      await d.net('offline'); const took = await start(); await d.sleep(8000);
      const now = JSON.parse(read('current'));
      if (now.release !== held.release) throw new Error(`the pointer names ${now.release}, was ${held.release}`);
      return `opened in ${took}, network ${d.netState()}, pointer written again for ${now.release} · ${bootLog()}`;
    });
    await ctx.step('2. one data file emptied, on Wi-Fi: it opens and fetches that file only', async () => {
      await wifi(); d.stop(); await d.sleep(2000);
      const sha = held.files.core; const before = store(); if (!before[sha]) throw new Error(`core ${sha} is not in the store`);
      d.sh(`: > ${R}/data/${sha}`); if (!store()[sha].startsWith('0 ')) throw new Error('core was not emptied');
      const took = await start(); await d.sleep(10_000);
      const after = store(); const got = d.sh(`sha256sum ${R}/data/${sha}`).split(' ')[0];
      const moved = Object.keys({ ...before, ...after }).filter((n) => before[n] !== after[n]);
      const line = `opened in ${took} · core ${before[sha].split(' ')[0]} B again (sha ${got === sha ? 'right' : 'WRONG'}) · files written or removed: ${moved.length} of ${Object.keys(before).length} · ${bootLog()}`;
      if (got !== sha) throw new Error(`core not repaired: ${line}`);
      if (moved.length !== 1 || moved[0] !== sha) throw new Error(`more than that file moved (${moved.map((m) => `${Object.keys(held.files).find((k) => held.files[k] === m) ?? m}: ${before[m]} -> ${after[m]}`).join('; ')}): ${line}`);
      return line;
    });
    await ctx.step('3. no network again: it opens', async () => {
      await d.net('offline'); const took = await start(); await d.sleep(5000);
      return `opened in ${took}, network ${d.netState()} · ${bootLog()}`;
    });
    await ctx.step('put back: Wi-Fi on', async () => { await wifi(); d.stop(); try { d.adb(['unroot'], { timeout: 30_000 }); } catch (e) { return `unroot: ${e.message}`; } }, { shot: false });
  },
};
