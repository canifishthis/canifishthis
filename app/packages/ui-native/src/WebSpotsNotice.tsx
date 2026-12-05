/**
 * (T302, owner 2026-10-30) SPOTS ON THE WEB: a short notice in place of the Spots tab and the spot capture — spots are
 * saved in the phone app, they don't show on the website yet, accounts are coming — with a link to the app. The phone
 * app never draws this (`spotParts.web.tsx` draws it; the phone's `spotParts.native.ts` does not import it). Spots a browser saved earlier stay where they are, unshown. Words: `@app/core` WEB_SPOTS_WORDS.
 */
import { ScrollView, View } from "react-native";
import { Text } from "./Text";
import { TESTFLIGHT_URL, WEB_SPOTS_WORDS as W } from "@app/core";
import { Button } from "./Button";
import { GetAppBlock } from "./GetAppBlock";
import { TYPE } from "./type";
import { GUTTER, SPACE, type Palette } from "./theme";

export function WebSpotsNotice({ palette, onDone, contact = null, onReport, testflight = TESTFLIGHT_URL }: {
  palette: Palette;
  /** (T921) the public iPhone test invite (core's `TESTFLIGHT_URL`); null: the iPhone join is the email ask */
  testflight?: string | null;
  /** (T901) the app's contact value (More → Contact): "Join the test" emails it */
  contact?: string | null;
  /** (T901) no contact address: "Join the test" opens the Report form with this text in it (absent: no such press) */
  onReport?: (ask: string) => void;
  /** shown where a spot was being added: the way back to the map; absent (the Spots tab): no such button */
  onDone?: () => void;
}) {
  return (
    <View testID="web-spots-notice" style={{ flex: 1, backgroundColor: palette.card }}>
      <View style={{ paddingHorizontal: GUTTER, paddingTop: 16, paddingBottom: 12, borderBottomWidth: 1.5, borderBottomColor: palette.ink }}>
        <Text accessibilityRole="header" style={{ ...TYPE.screen, color: palette.ink }}>{W.title}</Text>
      </View>
      {/* (T367, owner 2026-11-04) in the middle of the pane, as the regs page's wait is */}
      <ScrollView contentContainerStyle={{ flexGrow: 1, padding: GUTTER, alignItems: "center", justifyContent: "center" }}>
       <View testID="web-spots-body" style={{ width: "100%", maxWidth: 560, gap: SPACE.s3, alignItems: "center" }}>
        <Text accessibilityRole="header" style={{ ...TYPE.name, color: palette.ink, textAlign: "center" }}>{W.lead}</Text>
        {W.body.map((t, i) => <Text key={i} style={{ ...TYPE.body, color: palette.ink, textAlign: "center" }}>{t}</Text>)}
        <View style={{ gap: SPACE.s2, marginTop: SPACE.s2, alignItems: "center" }}>
          {/* (T1039) the block the public gauge page draws too */}
          <GetAppBlock palette={palette} contact={contact} {...(onReport ? { onReport } : {})} testflight={testflight} />
          {onDone && <Button palette={palette} kind="ghost" label={W.back} onPress={onDone} />}
        </View>
       </View>
      </ScrollView>
    </View>
  );
}
