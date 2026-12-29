/**
 * (T1572, owner 2026-12-14: "B: map first, full screen") A SHARED SPOT'S LINK, OPENED IN THE APP: the place drawn on the map with its
 * pin, then the spot as the sender made it (name, note, day, and the visits when the sender included them) and the question "Add this
 * spot to your spots?". Nothing is saved before the reader says yes. A spot with the same name at the same place already saved is
 * said, and the answer is "Add anyway" or "Not now". A link that could not be read (`spot` null) says so in one plain line.
 * The words are core's (`SPOT_LINK_WORDS`).
 */
import { useEffect, useRef, useState } from "react";
import { Modal, ScrollView, View } from "react-native";
import { SPOT_LINK_WORDS as W, reportFailure, spotLinkDay, spotLinkPlace, spotLinkVisit, starsText, type SharedSpot } from "@app/core";
import { useBackLayer } from "@app/ui";
import type { TileEndpoints } from "@app/map";
import { Button } from "../Button";
import { MapScreen } from "../MapScreen";
import { ModalBack } from "../ModalBack";
import { Sheet } from "../Sheet";
import { Text } from "../Text";
import { TYPE } from "../type";
import { GUTTER, SPACE, type Palette } from "../theme";

/** the visits listed before "and N more" */
const LISTED = 5;

function Facts({ spot, palette }: { spot: SharedSpot; palette: Palette }) {
  const day = spotLinkDay(spot.date);
  const row = (label: string, value: string, id: string) => (
    <View key={id} style={{ gap: SPACE.s1 }} testID={`spot-link-${id}`}>
      <Text style={{ ...TYPE.small, color: palette.sub }}>{label}</Text>
      <Text style={{ ...TYPE.body, color: palette.ink }} selectable>{value}</Text>
    </View>);
  const shown = spot.visits.slice(-LISTED).reverse();
  return (
    <View style={{ gap: SPACE.s3 }}>
      {row(W.placeLabel, spotLinkPlace(spot), "place")}
      {spot.waterName ? row(W.waterLabel, spot.waterName, "water") : null}
      {spot.parking ? row(W.parkingLabel, spotLinkPlace(spot.parking), "parking") : null}
      {spot.note !== "" ? row(W.noteLabel, spot.note, "note") : null}
      {day !== "" ? row(W.dayLabel, day, "day") : null}
      {spot.visits.length > 0 ? (
        <View style={{ gap: SPACE.s1 }} testID="spot-link-visits">
          <Text style={{ ...TYPE.small, color: palette.sub }}>{W.visitsHeading(spot.visits.length)}</Text>
          {shown.map((v, i) => (
            <Text key={`${i}-${v.at}`} style={{ ...TYPE.body, color: palette.ink }} selectable>
              {spotLinkVisit(v, starsText)}
            </Text>))}
          {spot.visits.length > LISTED ? <Text style={{ ...TYPE.small, color: palette.sub }}>{W.visitsMore(spot.visits.length - LISTED)}</Text> : null}
          <Text style={{ ...TYPE.small, color: palette.sub }}>{W.visitsApp}</Text>
        </View>) : null}
    </View>
  );
}

export function SpotLinkSheet({ spot, duplicate, palette, tiles, theme, onAdd, onClose, stay = false }: {
  /** null: the link could not be read */
  spot: SharedSpot | null; duplicate: boolean; palette: Palette; tiles?: TileEndpoints; theme: string;
  onAdd: () => void | Promise<void>; onClose: () => void;
  /** the reader has work open (a new spot, an edit): Add saves and the screen stays; the sheet says "Spot added" and waits for OK */
  stay?: boolean;
}) {
  if (spot === null) {
    return (
      <Sheet open onClose={onClose} title={W.pageTitle} sub={null} palette={palette} dialog>
        <View style={{ gap: SPACE.s3, paddingHorizontal: GUTTER, paddingTop: SPACE.s2, paddingBottom: SPACE.s2 }} testID="spot-link-bad">
          <Text style={{ ...TYPE.body, color: palette.ink }}>{W.bad}</Text>
          <Button palette={palette} kind="ghost" label={W.ok} onPress={onClose} testID="spot-link-ok" />
        </View>
      </Sheet>);
  }
  return <LinkMap spot={spot} duplicate={duplicate} palette={palette} tiles={tiles} theme={theme} onAdd={onAdd} onClose={onClose} stay={stay} />;
}

/** The full-screen question; its back is the one back (`useBackLayer`), like Sheet's. */
function LinkMap({ spot, duplicate, palette, tiles, theme, onAdd, onClose, stay }: {
  spot: SharedSpot; duplicate: boolean; palette: Palette; tiles?: TileEndpoints; theme: string;
  onAdd: () => void | Promise<void>; onClose: () => void; stay: boolean;
}) {
  const requestClose = useBackLayer(true, onClose);
  // (review) one press saves one spot: a second tap while the save runs does nothing, and a failed save is said, not dropped
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [done, setDone] = useState(false);
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);
  const add = async () => {
    if (busy) return;
    setBusy(true); setFailed(false);
    try { await onAdd(); if (stay && alive.current) setDone(true); }
    catch (e) {
      reportFailure(new Error(`a shared spot could not be saved (${e instanceof Error ? e.name : "error"})`));   // never the place or the text
      if (alive.current) { setFailed(true); setBusy(false); }
    }
  };
  const name = spot.name || W.noName;
  return (
    <Modal visible animationType="none" onRequestClose={requestClose}>
      <ModalBack onBack={requestClose}>
        <View style={{ flex: 1, backgroundColor: palette.card }} testID="spot-link-map-first">
          {tiles ? <MapScreen at={tiles} palette={palette} theme={theme} camera={{ lat: spot.lat, lon: spot.lon, zoom: 13 }} view="plain" marker={{ lat: spot.lat, lon: spot.lon }} /> : <View style={{ flex: 1 }} />}
          <View style={{ backgroundColor: palette.card, borderTopWidth: 1, borderTopColor: palette.line, padding: SPACE.s4, gap: SPACE.s3, maxHeight: "62%" }}>
            {/* (T1983) the name scrolls with the rest: at the largest text a long one pushed "Not now" off a small phone */}
            <ScrollView testID="spot-link-scroll" style={{ flexShrink: 1 }} contentContainerStyle={{ gap: SPACE.s3 }}>
              <Text style={{ ...TYPE.name, color: palette.ink }} selectable testID="spot-link-name">{name}</Text>
              <Text style={{ ...TYPE.small, color: palette.sub }}>{done ? W.added : duplicate ? W.already : W.ask}</Text>
              <Facts spot={spot} palette={palette} />
            </ScrollView>
            {failed ? <Text style={{ ...TYPE.body, color: palette.ink }} testID="spot-link-failed">{W.addFailed}</Text> : null}
            <View style={{ gap: SPACE.s2 }}>
              {done ? <Button palette={palette} label={W.ok} onPress={onClose} testID="spot-link-done" /> : <>
                <Button palette={palette} label={duplicate ? W.addAnyway : W.add} onPress={() => { void add(); }} testID="spot-link-add" />
                <Button palette={palette} kind="ghost" label={W.later} onPress={onClose} testID="spot-link-later" /></>}
            </View>
          </View>
        </View>
      </ModalBack>
    </Modal>);
}
