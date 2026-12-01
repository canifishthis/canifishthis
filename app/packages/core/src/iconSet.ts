/**
 * THE APP'S ICON SET (owner 2026-10-22, decisions.md, "Map, colour and chrome"): Lucide, ISC licence.
 *
 * The drawings are copied into `@app/ui-native` `icons.tsx` (no runtime dependency); this is the one record of where
 * they came from — the version they were copied at, and the notice the ISC licence asks every copy to carry. The menu's
 * Data sources page shows `ICON_CREDIT` (`sourcesVM().icons`), and `app/LICENSES/lucide.txt` holds the full licence.
 * Bump `version` only together with re-copying the paths from that release.
 */
import { CREDITS } from "./sources.generated";

export const ICON_SET = {
  name: "Lucide",
  version: "0.460.0",
  licence: "ISC",
  /** (T1333) the icons credit row's page, from the one source registry */
  url: CREDITS.icons.url,
  /** The licence's copyright lines, verbatim (lucide-static@0.460.0 LICENSE). */
  copyright: "Copyright (c) for portions of Lucide are held by Cole Bemis 2013-2022 as part of Feather (MIT). "
    + "All other copyright (c) for Lucide are held by Lucide Contributors 2022.",
} as const;

/** What the Data sources page lists under "Icons". */
export const ICON_CREDIT = {
  label: "Icons",
  lines: [
    `${ICON_SET.name} v${ICON_SET.version} (${ICON_SET.url}), ${ICON_SET.licence} licence.`,
    ICON_SET.copyright,
  ],
} as const;
