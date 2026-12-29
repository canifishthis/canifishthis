/** (T2120) The phone's: see `EdgeStrip.d.ts`. `collapsable={false}`: an empty view is flattened away, and then holds no press off the map. */
import type { ReactNode } from "react";
import { Platform, View } from "react-native";
import { edgeBackEnabled } from "@app/core";
import { MODAL_EDGE } from "./modalEdge";

export function EdgeStrip(): ReactNode {
  if (!edgeBackEnabled(Platform.OS)) return null;
  return <View testID="map-edge-strip" collapsable={false} style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: MODAL_EDGE }} />;
}
