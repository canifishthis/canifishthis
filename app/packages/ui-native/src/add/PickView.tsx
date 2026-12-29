/**
 * (T1315) Pick on the map, for the add page: tap the water (the whole water lights, `pickedWater`) and the exact place
 * (a tap on the water is the place too); `only` narrows it to Move the pin ("point") or to the water ("water").
 */
import { View } from "react-native";
import { labelled, ADD_SPOT_WORDS as W, latLon, SPOT_CAPTURE_WORDS as CW, type SectionKey } from "@app/core";
import type { SectionId, WaterSource } from "@app/data";
import type { Camera, TileEndpoints } from "@app/map";
import { useNearWaters, type AddSpotApi } from "@app/ui";
import { Text } from "../Text";
import { Button } from "../Button";
import { ErrorState } from "../ErrorState";
import { MapScreen } from "../MapScreen";
import { NearWaters } from "./NearWaters";
import { useGroundMap } from "../shell/MapGround";
import { TYPE } from "../type";
import type { Palette } from "../theme";

export function PickView({ palette, add, only, source, tiles, theme, camera }: {
  palette: Palette; add: AddSpotApi; only: "both" | "point" | "water";
  source: Pick<WaterSource, "waterFor" | "water">; tiles: TileEndpoints; theme: string; camera: Camera;
}) {
  const wantsWater = only !== "point";
  const wantsPoint = only !== "water";
  const p = add.point;
  // (T1378) satellite online, or over a saved corridor offline: the app's one ground and its Layers button
  const ground = useGroundMap();
  const start: Camera = p ? { lat: p.lat, lon: p.lon, zoom: add.placeZoom ?? Math.max(camera.zoom, 14) } : camera;
  // (T1984) the nearest named waters, to pick with no tap on the map
  const near = useNearWaters(source, wantsWater ? p : null);
  const title = only === "point" ? W.pickPointMove : add.water === null && wantsWater ? (near.rows.length ? W.pickWaterOrBelow : W.pickWater) : W.pickPoint;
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
      <MapScreen at={tiles} palette={palette} theme={theme} camera={start} view="plain" {...ground}
                 onPressFeature={onFeature}
                 onMapPoint={wantsPoint ? (lat, lon) => add.pickPoint({ lat, lon }) : undefined}
                 highlight={add.water ? add.water.lit : []} marker={p}
                 nearest={wantsWater && p ? { at: p, seen: near.seen } : undefined} />
      <View style={{ backgroundColor: palette.card, borderTopWidth: 1, borderTopColor: palette.line, padding: 16, gap: 12 }}>
        <View style={{ gap: 3 }}>
          <Text accessibilityRole="header" style={{ ...TYPE.name, fontSize: 17, color: palette.ink }}>{title}</Text>
          {wantsWater && <Text testID="add-pick-chose" style={{ ...TYPE.bodyStrong, fontSize: 13.5, color: palette.accent }}>
            {add.water ? labelled(W.pickChose, add.water.name ?? W.unnamedWater) : W.pickNoWater}</Text>}
          {p && <Text style={{ ...TYPE.small, color: palette.sub }}>{latLon(p)}</Text>}
          {/* (T2038) said here, before the water is picked, as the main map says it: the pin may stand on another river */}
          {add.placeLine !== null && <Text testID="add-pick-rough" accessibilityRole="alert" style={{ ...TYPE.small, color: palette.ink }}>{add.placeLine}</Text>}
          {add.pickError !== null && <ErrorState palette={palette} message={add.pickError} />}
          {advancing && !ready && <Text testID="add-pick-need" style={{ ...TYPE.small, color: palette.sub }}>{W.pickNeed}</Text>}
        </View>
        <NearWaters palette={palette} rows={near.rows} water={add.water} onPick={(section) => void add.pickWater(source, section)} />
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Button palette={palette} label={CW.cancel} kind="ghost" onPress={add.cancelPick} />
          <Button palette={palette} label={advancing ? W.next : only === "point" ? W.coordsUse : W.pickUseWater} testID="add-pick-use"
                  onPress={ready ? () => (advancing ? add.pickDone() : add.setView({ kind: "steps" })) : undefined} />
        </View>
      </View>
    </View>
  );
}
