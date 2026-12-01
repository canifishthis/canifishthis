// (T1310) A BIG UPDATE ON MOBILE DATA GOES TO THE SYSTEM'S DOWNLOADER AT ONCE, AND DOWNLOADS ON WI-FI WITH THE APP MINIMIZED
// (owner 2026-11-29, Play Internal build 45: "the refresh data for 0.10 is not being downloaded in background when app is
// minimized. It should still download with system download."; 2026-11-30: "we want all downloading to follow the same
// path with the system download method").
//
// Step 0 (2026-11-30, main 0e8e207) ran this scenario on Wi-Fi: the minimized app's update downloaded in the system and
// was taken on return (the app's timers stop at Home, its native downloads do not). What failed the owner was the case
// before it: an update over 20 MB on mobile data with "Ask" was HELD in the app, nothing queued, so nothing downloaded
// until the app was open on Wi-Fi. This scenario pins that case, directed:
//   1. the phone on mobile data, setting Ask (a clean install never answered it), an update over 20 MB (`data-book`, the
//      rule book padded) → the update is queued at once as Wi-Fi-only system downloads: "waiting for Wi-Fi", the bell
//      says so, and nothing goes over mobile data;
//   2. the app minimized (Home, the process alive), then Wi-Fi on: the system downloads both files with the app away;
//   3. back: both files claimed from their system downloads, none queued again or fetched in the app, the update staged.
// Ends with the test channel reset only (the next batch uninstalls the app: nothing to apply).
import fs from 'node:fs';
import path from 'node:path';
import { checkNow, coldStart, logStatus, openLog, syncLabel, toBackground, toMap } from './common.mjs';
import { downloadJobs } from '../lib/ui-nodes.mjs';
import { startThrottleProxy } from '../lib/throttle-proxy.mjs';

// ~24 MB at 150 kB/s: about two and a half minutes, all of it with the app minimized
const SLOW_BPS = 150_000;
/** the rule book grows by this many MB: the update is over the 20 MB a metered line holds for Wi-Fi */
const PAD_MB = 10;

/** The byte counts the app's `[download]` lines state for a url ("…: running, 1234 of 5678 bytes"), in order. */
const countsOf = (lines, url) => lines.filter((l) => l.includes(url))
  .map((l) => /: \w[^,]*, (\d+) of \d+ bytes/.exec(l)).filter(Boolean).map((m) => Number(m[1]));

