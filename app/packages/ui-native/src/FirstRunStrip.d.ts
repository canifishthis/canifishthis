/**
 * (T1152, owner 2027-01-02 "A: strip at the bottom"; "the big first visit should exist for app still") THE FIRST-RUN NOTICE AS A STRIP at the
 * foot of a water's page, for a visitor who comes to that page from a search: the rules show at once. Its "Read more" opens the whole notice
 * (`FirstRunNotice`), which the home page and the phone app keep. The phone twin is never drawn.
 */
import type { ReactElement } from "react";
import type { Palette } from "./theme";

/** whether a water's page says the notice as a strip (the website) or as the whole sheet (the phone app) */
export declare const STRIP_ON_WATER: boolean;
export declare function FirstRunStrip(p: { palette: Palette; onAccept: () => void; onMore: () => void }): ReactElement | null;
