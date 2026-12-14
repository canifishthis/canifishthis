// (T1564, owner pick D 2026-12-14) THE DOWNLOAD BUTTON STANDS UNDER LAYERS, the credits "i" alone in the corner: the check one
// water page's Map tab goes through, on both phones. `d` is the device (nodes, hasId, sleep), `tap(id)` taps a testID.
//   - the rail is under the Layers card, right edges level, no more than a gap apart; it does not meet the "i" (box or press);
//   - a tap on the rail opens the save window (satellite-home) and Close puts it away;
//   - a tap on the "i" shows the credit words, and a tap on the words opens the credits card; Close puts it away.
const near = (a, b, tol) => Math.abs(a - b) <= tol;

export async function railUnderLayers(ctx, { nodes, tap, label }) {
  const d = ctx.device;
  const until = (f, what, ms = 30_000) => ctx.until(f, { ms, what });
  await until(() => ctx.hasId('satellite-home-rail'), 'the download button (satellite-home-rail)', 60_000);
  await until(() => ctx.hasId('map-credits-fold'), 'the folded "i" (map-credits-fold)', 40_000);
  await d.sleep(1500);
  const ns = await nodes();
  const byId = (id) => ns.find((n) => n.id === id);
  const layers = ns.find((n) => /^Choose layers/.test(n.desc || n.text));
  const rail = byId('satellite-home-rail'), fold = byId('map-credits-fold');
  if (!layers || !rail || !fold) throw new Error(`${label}: a box is missing (layers ${!!layers}, rail ${!!rail}, i ${!!fold})`);
  const W = Math.max(...ns.map((n) => n.box.x1)), H = Math.max(...ns.map((n) => n.box.y1));
  const L = layers.box, R = rail.box, F = fold.box;
  const gap = R.y0 - L.y1;
  const notes = [`layers ${JSON.stringify(L)}`, `rail ${JSON.stringify(R)}`, `i ${JSON.stringify(F)}`];
  if (gap < 0) throw new Error(`${label}: the download button is not under Layers (${notes.join('; ')})`);
  if (gap > 0.03 * H) throw new Error(`${label}: the download button is ${gap} from Layers, over a gap (${notes.join('; ')})`);
  if (!near(R.x1, L.x1, 0.02 * W)) throw new Error(`${label}: the right edges differ (${notes.join('; ')})`);
  if (R.y1 > F.y0) throw new Error(`${label}: the download button meets the "i" (${notes.join('; ')})`);
  // tap each, assert what opens
  tap('satellite-home-rail');
  await until(() => ctx.hasId('satellite-home'), 'the save window (satellite-home) after a tap on the button');
  tap('satellite-home-close');
  await until(() => !ctx.hasId('satellite-home'), 'the save window put away');
  await d.sleep(1500);
  if (!ctx.hasId('map-credits-fold')) await until(() => ctx.hasId('map-credits-fold'), 'the "i" again', 20_000);
  // the words fold back into the "i" after CREDITS_FOLD_MS (5 s, T1497), less than a flow plus a screen read takes: one
  // flow taps the "i" and then the words (it fails if they are not there), and the card opening proves both
  ctx.flow('tap-id-then', { ID: 'map-credits-fold', THEN: 'map-credits-line' });
  await until(() => ctx.hasId('map-credits-card'), 'the credits card after a tap on the words');
  tap('map-credits-close');
  await until(() => !ctx.hasId('map-credits-card'), 'the credits card put away');
  return `${label}: gap ${gap}; ${notes.join('; ')}; rail opens the window, "i" opens the words and the card`;
}
