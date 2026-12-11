/**
 * THE LAYERS SHEET (T1302, T1401; owner 2026-12-04 "A: only what every tab shares"): the SAME rows on every map tab, Facts too: Map /
 * Satellite / Corridors, then the switches Spots, Private land, Fish obstacles. The Conditions map adds one group, "This tab": the
 * gauges and the flow arrows. Colour choices and key rows are not here: the one Key card holds the key. It draws `@app/core`
 * `layersVM` and decides nothing: which rows exist, which are greyed and why, what is chosen and what the map is handed all come from
 * the layer registry (`core/layers.ts`), so a new layer is one registry entry and no change here.
 *
 *  - Greyed tiles say why in their own tag: NEEDS A CONNECTION (Satellite offline, with SHOWING on the drawn map), COMING SOON
 *    (declared, not built: none today).
 *  - (T1411) Corridors (a phone's) is a button, not a choice: its tag says how many are saved, and it opens More > Offline maps.
 *  - NOT HERE: the data sources, live data and credits (the menu's Data sources & dates page, and the map's own attribution) and
 *    the app's colours (the menu's Display page).
 */
import { View } from "react-native";
import { Text } from "./Text";
import { Pressable } from "./Pressable";
import { STOCK_RECENCY, type LayerTileVM, type LayersVM, type LegendSwatch }
  from "@app/core";
import { Icon, type IconName } from "./icons";
import { Sheet } from "./Sheet";
import { OptionRow, type Option } from "./OptionRow";
import { TYPE } from "./type";
import { Badge, BadgeRow } from "./Badge";
import { SectionHead } from "./SectionHead";
import { SPACE, type Palette } from "./theme";
import { hitProps } from "./regs/hit";
import { CoachSpot } from "./CoachMarks";
import { useSyncExternalStore } from "react";
import { SATELLITE_HOME_WORDS } from "@app/core/corridor-save";
import { SATELLITE_HOME } from "./corridors/satelliteHome";
import { Chevron } from "./Chevron";

/** A legend swatch's colour, from the theme's map tokens (never restated): what the map draws for it. */
export function legendColour(p: Palette, s: LegendSwatch): string {
  switch (s.kind) {
    case "status": return p.waterStatus[s.status];
    case "stock": return p.stock[STOCK_RECENCY.findIndex((b) => b.band === s.band)]!;
    case "survey": return p.survey[s.state === "digitised" ? 0 : 1];
    case "neutral": return p.water[0];
  }
}

/** Each tile's three colours: what the map will look like before the reader commits to it. */
function swatch(p: Palette, id: string): Option["swatch"] {
  switch (id) {
    case "ground.map": return [p.tint, p.water[0], p.water[1]];
    // the same in every theme, on purpose (`color.ui.imagery.*`): aerial photography is dark water, forest and scrub
    case "ground.satellite": case "ground.corridors": return p.imagery;
    default: return [p.quiet, p.quiet, p.quiet];
  }
}

/** A switch that names something the app has an icon for wears it (the one Icon table): Spots wears the Spots tab's. */
const ROW_ICON: Readonly<Record<string, IconName>> = { "overlay.spots": "spots" };

const option = (p: Palette, t: LayerTileVM): Option =>
  ({ k: t.id, t: t.label, note: t.note ?? undefined, tag: t.tag ?? undefined, swatch: swatch(p, t.id),
     disabled: !t.enabled, ...(t.opens ? { opens: true as const } : {}) });

