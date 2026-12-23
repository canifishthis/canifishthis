/**
 * (T1560) THE MEMBERS' MAP: how the headline was determined where the panel could not answer — every gauge of the panel and its
 * route to the spot (`memberMap`, built in @app/ui). It decides nothing. Same map, tones and key as the donor map; no share
 * numbers, as there is no answer to take a share of.
 */
import { View } from "react-native";
import { CONDITIONS_WORDS, TRACE_WORDS } from "@app/core";
import type { TileEndpoints } from "@app/map";
import { useWindowClass, type MemberMapVM } from "@app/ui";
import { MiniMap } from "./MiniMap";
import { zoomButtonsShown } from "./MapRail";
import { DotGlyph, HereGlyph } from "./DonorMap";
import { donorTone } from "./DonorPanel";
import { Text } from "./Text";
import { TYPE } from "./type";
import { SPACE, type Palette } from "./theme";

export function MemberMap({ vm, palette, at, theme, height }: { vm: MemberMapVM; palette: Palette; at: TileEndpoints; theme: string; height: number }) {
  const tone = (row: number | null) => donorTone(palette, row, false);
  const zoomControls = zoomButtonsShown(useWindowClass());   // (T1510) as the Facts map: none on a phone-wide window
  const hasHere = vm.pins.some((p) => p.kind === "here");
  return (
    <View testID="member-map" style={{ gap: SPACE.s3 }}>
      <Text style={{ ...TYPE.kicker, color: palette.faint }}>{TRACE_WORDS.title.toUpperCase()}</Text>
      <MiniMap key={vm.key} at={at} palette={palette} theme={theme} camera={vm.camera} height={height} bare creditsChip view="conditions"
               groups={{ ownership: false, depth: false }} zoomControls={zoomControls}
               trace={{
                 key: vm.key + ":" + vm.routes.map((r) => r.path.length).join(","),
                 routes: vm.routes.map((r) => ({ role: r.role, tone: tone(r.row), path: r.path, from: r.from, to: r.to })),
                 pins: vm.pins.map((p) => ({ lat: p.lat, lon: p.lon, kind: p.kind, tone: tone(p.row), label: p.label, rank: p.rank, share: p.share, name: p.name })),
               }} />
      <View style={{ flexDirection: "row", gap: SPACE.s4, marginTop: -SPACE.s1 }}>
        {hasHere && (
          <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s1 }}>
            <HereGlyph fill={palette.accent} edge={palette.card} />
            <Text style={{ ...TYPE.meta, color: palette.sub }}>{CONDITIONS_WORDS.youAreHere}</Text>
          </View>
        )}
        <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s1 }}>
          <DotGlyph tone={palette.live} edge={palette.card} />
          <Text style={{ ...TYPE.meta, color: palette.sub }}>{TRACE_WORDS.gaugeDot}</Text>
        </View>
      </View>
    </View>
  );
}
