// (T1582) THE OFFLINE MAPS PAGE'S TOTAL AND ITS LIST, read from the screen's words, and the check against the phone's own
// figure: the page's "Storage used" within 1 MB of what the test bed measures in the app's folders.

/** The page's total in MB, from the words on screen ("Storage used: 610.0 MB" or "Storage used" + "610.0 MB"). */
export function pageTotalMb(words) {
  const joined = words.find((w) => /^Storage used:?\s*\d/.test(w));
  const m = joined ? /([\d,]+(?:\.\d+)?) MB/.exec(joined) : null;
  if (m) return Number(m[1].replace(/,/g, ''));
  const at = words.indexOf('Storage used');
  const next = at >= 0 ? /^([\d,]+(?:\.\d+)?) MB$/.exec(words[at + 1] ?? '') : null;
  if (!next) throw new Error(`no "Storage used" total on screen: ${words.filter((w) => /MB|Storage/.test(w)).join(' | ')}`);
  return Number(next[1].replace(/,/g, ''));
}

/** The list's rows as "name: size" from their spoken words ("Map cache: 58.0 MB. Pictures of places you looked at."). */
export function pageRows(words) {
  return words.map((w) => /^(.+?): ([\d,]+(?:\.\d+)?) MB\. /.exec(w)).filter(Boolean).map((m) => ({ name: m[1], mb: Number(m[2].replace(/,/g, '')) }));
}

/** Within `limitMb` of the phone's figure, or an error that says both numbers (never a silent pass). */
export function within(pageMb, phoneMb, limitMb = 1) {
  const gap = Math.abs(pageMb - phoneMb);
  if (gap > limitMb) throw new Error(`the page says ${pageMb.toFixed(1)} MB, the phone's folders hold ${phoneMb.toFixed(1)} MB: ${gap.toFixed(1)} MB apart, over ${limitMb} MB`);
  return gap;
}
