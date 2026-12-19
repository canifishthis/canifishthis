/**
 * (T1633, owner 2026-12-18: "should have google play logo too"; 2026-12-19: "can we add iphone button too? the same look?")
 * A STORE'S LINK IS THE STORE'S OWN BADGE: Google's "Get it on Google Play" and Apple's "Download on the App Store"
 * (`store/*.png`, core's `STORE_BADGES`), each linking only to the app's page in that store.
 *
 * Both stores' rules: use the badge as given (no redraw, no recolour, no crop: the round corners are theirs, not the app's
 * square look), keep a clear space a quarter of its height round it (each file carries that space, so the picture is drawn
 * whole), big enough to read (Apple: at least 40 px). Drawn at core's `badgeDrawn` size, the black badge inside is about
 * 43 px tall in both: the 44 px press target, and Google's badge no smaller than Apple's.
 */
import { Image } from "react-native";
import { Pressable } from "./Pressable";
import { badgeDrawn, type BadgeStore } from "@app/core";
import googlePlay from "./store/google-play-badge.png";
import appStore from "./store/app-store-badge.png";
import { linkTo } from "./openLink";
import { hitProps } from "./regs/hit";

const FILES = { android: googlePlay, iphone: appStore } as const satisfies Record<BadgeStore, unknown>;

/** `label`: the badge's own words (core's `WEB_SPOTS_WORDS.playButton` / `appStoreButton`, the slot's label), said for the picture */
export function StoreBadge({ store, url, label, testID }: { store: BadgeStore; url: string; label: string; testID: string }) {
  const { width, height } = badgeDrawn(store);
  return (
    <Pressable {...hitProps({ w: width, h: height })} testID={testID} accessibilityRole="link" accessibilityLabel={label}
               onPress={linkTo(url)} style={{ width, height }}>
      <Image source={FILES[store]} accessibilityIgnoresInvertColors resizeMode="contain" style={{ width, height }} />
    </Pressable>
  );
}
