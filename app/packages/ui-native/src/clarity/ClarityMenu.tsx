/**
 * (T2171, owner 2027-01-02 "it should open menu after user selects the clarity") THE MENU A PRESSED DROP OPENS: the river's map to tap the place on, a tile
 * each for the day (today until they change it), a photo and a depth, and Send. NOTHING CHANGES SIZE as it is filled in: what a tile opens stands in the
 * menu's own room, and what was given stands where "Add" stood. All of it may be left. One answer a press; the outbox keeps it while there is no line.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Image, ScrollView, TextInput, useWindowDimensions, View, type ScrollViewInstance, type ViewInstance } from "react-native";
import { CLARITY, CLARITY_ASK_WORDS as W, CLARITY_ASKED, CLARITY_BACK, clarityBack, claritySeen, measureOf, now, reportFailure, type SectionKey } from "@app/core";
import { PHOTO_WORDS, photoFailed, type PhotoSource } from "@app/data/spots";
import type { TileEndpoints } from "@app/map";
import { useBackLayer, useClaritySend, useDraft, type ClarityPlace, type ClaritySender } from "@app/ui";
import { Button } from "../Button";
import { Icon } from "../icons";
import { useKeyboardRoom } from "../keyboardRoom";
import { MiniMap } from "../MiniMap";
import { OpenSettings } from "../OpenSettings";
import { Pressable } from "../Pressable";
import { radioKeyProps } from "../radioKeys";
import { hitProps } from "../regs/hit";
import { Sheet, SHEET_BODY_CAP } from "../Sheet";
import { cardFace, SoftSwitch } from "../Soft";
import { ClarityDrop } from "../StandingCharts";
import { Text } from "../Text";
import { useCappedScale, useStackedRows } from "../textScale";
import { SPACE, type Palette } from "../theme";
import { CAPPED_SCALE, LABEL_PROPS, TYPE } from "../type";

/** one photo, picked or taken and made small (base64 WebP); null: closed without one. Throws when it can't be had */
export type ClarityPhotoPort = (from: PhotoSource) => Promise<string | null>;
/** the river's own map: its stretches (the only ones a tap may mark), where it is, and the place the page was opened at (one of the two at least) */
export interface ClarityMap {
  readonly tiles: TileEndpoints; readonly theme: string; readonly sections: readonly SectionKey[];
  readonly box: readonly [number, number, number, number] | null; readonly here: { readonly lat: number; readonly lon: number } | null;
}
type Mark = { readonly lat: number; readonly lon: number; readonly section: number | null };
type By = "card" | "meter";
type View_ = "day" | "photo" | "depth" | null;

/** the map's share of the window's height */
const MAP_SHARE = 0.26, MAP_MIN = 150, THUMB = 32;

function WhereMap({ palette, map, mark, onMark }: { palette: Palette; map: ClarityMap; mark: Mark | null; onMark: ((m: Mark | null) => void) | null }) {
  const height = Math.max(MAP_MIN, Math.round(useWindowDimensions().height * MAP_SHARE));
  const [start] = useState(() => ({ camera: { ...(map.here ?? { lat: (map.box![1] + map.box![3]) / 2, lon: (map.box![0] + map.box![2]) / 2 }), zoom: 12 }, fit: !map.here && map.box ? { key: "river", bbox: map.box, maxZoom: 13 } : undefined }));
  const press = (_layer: string, id: SectionKey, lat?: number, lon?: number) => {
    if (onMark && lat !== undefined && lon !== undefined && map.sections.some((s) => String(s) === String(id))) onMark({ lat, lon, section: Number(id) });
  };
  return (
    <View testID="clarity-map" style={{ borderBottomWidth: 1, borderBottomColor: palette.line }}>
      <MiniMap at={map.tiles} palette={palette} theme={map.theme} camera={start.camera} fit={start.fit} height={height} bare creditsChip waterLine={{ sections: map.sections, box: map.box, at: map.here }}
               highlight={map.sections} focus={map.sections.length > 0} selection="dim" marker={mark} onPressFeature={press} />
      {mark !== null && onMark && (
        <Pressable testID="clarity-off" onPress={() => onMark(null)} accessibilityRole="button" accessibilityLabel={W.off} {...hitProps({ w: 36, h: 36 })}
                   style={{ position: "absolute", right: SPACE.s3, top: SPACE.s3, ...cardFace(palette), width: 36, height: 36, alignItems: "center", justifyContent: "center" }}>
          <Icon name="close" colour={palette.ink} size={20} />
        </Pressable>
      )}
      {mark === null && map.sections.length > 0 && (
        <View pointerEvents="none" style={{ position: "absolute", left: SPACE.s3, top: SPACE.s3, ...cardFace(palette), paddingHorizontal: SPACE.s3, paddingVertical: SPACE.s2 }}>
          <Text {...LABEL_PROPS} testID="clarity-where" style={{ ...TYPE.metaBold, color: palette.ink }}>{W.where}</Text>
        </View>
      )}
    </View>
  );
}

