// (T603) node --test app/tools/testbed/lib/screen.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { all, barTab, bcDay, blankShare, BLANK_AT, chipProblem, find, idOf, inside, labelProblem, pageShift, parse, shown, squeezed, cutShort, wayTo, within } from './screen.mjs';

const node = (id, cls, text, desc, b) => `<node index="0" text="${text}" resource-id="${id}" class="android.widget.${cls}" content-desc="${desc}" bounds="[${b[0]},${b[1]}][${b[2]},${b[3]}]" />`;
const XML = `<hierarchy>${[
  node('alert-form-p10', 'RadioButton', '', 'less than 9 of 10 days', [110, 1579, 479, 1669]),
  node('', 'TextView', 'less than 9 of 10 days', '', [149, 1605, 439, 1642]),
  node('alert-form-p25', 'RadioButton', '', 'less than 8 of 10 days', [500, 1579, 869, 1669]),
  node('', 'TextView', 'less than 8 of 10 days', '', [539, 1605, 900, 1642]),               // runs past its chip
  node('alert-me-open', 'Button', '', 'Alert me', [76, 699, 343, 294]),                 // scrolled under the header
  node('visit-card-spot_1', 'Button', '', 'Open this visit: Mon 10 Nov, day not rated, clarity not said.', [47, 825, 406, 914]),
  node('', 'TextView', 'Mon 10 Nov', '', [86, 851, 366, 888]),
  node('visit-add', 'Button', '', 'Add a visit to this spot', [47, 936, 350, 1073]),
  node('spot-subtitle', 'TextView', 'A &amp; B &quot;c&quot;', '', [47, 420, 1033, 468]),
].join('')}</hierarchy>`;

test('parse: ids, class tail, words unescaped, boxes', () => {
  const ns = parse(XML);
  assert.equal(ns.length, 9);
  assert.deepEqual(ns[0], { id: 'alert-form-p10', cls: 'RadioButton', text: '', desc: 'less than 9 of 10 days', checked: false, box: { x0: 110, y0: 1579, x1: 479, y1: 1669 } });
  // (T1211) a radio's state is read: uiautomator's `checked`
  assert.equal(parse('<hierarchy><node resource-id="regs-paint-salmon" class="a.RadioButton" checked="true" bounds="[0,0][1,1]"/></hierarchy>')[0].checked, true);
  assert.equal(find(ns, 'resource-id="spot-subtitle"').text, 'A & B "c"');
});

test('a selector is uiautomator\'s own attribute, whole; anything else is refused', () => {
  assert.equal(idOf('resource-id="alert-form-line"'), 'alert-form-line');
  assert.throws(() => idOf('alert-form-line'), /resource-id="<testID>"/);
  const ns = parse(XML);
  assert.equal(all(ns, 'resource-id="visit-"', { prefix: true }).length, 2);
  assert.equal(all(ns, 'resource-id="visit-"').length, 0);
});

test('shown: a node scrolled under the header (bottom above top) is not on screen', () => {
  const ns = parse(XML);
  assert.equal(shown(find(ns, 'resource-id="alert-me-open"')), false);
  assert.equal(shown(find(ns, 'resource-id="visit-add"')), true);
  assert.equal(shown(null), false);
});

test('within / inside: a chip\'s label', () => {
  const ns = parse(XML);
  const chip = find(ns, 'resource-id="visit-card-spot_1"');
  assert.deepEqual(within(ns, chip).map((n) => n.text), ['Mon 10 Nov']);
  assert.equal(inside(ns[1], ns[0]), true);
  assert.equal(inside(ns[3], ns[2]), false);
});

