/**
 * (T625) THE PHONE'S SHARED LINKS: Android opens the app on a tapped site `/water/<slug>` link (intent filter
 * in app.json, verified by the site's assetlinks.json). The address arrives as the launch URL (a cold start) or a `url`
 * event (the app already open); `@app/ui` `resolveAppLink` reads it and the water opens through the Shell's one request
 * path (the Shell's `ask`, the same one a notification's tap uses). A link the phone cannot read is reported, not guessed,
 * and (T1925) said on screen (`onFail`).
 */
import { Linking } from "react-native";
import { AppLinkGone, holdLink, linkCanRetry, reportFailure, resolveAppLink, type AppLinkOpen, type LinkFail } from "@app/ui";

/** (T1694) the link that started the app, once opened: a screen made again (a new text size) reads the same one back */
let started: string | null = null;

const goneOf = (e: unknown): { gone?: true } => (e instanceof AppLinkGone ? { gone: true } : {});

/**
 * (T605) a region page's `/?fit=` opens the map framed on its box, through the same request. (T1925) `onFail`: a link that did not open,
 * with its Try again; null once it opened or was let go, or a newer link was tapped. Only the newest link opens.
 */
export function onAppLink(open: (r: AppLinkOpen) => void, o: { readonly resumed: boolean; readonly onFail?: (f: LinkFail | null) => void } = { resumed: false }): () => void {
  let live = true, turn = 0;
  /** (T2090) the newest link no longer holds back the restart for an update */
  let free = () => {};
  const handle = (url: string | null | undefined, opened?: () => void) => {
    if (!url) return;
    const mine = ++turn;
    free();
    free = holdLink();
    const on = () => live && mine === turn;
    const ask = () => resolveAppLink(url).then((r) => {
      if (!on()) return;
      free();
      o.onFail?.(null);
      if (r) { opened?.(); open(r); }
    });
    const drop = () => { if (!on()) return; turn++; free(); opened?.(); o.onFail?.(null); };
    // the first failure is reported; the tries after it say the same thing again
    const again = () => ask().catch((e: unknown) => { if (on() && !linkCanRetry(e)) { free(); reportFailure(e); o.onFail?.({ again: null, drop, ...goneOf(e) }); } });
    o.onFail?.(null);
    ask().catch((e: unknown) => {
      reportFailure(e);
      if (!on()) return;
      if (!linkCanRetry(e)) free();
      o.onFail?.({ again: linkCanRetry(e) ? again : null, drop, ...goneOf(e) });
    });
  };
  // (T1698) a restart for an update keeps the phone's first link: it was opened before the restart, and the reader has
  // moved on since (the resume note says where)
  if (!o.resumed) Linking.getInitialURL().then((url) => { if (live && url && url !== started) handle(url, () => { started = url; }); }, reportFailure);
  const sub = Linking.addEventListener("url", (e) => handle(e.url));
  return () => { live = false; free(); sub.remove(); };
}