export function Drops({ palette, picked, onPick, under }: { palette: Palette; picked: number | null; onPick: ((n: number) => void) | null; /** large text or a narrow window: an answer a row */ under: boolean }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={W.title} {...radioKeyProps()} style={under ? undefined : { flexDirection: "row", marginHorizontal: -SPACE.s2 }}>
      {CLARITY_ASKED.map((c) => {
        const on = picked === c.clarity, word = CLARITY.words[c.clarity - 1]!, faint = picked !== null && !on;
        return (
          <Pressable key={c.clarity} testID={`clarity-pick-${c.clarity}`} onPress={onPick ? () => onPick(c.clarity) : undefined} aria-disabled={!onPick} accessibilityRole="radio" accessibilityLabel={word} aria-checked={on} {...hitProps({ w: 50, h: 72 })}
                     style={under ? { flexDirection: "row", alignItems: "center", gap: SPACE.s3, minHeight: 52, paddingHorizontal: SPACE.s2, borderLeftWidth: 4, borderLeftColor: on ? palette.accent : "transparent" }
                       : { flex: 1, minWidth: 0, alignItems: "center", gap: SPACE.s1, paddingVertical: SPACE.s2, borderBottomWidth: 4, borderBottomColor: on ? palette.accent : "transparent" }}>
            <View style={{ opacity: faint ? 0.45 : 1 }}><ClarityDrop palette={palette} clarity={{ steps: palette.clarity }} step={0} fill={c.fill} size={under ? 36 : 44} /></View>
            <Text {...LABEL_PROPS} numberOfLines={2} style={{ ...(under ? TYPE.body : TYPE.metaSemi), color: faint ? palette.sub : palette.ink, textAlign: under ? "left" : "center" }}>{word}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** one thing that may be added: its sign (or the photo itself), its small name, and what it holds */
function Tile({ palette, id, icon, name, value, empty, first, under, onPress }: {
  palette: Palette; id: string; icon: ReactNode; name: string; value: string; empty: boolean; first: boolean; under: boolean; onPress: (() => void) | undefined;
}) {
  return (
    <Pressable testID={`clarity-${id}`} onPress={onPress} aria-disabled={!onPress} accessibilityRole="button" accessibilityLabel={`${name}: ${value}`} {...hitProps({ w: 90, h: 88 })}
               style={under ? { flexDirection: "row", alignItems: "center", gap: SPACE.s3, minHeight: 64, borderTopWidth: first ? 0 : 1, borderTopColor: palette.line }
                 : { flex: 1, minWidth: 0, gap: SPACE.s1, paddingLeft: first ? 0 : SPACE.s3, borderLeftWidth: first ? 0 : 1, borderLeftColor: palette.line }}>
      <View style={{ width: THUMB, height: THUMB, justifyContent: "center" }}>{icon}</View>
      <View style={under ? { flex: 1 } : undefined}>
        <Text {...LABEL_PROPS} style={{ ...TYPE.small, color: palette.sub }}>{name}</Text>
        <Text {...LABEL_PROPS} testID={`clarity-${id}-value`} style={{ ...TYPE.bodyStrong, color: empty ? palette.accent : palette.ink }}>{value}</Text>
      </View>
    </Pressable>
  );
}

function DayRows({ palette, back, onPick }: { palette: Palette; back: number; onPick: (n: number) => void }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={W.day} {...radioKeyProps()}>
      {Array.from({ length: CLARITY_BACK + 1 }, (_, n) => {
        const on = n === back, words = claritySeen(now(), n).words;
        return (
          <Pressable key={n} testID={`clarity-day-${n}`} onPress={() => onPick(n)} accessibilityRole="radio" accessibilityLabel={words} aria-checked={on} {...hitProps({ w: 200, h: 48 })}
                     style={{ minHeight: 48, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderTopWidth: n ? 1 : 0, borderTopColor: palette.line }}>
            <Text style={{ ...(on ? TYPE.bodyStrong : TYPE.body), color: palette.ink }}>{words}</Text>
            {on && <Icon name="check" colour={palette.accent} size={20} />}
          </Pressable>
        );
      })}
    </View>
  );
}

const photoUri = (p: string) => ({ uri: `data:image/webp;base64,${p}` });

/** what a saved visit already says: its B.C. day, and its place, which can be taken off */
export interface ClarityStart { readonly day: string; readonly mark: Mark | null }

export function ClarityMenu({ palette, open, picked, sender, place, takePhoto, map, start = null, onClose, onBusy, onSent }: {
  palette: Palette; open: boolean; /** the drop pressed */ picked: number; sender: ClaritySender; place: ClarityPlace; takePhoto: ClarityPhotoPort | null; map: ClarityMap | null;
  start?: ClarityStart | null; onClose: () => void; /** it is being sent, or no longer */ onBusy?: (busy: boolean) => void; /** it is on its way, or kept: what the reader is told */ onSent: (words: string) => void;
}) {
  const [view, setView] = useState<View_>(null), /** the day itself, so midnight does not move it; null: today */ [day, setDay] = useState<string | null>(start?.day ?? null), [mark, setMark] = useState<Mark | null>(start?.mark ?? null);
  const [by, setBy] = useState<By>("card"), [typed, setTyped] = useState("");
  const [photo, setPhoto] = useState<string | null>(null), [adding, setAdding] = useState(false), [photoError, setPhotoError] = useState<string | null>(null), asked = useRef(false);
  const { state, send } = useClaritySend(sender, place), sending = state.kind === "sending";
  const told = useRef(onSent);
  told.current = onSent;
  useEffect(() => {
    if (state.kind === "sent" || state.kind === "queued") told.current(state.kind === "queued" && !state.kept ? W.memory : state.kind === "queued" && state.offline ? W.queued : W.sent);
  }, [state]);
  const busy = useRef(onBusy);
  busy.current = onBusy;
  useEffect(() => { busy.current?.(sending); }, [sending]);
  const m = measureOf(by, typed), depth = m === "bad" ? null : m;
  const back = day === null ? 0 : clarityBack(day, now()) ?? CLARITY_BACK + 1, seen = claritySeen(now(), back);   // the day drawn is the day sent, past midnight too
  const [first] = useState(start);
  // (T1698) an update's restart waits while something is filled in
  useDraft(!!typed || photo !== null || day !== (first?.day ?? null) || mark !== (first?.mark ?? null));
  // the keyboard over the depth's box: the page gets its height as foot room, and is scrolled to its end, where the box is
  const sheet = useRef<ViewInstance | null>(null), page = useRef<ScrollViewInstance | null>(null), room = useKeyboardRoom(sheet, view === "depth");
  const under = useStackedRows(), grown = useCappedScale(), height = useWindowDimensions().height;
  const add = (from: PhotoSource) => {
    if (!takePhoto || asked.current) return;
    asked.current = true; setAdding(true); setPhotoError(null);
    takePhoto(from).then((p) => { if (p) { setPhoto(p); setView(null); } }, (e: unknown) => { reportFailure(e); setPhotoError(photoFailed(e)); })
      .finally(() => { asked.current = false; setAdding(false); });
  };
  // a number that can't be one is not kept: the tile says "Add" again, and Send never waits on it
  const leave = () => { if (view === "depth" && m === "bad") setTyped(""); setView(null); };
  useBackLayer(open && view !== null, leave);
  const word = CLARITY.words[picked - 1]!, tile = { palette, under }, go = (o: View_) => (sending ? undefined : () => setView(o));
  const sign = (icon: "calendar" | "camera" | "arrowDown") => <Icon name={icon} colour={palette.sub} size={24} />;
  const title = view === "day" ? W.day : view === "photo" ? W.photo : view === "depth" ? W.depth : word;
  return (
    <Sheet open={open} onClose={() => { leave(); onClose(); }} title={title} palette={palette} done="close"
           icon={view ? <Pressable testID="clarity-back" onPress={leave} accessibilityRole="button" accessibilityLabel={W.back} {...hitProps({ w: 28, h: 28 })} style={{ width: 28, height: 28, alignItems: "center", justifyContent: "center" }}><Icon name="back" colour={palette.accent} size={24} /></Pressable>
             : <ClarityDrop palette={palette} clarity={{ steps: palette.clarity }} step={0} fill={CLARITY_ASKED.find((a) => a.clarity === picked)!.fill} size={28} />}>
      <View ref={sheet}>
        {/* the menu stays drawn under what a tile opened: the room keeps its size, and the map where the reader left it */}
        <View testID="clarity-menu" {...(view ? { "aria-hidden": true, importantForAccessibility: "no-hide-descendants" as const, pointerEvents: "none" as const } : {})} style={{ maxHeight: height * SHEET_BODY_CAP + SPACE.s4 }}>
          {map && <WhereMap palette={palette} map={map} mark={mark} onMark={sending ? null : setMark} />}
          <ScrollView style={{ flexShrink: 1, flexGrow: 0 }} contentContainerStyle={{ padding: SPACE.s4 }}>
            <View style={under ? undefined : { flexDirection: "row" }}>
              <Tile {...tile} id="day" first icon={sign("calendar")} name={W.day} value={back ? seen.words : W.today} empty={false} onPress={go("day")} />
              {takePhoto && <Tile {...tile} id="photo" first={false} name={W.photo} value={photo ? W.added : W.add} empty={!photo} onPress={go("photo")}
                                  icon={photo ? <Image source={photoUri(photo)} accessibilityLabel={W.photo} style={{ width: THUMB, height: THUMB }} /> : sign("camera")} />}
              <Tile {...tile} id="depth" first={false} icon={sign("arrowDown")} name={W.depth} value={depth ? ("cm" in depth ? `${depth.cm} ${W.cm}` : `${depth.ntu} ${W.ntu}`) : W.add} empty={!depth} onPress={go("depth")} />
            </View>
          </ScrollView>
          <View style={{ paddingHorizontal: SPACE.s4, gap: SPACE.s2 }}>
            {state.kind === "refused" && <Text testID="clarity-refused" accessibilityRole="alert" style={{ ...TYPE.metaBold, color: palette.ink }}>{W.refused}</Text>}
            <Button palette={palette} label={sending ? W.sending : W.send} busy={sending} testID="clarity-send" onPress={adding ? undefined : () => send({ clarity: picked, seen: day ?? seen.day, measured: depth, photo, mark })} />
          </View>
        </View>
        {view !== null && <ScrollView ref={page} testID="clarity-view" onContentSizeChange={room ? () => page.current?.scrollToEnd({ animated: false }) : undefined} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: -SPACE.s1, backgroundColor: palette.card }} contentContainerStyle={{ padding: SPACE.s4, paddingBottom: SPACE.s4 + room, gap: SPACE.s4 }} keyboardShouldPersistTaps="handled">
          {view === "day" && <DayRows palette={palette} back={back} onPick={(n) => { setDay(n ? claritySeen(now(), n).day : null); setView(null); }} />}
          {view === "photo" && <>
            {photo && <Image testID="clarity-photo-whole" source={photoUri(photo)} accessibilityLabel={W.photo} resizeMode="contain" style={{ width: "100%", height: 240 }} />}
            {adding ? <Text testID="clarity-photo-adding" style={{ ...TYPE.body, color: palette.sub }}>{PHOTO_WORDS.adding}</Text> : (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: SPACE.s3 }}>
                {photo ? <Button palette={palette} kind="ghost" icon="close" label={PHOTO_WORDS.remove} testID="clarity-photo-remove" onPress={() => { setPhoto(null); setView(null); }} /> : <>
                  <Button palette={palette} kind="ghost" icon="camera" label={PHOTO_WORDS.cameraShort} a11yLabel={PHOTO_WORDS.camera} testID="clarity-photo-camera" onPress={() => add("camera")} />
                  <Button palette={palette} kind="ghost" icon="image" label={PHOTO_WORDS.libraryShort} a11yLabel={PHOTO_WORDS.library} testID="clarity-photo-library" onPress={() => add("library")} />
                </>}
              </View>
            )}
            <Text style={{ ...TYPE.meta, color: palette.sub }}>{W.photoNote}</Text>
            {photoError !== null && <View>
              <Text testID="clarity-photo-error" accessibilityRole="alert" style={{ ...TYPE.meta, color: palette.ink }}>{photoError}</Text>
              <OpenSettings palette={palette} line={photoError} inset={0} />
            </View>}
          </>}
          {view === "depth" && <>
            <SoftSwitch palette={palette} label={W.by} testID="clarity-by" options={(["card", "meter"] as const).map((k) => ({ key: k, label: W[k], on: by === k, onPress: () => { setBy(k); setTyped(""); } }))} />
            <Text style={{ ...TYPE.body, color: palette.ink }}>{by === "card" ? W.cardHow : W.meterHow}</Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2 }}>
              <TextInput maxFontSizeMultiplier={CAPPED_SCALE} testID="clarity-number" value={typed} onChangeText={setTyped} inputMode="decimal" maxLength={6} accessibilityLabel={by === "card" ? W.cardHow : W.meterHow}
                         style={{ ...TYPE.name, color: palette.ink, borderWidth: 1.5, borderColor: palette.ink, borderRadius: palette.r.box, paddingHorizontal: SPACE.s3, paddingVertical: SPACE.s1, minHeight: 48, width: 96 * grown }} />
              <Text style={{ ...TYPE.body, color: palette.ink }}>{by === "card" ? W.cm : W.ntu}</Text>
              {m === "bad" && <Text testID="clarity-bad" style={{ ...TYPE.metaBold, color: palette.ink }}>{W.bad[by]}</Text>}
            </View>
          </>}
        </ScrollView>}
      </View>
    </Sheet>
  );
}