export function LayersSheet({ open, onClose, palette, vm, onChoose, overlay }: {
  open: boolean; onClose: () => void; palette: Palette;
  /** `@app/core` layersVM — the Shell's, for the view the sheet opened on. */
  vm: LayersVM;
  /** A tile or a switch was pressed (`chooseLayer`); greyed ones never call it. */
  onChoose: (id: string) => void;
  /** (T293) the walkthrough's card, while its step is about this sheet */
  overlay?: React.ReactNode;
}) {
  const chosen = (ts: readonly LayerTileVM[]) => ts.find((t) => t.chosen)?.id ?? "";
  // (T1502) the open water's satellite place, next to the satellite choice (set on a phone's water Map tab only)
  const home = useSyncExternalStore(SATELLITE_HOME.subscribe, SATELLITE_HOME.get);
  return (
    <Sheet open={open} onClose={onClose} title={vm.title} palette={palette} scroll overlay={overlay}>
      {vm.ground.tiles.length > 0 && (
        <Section palette={palette} title={vm.ground.title}>
          <CoachSpot k="layers:ground">
            <OptionRow palette={palette} shape="square" label={vm.ground.title} value={chosen(vm.ground.tiles)}
                       options={vm.ground.tiles.map((t) => option(palette, t))} onChange={onChoose} />
          </CoachSpot>
          {/* SATELLITE IS ONLINE-ONLY (owner 2026-10-21): the choice is kept, the map draws its own ground, and this
              says why until the imagery is back */}
          {vm.ground.note && <Fine palette={palette} testID="basemap-note">{vm.ground.note}</Fine>}
          {home && (
            <Pressable onPress={() => { onClose(); home.open(); }} accessibilityRole="button" testID="satellite-home-layers"
                       style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: SPACE.s2, marginTop: SPACE.s2,
                                padding: SPACE.s2, borderWidth: 1, borderColor: palette.accent, backgroundColor: palette.card }}>
              <Icon name="download" colour={palette.accent} size={20} />
              <View style={{ flex: 1 }}>
                <Text style={{ ...TYPE.bodyStrong, color: palette.accent }}>{SATELLITE_HOME_WORDS.layers(home.name)}</Text>
                <Text style={{ ...TYPE.small, color: palette.sub }}>{SATELLITE_HOME_WORDS.layersSub}</Text>
              </View>
              <Chevron kind="next" colour={palette.sub} />
            </Pressable>
          )}
        </Section>
      )}

      {vm.overlays.rows.length > 0 && (
        <Section palette={palette} title={vm.overlays.title}>
          {vm.overlays.rows.map((r) => r.id === "overlay.obstacles"
            // (T293) the walkthrough's fish-obstacles step points at this row
            ? <CoachSpot key={r.id} k="layers:obstacles"><SwitchRow palette={palette} row={r} onPress={() => onChoose(r.id)} /></CoachSpot>
            : <SwitchRow key={r.id} palette={palette} row={r} onPress={() => onChoose(r.id)} />)}
        </Section>
      )}
      {/* (T1302, T1401) THIS TAB'S OWN switches (Conditions: the gauges, the flow arrows), apart from the rows every tab shares */}
      {vm.tab.rows.length > 0 && (
        <Section palette={palette} title={vm.tab.title}>
          {vm.tab.rows.map((r) => <SwitchRow key={r.id} palette={palette} row={r} onPress={() => onChoose(r.id)} />)}
        </Section>
      )}

    </Sheet>
  );
}

function Section({ palette, title, children }: { palette: Palette; title: string; children: React.ReactNode }) {
  return (
    <View style={{ paddingTop: 16, paddingBottom: 6, borderBottomWidth: 1, borderBottomColor: palette.line }}>
      <View style={{ marginBottom: 12 }}><SectionHead palette={palette}>{title}</SectionHead></View>
      {children}
    </View>
  );
}

/** One "On the map" switch: what it is, a line saying more, and its state — or why it cannot be switched yet. */
function SwitchRow({ palette, row, onPress }: { palette: Palette; row: LayerTileVM; onPress: () => void }) {
  const off = !row.enabled;
  return (
    <Pressable {...hitProps({ w: 300, h: 40 })} onPress={off ? undefined : onPress} disabled={off} testID={`layer-${row.id}`}
               accessibilityRole="switch" aria-checked={row.chosen} aria-disabled={off} accessibilityLabel={row.label}
               style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10,
                        borderTopWidth: 1, borderTopColor: palette.line, opacity: off ? 0.45 : 1 }}>
      {ROW_ICON[row.id] && <Icon name={ROW_ICON[row.id]!} colour={palette.ink} size={20} />}
      <View style={{ flex: 1 }}>
        <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{row.label}</Text>
        {row.note && <Text style={{ ...TYPE.caption, color: palette.sub }}>{row.note}</Text>}
      </View>
      {row.tag
        ? <BadgeRow><Badge palette={palette} label={row.tag} /></BadgeRow>
        : (
          // a square switch, as everything here is square: filled accent with its knob right when on
          <View style={{ width: 40, height: 22, borderWidth: 1.5, borderColor: row.chosen ? palette.accent : palette.ink,
                         backgroundColor: row.chosen ? palette.accent : "transparent", padding: 2,
                         alignItems: row.chosen ? "flex-end" : "flex-start" }}>
            <View style={{ width: 15, height: 15, backgroundColor: row.chosen ? palette.onAccent : palette.ink }} />
          </View>
        )}
    </Pressable>
  );
}

function Fine({ palette, children, testID }: { palette: Palette; children: React.ReactNode; testID?: string }) {
  return (
    <Text testID={testID} style={{ ...TYPE.caption, lineHeight: 16.5, color: palette.sub, paddingTop: 8 }}>
      {children}
    </Text>
  );
}
