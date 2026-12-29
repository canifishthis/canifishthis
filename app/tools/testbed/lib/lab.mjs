// (T420) THE MAP LAB from the host: open the card (T1434: More → About → a long press on the version row, `about-developer-way`; the © chip
// it hung on is gone on a Mapbox map), set its switches by
// testID (`map-lab-<key>`, read off a uiautomator dump: RN's testID is the view's resource-id), read the foot
// (`map-lab-state`), close it (`developer-close`; `map-lab-close` before T476). Any non-production build (T476). The
// switches are session-only: a cold start is today's map again.
//
//   PAN_LAB=stateGapMs=250,streamsOneBucket=true   (the `pan` scenario; parseLab below)
import * as device from './device.mjs';

/** The switch each key's value means ON (MapLab.tsx's ROWS). */
const ON = { pixelCap: true, prefetch: 2, stateGapMs: 250, streamsOneBucket: true, roads: true, landuse: true, labels: true, hideInvisible: true,
             // (T876) each kind of label, and the hold while zooming
             waterNames: true, placeNames: true, roadNames: true, areaNames: true, gaugePills: true, marks: true, holdLabels: true,
             // (T903) the label tests against the day's default, and hashed
             paintDefault: true, labelMatch: true,
             // (T2149) section labels wait for a written look, and the 0.3 s fade
             lookWait: true, paintFade: true };
export const LAB_KEYS = Object.keys(ON);

/** `k=v,k=v` → { k: v } (numbers and booleans read as such). */
export function parseLab(s) {
  const out = {};
  for (const part of (s ?? '').split(',').map((p) => p.trim()).filter(Boolean)) {
    const [k, v] = part.split('=');
    if (!(k in ON)) throw new Error(`lab: unknown switch ${k} (one of ${LAB_KEYS.join(', ')})`);
    out[k] = v === 'true' ? true : v === 'false' ? false : Number(v);
    if (out[k] !== ON[k] && !(typeof ON[k] === 'boolean' ? typeof out[k] === 'boolean' : [0, 4].includes(out[k])))
      throw new Error(`lab: ${k}=${v} is not a value its switch has`);
  }
  return out;
}

/** The screen's nodes: resource-id, checked, bounds centre, text. */
function nodes(d = device) {
  const r = d.sh('uiautomator dump /sdcard/tb-lab.xml 2>&1');
  if (!/dumped to/.test(r)) throw new Error(`lab: uiautomator dump failed: ${r.trim()}`);
  const x = d.sh('cat /sdcard/tb-lab.xml');
  return [...x.matchAll(/<node [^>]*>/g)].map(([n]) => {
    const a = (k) => new RegExp(` ${k}="([^"]*)"`).exec(n)?.[1] ?? '';
    const b = /\[(\d+),(\d+)\]\[(\d+),(\d+)\]/.exec(a('bounds'))?.slice(1).map(Number) ?? [0, 0, 0, 0];
    return { id: a('resource-id'), checked: a('checked') === 'true', text: a('text'), x: (b[0] + b[2]) >> 1, y: (b[1] + b[3]) >> 1 };
  });
}
const byId = (ns, id) => ns.find((n) => n.id === id || n.id.endsWith(`/${id}`));

const byText = (ns, re) => ns.find((n) => re.test(n.text));

/** The node `id` (a full uiautomator look each time), the screen swiped up between looks, at most six times; null when it never shows. */
async function scrollTo(id, d) {
  const [w, h] = (/(\d+)x(\d+)/.exec(d.sh('wm size')) ?? [0, 1080, 2400]).slice(1).map(Number);
  for (let i = 0; i < 6; i++) {
    const n = byId(nodes(d), id);
    if (n) return n;
    d.sh(`input swipe ${w >> 1} ${Math.round(h * 0.75)} ${w >> 1} ${Math.round(h * 0.35)} 400`);
    await d.sleep(600);
  }
  return byId(nodes(d), id) ?? null;
}

