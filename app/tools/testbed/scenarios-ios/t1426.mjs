// (T1426, iOS) FOUR TESTFLIGHT ITEMS (0.11.0 build 51, iOS 26) on the kept simulator, each with its screenshots
// (`T1426-<item>-<what>.png` beside the report):
//   5  the cold start: the bottom row (Game fish | Salmon | Key) filmed from launch, a frame every 300 ms; a tab tap
//      (Rules → Conditions → Rules) filmed: do the buttons switch before the map repaints?
//   1  a spot's "The next few days": a tapped day takes the ring (T1379)
//   2  "+ Add a visit" → "Pick a day…" → Today / Yesterday / 2 days ago still answer (also after the earlier-day arrow and
//      with the notes keyboard up)
//   4  a visit's page: scrolled to its end before and after an edit through the keyboard bar's Save: no blank "abyss"
// The spot is saved at Cultus Lake ("Testbed T1426 …"); only spots with that title prefix are deleted, each by its own title.
//   node app/tools/testbed/run-ios.mjs t1426        (T1426_ITEMS=5,1,2,4 narrows; run through session-ios.sh)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { addAtMineIos, softKeyboard, TABS } from './keyboard.mjs';
import { runYaml } from '../lib/ios-flow.mjs';
import { changed, count, readPng } from '../lib/png.mjs';

const APP = 'ca.canifishthis.app';
const LAKE = { lon: -121.9870, lat: 49.0535 };
const MINE = 'Testbed T1426';
const ITEMS = (process.env.T1426_ITEMS ?? '5,1,2,4').split(',');