test('chipProblem: whole chip passes; a label past the chip, a missing chip and one off the screen are named', () => {
  const ns = parse(XML);
  assert.equal(chipProblem(ns, find(ns, 'resource-id="alert-form-p10"'), { screenW: 1080 }), null);
  assert.match(chipProblem(ns, find(ns, 'resource-id="alert-form-p25"'), { screenW: 1080 }), /runs past the chip/);
  assert.match(chipProblem(ns, find(ns, 'resource-id="alert-me-open"'), { screenW: 1080 }), /not on screen/);
  assert.match(chipProblem(ns, null, { what: 'preset 3' }), /^preset 3: not on screen/);
  assert.match(chipProblem(ns, find(ns, 'resource-id="alert-form-p10"'), { screenW: 400 }), /off the screen's side/);
  // a chip with no words in it
  const bare = parse(`<hierarchy>${node('visit-add', 'Button', '', '', [47, 936, 350, 1073])}</hierarchy>`);
  assert.match(chipProblem(bare, bare[0], {}), /no label inside it/);
});

test('labelProblem / squeezed: empty, off-screen and squeezed one-line labels are cut off; a wrapped paragraph is not', () => {
  const t = (text, b) => parse(`<hierarchy>${node('x', 'TextView', text, '', b)}</hierarchy>`)[0];
  assert.equal(labelProblem(t('Regulations day: Thu 12 Nov, marked on the chart.', [42, 784, 1038, 831]), { screenW: 1080 }), null);
  assert.match(labelProblem(t('', [42, 784, 1038, 831]), {}), /no words/);
  assert.match(labelProblem(t('Less water than on 8 of 10 days', [1000, 784, 1200, 831]), { screenW: 1080 }), /off the screen's side/);
  assert.match(labelProblem(t('Less water than on 8 of 10 days at this time of year', [42, 784, 242, 831]), { screenW: 1080 }), /cut off/);
  assert.equal(squeezed(t('Less water than on 8 of 10 days at this time of year', [42, 784, 242, 831])), true);
  // the same words wrapped over several lines in a narrow column are whole
  assert.equal(squeezed(t('Less water than on 8 of 10 days at this time of year', [42, 784, 242, 960])), false);
  assert.match(labelProblem(null, { what: 'the trend line' }), /^the trend line: not on screen/);
});

test('blankShare: a flat box is blank, a drawn one is not (mutation: the threshold bites both ways)', () => {
  const img = (fn) => { const w = 80, h = 80, ch = 4, px = Buffer.alloc(w * h * ch); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const [r, g, b] = fn(x, y); px.set([r, g, b, 255], (y * w + x) * ch); } return { w, h, ch, px }; };
  const box = { x0: 0, y0: 0, x1: 80, y1: 80 };
  const flat = blankShare(img(() => [20, 60, 40]), box);
  assert.ok(flat.share >= BLANK_AT, `flat ${flat.share}`);
  // a flat fill with a little sensor noise is still blank
  assert.ok(blankShare(img((x, y) => [20 + ((x + y) % 3), 60, 40]), box).share >= BLANK_AT);
  // water, land and a line: not blank
  const drawn = blankShare(img((x, y) => (x < 30 ? [128, 216, 228] : y % 16 < 2 ? [255, 255, 255] : [222, 220, 215])), box);
  assert.ok(drawn.share < 0.8, `drawn ${drawn.share}`);
  // 3 % of other pixels (a label on a flat map) is not "drawn" by much, but it is under the line: the line is 98.5 %
  assert.ok(blankShare(img((x, y) => (x < 4 && y < 48 ? [255, 255, 255] : [20, 60, 40])), box).share < BLANK_AT);
});

test('bcDay: B.C.\'s day at UTC−7 all year, named as the app names it', () => {
  // 2026-11-12 05:30 UTC is still Wed 11 Nov in B.C. (22:30)
  const now = Date.UTC(2026, 10, 12, 5, 30);
  assert.equal(bcDay(0, now), 'Wed 11 Nov');
  assert.equal(bcDay(1, now), 'Thu 12 Nov');
  assert.equal(bcDay(11, now), 'Sun 22 Nov');
  // 07:00 UTC is midnight: the day turns
  assert.equal(bcDay(0, Date.UTC(2026, 10, 12, 7, 0)), 'Thu 12 Nov');
  assert.equal(bcDay(0, Date.UTC(2026, 11, 31, 23, 0)), 'Thu 31 Dec');
});

test('ends: an id the app builds from a variable is named by its fixed part and its tail', () => {
  const ns = parse(XML);
  assert.equal(find(ns, 'resource-id="alert-form-"', { ends: 'p25' }).desc, 'less than 8 of 10 days');
  assert.equal(find(ns, 'resource-id="alert-form-"', { ends: 'p99' }), null);
  assert.equal(all(ns, 'resource-id="visit"', { ends: '-add' }).length, 1);
});

test('wayTo: a node outside its scroll view comes back inside out; below it is down the page, above it is up (T819)', () => {
  const band = { top: 300, bottom: 2170 };
  const at = (y0, y1) => ({ box: { x0: 47, y0, x1: 1033, y1 } });
  // seen on the emulator: the spot page's scroll view is y 304–2193, the tab bar under it
  assert.equal(wayTo(at(2285, 2193), band), 1, 'under the view: its own top, the view\'s bottom');
  assert.equal(wayTo(at(304, 250), band), -1, 'over the view: the view\'s top, its own bottom');
  assert.equal(wayTo(at(699, 294), { top: 720, bottom: 2150 }), -1, 'scrolled under a pane\'s header');
  assert.equal(wayTo(at(2100, 2190), band), 1, 'cut by the foot');
  assert.equal(wayTo(at(250, 320), band), -1, 'cut by the head');
  assert.equal(wayTo(null, band), null, 'not in the tree: the caller keeps its way');
});

test('(T1418) cutShort: a text narrower than its characters need at its known size FAILS; a whole one does not', () => {
  // the scale bar's label: 12 sp at font scale 2.0 and density 3.025 is a 73 px font
  const fontPx = 12 * 2 * 3.025;
  const ns = parse(`<hierarchy>${[
    node('', 'TextView', '5 km', '', [48, 2150, 128, 2241]),            // the pre-fix scale bar: 80 px for 4 characters (20 px each: squeezed's 8 passes it)
    node('', 'TextView', '5 km', '', [48, 2150, 190, 2241]),            // whole: the box grown to its label
    node('', 'TextView', '200 m', '', [48, 2150, 215, 2241]),
  ].join('')}</hierarchy>`);
  const bad = ns.filter((x) => cutShort(x, { fontPx })).map((x) => `${x.text}@${x.box.x1 - x.box.x0}`);
  assert.deepEqual(bad, ['5 km@80']);
  assert.equal(squeezed(ns[0]), false, 'the old 8 px a character check passes the very box this one fails');
});

test('(T1637) pageShift: the page under a pinned map, from its own texts', () => {
  const at = (rows) => rows.map(([text, y]) => ({ id: '', text, desc: '', box: { x0: 40, y0: y, x1: 900, y1: y + 40 } }));
  const page = [['Coquitlam River', 430], ['Pink salmon', 1300], ['Chum salmon', 1500], ['winter', 1700], ['winter', 1760]];
  assert.equal(pageShift(at(page), at(page), 1225), 0);
  // the page scrolled up 300: the name on the pinned map stays, and is not counted (it lies above `below`)
  const up = [['Coquitlam River', 430], ['Chum salmon', 1200 + 30], ['More about this river', 1900]];
  assert.equal(pageShift(at(page), at(up), 1225), 270);
  // a text seen twice says nothing; no text in common: null, never 0
  assert.equal(pageShift(at([['winter', 1700], ['winter', 1760]]), at([['winter', 1700]]), 1225), null);
  assert.equal(pageShift(at(page), at([['Report a problem with this water', 2100]]), 1225), null);
});

test('(T1367) barTab: the bottom bar\'s tab, not the button of the same word on a saved spot\'s page', () => {
  // the spot page of 2026-12-29: its "Rules" button comes first, the bar's "RULES" stands under it
  const ns = parse(`<hierarchy>${[
    node('', 'TextView', 'Rules', '', [180, 650, 285, 696]),
    node('', 'TextView', 'RULES', '', [45, 2270, 153, 2304]),
    node('', 'TextView', 'MORE', '', [940, 2270, 1037, 2304]),
  ].join('')}</hierarchy>`);
  assert.equal(barTab(ns, 'Rules').box.y0, 2270);
  assert.equal(barTab(ns.slice(0, 1), 'Rules'), null, 'no bar on the screen: said, never the page\'s button');
});
