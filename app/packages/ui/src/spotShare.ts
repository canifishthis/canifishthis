/**
 * (T1317; T714 only PLACES Share) SHARE ON A SPOT'S PAGE sends what Share has always sent: THE WATER'S PUBLIC PAGE (`/water/<slug>`),
 * never the spot (its place, notes, photos and visits stay on the phone). A spot on no named water, or on a water the site has no
 * page for, has nothing to send and says so (`SPOT_PAGE_WORDS.shareNone`). The press is the one every Share control uses
 * (`useSendLink`: busy, "Link copied", a dismissed sheet silent, a failure said and reported).
 */
import { useCallback } from "react";
import { reportFailure, SHARE_WORDS, shareWaterUrl, SPOT_PAGE_WORDS } from "@app/core";
import { waterPageAddress } from "./startLink";
import { useSendLink, type SharePort } from "./share";

export function useSpotShare(port: SharePort | null, item: string | null): { press: () => void; said: string | null; busy: boolean } | null {
  const { said, busy, send } = useSendLink(port);
  const link = useCallback(async (): Promise<string | null> => {
    if (item === null || !port?.slugOf) return null;
    const slug = await port.slugOf(item).catch((e: unknown) => { reportFailure(e); return null; });
    return slug ? shareWaterUrl(waterPageAddress("", slug)) : null;
  }, [port, item]);
  const press = useCallback(() => {
    // a water with no page: the sheet is not opened, the line says why (the control's own `none` line is the page's, not this)
    send(link());
  }, [send, link]);
  if (!port) return null;
  return { press, said: said === null ? null : said === SHARE_WORDS.none ? SPOT_PAGE_WORDS.shareNone : said, busy };
}
