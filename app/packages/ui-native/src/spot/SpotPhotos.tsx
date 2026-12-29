/** S1: a spot's photographs — drawn from the store; in draft and edit, with add and remove (`usePhotoEdit`). */
import { ErrorState } from "../ErrorState";
import { LoadingState } from "../LoadingState";
import { useCallback, useRef, useState } from "react";
import { Image, View, type ViewInstance } from "react-native";
import { Text } from "../Text";
import { Pressable } from "../Pressable";
import { PHOTO_WORDS, photoLabel, removePhotoLabel } from "@app/data/spots";
import type { PhotoEdit } from "@app/ui";
import { TYPE } from "../type";
import { round, type Palette } from "../theme";
import { Button } from "../Button";
import { Icon } from "../icons";
import { OpenSettings } from "../OpenSettings";
import { hitProps } from "../regs/hit";
import { Block } from "./parts";
import { PhotoViewer, measureWindow } from "./PhotoViewer";

export function SpotPhotos({ photos, uris, pe, palette, onSettings }: {
  photos: readonly string[]; uris: ReturnType<typeof import("@app/ui").usePhotoUris>; pe: PhotoEdit | undefined;
  palette: Palette;
  /** (T2039) the reader goes to the phone's Settings from here */
  onSettings?: () => void;
}) {
  const [open, setOpen] = useState<number | null>(null);
  // (T836) each thumbnail's cell, measured for the viewer to grow from and shrink back into
  const cells = useRef<(ViewInstance | null)[]>([]);
  const thumb = useCallback((i: number) => measureWindow(cells.current[i]), []);
  return (
    <Block palette={palette} title={PHOTO_WORDS.heading}>
      <PhotoViewer uris={photos.map((r) => uris.get(r) ?? null)} index={open} onIndex={setOpen}
                   onClose={() => setOpen(null)} palette={palette} thumb={thumb} />
      <View testID="spot-photo-grid" style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {photos.map((ref, i) => {
          const uri = uris.get(ref);
          return (
            <View key={ref} ref={(r) => { cells.current[i] = r; }} collapsable={false}
                  style={{ width: "31.5%", aspectRatio: 1, borderRadius: palette.r.box,
                                     overflow: "hidden", backgroundColor: palette.tint,
                                     alignItems: "center", justifyContent: "center" }}>
              {uri ? (
                <Pressable {...hitProps({ w: 104, h: 104 })} onPress={() => setOpen(i)} accessibilityRole="button"
                           accessibilityLabel={photoLabel(i + 1, photos.length)} style={{ width: "100%", height: "100%" }}>
                  <Image source={{ uri }} style={{ width: "100%", height: "100%" }} resizeMode="cover" />
                </Pressable>
              ) : uri === null ? (
                <Text style={{ ...TYPE.caption, color: palette.faint, padding: 8,
                               textAlign: "center" }}>{PHOTO_WORDS.missing}</Text>
              ) : null}
              {pe && (
                // (T819) the ✕ is drawn 28 px; its press reaches 44 × 44 like every other one
                <Pressable {...hitProps({ w: 28, h: 28 })} onPress={() => { void pe.remove(ref); }} accessibilityRole="button"
                           accessibilityLabel={removePhotoLabel(i + 1)}
                           style={{ position: "absolute", top: 4, right: 4, width: 28, height: 28,
                                    borderRadius: round(28), alignItems: "center", justifyContent: "center",
                                    backgroundColor: palette.card }}>
                  <Icon name="close" colour={palette.ink} size={16} />
                </Pressable>
              )}
            </View>
          );
        })}
      </View>
      {pe && pe.sources.length > 0 && (
        <View style={{ flexDirection: "row", gap: 10, flexWrap: "wrap" }}>
          {pe.sources.map((from) => (
            <Button key={from} palette={palette} kind="ghost" grow={false}
                    icon={from === "camera" ? "camera" : "image"}
                    label={from === "camera" ? PHOTO_WORDS.cameraShort : PHOTO_WORDS.libraryShort}
                    a11yLabel={from === "camera" ? PHOTO_WORDS.camera : PHOTO_WORDS.library}
                    onPress={pe.busy ? undefined : () => { void pe.add(from); }} />
          ))}
        </View>
      )}
      {pe?.busy ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <LoadingState palette={palette} size={22} label={pe.many ? PHOTO_WORDS.addingMany : PHOTO_WORDS.adding} />
          <Text style={{ ...TYPE.small, color: palette.sub }}>{pe.many ? PHOTO_WORDS.addingMany : PHOTO_WORDS.adding}</Text>
        </View>
      ) : null}
      {pe?.error ? (
        <ErrorState palette={palette} message={pe.error} />
      ) : null}
      <OpenSettings palette={palette} line={pe?.error} inset={0} {...(onSettings ? { onOpen: onSettings } : {})} />
    </Block>
  );
}
