/** (T1153) The web map's "Get the phone app" card, in a phone's browser only. The phone app's half draws nothing: it is the app. */
import type { ReactNode } from "react";
import type { Palette } from "../theme";

export declare function AppOffer(props: {
  palette: Palette;
  /** the map's room (`useMapRoom`): the card stands over the credits row, and only where there is height for it */
  room: { readonly creditsBottom: number; readonly overCredits: number };
  /** a sheet, a popup, the walkthrough or search is up: the card waits */
  covered: boolean;
}): ReactNode;
