// (T603) SAVED SPOTS, THROUGH THE APP'S OWN UI: a spot saved online on a gauged river (the Fraser at Hope, "At my
// location", the day before: a day whose record is whole), then everything a saved spot shows is read back — the Spots
// row, the spot page's visit card and rating, the week-before strip (weather columns, the gauge's daily means with their
// short "less than N of 10 days" place, the trend line) — and the alert editor on a gauge card (its chips, the level-for-
// the-day presets, the one line saying what will happen), one alert saved, read in More → Notifications and removed.
//
// (T1315/T1317, 0.11.0) WALKS THE NEW PAGES, same purpose. The capture is the ADD PAGE (1 Where: At my location and the
// water picked on the map; 2 The spot: the name; 3 This visit: "Yesterday" and the rating; "Save spot and visit"). What
// moved, and how it is checked now:
//   - "on Fraser River" on the old draft → step 2's line under its small map ("Fraser River · <lat, lon>").
//   - the rating stars and their word, once on the spot page (`visit-star-*`, `visit-rate-word`) → step 3's five stars
//     (`add-star-N`) and word (`add-rating-word`): 4 stars pressed there, then read back as the card's stars
//     ("Day 4 of 5: Good") and in the card's label; the old "…, not rated" chip check is now "day 4 of 5 stars".
//   - the spot page's line under its title (`spot-when`) → `spot-subtitle` ("Fraser River · 1 visit").
//   - the visit chip (`visit-<id>`, "Visit on …") → the visit's CARD (`visit-card-<id>`, "Open this visit: …"); a press
//     opens the VISIT's page.
//   - the week-before strip was on the spot page; on the visit's page it is THE ONE TABLE (days across, then the hour
//     before / at / after; opens on the hours) and the summary card (the flow over the app's flow band, four weather
//     tiles), both checked; the strip itself (`leadup-*`) now sits in the visit's "Source and notes" fold, opened, and
//     its old checks run there unchanged.
//   - "Show on map" is the spot page's Map button (`spot-map`); Delete is in its ⋯ menu (flow spot-delete).
//
// NO SEEDING HELPER: the save itself reads the week before (weather and the gauge's daily means), so the UI path fills
// everything the checks need (seen 2026-11-11). If that ever stops, seed through one helper that writes the store's own
// records; never a second screen.
//
// FAILS when a chip, the alert editor's wording or a week-before row is missing or cut off: every label is checked for
// being drawn, on screen, inside its chip, and not squeezed (lib/screen.mjs `labelProblem` / `chipProblem`). A label
// the phone ellipsizes inside a box that is wide enough for it cannot be seen from here (uiautomator reports the whole
// string): the shots are the check for that.
//
//   node app/tools/testbed/run.mjs saved-spots        SAVED_AT="lon,lat"  ALERT_Q / ALERT_ROW: the gauged water
import path from 'node:path';
import { addAtMine, openSpot, saveSpot } from './spots.mjs';
import { coldStart, onSpotPage, openWater, toMap, closeWaters } from './common.mjs';
import { all, chipProblem, find, inside, labelProblem, look, screenSize, scrollTo, shown, tap, within } from '../lib/screen.mjs';

/** the Fraser at Hope, mid-river by the bridge (gauge 08MF005 just upstream) */
const AT = process.env.SAVED_AT ? (([lon, lat]) => ({ lon, lat }))(process.env.SAVED_AT.split(',').map(Number)) : { lon: -121.4517, lat: 49.3862 };
const ALERT_Q = process.env.ALERT_Q ?? 'Coquitlam River';
const ALERT_ROW = process.env.ALERT_ROW ?? '.* · Region 2 · MU 2-8.*';
/** the spot's and the visit's page: under the Back / Edit / ⋯ row, above the tab bar */
const SPOT_BAND = { top: 300, bottom: 2170 };
/** a water's pane: under its header and notices, above the screen's foot */
const PANE_BAND = { top: 720, bottom: 2300 };
/** the stars pressed on step 3, and their word (core RATING.words) */
const STARS = 4;
const STAR_WORD = 'Good';
/** T598: no reader-facing "percentile" */
const noPercentile = (words, where) => {
  const bad = words.find((w) => /percentile/i.test(w));
  if (bad) throw new Error(`${where} says "percentile" (T598, T1840: "N of 10 days"): "${bad}"`);
};
const fail = (problems) => { const p = problems.filter(Boolean); if (p.length) throw new Error(p.join('; ')); };
/** a table cell's day column: its id ends in the day's date */
const DAY_CELL = /-\d{4}-\d{2}-\d{2}$/;

