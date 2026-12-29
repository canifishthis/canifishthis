/**
 * (T1315, owner 2026-11-30: design B) ADDING A SPOT: its own page, three steps — 1 Where · 2 The spot · 3 This visit —
 * with a step bar. Top-left is Cancel on step 1 and Back on 2 and 3; back (‹, the system's, the iOS edge swipe) walks the
 * steps and never loses what was typed (`useAddSpot` holds it all; this only draws one step at a time). The long press
 * on the map enters at step 2 with the pin set; "Add a visit" on a spot's page, and "+ Visit" on step 1, at step 3.
 * It replaces SpotCapture's steps and the Spots list's unfolding Add rows.
 */
import { useEffect, useRef } from "react";
import { AppState, View, KeyboardAvoidingView, Platform } from "react-native";
import { PageScroll } from "../PageScroll";
import { ADD_SPOT_WORDS as W, addBackIsCancel, type LatLon } from "@app/core";
import type { WaterSource } from "@app/data";
import { spotLabel, type Spot, type HydatDaily, type WeatherSource, type Folder } from "@app/data/spots";
import { useAddSpot, type DraftStore, type Fix, type SpotDraft, type StartWater, type Locate, type SpotPhotos } from "@app/ui";
import type { Camera, TileEndpoints } from "@app/map";
import { Text } from "../Text";
import { Pressable } from "../Pressable";
import { Button } from "../Button";
import { ErrorState } from "../ErrorState";
import { Icon } from "../icons";
import { Confirm } from "../spot/Confirm";
import { ParkingPick } from "../spot/ParkingPick";
import { TYPE } from "../type";
import { LoadingState } from "../LoadingState";
import { hitProps } from "../regs/hit";
import { GUTTER, type Palette } from "../theme";
import { StepBar } from "./StepBar";
import { WhereStep } from "./WhereStep";
import { SpotStep } from "./SpotStep";
import { VisitStep } from "./VisitStep";
import { CoordsView } from "./CoordsView";
import { PickView } from "./PickView";
import { useResumed } from "../shell/useResumed";

export interface AddSpotProps {
  /** (T901) the web notice's "Join the test" emails this contact address */
  contact?: string | null;
  source: WaterSource;
  weather?: WeatherSource;
  /** The live index, so the estimate is frozen as the reader saw it. */
  feed?: { index(): Promise<any> };
  tiles: TileEndpoints;
  palette: Palette;
  theme: string;
  camera: Camera;
  /** The point the page was started at (a long press), or none. */
  at?: (LatLon & { accuracy?: number }) | null;
  /** (T2099) a water whose own page asked: picked, the map on it */
  startWater?: StartWater | null;
  /** A visit to this saved spot: opens at step 3. */
  visitOf?: string | null;
  spots: readonly Spot[];
  locate?: Locate | null;
  /** The map's last known fix, if held (orders the saved spots without a read). */
  lastFix?: Fix | null;
  loadFolders?: () => Folder[];
  photos?: SpotPhotos;
  history?: { hydat?: HydatDaily; online?: () => boolean };
  onCancel: () => void;
  /** (T1731) see `useAddSpot`: a tapped alert or link asks before it leaves unsaved work */
  leaveGate?: { current: ((go: () => void) => boolean) | null };
  onAllSpots: () => void;
  /** Awaited: a rejection is shown and the page stays open (P01). */
  onSaved: (spot: Spot) => void | Promise<void>;
  /** (T1658) a visit to a saved spot: the change to it (`useSpots.patch`) */
  onVisitSaved: (id: string, change: (spot: Spot) => Spot) => void | Promise<void>;
  /** (T2039) an unfinished spot to go on with, and where one is kept */
  resume?: SpotDraft | null;
  draftStore?: DraftStore | null;
}

