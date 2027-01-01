// (T200) The one file the app asks for that may not be there yet: the feeds worker's stocking list. Its read is switched off until the
// owner turns it on, and the app takes a 404 as "no file yet" (packages/data/src/feed/stocking.ts). Any other answer, and any
// other file, is a failed request.
export const MAY_BE_MISSING = /^https:\/\/[^/?#]+\/feeds\/stocking\/index\.json(?:\?[^#]*)?$/;

export const notThereYet = (r) => r.status === 404 && !r.failed && MAY_BE_MISSING.test(r.url);
// (T1493) A release file the app fetches ahead of need is CANCELLED when a reader's download needs the line, and fetched again
// after (packages/data/src/release/lane.ts). The browser then reports the first download as failed. It is no failure only when the
// browser says the page cancelled it AND a later request for the same file came in whole (owner 2027-01-01: "Yes with second
// review"). One with no whole file after it, and every other failed request, stays a failure.
const RELEASE_FILE = /^https?:\/\/[^/?#]+\/release\/r-[0-9a-f]+\/[^/?#]+\.gz$/;
// The app also stops a download that stalls for 20 s (packages/data/src/net/policy.ts `FIRST_BYTE_MS`, `STALL_MS`), and the browser
// reports that one alike: a download as old as that is a stalled one, so a failure. 1 s less, for the two clocks.
const STALLED_MS = 19000;
const cancelled = (r) => r.canceled === true && r.failed === 'net::ERR_ABORTED' && (r.status === null || r.status === 200)
  && r.doneAt - r.at < STALLED_MS && r.method === 'GET' && r.range === null && RELEASE_FILE.test(r.url);
const whole = (r) => r.method === 'GET' && r.range === null && r.status === 200 && !r.failed && r.bytes !== null;
/** `requests` is in the order they were sent: only a request sent after the cancelled one counts */
const cameAfter = (r, requests) => requests.slice(requests.indexOf(r) + 1).some((o) => o.url === r.url && whole(o));

/** the requests that failed */
export const failedOf = (requests) => requests.filter((r) => (r.status >= 400 || r.failed) && !notThereYet(r)
  && !(cancelled(r) && cameAfter(r, requests)));

/** `failedOf` the requests `read()` gives, once every cancelled release file has come in whole or `ms` has passed: the app fetches
 *  it again only when the reader's downloads are over. Nothing cancelled: answers at once. */
export async function failedAfterRefetch(read, { ms = 60000, every = 250 } = {}) {
  const end = Date.now() + ms;
  for (;;) {
    const bad = failedOf(read());
    if (!bad.some(cancelled) || Date.now() >= end) return bad;
    await new Promise((r) => setTimeout(r, every));
  }
}