export const savedSpots = {
  id: 'saved-spots',
  title: 'Saved spots (T603): added through the add page on the Fraser at Hope; row, visit card, the visit\'s table and week before; the alert editor and one alert line',
  async run(ctx) {
    const d = ctx.device;
    const spot = { title: `Testbed hope ${Date.now().toString(36).slice(-5)}` };
    const { W } = screenSize(d);
    let saved = false;
    let visitOpen = false;

    await ctx.step('setup: Wi-Fi, GPS on the Fraser at Hope, a cold start', async () => {
      await d.net('wifi'); d.link('full', 'none');
      d.geo(AT.lon, AT.lat);
      await coldStart(ctx);
      await closeWaters(ctx);
      await toMap(ctx);
    }, { shot: false, stop: true });

    await ctx.step(`Spots → Add → At my location → the Fraser → named "${spot.title}" → 3 This visit: Yesterday`, async () => {
      const where = await addAtMine(ctx, { title: spot.title, day: 'Yesterday' });
      if (!/^Fraser River · /.test(where)) throw new Error(`step 2 is not on the Fraser River: "${where}"`);
      return where;
    }, { stop: true });

    await ctx.step(`step 3: the five rating stars, ${STARS} pressed, and the rating's word`, async () => {
      ctx.flow('tap-id', { ID: `add-star-${STARS}` });
      const ns = await look(d);
      const stars = all(ns, 'resource-id="add-star-"', { prefix: true });
      const word = find(ns, 'resource-id="add-rating-word"');
      fail([stars.length === 5 ? null : `${stars.length} rating stars, not 5`,
            ...stars.map((s) => (shown(s) && s.box.x1 <= W ? null : `${s.id} is not on screen`)),
            labelProblem(word, { screenW: W, what: 'the rating\'s word' })]);
      if (word.text !== STAR_WORD) throw new Error(`${STARS} stars read "${word.text}", not "${STAR_WORD}"`);
      return `${stars.length} stars · "${word.text}"`;
    });

    await ctx.step('Save spot and visit: its page opens, the title and the line under it whole', async () => {
      await saveSpot(ctx);
      saved = true;
      const ns = await look(d);
      const title = ns.find((n) => n.text === spot.title);
      const sub = find(ns, 'resource-id="spot-subtitle"');
      fail([labelProblem(title, { screenW: W, what: 'the spot\'s title' }), labelProblem(sub, { screenW: W, what: 'the line under the title' })]);
      if (!/^Fraser River · 1 visit$/.test(sub.text)) throw new Error(`the line under the title reads "${sub.text}", not "Fraser River · 1 visit"`);
      return sub.text;
    }, { stop: true });

    await ctx.step('the visit card, Add a visit and the day\'s stars', async () => {
      const isCard = (n) => /^Open this visit: /.test(n.desc);
      // (T2098) Add a visit stays under the page: the card is scrolled clear of it
      await scrollTo(d, 'resource-id="visit-card-"', { ...SPOT_BAND, bottom: 1900, prefix: true, pick: isCard });
      const ns = await look(d);
      const card = all(ns, 'resource-id="visit-card-"', { prefix: true }).find(isCard);
      if (!card) throw new Error('no visit card on the spot page');
      const stars = find(ns, 'resource-id="visit-card-stars-"', { prefix: true });
      fail([chipProblem(ns, card, { screenW: W, what: 'the visit card' }),
            chipProblem(ns, find(ns, 'resource-id="visit-add"'), { screenW: W }),
            stars && shown(stars) ? null : 'the card\'s stars are not drawn']);
      if (!new RegExp(`day ${STARS} of 5 stars`).test(card.desc)) throw new Error(`the card says "${card.desc}", not "…, day ${STARS} of 5 stars, …"`);
      if (stars.desc !== `Day ${STARS} of 5: ${STAR_WORD}`) throw new Error(`the card's stars say "${stars.desc}"`);
      const pill = find(ns, 'resource-id="visit-card-pill-"', { prefix: true });
      if (pill) noPercentile(within(ns, pill).map((n) => n.text), 'the card\'s flow pill');
      return `${within(ns, card).find((n) => n.text)?.text} (${card.desc})`;
    });

    await ctx.step('the visit\'s page: the summary card (the flow on its band, four weather tiles)', async () => {
      const card = all(await look(d), 'resource-id="visit-card-"', { prefix: true }).find((n) => /^Open this visit: /.test(n.desc));
      tap(d, card);
      await ctx.until(() => ctx.hasId('visit-summary'), { ms: 10_000, what: 'the visit\'s page (visit-summary)' });
      visitOpen = true;
      await scrollTo(d, 'resource-id="visit-tiles"', SPOT_BAND);
      const ns = await look(d);
      const none = find(ns, 'resource-id="visit-flow-none"');
      if (none) throw new Error(`no flow on the visit: "${none.text}"`);
      const flow = find(ns, 'resource-id="visit-flow"');
      const trend = find(ns, 'resource-id="visit-flow-trend"');
      const tiles = all(ns, 'resource-id="visit-tile-"', { prefix: true });
      fail([labelProblem(flow, { screenW: W, what: 'the flow' }),
            trend ? labelProblem(within(ns, trend).find((n) => n.text), { screenW: W, what: 'the flow\'s trend' }) : null,
            tiles.length === 4 ? null : `${tiles.length} weather tiles, not 4`,
            ...tiles.map((t) => (shown(t) && t.box.x0 >= 0 && t.box.x1 <= W ? null : `${t.id} runs off the screen`))]);
      if (!/^Flow [\d.,]+ m³\/s$/.test(flow.text)) throw new Error(`the flow reads "${flow.text}"`);
      noPercentile([flow.text, ...tiles.map((t) => t.desc)], 'the summary card');
      return `${flow.text}${trend ? ` · ${within(ns, trend).find((n) => n.text)?.text}` : ''} · ${tiles.map((t) => t.desc).join(' / ')}`;
    });

    await ctx.step('the visit\'s one table: the week\'s days with weather and flow, opened on the hours', async () => {
      if (!visitOpen) ctx.skip('the visit\'s page was not opened');
      await scrollTo(d, 'resource-id="visit-table"', SPOT_BAND);
      const ns = await look(d);
      const table = find(ns, 'resource-id="visit-table"');
      const cells = all(ns, 'resource-id="visit-cell-"', { prefix: true });
      const recorded = (row) => cells.filter((c) => c.id.startsWith(`visit-cell-${row}-`) && DAY_CELL.test(c.id) && !/not recorded$/.test(c.desc));
      const air = recorded('air'), flowDays = recorded('flow');
      // the table opens scrolled to its far right: the visit's own hour on screen, inside the table
      const at = find(ns, 'resource-id="visit-cell-"', { ends: '-at' });
      fail([air.length >= 3 ? null : `${air.length} day(s) of air temperature in the table (want the week's)`,
            flowDays.length >= 3 ? null : `${flowDays.length} day(s) of flow in the table (want the week's daily means)`,
            at && shown(at) && at.box.x1 <= table.box.x1 + 1 ? null : 'the visit\'s hour is not on screen: the table did not open on the hours']);
      noPercentile(cells.map((c) => c.desc), 'the visit\'s table');
      return `${air.length} air days · ${flowDays.length} flow days · at the visit: ${at.desc}`;
    });

    await ctx.step('the week before ("Source and notes", opened): a weather column a day', async () => {
      if (!visitOpen) ctx.skip('the visit\'s page was not opened');
      ctx.flow('scroll-to', { TEXT: 'Source and notes' });
      ctx.flow('tap-text', { TEXT: 'Source and notes' });
      await scrollTo(d, 'resource-id="leadup-rows"', { ...SPOT_BAND, bottom: 1900 });
      const ns = await look(d);
      const note = find(ns, 'resource-id="leadup-weather-note"');
      if (note) throw new Error(`no week-before weather: "${note.text}"`);
      const days = ns.filter((n) => shown(n) && /^\w{3} \d+ \w{3}: .*(high|rain|wind)/.test(n.desc));
      if (days.length < 3) throw new Error(`${days.length} weather day column(s) on screen under THE WEEK BEFORE (want the week's)`);
      fail(days.map((c) => (c.box.x1 > W ? `the ${c.desc.slice(0, 10)} column runs off the screen` : null)));
      const src = find(ns, 'resource-id="leadup-weather-source"');
      return `${days.length} day columns on screen · ${days.at(-1).desc}${src ? ` · ${src.text}` : ''}`;
    });

    await ctx.step('the week before: the gauge\'s daily means, each with its place in short words, and the trend', async () => {
      if (!visitOpen) ctx.skip('the visit\'s page was not opened');
      const meta = await scrollTo(d, 'resource-id="leadup-gauge-meta"', SPOT_BAND).catch(() => null);
      const ns = await look(d);
      const note = find(ns, 'resource-id="leadup-gauge-note"') ?? find(ns, 'resource-id="leadup-gauge-pending"');
      if (!meta) throw new Error(`no gauge rows under THE WEEK BEFORE${note ? `: "${note.text}"` : ''}`);
      const rows = ns.filter((n) => shown(n) && /^\w{3} \d+ \w{3}: [\d.,]+ (m³\/s|m)\b/.test(n.desc));
      if (rows.length < 3) throw new Error(`${rows.length} gauge day row(s) on screen (want the week's)`);
      const problems = [];
      const places = [];
      for (const r of rows) {
        const cells = within(ns, r).filter((n) => n.text);
        if (cells.length < 3) { problems.push(`${r.desc.slice(0, 10)}: ${cells.length} of day / value / place drawn`); continue; }
        problems.push(...cells.map((c) => labelProblem(c, { screenW: W, what: `${r.desc.slice(0, 10)} "${c.text}"` })));
        places.push(cells.at(-1).text);
      }
      const trend = find(ns, 'resource-id="leadup-trend"');
      problems.push(labelProblem(trend, { screenW: W }), labelProblem(meta, { screenW: W }));
      fail(problems);
      noPercentile([...places, ...rows.map((r) => r.desc), trend.text], 'the week-before strip');
      const odd = places.find((p) => !/(less|more) than (\d\+? of 10|almost all) days|middle level|highest|lowest|every day/i.test(p));
      if (odd) throw new Error(`a day's place is not the short days-in-10 form: "${odd}"`);
      return `${rows.length} rows · ${places.at(-1)} · ${trend.text} · ${meta.text}`;
    });

    await ctx.step('the Spots list: the row, its lines and Show', async () => {
      // (T1370) back from wherever the last step left us to the list: the visit's page scrolled (its title is off screen,
      // so not in the dump) or the spot's page. One back per page, each waited for, never more than the two pages.
      for (let n = 0; n < 2 && !ctx.hasId('spots-screen'); n++) {
        d.sh('input keyevent 4');
        await ctx.until(() => ctx.hasId('spots-screen') || (onSpotPage(ctx) && !ctx.hasId('visit-title')),
          { ms: 10_000, what: 'the next page after back (the spot\'s page or the Spots list)' });
      }
      await ctx.until(() => ctx.hasId('spots-screen'), { ms: 10_000, what: 'the Spots list (spots-screen)' });
      const ns = await look(d);
      const title = ns.find((n) => n.text === spot.title);
      if (!title) throw new Error(`"${spot.title}" is not in the Spots list`);
      const lines = all(ns, 'resource-id="spot-row-"', { prefix: true }).find((n) => Math.abs(n.box.x0 - title.box.x0) < 4 && n.box.y0 >= title.box.y1 - 4 && n.box.y0 < title.box.y1 + 40);
      const show = ns.find((n) => n.desc === `Show ${spot.title} on the map`);
      fail([labelProblem(title, { screenW: W, what: 'the row\'s title' }), labelProblem(lines, { screenW: W, what: 'the row\'s lines' }),
            show && shown(show) ? null : 'no "Show" button on the row']);
      // (T819 item 11) the row is the water and the day, then ONE condition word for the day's flow
      if (!/normal|m³\/s/i.test(lines.text)) throw new Error(`the row does not carry the day's flow: "${lines.text}"`);
      noPercentile([lines.text], 'the Spots row');
      return lines.text.replace(/\n/g, ' / ');
    });

    // ---- the alert editor, on a gauge's card ----
    let editor = false;
    await ctx.step(`${ALERT_Q} → Conditions → the gauge card's "Alert me" → the editor`, async () => {
      await openWater(ctx, { q: ALERT_Q, row: ALERT_ROW, view: 'conditions' });
      await ctx.until(() => ctx.hasId('river-page'), { ms: 30_000, what: 'the Conditions view (river-page)' });
      const open = await scrollTo(d, 'resource-id="alert-me-open"', { ...PANE_BAND, bottom: 1500 });
      tap(d, open);
      await ctx.until(() => ctx.hasId('alert-form'), { ms: 8000, what: 'the alert editor (alert-form)' });
      await scrollTo(d, 'resource-id="alert-form-line"', PANE_BAND);
      const ns = await look(d);
      const form = find(ns, 'resource-id="alert-form"');
      const head = within(ns, form).find((n) => /^Alert on /.test(n.text));
      fail([labelProblem(head, { screenW: W, what: 'the editor\'s title' }),
            chipProblem(ns, find(ns, 'resource-id="alert-form-above"'), { screenW: W }),
            chipProblem(ns, find(ns, 'resource-id="alert-form-below"'), { screenW: W }),
            labelProblem(within(ns, find(ns, 'resource-id="alert-form-line-percentile"')).find((n) => n.text), { screenW: W }),
            labelProblem(find(ns, 'resource-id="alert-form-context"'), { screenW: W }),
            labelProblem(find(ns, 'resource-id="alert-form-line"'), { screenW: W })]);
      const line = find(ns, 'resource-id="alert-form-line"').text;
      if (!/^(You get a notification when it goes above\. If it goes above again in the next 12 hours, you get one only if the water rose a lot\.|The (flow|level) is already above this\. .*\.)$/.test(line)) throw new Error(`the value line reads: "${line}"`);
      editor = true;
      return `${head.text} · ${find(ns, 'resource-id="alert-form-context"').text} · ${line}`;
    });

    await ctx.step('the level-for-the-day presets (five) and the line they make', async () => {
      if (!editor) ctx.skip('the editor was not reached');
      const pick = find(await look(d), 'resource-id="alert-form-line-percentile"');
      tap(d, pick);
      await ctx.until(() => ctx.hasId('alert-form-p90'), { ms: 8000, what: 'the presets (alert-form-p90)', soft: true });
      let ns = await look(d);
      const why = find(ns, 'resource-id="alert-form-no-percentile"');
      if (!find(ns, 'resource-id="alert-form-p90"')) throw new Error(`no presets${why ? `: "${why.text}"` : ''}`);
      await scrollTo(d, 'resource-id="alert-form-line"', PANE_BAND);
      ns = await look(d);
      // core PERCENTILE_PRESETS (the id is built from the number: the fixed part is the selector)
      const chips = ['p10', 'p25', 'p50', 'p75', 'p90'].map((tail) => find(ns, 'resource-id="alert-form-"', { ends: tail }));
      fail(chips.map((c, i) => chipProblem(ns, c, { screenW: W, what: `preset ${i + 1}` })));
      const labels = chips.map((c) => c.desc);
      noPercentile(labels, 'a preset');
      const odd = labels.find((l) => !/^(Very low|Low|Middle|High|Very high), [\d.,]+ (m³\/s|m)$/.test(l));
      if (odd) throw new Error(`a preset is not a plain name with today's number: "${odd}" (all: ${labels.join(' | ')})`);
      const line = find(ns, 'resource-id="alert-form-line"');
      fail([labelProblem(line, { screenW: W })]);
      noPercentile([line.text], 'the alert line');
      if (!/^The number changes with the date\. For \w+ \d+ it is [\d.,]+ .*\.$/.test(line.text))
        throw new Error(`the level line reads: "${line.text}"`);
      return `${labels.join(' | ')} · ${line.text}`;
    });

    let alertSaved = false;
    await ctx.step('Save alert: the card counts it and says where to manage it', async () => {
      if (!editor) ctx.skip('the editor was not reached');
      const save = await scrollTo(d, 'resource-id="alert-form-save"', PANE_BAND);
      tap(d, save);
      // (Android 13+) the first alert asks for the notification permission: allowed, as a reader would
      await ctx.until(async () => {
        if (d.screenText().some((x) => /send you notifications/i.test(x))) ctx.flow('tap-text', { TEXT: 'Allow' });
        return !ctx.hasId('alert-form');
      }, { ms: 15_000, what: 'the editor closing after Save' });
      alertSaved = true;
      let ns = await look(d);
      const denied = find(ns, 'resource-id="alert-me-denied"') ?? find(ns, 'resource-id="alert-me-error"');
      if (denied) throw new Error(`the save said: "${denied.text}"`);
      const said = find(ns, 'resource-id="alert-me-saved"');
      if (!said) throw new Error('no "Saved. Manage alerts in More → Notifications." after Save');
      // (T674 a) where the reader is left: the confirmation AND the count whole on the screen, without a scroll. On the screen = inside
      // the page's own scroll view, which ends at the water's header and at the screen's foot: read from the screen, not a fixed
      // band (its 680 px failed a count standing whole at 668, 160 px clear of the header, 2026-12-29)
      const cnt0 = find(ns, 'resource-id="alert-me-count"');
      const pane = ns.filter((n) => n.cls === 'ScrollView' && inside(said, n)).at(-1);
      const at = (n) => (n ? `${n.box.y0}-${n.box.y1}` : 'not drawn');
      // the phone clips a box to its scroll view: a text cut by an edge ends ON that edge, so whole = clear of both
      const whole = (n) => shown(n) && !!pane && inside(n, pane) && n.box.y0 > pane.box.y0 && n.box.y1 < pane.box.y1;
      if (!whole(said) || !whole(cnt0))
        throw new Error(`T674 a: after Save the confirmation (y ${at(said)}) and the count (y ${at(cnt0)}) are not both whole in the page's scroll view (y ${at(pane)})`);
      console.log(`  T674 a: the page's scroll view y ${at(pane)}, count ${at(cnt0)}, confirmation ${at(said)}`);
      const count = await scrollTo(d, 'resource-id="alert-me-count"', PANE_BAND);
      ns = await look(d);
      fail([labelProblem(count, { screenW: W }), labelProblem(find(ns, 'resource-id="alert-me-saved"'), { screenW: W })]);
      if (!/^\d+ alerts? on this gauge$/.test(count.text)) throw new Error(`the count reads "${count.text}"`);
      return `${count.text} · ${find(ns, 'resource-id="alert-me-saved"').text}`;
    });

    // (T674 b) the spot is at Hope and the map is on Coquitlam: no spot-mark node (a 3 px button at the map's corner was
    // there before the fix); the spot page's Map ("Show on map") takes the map to Hope and the node is there
    await ctx.step('T674 b: the map away from the spot holds no spot-mark node; Show on map brings it', async () => {
      if (!saved) ctx.skip('no spot was saved');
      await closeWaters(ctx);
      await toMap(ctx);
      await d.sleep(2500);
      const away = all(await look(d), 'resource-id="spot-mark:"', { prefix: true });
      d.screenshot(path.join(ctx.dir, 'T674-map-away.png'));
      if (away.length) throw new Error(`T674 b: ${away.length} spot-mark node(s) with the map away from the spot: ${away.map((n) => `${n.id} ${JSON.stringify(n.box)}`).join('; ')}`);
      await openSpot(ctx, spot.title);
      ctx.flow('tap-id', { ID: 'spot-map' });          // the page's Map button, said "Show on map"
      await ctx.until(async () => all(await look(d), 'resource-id="spot-mark:"', { prefix: true }).length > 0, { ms: 20_000, what: 'the spot-mark node on the map at the spot' });
      d.screenshot(path.join(ctx.dir, 'T674-map-at-spot.png'));
      return 'none while away; present at the spot';
    });

    await ctx.step('More → Notifications: the alert\'s line, whole; then removed', async () => {
      if (!alertSaved) ctx.skip('no alert was saved');
      await closeWaters(ctx);
      await toMap(ctx);
      ctx.flow('tab', { TAB: 'More' });
      ctx.flow('scroll-to', { TEXT: 'Notifications' });
      ctx.flow('tap-text', { TEXT: 'Notifications' });
      await ctx.until(() => ctx.hasId('notifications-page'), { ms: 10_000, what: 'the Notifications page' });
      let ns = await look(d);
      const rows = all(ns, 'resource-id="notify-alert-on-"', { prefix: true });
      if (!rows.length) throw new Error('no alert listed under GAUGE ALERTS');
      const lines = rows.map((r) => within(ns, r).find((n) => n.text && n.text.length > 8));
      fail(lines.map((l) => labelProblem(l, { screenW: W, what: 'the alert\'s line' })));
      noPercentile(lines.map((l) => l.text), 'the alert\'s line');
      const mine = lines.find((l) => / goes above “(Very low|Low|Middle|High|Very high)” for the day$/.test(l.text));
      if (!mine) throw new Error(`no alert line with a level for the day (saw: ${lines.map((l) => l.text).join(' / ')})`);
      const said = mine.text;
      // remove every alert this scenario (or a run cut short) left: the list ends empty
      for (let i = 0; i < 6; i++) {
        const rm = find(await look(d), 'resource-id="notify-remove-"', { prefix: true });
        if (!rm) break;
        tap(d, rm);
        await ctx.settle({ ms: 2500 });
      }
      ns = await look(d);
      const left = all(ns, 'resource-id="notify-alert-on-"', { prefix: true }).length;
      if (left) throw new Error(`${left} alert(s) still listed after Delete`);
      d.sh('input keyevent 4');
      return said;
    });

    await ctx.step('clean up: the spot deleted', async () => {
      if (!saved) ctx.skip('no spot was saved');
      await closeWaters(ctx);
      await toMap(ctx);
      await openSpot(ctx, spot.title);
      ctx.flow('spot-delete');                         // ⋯ → Delete spot → Delete
      await ctx.until(() => ctx.hasId('spots-screen') && !d.screenText().includes(spot.title), { ms: 10_000, what: 'the spot gone from the list' });
      await toMap(ctx);
    });
  },
};
