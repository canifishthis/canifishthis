/**
 * (T1527) `s` without its trailing slashes: a loop, where `s.replace(/\/+$/, "")` is the pattern CodeQL flags as polynomial
 * (`js/polynomial-redos`: a string of slashes then a non-slash is tried from every start). The same result, in one pass.
 */
export function trimTrailingSlashes(s: string): string {
  let end = s.length;
  while (end > 0 && s.charCodeAt(end - 1) === 47) end--;
  return end === s.length ? s : s.slice(0, end);
}
