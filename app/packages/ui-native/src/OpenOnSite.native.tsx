/** (T2213) The phone app's: one button as wide as its card. See `OpenOnSite.d.ts`. */
import { Button } from "./Button";
import { linkTo } from "./openLink";
import type { Palette } from "./theme";

export function OpenOnSite({ palette, label, url, testID }: { palette: Palette; label: string; url: string; testID: string }) {
  return <Button palette={palette} label={label} testID={testID} style={{ alignSelf: "stretch" }} onPress={linkTo(url)} />;
}
