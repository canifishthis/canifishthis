import { entryScript, siteServesNewer } from "@app/ui";

/** The page loaded again (see `reloadPage.d.ts`). */
export function reloadPage(): void { window.location.reload(); }
/** (T1698) See `reloadPage.d.ts`. The page's own fetch: the site is this page's origin, not the data origin. */
export const siteNewer = (): Promise<boolean> =>
  siteServesNewer((u, i) => fetch(u, i), entryScript(document), new URL("/", window.location.href).href);
