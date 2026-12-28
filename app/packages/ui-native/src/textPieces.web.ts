/**
 * (T2034) A TEXT THE BROWSER MAY TRANSLATE. A browser's translator takes each text out of the page and puts its own in. Where
 * a text is the only thing in its element, React writes new words over whatever is there, so they show. Where an element
 * holds several pieces, React keeps hold of each: it then writes the new words into a piece that is no longer on the page (an
 * old price or an old gear rule stays), or fails when it takes the piece away.
 *
 * So no text ever has a neighbour in its element: words side by side are joined into one, and words beside something else get
 * an element of their own. Every ui-native `Text` goes through here (Text.tsx). A fragment is looked into; a component is
 * not, so one that returns loose words beside something else wraps them in `Text` itself (`tools/loose-text.test.ts`).
 *
 * (T2061) AN ANSWER THAT COMES LATE. The translator sends each new text away and puts the answer in the element it came from.
 * When the words have changed again by then, the old answer went over the right words and stayed. So on a translated page an
 * element belongs to its words: other words get another element, and the late answer lands in one that is gone. A page nobody
 * translates keeps the elements it had. A text drawn before the translation began gets a new element of its own too (`Text` is
 * keyed by `translated`), for the first answers can come late as well.
 */
import { Children, cloneElement, createElement, Fragment, isValidElement, type ReactNode } from "react";

const isWords = (c: ReactNode): c is string | number => typeof c === "string" || typeof c === "number";

/** The browser's translator has this page now: Google's, in Chrome and on a page, names it on `html`. */
export const translated = (): boolean => {
  const c = typeof document === "undefined" ? null : document.documentElement.classList;
  return c !== null && (c.contains("translated-ltr") || c.contains("translated-rtl"));
};
/** words in an element of their own; on a translated page a new one for new words */
const own = (words: string, at: number): ReactNode => createElement("span", { key: translated() ? `words-${at}-${words}` : `words-${at}` }, words);

/** `children` with every run of words in one element; `alone`: a run with nothing beside it is the parent element's only text and needs none. */
function pieces(children: ReactNode, alone: boolean): ReactNode {
  const out: ReactNode[] = [];
  let run: string | null = null;
  const close = (): void => {
    if (run !== null) out.push(own(run, out.length));
    run = null;
  };
  const all = Children.toArray(children);
  if (alone && all.length > 0 && all.every(isWords)) return translated() ? own(all.join(""), 0) : all.join("");
  for (const c of all) {
    if (isWords(c)) { run = (run ?? "") + String(c); continue; }
    close();
    out.push(isValidElement<{ children?: ReactNode }>(c) && c.type === Fragment ? cloneElement(c, {}, pieces(c.props.children, false)) : c);
  }
  close();
  return out;
}

export function wholePieces(children: ReactNode): ReactNode {
  if (typeof children === "object" && children !== null) return pieces(children, true);
  // one string, one number, nothing: already alone
  return isWords(children) && translated() ? own(String(children), 0) : children;
}
