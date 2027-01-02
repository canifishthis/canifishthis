/**
 * (T420, T476) THE MAP LAB: the switches of `lab.ts`, the first section of ui-native's Developer card (opened by a long
 * press on the credits chip in a development or staging build only). Every row names what it changes and what today's
 * map does, and the foot says when the map differs from today's. The card, its Modal and the one back (`useBackLayer`,
 * which this package cannot reach) are ui-native's `DeveloperCard` / `DeveloperModal`; flip, close, then pan.
 */
import { Switch, Text, View } from "react-native";
import { LAB_DEFAULT, setLab, useLab, type Lab } from "./lab";
import type { MapChrome } from "./map-props";
import { TEXT_GROWTH_CAP } from "./textCap";

const TEXT = "Archivo_400Regular", SEMI = "Archivo_600SemiBold";

const ROWS: readonly { key: keyof Lab; label: string; hint: string; on: Lab[keyof Lab]; off: Lab[keyof Lab] }[] = [
  { key: "pixelCap", label: "Pixel cap 2", hint: "fewer pixels filled (today: on)", on: true, off: false },
  { key: "prefetch", label: "Prefetch delta 2", hint: "closer placeholder tiles (today: 4)", on: 2, off: 4 },
  { key: "stateGapMs", label: "Colour batches ≥ 250 ms apart", hint: "fewer colour updates mid-glide (today: per tile)", on: 250, off: 0 },
  { key: "hideInvisible", label: "Skip invisible layers", hint: "layers drawn at opacity 0 left out (same look; today: on)", on: true, off: false },
  { key: "streamsOneBucket", label: "Streams in one bucket", hint: "stream tiles laid out once, not 4×", on: true, off: false },
  { key: "roads", label: "Basemap roads", hint: "test only: off hides roads", on: true, off: false },
  { key: "landuse", label: "Basemap greens", hint: "test only: off hides landuse", on: true, off: false },
  { key: "labels", label: "Labels", hint: "test only: off hides every label", on: true, off: false },
  { key: "holdLabels", label: "Labels wait while zooming", hint: "names come back when the map rests (today: on)", on: true, off: false },
  { key: "waterNames", label: "Water names", hint: "test only: off hides lake and stream names", on: true, off: false },
  { key: "placeNames", label: "Place names", hint: "test only: off hides towns, islands, the sea", on: true, off: false },
  { key: "roadNames", label: "Road and POI names", hint: "test only: off hides the basemap's other labels", on: true, off: false },
  { key: "areaNames", label: "Area names", hint: "test only: off hides parks, reserves, closures, units", on: true, off: false },
  { key: "gaugePills", label: "Gauge pills", hint: "test only: off hides the gauges' readings", on: true, off: false },
  { key: "marks", label: "Water marks", hint: "test only: off hides route arrows, flow arrows, obstacles", on: true, off: false },
  { key: "paintDefault", label: "Paint against the default", hint: "label tests list only what differs (same look; T903)", on: true, off: false },
  { key: "labelMatch", label: "Label tests hashed", hint: "with the default: a lookup, not a scan (same look; T903)", on: true, off: false },
  { key: "lookWait", label: "River labels wait for a new look", hint: "on opening Temp, until the map is drawn (today: on; T2151)", on: true, off: false },
  { key: "lookAgain", label: "River colours written again", hint: "Temp, and a map with a few rivers in colour: after river labels land; off shows the old fault (today: on; T2151, T2214)", on: true, off: false },
];

export function MapLab({ chrome }: { chrome: MapChrome }) {
  const lab = useLab();
  const changed = ROWS.filter((r) => lab[r.key] !== LAB_DEFAULT[r.key]).map((r) => r.label);
  return (
    <View testID="map-lab" accessibilityLabel="Map lab" style={{ gap: 8 }}>
      {ROWS.map((r) => (
        <View key={r.key} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <View style={{ flexShrink: 1 }}>
            <Text maxFontSizeMultiplier={TEXT_GROWTH_CAP} style={{ color: chrome.ink, fontFamily: SEMI, fontSize: 12, lineHeight: 15 }}>{r.label}</Text>
            <Text maxFontSizeMultiplier={TEXT_GROWTH_CAP} style={{ color: chrome.sub, fontFamily: TEXT, fontSize: 12, lineHeight: 14 }}>{r.hint}</Text>
          </View>
          <Switch testID={`map-lab-${r.key}`} accessibilityLabel={r.label} value={lab[r.key] === r.on}
                  onValueChange={(v) => setLab({ [r.key]: v ? r.on : r.off } as Partial<Lab>)} />
        </View>
      ))}
      <Text maxFontSizeMultiplier={TEXT_GROWTH_CAP} testID="map-lab-state" style={{ color: chrome.sub, fontFamily: TEXT, fontSize: 12, lineHeight: 14 }}>
        {changed.length ? `Differs from today: ${changed.join(", ")}. Resets when the app restarts.` : "Today's map."}
      </Text>
    </View>
  );
}
