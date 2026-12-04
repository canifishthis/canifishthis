/**
 * (T1401, UI-SPEC 3) THE KICKER: a section's caps heading, `TYPE.section` (11, bold, tracked, uppercase) in `sub`. A heading to
 * a screen reader. The words come in as a prop (rule 25).
 */
import { Text } from "./Text";
import { TYPE } from "./type";
import type { Palette } from "./theme";

export function SectionHead({ palette, children, testID }: { palette: Palette; children: string; testID?: string }) {
  return <Text testID={testID} accessibilityRole="header" style={{ ...TYPE.section, color: palette.sub }}>{children}</Text>;
}
