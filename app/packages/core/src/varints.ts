/**
 * MANY VARINTS AT ONCE: `n` of them from byte `i` of `b` into `out`, and the index after the last (-1: the bytes end before
 * that). One loop over its own variables: the phone's engine pays for every variable a closure shares, so a decoder's
 * number-at-a-time reader costs it about three times as much on the salmon and method files (some 3 MB of varints).
 */
export function varints(b: Uint8Array, i: number, out: Float64Array, n: number): number {
  const end = b.length;
  let at = i;
  for (let k = 0; k < n; k++) {
    if (at >= end) return -1;
    let x = b[at++]!, v = x & 0x7f;
    for (let mul = 128; x & 0x80; mul *= 128) {
      if (at >= end) return -1;
      x = b[at++]!;
      v += (x & 0x7f) * mul;
    }
    out[k] = v;
  }
  return at;
}
