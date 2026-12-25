// (T200) The one file the app asks for that may not be there yet: the feeds worker's stocking list. Its read is switched off until the
// owner turns it on, and the app takes a 404 as "no file yet" (packages/data/src/feed/stocking.ts). Any other answer, and any
// other file, is a failed request.
export const MAY_BE_MISSING = /^https:\/\/[^/?#]+\/feeds\/stocking\/index\.json(?:\?[^#]*)?$/;

export const notThereYet = (r) => r.status === 404 && !r.failed && MAY_BE_MISSING.test(r.url);
/** the requests that failed */
export const failedOf = (requests) => requests.filter((r) => (r.status >= 400 || r.failed) && !notThereYet(r));
