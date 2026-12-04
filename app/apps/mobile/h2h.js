// (T1155 Work 3, exp/T1155-head-to-head ONLY, never merged) THE HEAD-TO-HEAD HARNESS: Mapbox offline tile packs driven
// from the host by a link, so a corridor's download can be timed and sized on the phone. Loaded by index.js only when the
// build sets EXPO_PUBLIC_H2H=1 (a Mapbox test-bed build: `TESTBED_APK_TAG=h2h`). One line per event to the JS log:
// `[h2h] {…}` (adb logcat -s ReactNativeJS).
//
//   canifishthis://testbed/h2h?cmd=pack&name=<n>&z0=<min>&z1=<max>&boxes=w,s,e,n;w,s,e,n…[&style=<styleURL>]
//        one pack per box, one after another; `[h2h] {"cmd":"pack","box":i,…}` as each completes, then a total
//   canifishthis://testbed/h2h?cmd=list     every pack and its status
//   canifishthis://testbed/h2h?cmd=del&name=<prefix>   delete every pack whose name starts with the prefix
import { Linking } from "react-native";
import Mapbox from "@rnmapbox/maps";

const log = (o) => console.log(`[h2h] ${JSON.stringify(o)}`);
const SAT = "mapbox://styles/mapbox/satellite-v9";
const om = Mapbox.offlineManager;

/** One pack, resolved when the SDK says it is complete (or rejected on its error). */
function onePack(name, style, bounds, z0, z1) {
  return new Promise((resolve, reject) => {
    const t0 = Date.now();
    let last = -1;
    om.createPack({ name, styleURL: style, bounds, minZoom: z0, maxZoom: z1 }, (_pack, s) => {
      const pct = Math.floor((s.percentage ?? 0) / 25);
      if (pct !== last && s.state !== "complete") { last = pct; log({ cmd: "progress", name, pct: s.percentage, n: s.completedResourceCount }); }
      if (s.state === "complete" || s.percentage === 100) {
        resolve({ name, ms: Date.now() - t0, bytes: s.completedResourceSize, n: s.completedResourceCount,
                  required: s.requiredResourceCount, errored: s.erroredResourceCount });
      }
    }, (_pack, e) => reject(new Error(`${name}: ${e?.message ?? JSON.stringify(e)}`))).catch(reject);
  });
}

async function run(q) {
  if (q.cmd === "pack") {
    const boxes = q.boxes.split(";").map((b) => b.split(",").map(Number));
    const style = q.style || SAT, z0 = Number(q.z0 ?? 0), z1 = Number(q.z1);
    const t0 = Date.now();
    let bytes = 0, n = 0;
    for (let i = 0; i < boxes.length; i++) {
      const [w, s, e, nn] = boxes[i];
      const r = await onePack(`${q.name}-${i}`, style, [[e, nn], [w, s]], z0, z1);
      bytes += r.bytes ?? 0; n += r.n ?? 0;
      log({ cmd: "pack", box: i, ...r });
    }
    log({ cmd: "pack-done", name: q.name, boxes: boxes.length, z0, z1, ms: Date.now() - t0, bytes, n });
  } else if (q.cmd === "list") {
    const packs = await om.getPacks();
    for (const p of packs) log({ cmd: "list", name: p.name, status: await p.status() });
    log({ cmd: "list-done", count: packs.length });
  } else if (q.cmd === "del") {
    const packs = (await om.getPacks()).filter((p) => p.name.startsWith(q.name));
    for (const p of packs) await om.deletePack(p.name);
    log({ cmd: "del-done", name: q.name, deleted: packs.length });
  } else log({ cmd: q.cmd, error: "unknown command" });
}

Linking.addEventListener("url", ({ url }) => {
  const m = /^canifishthis:\/\/testbed\/h2h\?(.*)$/.exec(url);
  if (!m) return;
  const q = Object.fromEntries(new URLSearchParams(m[1]));
  log({ cmd: "got", what: q.cmd });
  run(q).catch((e) => log({ cmd: q.cmd, error: String(e?.message ?? e) }));
});
log({ cmd: "ready" });