export const bgUpdateMinimized = {
  id: 'bg-update-minimized',
  title: 'A big update on mobile data is queued Wi-Fi-only at once and downloads on Wi-Fi with the app minimized',
  async run(ctx) {
    const d = ctx.device;
    const proxy = await startThrottleProxy({ rate: SLOW_BPS });
    const unset = () => { try { d.sh('settings put global http_proxy :0'); } catch { /* the device is gone */ } };
    try { await bgUpdateMinimized.steps(ctx, proxy, unset); } finally { unset(); await proxy.close(); }
  },
  async steps(ctx, proxy, unset) {
    const d = ctx.device;
    const shot = (name) => { try { d.screenshot(path.join(ctx.dir, `T1310-${name}.png`)); } catch { /* no shot */ } };
    const jsLines = () => d.logcatTag('ReactNativeJS').join('\n').split('\n').filter((l) => /\[download\]/.test(l))
      .map((l) => l.replace(/^.*ReactNativeJS: /, '').trim());
    const keepLogs = (name) => { try {
      fs.writeFileSync(path.join(ctx.dir, name), [`minimized ${awayAt || '(not yet)'} · back ${backAt || '(not yet)'}`,
        '=== the app ([download])', ...jsLines(), '=== the system downloader', ...d.logcatTag('DownloadManager')].join('\n') + '\n');
    } catch { /* no log */ } };
    let target = null, urls = null, since = '', awayAt = '', backAt = '', pid = null, onCell = 0;

    await ctx.step('test channel reset; app up on Wi-Fi, holding the live release, mobile data still "Ask"', async () => {
      const live = (await ctx.resetChannel()).release.data_release;
      await d.net('wifi'); d.link('full', 'none');
      await coldStart(ctx);
      openLog(ctx);
      await checkNow(ctx, /Release, (unchanged|changed)/);
      const st = logStatus(ctx);
      if (/downloading|ready|waiting/.test(st)) throw new Error(`the app does not hold the live release ${live} (${st}): run install first`);
      return `live ${live} · ${st.split('\n').find((l) => /Release/.test(l)) ?? st}`;
    }, { stop: true });

    await ctx.step(`an update over 20 MB (data-book, rule book +${PAD_MB} MB); the phone on MOBILE DATA; the line held to ${SLOW_BPS / 1000} kB/s`, async () => {
      const r = ctx.updates('data-book', 't1310', PAD_MB);
      target = r.data_release;
      urls = { data: r.data.split('/').pop(), book: r.book.split('/').pop() };
      if (r.bytes <= 20 * 1024 * 1024) throw new Error(`BENCH: the update is ${r.bytes} bytes, not over the 20 MB metered line`);
      try { d.adb(['logcat', '-G', '16M']); } catch { /* kept as is */ }
      d.logcatClear();
      d.sh(`settings put global http_proxy 10.0.2.2:${proxy.port}`);
      await d.net('cellular');
      return `${target} · ${(r.bytes / 1e6).toFixed(1)} MB · network ${d.netState()}`;
    }, { stop: true });

    await ctx.step('Check now on mobile data → "waiting for Wi-Fi", queued Wi-Fi-only in the system at once, nothing over mobile data', async () => {
      since = d.deviceStamp();
      openLog(ctx);
      ctx.flow('updates-log-action', { ACTION: 'check' });
      await ctx.until(() => /Release: [^\n]*waiting-wifi/.test(logStatus(ctx)), { ms: 90_000, what: 'the release phase "waiting-wifi"' });
      // the stage is under way on Wi-Fi-only jobs (MUTATION PIN: before T1310 nothing was queued at all). The install
      // follows the data file first (the rule book is queued with it and followed after), and the Android module names
      // its wait (T1310: DownloadManager reports such a job PENDING with reason 0, which read as stuck after 10 min)
      const waitLine = (l) => l.includes(urls.data) && /waiting for a network \(reason 3\)/.test(l);
      await ctx.until(() => jsLines().some(waitLine), { ms: 60_000, what: `the data file's system download "waiting for a network (reason 3)"` });
      const before = proxy.bytes;
      await d.sleep(20_000);
      onCell = proxy.bytes - before;
      if (onCell > 200_000) throw new Error(`${onCell} bytes went through the line on mobile data in 20 s: the Wi-Fi-only downloads did not wait`);
      await toMap(ctx);                               // the bell is on the map's top bar, not on the Updates log page
      ctx.flow('open-bell');
      const row = await ctx.waitText(/New regulations waiting for Wi-Fi/, 10_000);
      shot('1-bell-waiting');
      ctx.flow('tap-text', { TEXT: 'Done' });
      return `${row} · ${jsLines().find(waitLine)} · ${onCell} bytes on mobile data in 20 s`;
    }, { stop: true });

    await ctx.step('minimized (Home, the process alive), then Wi-Fi on: the system downloads the whole update with the app away', async () => {
      await toMap(ctx);
      pid = d.pidOf();
      await toBackground(ctx);
      awayAt = d.deviceStamp();
      await d.net('wifi');
      const t0 = Date.now(), CAP = 10 * 60_000;
      for (;;) {
        if (d.pidOf() !== pid) throw new Error(`the app process died while minimized (pid ${pid} → ${d.pidOf()}): bg-update's case, not this one`);
        const j = downloadJobs(d.logcatTag('DownloadManager'), since);
        if (j.started.length >= 2 && !j.running.length) {
          if (proxy.bytes < 20e6) throw new Error(`BENCH: only ${proxy.bytes} bytes went through the bench's slow proxy`);
          return `${j.started.length} system download(s) started (first ${j.startedAt}) and finished (last ${j.finishedAt}) with the app minimized since ${awayAt.slice(6)} · ${(proxy.bytes / 1e6).toFixed(1)} MB through the line`;
        }
        if (Date.now() - t0 > CAP) {
          keepLogs('T1310-not-finished.txt');
          throw new Error(`the system's downloads did not finish in ${CAP / 60_000} min with the app minimized on Wi-Fi (started ${j.started.length}, running ${j.running.length})`);
        }
        await d.sleep(2000);
      }
    }, { stop: true });

    await ctx.step('back: both files taken from the system (none queued again, none in the app, no count down), the update staged', async () => {
      const before = downloadJobs(d.logcatTag('DownloadManager'), since).started;
      backAt = d.deviceStamp();
      d.launch();                                     // the process is alive: brought back, not started
      await ctx.until(() => d.screenText().some((w) => w === 'MORE' || w === 'More'), { ms: 30_000, what: 'the app back on screen' });
      if (d.pidOf() !== pid) throw new Error(`the app was started again, not brought back (pid ${pid} → ${d.pidOf()})`);
      const labelBack = syncLabel(ctx);
      shot('2-back');
      // (T1330) a staged set brings up "New data has been downloaded." over the tab bar (the first run on main,
      // 2026-11-30, could not reach Rules under it): waited for (it comes only once the set is staged), then Later
      const popup = await ctx.waitText(/New data has been downloaded/, 5 * 60_000).catch(() => null);
      if (popup) { shot('3-popup'); ctx.flow('tap-id', { ID: 'data-update-popup-later' }); await d.sleep(1500); }
      openLog(ctx);
      const staged = await ctx.waitText(/Release, staged/, 5 * 60_000).catch(() => null);
      keepLogs('T1310-timeline.txt');
      const lines = jsLines();
      const again = downloadJobs(d.logcatTag('DownloadManager'), since).started.filter((id) => !before.includes(id));
      const claimed = (u) => lines.some((l) => l.includes(u) && /done \(system download manager\)/.test(l));
      const down = Object.values(urls).filter((u) => { const c = countsOf(lines, u); return c.some((n, i) => i > 0 && n < c[i - 1]); });
      const bad = [
        ...(claimed(urls.data) ? [] : [`the data file ${urls.data} was not claimed from its system download`]),
        ...(claimed(urls.book) ? [] : [`the rule book ${urls.book} was not claimed from its system download`]),
        ...(again.length ? [`${again.length} system download(s) started again after the return`] : []),
        ...(down.length ? [`the byte count went down for ${down.join(', ')}`] : []),
        ...lines.filter((l) => /in the app|queued again|removed and queued/.test(l)),
        ...(staged ? [] : [`not staged in 5 min after the return (${logStatus(ctx)})`]),
      ];
      shot('4-staged');
      if (bad.length) throw new Error(`the return did not take what the system downloaded: ${bad.join(' ; ')}`);
      return `staged ${target} · claimed ${urls.data} and ${urls.book} from the system downloader · no job again · sync icon on return "${labelBack ?? '(none)'}"`;
    }, { stop: true });

    await ctx.step('reset: the test channel back to the live release (the next batch uninstalls the app: nothing to apply)', async () => {
      proxy.setRate(Infinity); unset();
      return `test/ = ${(await ctx.resetChannel()).release.data_release}`;
    });
  },
};
