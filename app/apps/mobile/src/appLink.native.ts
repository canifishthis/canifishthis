/**
 * (T625) THE PHONE'S SHARED LINKS: Android opens the app on a tapped site `/water/<slug>` link (intent filter
 * in app.json, verified by the site's assetlinks.json). The address arrives as the launch URL (a cold start) or a `url`
 * event (the app already open); `@app/ui` `resolveAppLink` reads it and the water opens through the Shell's one request
 * path (the Shell's `ask`, the same one a notification's tap uses). A link the phone cannot read is reported, not guessed.
 */
import { Linking } from "react-native";
import { reportFailure, resolveAppLink, type AppLinkOpen } from "@app/ui";

/** (T1694) the link that started the app, once opened: a screen made again (a new text size) reads the same one back */
let started: string | null = null;

/** (T605) a region page's `/?fit=` opens the map framed on its box, through the same request */
export function onAppLink(open: (r: AppLinkOpen) => void, o: { readonly resumed: boolean } = { resumed: false }): () => void {
  let live = true;
  const handle = (url: string | null | undefined, opened?: () => void) => {
    if (!url) return;
    resolveAppLink(url).then((r) => { if (live && r) { opened?.(); open(r); } }, reportFailure);
  };
  // (T1698) a restart for an update keeps the phone's first link: it was opened before the restart, and the reader has
  // moved on since (the resume note says where)
  if (!o.resumed) Linking.getInitialURL().then((url) => { if (url && url !== started) handle(url, () => { started = url; }); }, reportFailure);
  const sub = Linking.addEventListener("url", (e) => handle(e.url));
  return () => { live = false; sub.remove(); };
}
