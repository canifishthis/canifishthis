/**
 * (T1153, look A) "GET THE PHONE APP", a card at the foot of the map in a phone's browser. Who sees it is core's
 * (`appOfferLink`); "Not now" is kept on the device. It stands over the credits row, which stands over the map's key.
 */
import { useState, type ReactNode } from "react";
import { View } from "react-native";
import { creditsRowHeight } from "@app/map";
import { APP_OFFER_ROOM, APP_OFFER_WORDS as W, appOfferDismissed, appOfferLink } from "@app/core";
import { reportFailure } from "@app/ui";
import { openAppOfferStore } from "@app/data/spots";
import { Button } from "../Button";
import { openLink } from "../openLink";
import { Text } from "../Text";
import { MAP_EDGE, SPACE, type Palette } from "../theme";
import { TYPE } from "../type";

/** opened from the home screen, not in a browser (iPhones say so by `navigator.standalone`) */
const standalone = (): boolean => (navigator as { standalone?: boolean }).standalone === true
  || (typeof window.matchMedia === "function"
    && ["standalone", "fullscreen", "minimal-ui"].some((m) => window.matchMedia(`(display-mode: ${m})`).matches));

export function AppOffer({ palette, room, covered }: {
  palette: Palette; room: { readonly creditsBottom: number; readonly overCredits: number }; covered: boolean;
}): ReactNode {
  const [store] = useState(openAppOfferStore);
  const [link, setLink] = useState(() =>
    appOfferLink({ ua: navigator.userAgent, standalone: standalone(), dismissed: store.read(), now: Date.now() }));
  if (!link || covered || room.overCredits < APP_OFFER_ROOM) return null;
  const later = () => {
    setLink(null);
    try { store.write(appOfferDismissed(Date.now())); } catch (e) { reportFailure(e); }
  };
  return (
    <View testID="app-offer" style={{ position: "absolute", left: MAP_EDGE, right: MAP_EDGE, bottom: room.creditsBottom + creditsRowHeight() + SPACE.s2, zIndex: 1,
                                      padding: SPACE.s3, gap: SPACE.s3, backgroundColor: palette.card, borderWidth: 1, borderColor: palette.ink, ...palette.lift }}>
      <View style={{ gap: SPACE.s1 }}>
        <Text accessibilityRole="header" style={{ ...TYPE.name, color: palette.ink }}>{W.title}</Text>
        <Text style={{ ...TYPE.small, color: palette.sub }}>{W.body}</Text>
      </View>
      <View style={{ flexDirection: "row", gap: SPACE.s2 }}>
        <Button palette={palette} kind="ghost" label={W.later} onPress={later} />
        <Button palette={palette} label={W.get} onPress={() => { setLink(null); void openLink(link); }} />
      </View>
    </View>
  );
}
