/**
 * (T1315) Pick on the map, for the add page: tap the water (the whole water lights, `pickedWater`) and the exact place
 * (a tap on the water is the place too); `only` narrows it to Move the pin ("point") or to the water ("water").
 */
import { useState } from "react";
import { View } from "react-native";
import { labelled, ADD_SPOT_WORDS as W, latLon, SPOT_CAPTURE_WORDS as CW, type SectionKey } from "@app/core";
import type { SectionId, WaterSource } from "@app/data";
import type { Camera, TileEndpoints } from "@app/map";
import type { AddSpotApi, StartWater } from "@app/ui";
import { Text } from "../Text";
import { Button } from "../Button";
import { ErrorState } from "../ErrorState";
import { MapScreen } from "../MapScreen";
import { useGroundMap } from "../shell/MapGround";
import { TYPE } from "../type";
import type { Palette } from "../theme";

export function PickView({ palette, add, only, source, tiles, theme, camera, page }: {
  palette: Palette; add: AddSpotApi; only: "both" | "point" | "water";
  source: Pick<WaterSource, "waterFor" | "water">; tiles: TileEndpoints; theme: string; camera: Camera;
  /** (T2099) the water whose own page asked: the map opens where that page was */
  page: StartWater | null;
}) {
  const wantsWater = only !== "point";
  const wantsPoint = only !== "water";
  const p = add.point;
  // (T1378) satellite online, or over a saved corridor offline: the app's one ground and its Layers button
  const ground = useGroundMap();
  const start: Camera = p ? { lat: p.lat, lon: p.lon, zoom: add.placeZoom ?? Math.max(camera.zoom, 14) }
    : page?.at ? { ...page.at, zoom: Math.max(camera.zoom, 13) } : camera;
  // framed as it opens, with no place yet; a place tapped then moves nothing
  const [fit] = useState(() => (p === null && page?.box ? { key: "page", bbox: page.box, refine: false, maxZoom: 14 } : null));
  const title = only === "point" ? W.pickPointMove : add.water === null && wantsWater ? W.pickWater : W.pickPoint;
  const ready = (!wantsWater || add.water !== null) && (!wantsPoint || p !== null);
  // from step 1 a point is waiting for its water: Next goes to step 2, and waits for one
  const advancing = add.nav.step === 1;
  // a tap on the water names it, and (where the map says where) is the place as well
  const onFeature = (_layer: string, featureId: SectionKey, lat?: number, lon?: number) => {
    if (!wantsWater) return;
    void add.pickWater(source, Number(featureId) as SectionId);
    if (wantsPoint && lat !== undefined && lon !== undefined) add.pickPoint({ lat, lon });
  };
  return (
    <View style={{ flex: 1 }}>
      <MapScreen at={tiles} palette={palette} theme={theme} camera={start} view="plain" {...ground} fit={fit}
                 onPressFeature={onFeature}
                 onMapPoint={wantsPoint ? (lat, lon) => add.pickPoint({ lat, lon }) : undefined}
                 highlight={add.water ? add.water.lit : []} marker={p} />
      <View style={{ backgroundColor: palette.card, borderTopWidth: 1, borderTopColor: palette.line, padding: 16, gap: 12 }}>
        <View style={{ gap: 3 }}>
          <Text accessibilityRole="header" style={{ ...TYPE.name, fontSize: 17, color: palette.ink }}>{title}</Text>
          {wantsWater && <Text testID="add-pick-chose" style={{ ...TYPE.bodyStrong, fontSize: 13.5, color: palette.accent }}>
            {add.water ? labelled(W.pickChose, add.water.name ?? W.unnamedWater) : W.pickNoWater}</Text>}
          {p && <Text style={{ ...TYPE.small, color: palette.sub }}>{latLon(p)}</Text>}
          {/* (T2038) said here, before the water is picked, as the main map says it: the pin may stand on another river */}
          {add.placeLine !== null && <Text testID="add-pick-rough" accessibilityRole="alert" style={{ ...TYPE.small, color: palette.ink }}>{add.placeLine}</Text>}
          {add.pickError !== null && <ErrorState palette={palette} message={add.pickError} />}
          {advancing && add.water === null && <Text testID="add-pick-need" style={{ ...TYPE.small, color: palette.sub }}>{W.pickNeed}</Text>}
        </View>
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Button palette={palette} label={CW.cancel} kind="ghost" onPress={add.cancelPick} />
          <Button palette={palette} label={advancing ? W.next : only === "point" ? W.coordsUse : W.pickUseWater} testID="add-pick-use"
                  onPress={ready ? () => (advancing ? add.pickDone() : add.setView({ kind: "steps" })) : undefined} />
        </View>
      </View>
    </View>
  );
}
