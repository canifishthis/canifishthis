/**
 * The shared declaration for `./appLink` (T625): a tapped share link, handed to the app. `appLink.native.ts` listens for
 * the launch URL and `url` events (Android App Links); `appLink.web.ts` has none (the browser is the page). Returns the stop.
 * (T1698) `resumed`: this launch is the app's own restart for an update, which kept its own note of the place to open.
 * (T1925) `onFail`: a link that did not open (null: none now).
 */
import type { AppLinkOpen, LinkFail } from "@app/ui";

export declare function onAppLink(open: (r: AppLinkOpen) => void, o?: { readonly resumed: boolean; readonly onFail?: (f: LinkFail | null) => void }): () => void;
