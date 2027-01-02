/**
 * (T2213) THE WAY TO THE WEBSITE'S PAGE of what is on screen, for the phone app. `.native.tsx` is the button; `.web.tsx` draws nothing: the reader is
 * on the website already, and the button opened the same gauge again in a new tab.
 */
import type { ReactNode } from "react";
import type { Palette } from "./theme";

export declare function OpenOnSite(props: { palette: Palette; label: string; url: string; testID: string }): ReactNode;
