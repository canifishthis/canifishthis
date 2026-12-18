/**
 * (T1633, owner 2026-12-18: "should have google play logo too") THE GOOGLE PLAY LINK: Google's own "Get it on Google Play"
 * badge (`store/google-play-badge.png`, from play.google.com/intl/en_us/badges, unchanged), linking to the app's Play page.
 *
 * Google's rules for the badge: use it as Google gives it (no redraw, no recolour, no crop: its round corners are Google's,
 * not the app's square look), keep a clear space a quarter of its height round it (the file carries that space, so the
 * picture is drawn whole), make it big enough to read, and link it only to the app on Google Play. Drawn at
 * `PLAY_BADGE_HEIGHT` with the clear space, the black badge inside is about 43 px tall: the 44 px press target.
 */
import { Image, Pressable } from "react-native";
import badge from "./store/google-play-badge.png";
import { linkTo } from "./openLink";
import { hitProps } from "./regs/hit";

/** the file is 646 x 250 (the badge and its clear space) */
export const PLAY_BADGE_HEIGHT = 64;
export const PLAY_BADGE_WIDTH = Math.round((PLAY_BADGE_HEIGHT * 646) / 250);

/** `label`: the badge's own words (core's `WEB_SPOTS_WORDS.playButton`, the Get the app slot's label), said for the picture */
export function PlayBadge({ url, label, testID = "play-badge" }: { url: string; label: string; testID?: string }) {
  return (
    <Pressable {...hitProps({ w: PLAY_BADGE_WIDTH, h: PLAY_BADGE_HEIGHT })} testID={testID} accessibilityRole="link" accessibilityLabel={label} onPress={linkTo(url)}
               style={{ width: PLAY_BADGE_WIDTH, height: PLAY_BADGE_HEIGHT }}>
      <Image source={badge} accessibilityIgnoresInvertColors resizeMode="contain"
             style={{ width: PLAY_BADGE_WIDTH, height: PLAY_BADGE_HEIGHT }} />
    </Pressable>
  );
}
