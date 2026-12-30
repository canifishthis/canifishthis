/** (T2125, look-speak-change) What a screen reader hears when the screen changes: a line that changed, and the name of a page that opened. */
import { createContext, useContext, useEffect, useRef, type Context, type RefObject } from "react";
import type { TextInstance, ViewInstance } from "react-native";
import { hasActed, readFrom, rememberFocus, say } from "./speak";

/**
 * Says `text` when it changes, never as it is first drawn (`first`: then too). `again`: what makes the same words news. `after`: said once it has
 * stood this long, ms (a list that follows the typing). `not`: true while the change is read some other way.
 */
export function useSay(text: string | null, { again = text, after = 0, first = false, not }: { again?: string | null; after?: number; first?: boolean; not?: RefObject<boolean> } = {}): void {
  const last = useRef<string | null>(first ? "" : null);
  useEffect(() => {
    if (text === null && first) last.current = "";   // the same words later are news
    if (text === null || again === last.current) return;
    if (last.current === null || not?.current) { last.current = again; return; }
    const tell = () => { last.current = again; say(text); };
    if (after === 0) { tell(); return; }
    const t = setTimeout(tell, after);
    return () => clearTimeout(t);
  }, [text, again, after, first, not]);
}

/** A page built out of sight (a pane held until its map is drawn) is read once it is shown. */
export const PageShownContext: Context<boolean> = createContext<boolean>(true);
/** How long a page has to stand before it is read: a tab pressed on it takes the keyboard back first (`giveTabFocus`). */
const PAGE_MS = 50;

/** The name of a page: the screen reader starts there when the page opens; the page a browser started on it reads itself (`hasActed`). `name`: null while it loads. */
export function usePageName(name: string | null): RefObject<TextInstance | null> {
  const ref = useRef<TextInstance>(null), shown = useContext(PageShownContext);
  const ready = shown && name !== null;
  useEffect(() => {
    if (!ready || !hasActed()) return;
    const t = setTimeout(() => readFrom(ref.current, true), PAGE_MS);
    return () => clearTimeout(t);
  }, [ready]);
  return ref;
}

/** Something that has just come up (a menu, a question) is read from here. */
export function useReadFirst<T extends TextInstance | ViewInstance>(): RefObject<T | null> {
  const ref = useRef<T>(null);
  useEffect(() => readFrom(ref.current), []);
  return ref;
}

/** While `open` something stands over what the reader pressed; closed, the keyboard is back on that, or `fallback` says where. */
export function useGiveBack(open: boolean, fallback?: () => void): void {
  const was = useRef(false), back = useRef<() => boolean>(() => false), other = useRef(fallback);
  other.current = fallback;
  // read as it opens, before what was pressed is gone from the page
  if (open && !was.current) back.current = rememberFocus();
  was.current = open;
  const wasOpen = useRef(false);
  useEffect(() => {
    if (open === wasOpen.current) return;
    wasOpen.current = open;
    if (open) return;
    const t = setTimeout(() => { if (!back.current()) other.current?.(); }, PAGE_MS);
    return () => clearTimeout(t);
  }, [open]);
}
