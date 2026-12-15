// (T1590 step 1) HOW BIG THE APP GETS DURING A RELEASE UPDATE THAT REALLY DOWNLOADS THE MAPS. `test-updates.mjs map-move` copies the
// live atlas and basemap to new test/ keys and moves both ids (no patch), so the phone downloads two whole archives (the T1576
// "big" update moved only an id: nothing downloaded). A shell loop on the phone (lib/peak.mjs) samples the app's folders as root
// every second while the update downloads, is staged, is applied and the old set is pruned; the scenario marks each phase in
// the same file. Steps: steady on the live release → the map-move update downloads → staged → applied → the next launch (the
// old set pruned) → back on the live release (a second big download) → its next launch. Writes peak.json, peak.md and
// peak-facts.txt in the run's folder. Not in `all`.
//   node app/tools/testbed/run.mjs update-peak      (a kept device: reinstall only; writes the staging test/ channel)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { checkNow, coldStart, openLog, toBackground, toMap } from './common.mjs';
import { LOG, SCRIPT, overallPeak, parsePeak, samplerScript } from '../lib/peak.mjs';

const mb = (kb) => ((kb * 1024) / 1e6).toFixed(1);
const row = (p) => (p.last ? `| ${p.label} | ${mb(p.last.app)} | ${mb(p.last.user)} | ${mb(p.last.ext)} | ${mb(p.last.total)} | ${mb(p.max.total)} |`
                           : `| ${p.label} | no sample | | | | |`);

export const updatePeak = {
  id: 'update-peak',
  inAll: false,
  title: 'T1590: the app\'s storage peak while a release update downloads the atlas and the basemap',
  async run(ctx) {
    const d = ctx.device;
    const mark = (label) => d.sh(`echo "M $(date +%s) ${label}" >> ${LOG}`);
    let pid = null;
    const startSampler = () => {
      d.adb(['root'], { timeout: 30_000 }); d.adb(['wait-for-device'], { timeout: 60_000 });
      const f = path.join(os.tmpdir(), `peak-${process.pid}.sh`);
      fs.writeFileSync(f, samplerScript(d.APP_ID, 1)); d.adb(['push', f, SCRIPT]); fs.rmSync(f);
      d.sh(`rm -f ${LOG}`);
      pid = d.sh(`nohup sh ${SCRIPT} </dev/null >/dev/null 2>&1 & echo $!`).trim();
    };
    const stopSampler = () => {
      if (pid) { try { d.sh(`kill ${pid}`); } catch { /* gone */ } pid = null; }
      try { d.adb(['unroot'], { timeout: 30_000 }); d.adb(['wait-for-device'], { timeout: 60_000 }); } catch { /* was not root */ }
    };
    const facts = [];
    const fact = (title, cmd) => facts.push(`## ${title}\n\n\`\`\`\n${d.sh(`${cmd} 2>&1`).trim()}\n\`\`\`\n`);
    const apply = async () => {
      await ctx.waitText(/Release, staged/, 25 * 60_000);
      mark('staged-waiting'); await d.sleep(6000);
      await toMap(ctx); await toBackground(ctx); mark('applying'); d.launch();
      openLog(ctx);
      await ctx.waitText(/Release, applied/, 90_000);
      mark('applied'); await d.sleep(6000);
    };
    const nextLaunch = async (label) => { mark(label); await coldStart(ctx); await d.sleep(25_000); d.stop(); await d.sleep(4000); };
    try {
      await ctx.step('steady: on the live release, the sampler running', async () => {
        await d.net('wifi'); d.link('full', 'none');
        await ctx.resetChannel();
        await coldStart(ctx, { ms: 180_000 });
        openLog(ctx);
        await checkNow(ctx, /Release, (unchanged|changed|staged)/, 20 * 60_000);
        if (d.screenText().some((w) => /Release, (changed|staged)/.test(w))) await apply();
        d.stop(); await d.sleep(4000);
        startSampler(); mark('steady-live'); await d.sleep(6000);
        fact('mounts: the app\'s own folder and its shared-storage folder', `df /data/data/${d.APP_ID}/files /sdcard/Android/data/${d.APP_ID}/files`);
        fact('the files the live release holds', `find /data/data/${d.APP_ID}/files/release -type f -size +4096k -exec ls -l {} +`);
      }, { stop: true });

      await ctx.step('the map-move update: both archives download, stage, claim', async () => {
        const u = ctx.updates('map-move');
        facts.push(`## map-move\n\n\`\`\`\n${JSON.stringify(u)}\n\`\`\`\n`);
        mark('download');
        await coldStart(ctx);
        openLog(ctx);
        await checkNow(ctx, /Release, (changed|staged)/, 20 * 60_000);
        await apply();
        fact('the big files after apply (where the new set sits)', `find /data/data/${d.APP_ID}/files /sdcard/Android/data/${d.APP_ID} -type f -size +4096k -exec ls -l {} +`);
        fact('the release folders (a ../ url leaves release/)', `ls -la /data/data/${d.APP_ID}/files /data/data/${d.APP_ID}/files/release /data/data/${d.APP_ID}/files/test 2>&1`);
        await toMap(ctx); await d.sleep(15_000);
        d.screenshot(path.join(ctx.dir, 'update-peak-map-after-apply.png'));
        fact('the app\'s log lines about tiles and the map after apply', `logcat -d -t 400 | grep -i -E "pmtiles|tile|basemap|atlas|FATAL" | tail -30`);
        return u.data_release;
      }, { stop: true });

      await ctx.step('the next launch on it (the old set pruned)', async () => {
        await nextLaunch('next-launch-map-move');
        fact('the big files after the next launch', `find /data/data/${d.APP_ID}/files /sdcard/Android/data/${d.APP_ID} -type f -size +4096k -exec ls -l {} +`);
      });

      await ctx.step('back on the live release (a second big download)', async () => {
        ctx.updates('reset');
        mark('back-download');
        await coldStart(ctx);
        openLog(ctx);
        ctx.flow('updates-log-action', { ACTION: 'clear' });
        await checkNow(ctx, /Release, (changed|staged)/, 20 * 60_000);
        await apply();
        await nextLaunch('next-launch-live');
        fact('the big files back on the live release', `find /data/data/${d.APP_ID}/files /sdcard/Android/data/${d.APP_ID} -type f -size +4096k -exec ls -l {} +`);
      });
    } finally {
      const text = (() => { try { return d.sh(`cat ${LOG}`); } catch { return ''; } })();
      stopSampler();
      fs.writeFileSync(path.join(ctx.dir, 'peak.log'), text);
      fs.writeFileSync(path.join(ctx.dir, 'peak-facts.txt'), facts.join('\n'));
      if (text.trim()) {
        const phases = parsePeak(text), top = overallPeak(phases);
        fs.writeFileSync(path.join(ctx.dir, 'peak.json'), JSON.stringify({ phases, top }, null, 1));
        fs.writeFileSync(path.join(ctx.dir, 'peak.md'), [
          '| phase (settled at its end) | app | user data | external | total | biggest in phase |', '|---|---|---|---|---|---|',
          ...phases.map(row), '',
          top ? `Peak: ${mb(top.sample.total)} MB, ${top.after} s into "${top.label}" (app ${mb(top.sample.app)}, user data ${mb(top.sample.user)}, `
              + `external ${mb(top.sample.ext)}; release folder ${mb(top.sample.release)}, bg-download ${mb(top.sample.bg)}).` : 'no samples'].join('\n'));
        console.log(fs.readFileSync(path.join(ctx.dir, 'peak.md'), 'utf8'));
      }
    }
  },
};