export const t1426Ios = {
  id: 't1426',
  inAll: false,
  title: 'T1426: TestFlight items 1, 2, 4, 5 on the iPhone (day ring, Pick a day, visit scroll, key strip at launch)',
  async run(ctx) {
    const d = ctx.device;
    const shot = (name) => { const f = path.join(ctx.dir, `T1426-${name}.png`); d.screenshot(f); return f; };
    const node = (test) => d.nodes().find(test);
    const tapNode = (n) => ctx.flow('ios-tap-at', { POINT: `${Math.round((n.box.x0 + n.box.x1) / 2)},${Math.round((n.box.y0 + n.box.y1) / 2)}` });
    const must = (name, steps) => { const r = runYaml(ctx.dir, name, `appId: ${APP}\n---\n${steps}`); if (!r.ok) throw new Error(`${name}: ${r.said || 'see flows-ios/'}`); };
    const label = (n) => n.text || n.desc || '';
    const back = async () => { ctx.flow('ios-tap-at', { POINT: '45,98' }); await d.sleep(1500); };
    /** frames of a video, one every `ms`, as PNGs `<prefix>-<t>ms.png` */
    const frames = (video, prefix, ms) => {
      execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', video, '-vf', `fps=${1000 / ms}`, path.join(ctx.dir, `${prefix}-%03d.png`)]);
      return fs.readdirSync(ctx.dir).filter((f) => f.startsWith(`${prefix}-`) && /-\d{3}\.png$/.test(f)).sort();
    };
    const purge = async () => {
      let n = 0;
      for (let i = 0; i < 6; i++) {
        await ctx.ios.toMap(ctx);
        ctx.flow('tab', { TAB: 'Spots' });
        await d.sleep(1500);
        const row = d.screenText().find((w) => w.startsWith(MINE));
        if (!row) break;
        ctx.flow('tap-text', { TEXT: row });
        await d.sleep(1500);
        if (!d.hasId('spot-title')) break;
        ctx.flow('spot-delete');
        await d.sleep(2000);
        n++;
      }
      return n;
    };
    /** the spot page's "+ Add a visit", tapped clear of the tab bar: Maestro calls it visible while the bar covers it, and a tap
     *  there opened More (run ios-2026-12-08T22-03-22) */
    const addVisit = async () => {
      if (!d.hasId('spot-title')) await toSpot();
      ctx.flow('scroll-to-id', { ID: 'visit-add' });
      ctx.swipe([200, 600], [200, 400], 400);
      await d.sleep(800);
      const b = node((n) => n.id === 'visit-add');
      if (!b) throw new Error('no "+ Add a visit" (visit-add) on the spot page');
      tapNode(b);
      for (let i = 0; i < 10 && !d.hasId('add-pick-day'); i++) await d.sleep(1000);
      if (!d.hasId('add-pick-day')) throw new Error(`Add a visit did not open step 3 (saw: ${d.screenText().slice(0, 8).join(' | ').slice(0, 200)})`);
    };
    /** back to the test spot's page from wherever a failed step left the app */
    const toSpot = async () => {
      await ctx.ios.toMap(ctx);
      ctx.flow('tab', { TAB: 'Spots' });
      await d.sleep(1500);
      const row = d.screenText().find((w) => w.startsWith(MINE));
      if (row) { ctx.flow('tap-text', { TEXT: row }); await d.sleep(1500); }
      if (d.hasId('visit-title')) await back();   // the tab kept the visit open: its spot is one back
      if (!d.hasId('spot-title')) throw new Error('the test spot\'s page did not open');
    };
    /** the visit page's notes field while editing: by its id, or its label "Notes" on a box taller than the heading; a few drags down to it */
    const notesField = async () => {
      for (let i = 0; i < 5; i++) {
        // Maestro's iOS tree may give a multiline field neither its id nor its label: then the field's own box, as wide as the page
        // and about 96 high, under the NOTES heading
        const head = node((n) => /^notes$/i.test(label(n)) && n.box && n.box.y1 - n.box.y0 < 40);
        const f = node((n) => n.id === 'visit-notes-field') || node((n) => label(n) === 'Notes' && n.box && n.box.y1 - n.box.y0 > 60)
          || (head && node((n) => n.box && n.box.y0 >= head.box.y1 && n.box.y0 < head.box.y1 + 40 && n.box.x1 - n.box.x0 > 300
                                  && n.box.y1 - n.box.y0 > 60 && n.box.y1 - n.box.y0 < 200));
        if (head && !f) console.log(`notes heading at ${JSON.stringify(head.box)}; nodes below: ${d.nodes().filter((n) => n.box && n.box.y0 >= head.box.y1).slice(0, 8).map((n) => `${n.id || '-'}:${label(n).slice(0, 20)}@${JSON.stringify(n.box)}`).join(' / ')}`);
        if (f) return f;
        ctx.swipe([200, 600], [200, 350], 400);
        await d.sleep(700);
      }
      throw new Error(`no notes field on the visit page (saw: ${d.screenText().slice(0, 10).join(' | ').slice(0, 200)})`);
    };
    let saved = false;
    const need = () => { if (!saved) ctx.skip('the spot was not saved'); };
    const title = MINE;   // no tag: the software keyboard's typing stalled in a long name's tail (as spot-tap's B)

    await ctx.step('setup: GPS at Cultus Lake, software keyboard on, cold start, old test spots deleted', async () => {
      d.geo(LAKE.lon, LAKE.lat);
      d.simctl(['privacy', d.udid(), 'grant', 'location', APP]);
      const kb = softKeyboard(d, false);   // the Mac's keyboard while the spot is named: Maestro's typing stalled on the software one
      await ctx.ios.coldStart(ctx, { ms: 600_000 });
      await d.sleep(3000);
      return `${kb}; ${await purge()} old test spot(s) deleted`;
    });

    if (ITEMS.includes('5')) {
      await ctx.step('item 5: cold start filmed, a frame every 300 ms from launch (the bottom row)', async () => {
        d.stop();
        await d.sleep(1500);
        const video = path.join(ctx.dir, 'T1426-5-cold.mp4');
        const rec = d.recordVideo(video);
        await d.sleep(1500);
        const t0 = Date.now();
        d.launch();
        await d.sleep(9000);
        await rec.stop();
        const fs5 = frames(video, 'T1426-5-cold', 300);
        await ctx.ios.appUp(ctx, { launch: false });
        return `launch at ~1.5 s into the video (${Date.now() - t0} ms filmed after); ${fs5.length} frames T1426-5-cold-NNN.png (frame n = (n-1)*300 ms of video)`;
      });
      await ctx.step('item 5: a tab tap filmed (Rules → Conditions → Rules), 100 ms frames', async () => {
        await ctx.ios.toMap(ctx);
        await d.sleep(3000);
        const video = path.join(ctx.dir, 'T1426-5-tab.mp4');
        const rec = d.recordVideo(video);
        await d.sleep(1500);
        ctx.flow('tap-point', { POINT: TABS.conditions });
        await d.sleep(4000);
        ctx.flow('tap-point', { POINT: TABS.map });
        await d.sleep(4000);
        await rec.stop();
        const fs5 = frames(video, 'T1426-5-tab', 100);
        return `${fs5.length} frames T1426-5-tab-NNN.png (100 ms apart)`;
      });
    }

    await ctx.step(`save "${title}" at Cultus Lake with a visit (5 stars)`, async () => {
      await ctx.ios.toMap(ctx);
      ctx.flow('tab', { TAB: 'Spots' });
      await d.sleep(1500);
      await addAtMineIos(ctx);
      // the name typed, then the keyboard put away by a drag of the page (keyboardDismissMode on-drag) before Next: with the
      // software keyboard up, Maestro's two taps on Next did not take (run ios-2026-12-08T21-03-00)
      must('t1426-name', `- tapOn: { id: "add-name" }\n- eraseText: 30\n- inputText: "${title}"\n`
        + '- swipe: { start: "50%, 62%", end: "50%, 75%", duration: 400 }\n- waitForAnimationToEnd: { timeout: 2000 }\n');
      shot('save-step2-typed');
      // the keyboard hides the page's Next; its bar has one
      for (let i = 0; i < 3 && !d.hasId('add-save'); i++) { ctx.flow('tap-id', { ID: d.hasId('add-next-bar-next') ? 'add-next-bar-next' : 'add-next' }); await d.sleep(2500); }
      if (!d.hasId('add-save')) throw new Error(`Next did not open step 3 (saw: ${d.screenText().slice(0, 10).join(' | ').slice(0, 300)})`);
      must('t1426-stars', '- tapOn: { id: "add-rating" }\n');
      shot('save-step3');
      ctx.flow('tap-id', { ID: 'add-save' });
      for (let i = 0; i < 30 && !d.hasId('spot-title'); i++) await d.sleep(1500);
      if (!d.hasId('spot-title')) throw new Error(`the spot's page did not open (saw: ${d.screenText().slice(0, 10).join(' | ').slice(0, 300)})`);
      saved = true;
      return `saved; the spot page is open; ${softKeyboard(d, true)} (the software keyboard for items 2 and 4)`;
    });

    if (ITEMS.includes('1')) {
      await ctx.step('item 1: the next few days: a tapped day takes the ring', async () => {
        need();
        try { ctx.flow('scroll-to-id', { ID: 'spot-forecast' }); } catch { /* said below */ }
        for (let i = 0; i < 20 && !node((n) => n.id === 'spot-forecast'); i++) await d.sleep(1500);
        const row = node((n) => n.id === 'spot-forecast');
        if (!row) { shot('1-no-row'); throw new Error('no forecast row (spot-forecast) on the spot page'); }
        shot('1-before');
        const W = row.box.x1 - row.box.x0;
        const y = Math.round(row.box.y0 + (row.box.y1 - row.box.y0) * 0.4);
        const out = [];
        for (const k of [1, 2]) {
          const at = [Math.round(row.box.x0 + W * (k + 0.5) / 4), y];
          ctx.flow('ios-tap-at', { POINT: at.join(',') });
          await d.sleep(1500);
          const f = shot(`1-tap-day${k + 1}`);
          const sel = d.nodes().filter((n) => /^(Sun|Mon|Tue|Wed|Thu|Fri|Sat)/.test(label(n))).map(label);
          out.push(`tap ${k + 1} at ${at}: ${path.basename(f)} (tiles: ${sel.slice(0, 4).join(' | ').slice(0, 160)})`);
        }
        return out.join('; ');
      });
    }

    if (ITEMS.includes('2p')) {
      // a probe: do the quick-day chips answer BEFORE Pick a day, and what is on top of them after it
      await ctx.step('item 2 probe: quick chips before and after Pick a day, and the nodes under the tap', async () => {
        need();
        await addVisit();
        const at = (n) => [Math.round((n.box.x0 + n.box.x1) / 2), Math.round((n.box.y0 + n.box.y1) / 2)];
        const under = (p) => d.nodes().filter((n) => n.box && n.box.x0 <= p[0] && p[0] <= n.box.x1 && n.box.y0 <= p[1] && p[1] <= n.box.y1)
          .map((n) => `${n.id || '-'}:${label(n).slice(0, 20)}@${n.box.x0},${n.box.y0}-${n.box.x1},${n.box.y1}`).join(' / ');
        const out = [];
        let y = node((n) => label(n) === 'Yesterday');
        out.push(`before: under ${at(y)}: ${under(at(y))}`);
        tapNode(y); await d.sleep(1200); shot('2p-a-yesterday-no-pick');
        out.push(`a: day=${node((n) => n.id === 'add-hour') ? 'row' : '?'}`);
        y = node((n) => label(n) === '2 days ago');
        tapNode(y); await d.sleep(1200); shot('2p-b-2days-no-pick');
        ctx.flow('tap-id', { ID: 'add-pick-day' }); await d.sleep(1200); shot('2p-c-picking');
        y = node((n) => label(n) === 'Yesterday');
        out.push(`picking: under ${at(y)}: ${under(at(y))}`);
        tapNode(y); await d.sleep(1200); shot('2p-d-yesterday-after-pick');
        out.push(`d: day row ${d.hasId('add-day') ? 'STILL UP' : 'gone'}`);
        try { must('t1426-p-text', '- tapOn: { text: "Today" }\n'); } catch (e) { out.push(`tapOn text failed ${e.message}`); }
        await d.sleep(1200); shot('2p-e-today-maestro-text');
        out.push(`e: day row ${d.hasId('add-day') ? 'STILL UP' : 'gone'}`);
        return out.join(' | ');
      });
      await ctx.step('item 2 probe: leave (Back, discard)', async () => {
        ctx.flow('tap-id', { ID: 'add-back' });
        await d.sleep(1500);
        const discard = node((n) => /^Discard/i.test(label(n)));
        if (discard) { tapNode(discard); await d.sleep(1500); }
        return d.hasId('spot-title') ? 'back on the spot page' : 'not on the spot page';
      });
    }

    if (ITEMS.includes('2')) {
      const pickYes = async (name, before, quick) => {
        ctx.flow('tap-id', { ID: 'add-pick-day' });
        await d.sleep(1000);
        if (!d.hasId('add-day')) throw new Error(`${name}: Pick a day did not show the day row`);
        if (before) await before();
        shot(`2-${name}-picking`);
        const chip = node((n) => label(n) === quick);
        if (!chip) throw new Error(`${name}: no "${quick}" chip`);
        // typing the notes scrolls the page to the field: the chips are then under the header, not on screen to tap
        const header = node((n) => n.id === 'add-visit-spot');
        if (header && (chip.box.y0 + chip.box.y1) / 2 < header.box.y1) return `${name}: "${quick}" is scrolled under the header (not tapped)`;
        tapNode(chip);
        await d.sleep(1200);
        const f = shot(`2-${name}-after`);
        const ok = !d.hasId('add-day');
        if (!ok) ctx.finding(`item 2 ${name}: after Pick a day, a tap on "${quick}" did not take (the day row stayed; ${path.basename(f)})`);
        return `${name}: "${quick}" ${ok ? 'took (the day row closed)' : 'DID NOT take'}`;
      };
      await ctx.step('item 2: + Add a visit → Pick a day… → Today / Yesterday / 2 days ago', async () => {
        need();
        await addVisit();
        shot('2-open');
        const out = [];
        out.push(await pickYes('plain-yesterday', null, 'Yesterday'));
        out.push(await pickYes('plain-today', null, 'Today'));
        out.push(await pickYes('arrow-2days', async () => {
          const a = node((n) => label(n) === 'Earlier day');
          if (a) { tapNode(a); await d.sleep(800); }
        }, '2 days ago'));
        out.push(await pickYes('keyboard-yesterday', async () => {
          must('t1426-notes', '- tapOn: { id: "add-notes" }\n- inputText: "probe"\n');
          await d.sleep(1000);
        }, 'Yesterday'));
        return out.join('; ');
      });
      await ctx.step('item 2: leave the visit unsaved (Back, discard)', async () => {
        need();
        try { must('t1426-hide', '- hideKeyboard:\n    optional: true\n'); } catch { /* none up */ }
        ctx.flow('tap-id', { ID: 'add-back' });
        await d.sleep(1500);
        const discard = node((n) => /^Discard/i.test(label(n)));
        if (discard) { tapNode(discard); await d.sleep(1500); }
        for (let i = 0; i < 5 && !d.hasId('spot-title'); i++) await d.sleep(1000);
        return d.hasId('spot-title') ? 'back on the spot page' : `not on the spot page (saw: ${d.screenText().slice(0, 8).join(' | ')})`;
      });
    }

    if (ITEMS.includes('4')) {
      const toEnd = async (name) => {
        let prev = null, n = 0;
        for (; n < 12; n++) {
          ctx.swipe([200, 650], [200, 200], 300);
          await d.sleep(700);
          const f = shot(`4-${name}-s${n}`);
          if (prev && changed(readPng(prev), readPng(f)) < 0.002) break;
          prev = f;
        }
        const f = shot(`4-${name}-end`);
        // the header (the back link names the spot) and the tab bar stay on screen however far the page goes: not the page's words
        const words = d.screenText().filter((w) => !/^(RULES|CONDITIONS|INFO|SPOTS|MORE|Rules|Conditions|Info|Spots|More|Edit)$/.test(w) && !w.startsWith(MINE));
        // the words are the page's whole tree (off-screen too), so the picture says whether the end is blank: the share of the body
        // (under the header, over the tab bar) that is not the page's own ground colour (the left margin's pixel)
        const img = readPng(f);
        const at = (img.h * 0.5 | 0) * img.w * img.ch + 6 * img.ch;
        const ground = [img.px[at], img.px[at + 1], img.px[at + 2]];
        const band = { x: 0, y: img.h * 0.2 | 0, w: img.w, h: img.h * 0.6 | 0 };
        const inked = count(img, band, (r, g, b) => Math.abs(r - ground[0]) + Math.abs(g - ground[1]) + Math.abs(b - ground[2]) > 60) / (band.w * band.h);
        return { f, swipes: n, words, blank: inked < 0.005, inked };
      };
      // the tester's way in: a visit added with its notes typed, saved from the keyboard's bar, then opened and scrolled
      await ctx.step('item 4: + Add a visit → notes typed → Save on the keyboard bar → open the visit → scroll to the end', async () => {
        need();
        await addVisit();
        must('t1426-add-notes', '- scrollUntilVisible:\n    element: { id: "add-notes" }\n    timeout: 10000\n'
          + '- tapOn: { id: "add-notes" }\n- inputText: "abyss probe from the add page"\n');
        await d.sleep(1200);
        shot('4-add-typing');
        const bar = node((n) => n.id === 'add-save-bar-save');
        if (!bar) throw new Error('no Save on the keyboard bar (add-save-bar-save): is the software keyboard up?');
        tapNode(bar);
        for (let i = 0; i < 20 && !d.hasId('spot-title'); i++) await d.sleep(1500);
        if (!d.hasId('spot-title')) throw new Error(`the spot's page did not come back (saw: ${d.screenText().slice(0, 10).join(' | ').slice(0, 300)})`);
        must('t1426-open-added', '- scrollUntilVisible:\n    element: { text: "Open this visit: .*" }\n    timeout: 15000\n- tapOn: { text: "Open this visit: .*", index: 0 }\n');
        for (let i = 0; i < 8 && !d.hasId('visit-title'); i++) await d.sleep(1000);
        shot('4-added-open');
        const r = await toEnd('after-addsave');
        if (r.blank) ctx.finding(`item 4: a visit added through the keyboard bar's Save scrolls into a blank page (${path.basename(r.f)})`);
        await back();
        return `${r.swipes} swipes to the end; the end ${r.blank ? 'BLANK' : 'drawn'} (${(r.inked * 100).toFixed(1)} % inked, ${path.basename(r.f)})`;
      });
      await ctx.step('item 4: the visit page scrolled to its end (no edit yet)', async () => {
        need();
        if (!d.hasId('spot-title')) await toSpot();
        must('t1426-open-visit', '- scrollUntilVisible:\n    element: { text: "Open this visit: .*" }\n    timeout: 15000\n- tapOn: { text: "Open this visit: .*", index: 0 }\n');
        for (let i = 0; i < 8 && !d.hasId('visit-title'); i++) await d.sleep(1000);
        shot('4-open');
        const r = await toEnd('plain');
        if (r.blank) ctx.finding(`item 4: the visit page scrolls into a blank page (${path.basename(r.f)})`);
        return `${r.swipes} swipes to the end; words at the end: ${r.words.slice(0, 8).join(' | ').slice(0, 200)}`;
      });
      await ctx.step('item 4: Edit → notes typed → Save on the keyboard bar → scroll to the end', async () => {
        need();
        must('t1426-top', '- swipe: { start: "50%, 30%", end: "50%, 90%", duration: 200 }\n- swipe: { start: "50%, 30%", end: "50%, 90%", duration: 200 }\n- swipe: { start: "50%, 30%", end: "50%, 90%", duration: 200 }\n');
        must('t1426-edit', '- tapOn: { text: "Edit visit" }\n');
        await d.sleep(1500);
        tapNode(await notesField());
        await d.sleep(800);
        must('t1426-edit-notes', '- inputText: " abyss probe"\n');
        await d.sleep(1200);
        shot('4-typing');
        const bar = node((n) => n.id === 'visit-save-bar-notes-save');
        if (!bar) throw new Error('no Save on the keyboard bar (visit-save-bar-notes-save): is the software keyboard up?');
        tapNode(bar);
        await d.sleep(2500);
        shot('4-saved');
        const r = await toEnd('after-kbsave');
        if (r.blank) ctx.finding(`item 4: after Save from the keyboard bar the visit page scrolls into a blank page (${path.basename(r.f)})`);
        return `${r.swipes} swipes to the end; the end ${r.blank ? 'BLANK' : 'drawn'} (${(r.inked * 100).toFixed(1)} % inked, ${path.basename(r.f)})`;
      });
      await ctx.step('item 4: Edit → notes typed → keyboard put away by a drag → Save → scroll to the end', async () => {
        need();
        must('t1426-top2', '- swipe: { start: "50%, 30%", end: "50%, 90%", duration: 200 }\n- swipe: { start: "50%, 30%", end: "50%, 90%", duration: 200 }\n- swipe: { start: "50%, 30%", end: "50%, 90%", duration: 200 }\n');
        must('t1426-edit2', '- tapOn: { text: "Edit visit" }\n');
        await d.sleep(1500);
        tapNode(await notesField());
        await d.sleep(800);
        must('t1426-edit-notes2', '- inputText: " again"\n');
        await d.sleep(1000);
        ctx.swipe([200, 300], [200, 500], 300);
        await d.sleep(1200);
        ctx.flow('tap-id', { ID: 'page-save' });
        await d.sleep(2500);
        const r = await toEnd('after-dragsave');
        if (r.blank) ctx.finding(`item 4: after drag + Save the visit page scrolls into a blank page (${path.basename(r.f)})`);
        return `${r.swipes} swipes to the end; the end ${r.blank ? 'BLANK' : 'drawn'} (${(r.inked * 100).toFixed(1)} % inked, ${path.basename(r.f)})`;
      });
      // the tester's 11:34 -> 11:37: the visit page, then a water found by the search on the map (its keyboard), then the visit again
      const toVisit = async () => {
        // the Spots tab brings the open visit back as it was (scrolled): its top first, where its title is
        must('t1426-visit-top', '- swipe: { start: "50%, 30%", end: "50%, 90%", duration: 200 }\n- swipe: { start: "50%, 30%", end: "50%, 90%", duration: 200 }\n');
        if (d.hasId('visit-title')) return;
        await toSpot();
        must('t1426-open-visit-again', '- scrollUntilVisible:\n    element: { text: "Open this visit: .*" }\n    timeout: 15000\n- tapOn: { text: "Open this visit: .*", index: 0 }\n');
        for (let i = 0; i < 8 && !d.hasId('visit-title'); i++) await d.sleep(1000);
        if (!d.hasId('visit-title')) throw new Error('the visit page did not open');
      };
      await ctx.step('item 4: the visit page → Rules tab → search a water (keyboard) → open it → Spots tab → the visit → scroll to the end', async () => {
        need();
        await toVisit();
        ctx.flow('tap-point', { POINT: TABS.map });
        await d.sleep(2500);
        ctx.flow('search', { Q: 'Capilano River' });
        await d.sleep(2500);
        shot('4-search-typed');
        const hit = node((n) => /^Capilano River/.test(label(n)) && n.box && n.box.y0 > 120);
        if (hit) { tapNode(hit); await d.sleep(4000); }
        shot('4-search-water');
        ctx.flow('tap-point', { POINT: TABS.spots });
        await d.sleep(2500);
        await toVisit();
        const r = await toEnd('after-search');
        if (r.blank) ctx.finding(`item 4: after a search on another tab the visit page scrolls into a blank page (${path.basename(r.f)})`);
        return `water ${hit ? 'opened' : 'NOT found in the results'}; ${r.swipes} swipes to the end; the end ${r.blank ? 'BLANK' : 'drawn'} (${(r.inked * 100).toFixed(1)} % inked, ${path.basename(r.f)})`;
      });
      await ctx.step('item 4: the visit page → ⋯ → Report a problem → words typed → closed → scroll to the end', async () => {
        need();
        await toVisit();
        ctx.flow('tap-id', { ID: 'page-more' });
        await d.sleep(1200);
        must('t1426-report', '- tapOn: { text: "Report a problem.*", index: 0 }\n');
        await d.sleep(2000);
        must('t1426-report-type', '- tapOn: { id: "report-what" }\n- inputText: "abyss probe"\n');
        await d.sleep(1200);
        shot('4-report-typing');
        await back();
        const discard = node((n) => /^Discard/i.test(label(n)));
        if (discard) { tapNode(discard); await d.sleep(1500); }
        for (let i = 0; i < 4 && !d.hasId('visit-title'); i++) { await back(); }
        if (!d.hasId('visit-title')) await toVisit();
        const r = await toEnd('after-report');
        if (r.blank) ctx.finding(`item 4: after the report page the visit page scrolls into a blank page (${path.basename(r.f)})`);
        return `${r.swipes} swipes to the end; the end ${r.blank ? 'BLANK' : 'drawn'} (${(r.inked * 100).toFixed(1)} % inked, ${path.basename(r.f)})`;
      });
    }

    await ctx.step("cleanup: this run's test spots deleted, the Mac's keyboard back", async () => `${await purge()} test spot(s) deleted; ${softKeyboard(d, false)}`);
  },
};