/** Open the card (no-op when it is up). Throws when the build has no way in (a production build: About's version row has no long press). */
export async function openLab(d = device) {
  let ns = nodes(d);
  if (byId(ns, 'map-lab')) return;
  const more = byText(ns, /^(MORE|More)$/);
  if (!more) throw new Error('lab: no More tab on screen (is the app up on a tab?)');
  d.sh(`input tap ${more.x} ${more.y}`);
  await d.sleep(1000);
  const item = await scrollTo('menu-item-about', d);
  if (!item) throw new Error('lab: no About row on the More tab');
  d.sh(`input tap ${item.x} ${item.y}`);
  await d.sleep(1200);
  const way = await scrollTo('about-developer-way', d);
  if (!way) throw new Error('lab: About\'s version row has no long press (a production build?)');
  d.sh(`input swipe ${way.x} ${way.y} ${way.x} ${way.y} 1200`);                // a long press
  await d.sleep(1200);
  ns = nodes(d);
  // (T476) the lab is a section of the Developer card: its Lab tab when another section is showing
  const tab = !byId(ns, 'map-lab') && byId(ns, 'developer-tab-lab');
  if (tab) { d.sh(`input tap ${tab.x} ${tab.y}`); await d.sleep(800); ns = nodes(d); }
  if (!byId(ns, 'map-lab')) throw new Error('lab: the card did not open (a production build, or one before the lab?)');
}

/** The foot line ("Today's map." or "Differs from today: …"). */
export function labState(d = device) {
  const ns = nodes(d), foot = byId(ns, 'map-lab-state');
  if (!foot) throw new Error('lab: card not open');
  return foot.text.replace(/&#39;/g, "'").replace(/&amp;/g, '&');
}

/** Set switches ({ key: value }), each checked after its tap. Leaves the card open. */
export async function setLab(change, d = device) {
  await openLab(d);
  for (const [k, v] of Object.entries(change)) {
    const want = v === ON[k];
    let sw = byId(nodes(d), `map-lab-${k}`);
    // (T876) a row below the card's fold: scroll the card up a little, at most three times
    for (let i = 0; !sw && i < 3; i++) {
      const foot = byId(nodes(d), 'map-lab-state') ?? byId(nodes(d), 'map-lab');
      if (!foot) break;
      d.sh(`input swipe ${foot.x} ${foot.y} ${foot.x} ${Math.max(0, foot.y - 600)} 400`);
      await d.sleep(700);
      sw = byId(nodes(d), `map-lab-${k}`);
    }
    if (!sw) throw new Error(`lab: no switch map-lab-${k}`);
    if (sw.checked !== want) {
      d.sh(`input tap ${sw.x} ${sw.y}`);
      await d.sleep(800);
      sw = byId(nodes(d), `map-lab-${k}`);
      if (sw.checked !== want) throw new Error(`lab: map-lab-${k} did not turn ${want ? 'on' : 'off'}`);
    }
  }
  return labState(d);
}

export async function closeLab(d = device) {
  // (T476) `developer-close` on the Developer card; `map-lab-close` on builds before it
  const ns = nodes(d), c = byId(ns, 'developer-close') ?? byId(ns, 'map-lab-close');
  if (!c) return;
  d.sh(`input tap ${c.x} ${c.y}`);
  await d.sleep(600);
  if (byId(nodes(d), 'map-lab')) throw new Error('lab: the card did not close');
  // (T1434) the card opened over About: back to the menu list, then the first tab (the map's: Rules), as the scenarios expect
  d.sh('input keyevent 4');
  await d.sleep(800);
  const rules = byText(nodes(d), /^(RULES|Rules)$/);
  if (!rules) throw new Error('lab: no Rules tab after closing the card');
  d.sh(`input tap ${rules.x} ${rules.y}`);
  await d.sleep(1000);
}

/** Open, set, read the foot, close: the one call a scenario makes. */
export async function applyLab(change, d = device) {
  const foot = await setLab(change, d);
  await closeLab(d);
  return foot;
}
