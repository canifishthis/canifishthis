// (T1411 step 2, PR 2) iPHONE (Mapbox): SAVING A SATELLITE CORRIDOR, the Android `corridor-save` scenario's twin without
// the no-connection half (the simulator shares the Mac's network and cannot go offline: `device-ios.mjs` net). Mamquam
// River from search, its Map tab: "Save satellite for offline", the window under the map on the whole river (light, dark),
// the two rings DRAGGED along the river (real touches, the owner's pick A of 2026-12-06), Download (Standard, the
// stretch), More > Offline maps while it downloads and once kept (its row names the stretch), the saved outline on the map; the app closed and opened again: still listed (the engine's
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
      await ctx.until(() => d.hasId('satellite-home-rail'), { ms: 20_000, what: 'the save row (satellite-home-rail)' });
      await d.sleep(3000);
      shot('bar');
      ctx.flow('tap-id', { ID: 'satellite-home-rail' });
      ctx.flow('tap-id', { ID: 'satellite-block-main' });
      await ctx.until(() => words(d).some((w) => /^About .* on this device$/.test(w)), { ms: 60_000, what: 'the window\'s size line' });
      await d.sleep(8000);                                                     // the two pictures: the river live from Mapbox
      shot('window-light');
      d.appearance('dark'); await d.sleep(3000); shot('window-dark'); d.appearance('light'); await d.sleep(2000);
      const whole = words(d).find((w) => /^Whole river: 0 km to \d+ km$/.test(w));
      if (!whole) throw new Error('the window did not open on the whole river ("Whole river: 0 km to N km")');
      return `${whole} · ${words(d).find((w) => /^About .* on this device$/.test(w))}`;
    }, { stop: true });

    await ctx.step('the two rings DRAGGED along the river (real touches): "From x km to y km" (light, dark)', async () => {
      const ring = (re) => {
        const n = d.nodes().find((x) => re.test(x.desc) || re.test(x.text));
        return n ? { name: n.desc || n.text, cx: (n.box.x0 + n.box.x1) / 2, cy: (n.box.y0 + n.box.y1) / 2 } : null;
      };
      const toward = (a, b, f) => [a.cx + (b.cx - a.cx) * f, a.cy + (b.cy - a.cy) * f];
      let s = ring(/^Start of the part/), e = ring(/^End of the part/);
      if (!s || !e) throw new Error('the two rings are not on screen (their names: "Start of the part…", "End of the part…")');
      // a ring's name has no km in it (its value has): moved is moved on screen
      const before = [[s.cx, s.cy], [e.cx, e.cy]];
      ctx.swipe([s.cx, s.cy], toward(s, e, 0.3), 1500); await d.sleep(2500);
      s = ring(/^Start of the part/); e = ring(/^End of the part/);
      ctx.swipe([e.cx, e.cy], toward(e, s, 0.3), 1500); await d.sleep(2500);
      const range = await ctx.until(() => words(d).find((w) => /^From [\d.]+ km to [\d.]+ km$/.test(w)), { ms: 10_000, what: '"From x km to y km"' });
      s = ring(/^Start of the part/); e = ring(/^End of the part/);
      const still = (n, [bx, by]) => !n || Math.hypot(n.cx - bx, n.cy - by) < 10;
      if (still(s, before[0]) || still(e, before[1])) throw new Error(`a ring did not move: ${JSON.stringify([before, s && [s.cx, s.cy], e && [e.cx, e.cy]])}`);
      await ctx.until(() => words(d).some((w) => /^About .* on this device$/.test(w)), { ms: 60_000, what: 'the stretch\'s size line' });
      await d.sleep(3000);
      shot('drag-light');
      d.appearance('dark'); await d.sleep(3000); shot('drag-dark'); d.appearance('light'); await d.sleep(2000);
      // (pick A, side by side) Close-up picked: its picture is the choice; then Standard again for the download
      ctx.flow('tap-id', { ID: 'option-closeup' }); await d.sleep(6000);
      shot('closeup-light');
      d.appearance('dark'); await d.sleep(4000); shot('closeup-dark'); d.appearance('light'); await d.sleep(2000);
      ctx.flow('tap-id', { ID: 'option-standard' }); await d.sleep(2000);
      return `${range} · ${words(d).find((w) => /^[\d.]+ km of [\d.]+ km$/.test(w))} · rings: ${s?.name} | ${e?.name}`;
    });

    await ctx.step('Download; Offline maps while it downloads, then kept', async () => {
      // Download is held in sight under the window's scroll: no scroll to find it
      ctx.flow('tap-id', { ID: 'corridor-save-download' }); await d.sleep(3000);
      shot('downloading-map');
      ctx.flow('tap-id', { ID: 'water-back' }); await d.sleep(2000);
      await offlinePage();
      shot('downloading-list');
      await ctx.until(() => words(d).some((w) => /^Kept on this device · /.test(w) || /Download failed/.test(w)),
                      { ms: 15 * 60_000, every: 5000, what: 'Kept on this device' });
      if (words(d).some((w) => /Download failed/.test(w))) { shot('failed-list'); throw new Error('the download failed'); }
      shot('kept-list-light');
      const row = words(d).find((w) => /^.* · (lowest [\d.]+ km|highest [\d.]+ km|[\d.]+ km part)$/.test(w));
      if (!row) throw new Error('the kept row does not name a stretch ("… · lowest N km", "… · N km part")');
      d.appearance('dark'); await d.sleep(3000); shot('kept-list-dark'); d.appearance('light'); await d.sleep(2000);
      return `${row} · ${words(d).filter((w) => /Kept on this device/.test(w)).join(' | ')}`;
    });

    await ctx.step('the saved stretch on the water\'s map: its outline round the part saved (light, dark)', async () => {
      await ctx.ios.coldStart(ctx, { ms: 300_000 }); await d.sleep(3000);
      ctx.flow('search', { Q: WATER });
      await d.sleep(2000);
      ctx.flow('open-result', { LINE });
      await ctx.until(() => d.hasId('water-back'), { ms: 30_000, what: 'the water page (water-back)' });
      ctx.flow('tap-id', { ID: 'water-view-map' }); await d.sleep(8000);
      shot('saved-water-light');
      d.appearance('dark'); await d.sleep(4000); shot('saved-water-dark'); d.appearance('light'); await d.sleep(2000);
      return 'shown';
    });

    await ctx.step('(owner 2026-12-06) the way back: the card says the part saved, "Choose another part" opens the rings on it; the new part replaces the old', async () => {
      const line = await ctx.until(() => words(d).find((w) => /^Satellite saved: From [\d.]+ km to [\d.]+ km$/.test(w)),
                                   { ms: 20_000, what: '"Satellite saved: From x km to y km" on the card' });
      shot('card-light');
      d.appearance('dark'); await d.sleep(4000); shot('card-dark'); d.appearance('light'); await d.sleep(2000);
      ctx.flow('tap-id', { ID: 'satellite-home-rail' });
      ctx.flow('tap-id', { ID: 'satellite-block-main' });
      await ctx.until(() => words(d).some((w) => /^About .* on this device$/.test(w)), { ms: 60_000, what: 'the window\'s size line' });
      const range = words(d).find((w) => /^From [\d.]+ km to [\d.]+ km$/.test(w));
      if (`Satellite saved: ${range}` !== line) throw new Error(`the rings did not open on the part saved: ${range} (the card: ${line})`);
      if (!words(d).includes('When the new part is saved, the old part is removed.')) throw new Error('the window does not say the old part is removed');
      await d.sleep(6000);
      shot('again-light');
      const ring = (re) => {
        const n = d.nodes().find((x) => re.test(x.desc) || re.test(x.text));
        return n ? { cx: (n.box.x0 + n.box.x1) / 2, cy: (n.box.y0 + n.box.y1) / 2 } : null;
      };
      const s = ring(/^Start of the part/), e = ring(/^End of the part/);
      if (!s || !e) throw new Error('the two rings are not on screen');
      ctx.swipe([e.cx, e.cy], [e.cx + (e.cx - s.cx) * 0.3, e.cy + (e.cy - s.cy) * 0.3], 1500); await d.sleep(2500);
      const next = await ctx.until(() => { const r = words(d).find((w) => /^(From [\d.]+ km to [\d.]+ km|Whole river: .*)$/.test(w)); return r && r !== range ? r : null; },
                                   { ms: 10_000, what: 'the rings on another part' });
      await ctx.until(() => words(d).some((w) => /^About .* on this device$/.test(w)), { ms: 60_000, what: 'the new part\'s size line' });
      ctx.flow('tap-id', { ID: 'corridor-save-download' }); await d.sleep(3000);
      ctx.flow('tap-id', { ID: 'water-back' }); await d.sleep(2000);
      await offlinePage();
      // one area row (each has one Remove, offline-act-imagery-…), kept
      const rows = () => d.screenText().ids.filter((i) => i.startsWith('offline-act-imagery-'));
      await ctx.until(() => rows().length === 1 && words(d).some((w) => /^Kept on this device · /.test(w)) && !words(d).some((w) => /Downloading|Waiting/.test(w)),
                      { ms: 15 * 60_000, every: 5000, what: 'one area row, kept (the old part removed)' });
      shot('replaced-list');
      return `${line} → ${next} · ${words(d).filter((w) => /^Kept on this device · /.test(w)).join(' | ')}`;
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
