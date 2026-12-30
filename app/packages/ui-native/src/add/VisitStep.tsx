/** (T1315) Step 3, This visit: the day (chips, any earlier day), the arrival hour, how good the day was, water clarity, notes, photos. */
import { useState } from "react";
import { TextInput, View } from "react-native";
import { ADD_SPOT_WORDS as W, VISIT_QUICK_DAYS } from "@app/core";
import type { PhotoStore } from "@app/data/spots";
import { usePhotoUris, type AddSpotApi } from "@app/ui";
import { Text } from "../Text";
import { Pressable } from "../Pressable";
import { Chip } from "../Chip";
import { Button } from "../Button";
import { Icon } from "../icons";
import { KeyboardBar } from "../KeyboardBar";
import { useBarId } from "../useBarId";
import { Block } from "../spot/parts";
import { SpotPhotos } from "../spot/SpotPhotos";
import { CAPPED_SCALE, TYPE } from "../type";
import { hitProps } from "../regs/hit";
import { radioKeyProps } from "../radioKeys";
import type { Palette } from "../theme";
import { useSay } from "../useSay";
import { Drops, Stars } from "./Marks";
import { fieldStyle } from "./SpotStep";

/** The iOS keyboard's bar for step 3's notes: the Save rides on the keyboard (T723), and "Skip: spot only" beside it on a new spot (T1317 E), as the page's own row. */
export const ADD_SAVE_BAR = "add-save-bar";

function Arrow({ palette, label, icon, onPress, disabled }: {
  palette: Palette; label: string; icon: "back" | "next"; onPress: () => void; disabled?: boolean;
}) {
  return (
    <Pressable {...hitProps({ w: 44, h: 44 })} onPress={onPress} disabled={disabled} accessibilityRole="button"
               accessibilityLabel={label} aria-disabled={!!disabled}
               style={{ width: 44, height: 44, borderRadius: palette.r.box, alignItems: "center", justifyContent: "center",
                        borderWidth: 1, borderColor: palette.line2, opacity: disabled ? 0.35 : 1 }}>
      <Icon name={icon} colour={palette.ink} size={20} />
    </Pressable>
  );
}

export function VisitStep({ palette, add, photoStore, saveLabel, onSave }: {
  palette: Palette; add: AddSpotApi; photoStore?: Pick<PhotoStore, "uri">; saveLabel: string; onSave: () => void;
}) {
  const { cap } = add;
  const bar = useBarId(ADD_SAVE_BAR);
  const { steps } = cap;
  // a day other than the quick ones: the arrows are shown
  const quick = VISIT_QUICK_DAYS.some(([, off]) => off === steps.dayOffset);
  const [picking, setPicking] = useState(!quick);
  useSay(steps.dayText);
  useSay(W.arrived(steps.hourLabel));
  const uris = usePhotoUris(photoStore, cap.photos.refs);
  return (
    <View style={{ gap: 18 }}>
      <Block palette={palette} title={W.when}>
        {/* (T1983) one choice of four: a screen reader says which is chosen */}
        <View accessibilityRole="radiogroup" accessibilityLabel={W.when} {...radioKeyProps()} style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
          {VISIT_QUICK_DAYS.map(([label, off]) => (
            <Chip key={label} palette={palette} look="day" label={label}
                  on={!picking && steps.dayOffset === off} onPress={() => { setPicking(false); cap.toDay(off); }} />
          ))}
          <Chip palette={palette} look="day" label={W.pickDay} on={picking} testID="add-pick-day"
                onPress={() => setPicking(true)} />
        </View>
        {picking && (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
            <Arrow palette={palette} label={W.earlierDay} icon="back" onPress={() => cap.shiftDay(-1)} />
            <Text testID="add-day" style={{ ...TYPE.bodyStrong, flex: 1, textAlign: "center", color: palette.ink }}>{steps.dayText}</Text>
            <Arrow palette={palette} label={W.laterDay} icon="next" onPress={() => cap.shiftDay(1)} disabled={!steps.laterDay} />
          </View>
        )}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <Arrow palette={palette} label={W.earlierHour} icon="back" onPress={() => cap.setHour(steps.hour - 1)} disabled={!steps.earlierHour} />
          <Text testID="add-hour" style={{ ...TYPE.small, color: palette.sub }}>{W.arrived(steps.hourLabel)}</Text>
          <Arrow palette={palette} label={W.laterHour} icon="next" onPress={() => cap.setHour(steps.hour + 1)} disabled={!steps.laterHour} />
        </View>
        <Text style={{ ...TYPE.caption, color: palette.faint }}>{W.recorded}</Text>
      </Block>
      <Block palette={palette} title={W.rate}>
        <Stars palette={palette} value={add.rating} onChange={add.setRating} />
      </Block>
      <Block palette={palette} title={W.clarity}>
        <Drops palette={palette} value={add.clarity} onChange={add.setClarity} />
      </Block>
      <Block palette={palette} title={W.notes}>
        <TextInput maxFontSizeMultiplier={CAPPED_SCALE} value={add.notes} onChangeText={add.setNotes} multiline inputAccessoryViewID={bar}
                   placeholder={W.notesHint} placeholderTextColor={palette.faint} accessibilityLabel={W.notes}
                   testID="add-notes" style={{ ...fieldStyle(palette), minHeight: 96, textAlignVertical: "top" }} />
      </Block>
      {(cap.photos.refs.length > 0 || cap.photos.sources.length > 0) && (
        <SpotPhotos photos={cap.photos.refs} uris={uris} pe={cap.photos} palette={palette} onSettings={add.keep} />
      )}
      <KeyboardBar id={bar} palette={palette}>
        {add.canSkip && (
          <View style={{ flex: 1 }}>
            <Button palette={palette} kind="ghost" label={W.skip} a11yLabel={W.skipLabel} onPress={() => void add.skip()}
                    busy={cap.busy} testID={`${ADD_SAVE_BAR}-skip`} />
          </View>
        )}
        <View style={{ flex: 1 }}>
          <Button palette={palette} label={saveLabel} onPress={onSave} busy={cap.busy || cap.photos.busy} testID={`${ADD_SAVE_BAR}-save`} />
        </View>
      </KeyboardBar>
    </View>
  );
}
