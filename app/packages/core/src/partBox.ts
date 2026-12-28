/**
 * (T2009) THE BOX THE RELEASE GIVES A PART OF A WATER, FROM ITS LINES. The builder (pipeline `topology.py` `box`) takes the part's box on the flat
 * BC Albers map (EPSG:3005) and turns that box into degrees. The Albers map stands turned against north away from 126° W, so for a long narrow part
 * the box in degrees is kilometres wider than the part is: a part's own west and east are not its box's. Made here the same way, so that an
 * outline can be asked whose box it fills (`corridorIsHere`).
 *
 * On the ball, not the ellipsoid: the same ball there and back, so what is lost is metres (`partBox.test.ts`).
 */
import type { Bbox } from "./searchGeometry";

const RAD = Math.PI / 180, R = 6_371_000;
/** EPSG:3005: standard parallels 50° and 58.5° N, middle 126° W */
const S1 = Math.sin(50 * RAD), S2 = Math.sin(58.5 * RAD), LON0 = -126;
const N = (S1 + S2) / 2, C = Math.cos(50 * RAD) ** 2 + 2 * N * S1;

const toFlat = (lon: number, lat: number): [number, number] => {
  const rho = (R / N) * Math.sqrt(C - 2 * N * Math.sin(lat * RAD)), th = N * (lon - LON0) * RAD;
  return [rho * Math.sin(th), -rho * Math.cos(th)];
};
const toDegrees = (x: number, y: number): [number, number] => {
  const rho = (Math.hypot(x, y) * N) / R;
  return [LON0 + Math.atan2(x, -y) / N / RAD, Math.asin((C - rho * rho) / (2 * N)) / RAD];
};

const around = (points: Iterable<readonly [number, number]>): [number, number, number, number] => {
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
  for (const [x, y] of points) { w = Math.min(w, x); s = Math.min(s, y); e = Math.max(e, x); n = Math.max(n, y); }
  return [w, s, e, n];
};

/** how many pieces each side of the flat box is cut in, to find its furthest points in degrees (pyproj's `transform_bounds`) */
const STEPS = 22;

/** The release's box of what these points go round. `rim`: metres the points stand outside it on every side (an outline's band). */
export function releaseBox(points: Iterable<readonly [number, number]>, rim = 0): Bbox {
  const flat: [number, number][] = [];
  for (const [lon, lat] of points) flat.push(toFlat(lon, lat));
  const b = around(flat), w = b[0] + rim, s = b[1] + rim, e = b[2] - rim, n = b[3] - rim;
  const edge: [number, number][] = [];
  for (let i = 0; i <= STEPS; i++) {
    const x = w + ((e - w) * i) / STEPS, y = s + ((n - s) * i) / STEPS;
    edge.push(toDegrees(x, s), toDegrees(x, n), toDegrees(w, y), toDegrees(e, y));
  }
  return around(edge);
}
