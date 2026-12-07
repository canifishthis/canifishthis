/** (T1315) Step 2, The spot: the pin on a small map (move it), its water, name, about, where you park, and the folder. */
import { useState } from "react";
import { TextInput, View } from "react-native";
import { ADD_SPOT_WORDS as W, addWhereLine } from "@app/core";
import { parkingHere, type AddSpotApi } from "@app/ui";
import { Text } from "../Text";
import { Pressable } from "../Pressable";
import { Button } from "../Button";
import { ErrorState } from "../ErrorState";
import { KeyboardBar } from "../KeyboardBar";
import { MiniMap } from "../MiniMap";
import { Icon } from "../icons";
import { Block } from "../spot/parts";
import { ParkingBlock } from "../spot/Parking";
import { CAPPED_SCALE, TYPE } from "../type";
import { hitProps } from "../regs/hit";
import type { Palette } from "../theme";
import type { TileEndpoints } from "@app/map";
import type { Locate } from "@app/ui";

/** The iOS keyboard's bar for step 2's fields: Next rides on the keyboard (T723). */
export const ADD_NEXT_BAR = "add-next-bar";

export const fieldStyle = (palette: Palette) => ({
  ...TYPE.body, color: palette.ink, borderWidth: 1, borderColor: palette.line, borderRadius: palette.r.box,
  paddingHorizontal: 12, paddingVertical: 10, minHeight: 44,
});

function FolderPick({ palette, add }: { palette: Palette; add: AddSpotApi }) {
  const [open, setOpen] = useState(false);
  const chosen = add.folders.find((f) => f.id === add.folder)?.name ?? W.folderNone;
  const options = [{ id: null as string | null, name: W.folderNone }, ...add.folders.map((f) => ({ id: f.id as string | null, name: f.name }))];
  return (
    <Block palette={palette} title={W.folder}>
      <Pressable {...hitProps({ w: 300, h: 44 })} onPress={() => setOpen(!open)} accessibilityRole="button" aria-expanded={open}
                 accessibilityLabel={`${W.folderLabel}: ${chosen}`} testID="add-folder"
                 style={{ ...fieldStyle(palette), flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text style={{ ...TYPE.body, color: palette.ink }}>{chosen}</Text>
        <Icon name={open ? "collapse" : "expand"} colour={palette.faint} size={20} />
      </Pressable>
      {open && options.map((o) => (
        <Pressable key={o.id ?? "none"} {...hitProps({ w: 300, h: 44 })} onPress={() => { add.setFolder(o.id); setOpen(false); }}
                   accessibilityRole="radio" aria-checked={o.id === add.folder} accessibilityLabel={o.name}
                   style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 12 }}>
          <Text style={{ ...TYPE.body, color: o.id === add.folder ? palette.accent : palette.ink,
                         fontWeight: o.id === add.folder ? "700" : "400" }}>{o.name}</Text>
        </Pressable>
      ))}
      {add.foldersError !== null && <ErrorState palette={palette} message={add.foldersError} />}
    </Block>
  );
}

export function SpotStep({ palette, add, tiles, theme, locate, onNext }: {
  palette: Palette; add: AddSpotApi; tiles: TileEndpoints; theme: string; locate: Locate | null; onNext: () => void;
}) {
  const [notice, setNotice] = useState<string | null>(null);
  const p = add.point;
  const field = fieldStyle(palette);
  return (
    <View style={{ gap: 18 }}>
      {p && (
        <View style={{ gap: 6 }}>
          <MiniMap at={tiles} palette={palette} theme={theme} camera={{ lat: p.lat, lon: p.lon, zoom: 14 }} height={150} bare
                   marker={p} {...(add.water ? { highlight: add.water.lit.map(String) as never } : {})} />
          <View testID="add-where" style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 6 }}>
            <Text style={{ ...TYPE.small, color: palette.sub }}>
              {addWhereLine(add.water?.name, p)}
            </Text>
            <Button palette={palette} kind="link" size="meta" label={W.moveThePin} testID="add-move-pin"
                    onPress={() => add.setView({ kind: "pick", only: "point" })} />
            <Button palette={palette} kind="link" size="meta" testID="add-pick-water"
                    label={add.water ? W.pickWaterChange : W.pickWaterDo}
                    onPress={() => add.setView({ kind: "pick", only: "water" })} />
          </View>
          {add.fixLine !== null && <Text style={{ ...TYPE.small, color: palette.sub }}>{add.fixLine}</Text>}
        </View>
      )}
      <Block palette={palette} title={W.name}>
        <TextInput maxFontSizeMultiplier={CAPPED_SCALE} value={add.title} onChangeText={add.setTitle} inputAccessoryViewID={ADD_NEXT_BAR} placeholder={add.water?.name ?? W.nameHint}
                   placeholderTextColor={palette.faint} accessibilityLabel={W.name} testID="add-name" style={field} />
      </Block>
      <Block palette={palette} title={W.about}>
        <TextInput maxFontSizeMultiplier={CAPPED_SCALE} value={add.about} onChangeText={add.setAbout} multiline inputAccessoryViewID={ADD_NEXT_BAR}
                   placeholder={W.aboutHint} placeholderTextColor={palette.faint} accessibilityLabel={W.about}
                   testID="add-about" style={{ ...field, minHeight: 96, textAlignVertical: "top" }} />
      </Block>
      <View testID="add-parking">
        <ParkingBlock palette={palette} parking={add.parking} editable notice={notice} title={W.parkingTitle}
                      onHere={locate ? () => {
                        setNotice(null);
                        void parkingHere(locate).then((r) => { if (r.parking) add.setParking(r.parking); setNotice(r.notice); });
                      } : undefined}
                      onPick={() => add.setView({ kind: "parking" })}
                      onRemove={() => add.setParking(null)} />
      </View>
      <FolderPick palette={palette} add={add} />
      <KeyboardBar id={ADD_NEXT_BAR} palette={palette}>
        <Button palette={palette} label={W.next} onPress={onNext} testID={`${ADD_NEXT_BAR}-next`} />
      </KeyboardBar>
    </View>
  );
}
