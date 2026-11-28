/**
 * THE BOTTOM BAR'S TABS (T48; T261 Runs after Conditions; T1189, owner 2026-11-28: Rules · Conditions · Info · Spots · More), named
 * ONCE from the words each place already has — the water views' "Rules", "Conditions" and "Info", the Spots menu's title, the More
 * tab's title — so the bar, a water's ‹ ("back to Rules"), a spot's ‹ and the More tab's ‹ all print the same word for the same
 * place. The KEYS do not change (`map`, `runs`: they are in saved links `?browse=runs`, in test ids and in the icon table); only the
 * words did, so an old link still lands where it always did (core `tabs.test.ts`). Words live in core (AGENTS rule 23).
 */
import { SPOTS_MENU } from "./mapRail";
import { MENU_WORDS } from "./menu";
import { WATER_VIEW_LABEL } from "./waterViews";

export const BROWSE_TABS = [
  { k: "map", t: WATER_VIEW_LABEL.regs },
  { k: "conditions", t: WATER_VIEW_LABEL.conditions },
  { k: "runs", t: WATER_VIEW_LABEL.info },
  { k: "spots", t: SPOTS_MENU.title },
  { k: "more", t: MENU_WORDS.title },
] as const;