/** (T1423) The phone's add page; the shipped web never loads this file (`spotParts.web.tsx` draws the notice). */
export function AddSpot(props: AddSpotProps) {
  const { palette, tiles, theme, camera, source } = props;
  const locate = props.locate ?? null;
  // the app came back to the front: the location permission is read again (the reader may have changed it in Settings)
  const resumed = useResumed();
  const add = useAddSpot({
    source, weather: props.weather, feed: props.feed, photos: props.photos, history: props.history,
    at: props.at ?? null, startWater: props.startWater ?? null, visitOf: props.visitOf ?? null, spots: props.spots, locate, resumed, lastFix: props.lastFix ?? null,
    ...(props.loadFolders ? { loadFolders: props.loadFolders } : {}),
    onSaved: props.onSaved, onVisitSaved: props.onVisitSaved, onCancel: props.onCancel, onAllSpots: props.onAllSpots,
    resume: props.resume ?? null, draftStore: props.draftStore ?? null,
    ...(props.leaveGate ? { leaveGate: props.leaveGate } : {}),
  });
  // (T2087) another app comes in front (the phone's Settings, a call): Android may take this page away, or end the app
  const away = useRef(add.away);
  away.current = add.away;
  useEffect(() => {
    const sub = AppState.addEventListener("change", (st) => { if (st === "background" || st === "active") away.current(st === "background"); });
    return () => sub.remove();
  }, []);
  const { nav, view } = add;

  // the maps the page shows over its steps (each hands back to the steps)
  if (view.kind === "pick")
    return <PickView palette={palette} add={add} only={view.only} source={source} tiles={tiles} theme={theme} camera={camera} page={props.startWater ?? null} />;
  if (view.kind === "parking")
    return <ParkingPick palette={palette} tiles={tiles} theme={theme}
                        camera={{ ...(add.parking ?? add.point ?? camera), zoom: 15 }} point={add.parking}
                        onPoint={add.setParking} onCancel={add.cancelPick}
                        onUse={() => add.setView({ kind: "steps" })} />;
  if (add.cap.busy) return <Busy palette={palette} label={W.reading} />;

  const cancelWord = addBackIsCancel(nav);
  const visitSave = nav.visitOf !== null;
  const stepTitle = (
    <>
      <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: GUTTER, paddingTop: 12, paddingBottom: 4, gap: 8 }}>
        <Pressable {...hitProps({ w: 80, h: 44 })} onPress={view.kind === "steps" ? (cancelWord ? add.cancel : add.back) : add.back}
                   accessibilityRole="button" accessibilityLabel={cancelWord && view.kind === "steps" ? W.cancel : W.back}
                   testID="add-back" style={{ minHeight: 44, minWidth: 44, justifyContent: "center", flexDirection: "row", alignItems: "center", gap: 2 }}>
          <Icon name={cancelWord && view.kind === "steps" ? "close" : "back"} colour={palette.accent} size={20} />
          <Text style={{ ...TYPE.bodyStrong, color: palette.accent }}>{cancelWord && view.kind === "steps" ? W.cancel : W.back}</Text>
        </Pressable>
        <Text accessibilityRole="header" style={{ ...TYPE.name, color: palette.ink, flex: 1, textAlign: "center", paddingRight: 80 }}>
          {visitSave ? W.visitTitle : W.title}</Text>
      </View>
      {/* (T2097, owner 2026-12-28 "A: Name on top") a visit has no steps: its spot is named, above the scroll */}
      {!visitSave ? <StepBar palette={palette} step={nav.step} /> : add.target && (
        <View testID="add-visit-spot" style={{ paddingHorizontal: GUTTER, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: palette.line }}>
          <Text numberOfLines={2} style={{ ...TYPE.screen, color: palette.ink }}>{spotLabel(add.target)}</Text>
          {add.target.waterName && add.target.waterName !== spotLabel(add.target) ? <Text numberOfLines={1} style={{ ...TYPE.small, color: palette.sub }}>{add.target.waterName}</Text> : null}
        </View>
      )}
    </>
  );

  return (
    // (T2121) an iPhone's page is not lifted, as a spot's own page: the bar on the keyboard carries Save, and the scroll clears both by itself. A lift
    // here put the page's own row back over the line being typed (it left out the room at the top of the screen, which this page starts under)
    <KeyboardAvoidingView behavior={Platform.select({ ios: undefined, default: "height" as const })} style={{ flex: 1, backgroundColor: palette.card }} testID="add-page">
      {stepTitle}
      {/* above the scroll, so it is seen however far the page is scrolled and with the keyboard up */}
      {add.asking && <View style={{ paddingHorizontal: GUTTER, paddingTop: visitSave ? 12 : 0 }}><Confirm palette={palette} kind={add.losing} onCancel={add.keepAdding} onConfirm={add.discard} /></View>}
      {add.skipping && <Confirm palette={palette} kind="skip" onCancel={add.keepVisit} onConfirm={() => void add.skipAnyway()} />}
      {/* (T2121) a new scroll per step: each opens at its top */}
      <PageScroll key={view.kind === "coords" ? "coords" : nav.step} testID="add-scroll" automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
                  contentContainerStyle={{ padding: GUTTER, paddingTop: 12, gap: 18, paddingBottom: 40 }}>
        {view.kind === "coords" ? <CoordsView palette={palette} add={add} tiles={tiles} theme={theme} />
          : nav.step === 1 ? <WhereStep palette={palette} add={add} photoStore={props.photos?.store} />
          : nav.step === 2 ? <SpotStep palette={palette} add={add} tiles={tiles} theme={theme} locate={locate} onNext={add.next} />
          : add.gone ? <ErrorState palette={palette} size="body" message={W.spotGone} />
          : <VisitStep palette={palette} add={add} photoStore={props.photos?.store}
                       saveLabel={visitSave ? W.saveVisit : W.save} onSave={() => void add.save()} />}
        {add.cap.error ? <ErrorState palette={palette} message={add.cap.error} /> : null}
        {add.noPoint ? <ErrorState palette={palette} message={add.noPoint} /> : null}
      </PageScroll>
      {view.kind === "steps" && nav.step === 2 && (
        <View style={{ padding: GUTTER, borderTopWidth: 1, borderTopColor: palette.line }}>
          <Button palette={palette} label={W.next} onPress={add.next} testID="add-next" />
        </View>
      )}
      {view.kind === "steps" && nav.step === 3 && !add.gone && (
        <View style={{ flexDirection: "row", gap: 10, padding: GUTTER, borderTopWidth: 1, borderTopColor: palette.line }}>
          {/* (T1317 E) a new spot may be saved with no visit; a visit to a saved spot has nothing to skip to */}
          {add.canSkip && (
            <View style={{ flex: 1 }}>
              <Button palette={palette} kind="ghost" label={W.skip} a11yLabel={W.skipLabel} onPress={() => void add.skip()}
                      busy={add.cap.busy} testID="add-skip" />
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Button palette={palette} label={visitSave ? W.saveVisit : W.save} onPress={() => void add.save()} busy={add.cap.busy || add.cap.photos.busy} testID="add-save" />
          </View>
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

function Busy({ palette, label }: { palette: Palette; label: string }) {
  return (
    <LoadingState palette={palette} size={96} label={label}
                  style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 14, backgroundColor: palette.card }}>
      <Text style={{ ...TYPE.small, color: palette.sub }}>{label}…</Text>
    </LoadingState>
  );
}
