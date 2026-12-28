/**
 * (T1423) The shipped web has no spots: the Spots tab and the add press draw the "Get the app" notice
 * (`WebSpotsNotice`, with the store buttons and the Join-the-test line), and a spot page is the same notice. No spot code
 * is imported here (`tools/spots-off-web.test.ts` fails if it reaches the web bundle). The phone twin is `spotParts.native.ts`.
 */
import type { ComponentProps, ReactNode } from "react";
import { WebSpotsNotice } from "./WebSpotsNotice";
import type { AddSpot as PhoneAddSpot } from "./add/AddSpot";
import type { SpotHost as PhoneSpotHost } from "./shell/SpotHost";
import type { SpotLinkSheet as PhoneSpotLinkSheet } from "./spot/SpotLinkSheet";
import type { UnfinishedSpot as PhoneUnfinishedSpot } from "./spot/UnfinishedSpot";
import type { SpotsScreen as PhoneSpotsScreen } from "./SpotsScreen";

export function SpotsScreen({ palette, contact, onReport }: ComponentProps<typeof PhoneSpotsScreen>) {
  return <WebSpotsNotice palette={palette} contact={contact ?? null} {...(onReport ? { onReport } : {})} />;
}
export function AddSpot({ palette, onCancel, contact }: ComponentProps<typeof PhoneAddSpot>) {
  return <WebSpotsNotice palette={palette} onDone={onCancel} contact={contact ?? null} />;
}
export function SpotHost({ palette, nav }: ComponentProps<typeof PhoneSpotHost>) {
  return <WebSpotsNotice palette={palette} onDone={nav.back} />;
}
/** (T1572) a shared spot's link: the web page `/spot/` shows it, so here the same "Get the app" notice. */
export function SpotLinkSheet({ palette, onClose }: ComponentProps<typeof PhoneSpotLinkSheet>) {
  return <WebSpotsNotice palette={palette} onDone={onClose} contact={null} />;
}
/** (T2039) no spot is written here, so none is left unfinished */
export function UnfinishedSpot(_: ComponentProps<typeof PhoneUnfinishedSpot>): ReactNode {
  return null;
}
export const SPOTS_HERE = false;
