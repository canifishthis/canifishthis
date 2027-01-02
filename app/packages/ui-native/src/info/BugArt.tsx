/** (T2172) THE INSECT DRAWINGS of the hatch page, one per kind, drawn for this app on a 48 grid. The name beside each says what it is, so a screen reader skips them. */
import { View } from "react-native";
import Svg, { Circle, Ellipse, G, Path } from "react-native-svg";
import type { HatchGroup, HatchKind } from "@app/core";
import { DRAWN_LINE } from "../icons";
import type { Palette } from "../theme";

/** A group's colour on the bars, the bands, its key and its drawings: six of the palette's told-apart colours (the run chart's own set; the two are never on one chart). */
const hues = ({ runSpecies: s }: Palette) => ({ stonefly: s.Coho, mayfly: s.Chinook, caddis: s.Chum, midge: s.Steelhead, dragon: s.Sockeye, boatman: s.Pink }) satisfies Record<HatchGroup, string | undefined>;
export const hatchColour = (g: HatchGroup, palette: Palette): string => hues(palette)[g]!;

export function BugArt({ kind, colour, size }: { kind: HatchKind; colour: string; size: number }) {
  const l = { stroke: colour, ...DRAWN_LINE, fill: "none" };
  const w = { ...l, fill: colour, fillOpacity: 0.22 }, f = { fill: colour };
  return (
    <View aria-hidden style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 48 48">
        {kind === "mayfly" && <G>
          <Path {...w} d="M17 27 C15 15 20 6 32 3 C35 12 31 22 23 28 Z" /><Path {...l} d="M20 26 L29 7 M22 27 L32 13" />
          <Path {...f} d="M9 25 C12 22 18 24 23 27 C29 30 34 29 38 24 L39 26 C35 33 28 34 21 31 C15 30 10 29 9 25 Z" />
          <Path {...l} d="M38 25 C42 20 44 15 45 10 M38 25 C42 22 45 19 47 16 M14 30 L9 38 M18 31 L15 40 M21 31 L23 40 M10 24 L5 19" /></G>}
        {kind === "stonefly" && <G>
          <Path {...w} d="M18 19 C14 28 15 38 20 43 L24 45 L28 43 C33 38 34 28 30 19 Z" /><Path {...l} d="M24 19 L24 44 M19 27 L23 33 M29 27 L25 33 M18 34 L23 39 M30 34 L25 39" />
          <Path {...f} d="M20 9 H28 V13 H20 Z M18 14 H30 V19 H18 Z" /><Circle {...f} cx={24} cy={7.5} r={3.2} />
          <Path {...l} d="M22 5 L15 1 M26 5 L33 1 M18 16 L10 11 M30 16 L38 11 M17 21 L8 23 M31 21 L40 23 M16 28 L8 35 M32 28 L40 35 M23 45 L21 48 M25 45 L27 48" /></G>}
        {kind === "caddis" && <G>
          <Path {...w} d="M14 25 C20 15 33 14 45 23 C44 29 38 33 29 32 C22 32 17 30 14 25 Z" /><Path {...l} d="M16 25 C25 22 35 22 44 24 M22 20 L30 31 M31 18 L38 30" />
          <Circle {...f} cx={12.5} cy={25} r={3.4} /><Path {...l} d="M11 22 C8 13 5 9 1 6 M12 22 C12 14 11 9 9 3 M18 30 L13 39 M23 32 L21 41 M29 32 L33 40" /></G>}
        {kind === "midge" && <G>
          <Path {...w} d="M22 20 C14 18 7 21 4 27 C10 30 18 28 23 23 Z M26 20 C34 18 41 21 44 27 C38 30 30 28 25 23 Z" /><Ellipse {...f} cx={24} cy={17} rx={4.5} ry={5} /><Path {...f} d="M22 21 H26 L25 44 H23 Z" />
          <Path {...l} d="M22 13 L15 4 M26 13 L33 4 M19 9 L14 9 M17 7 L13 5 M29 9 L34 9 M31 7 L35 5 M20 15 L10 12 M28 15 L38 12 M21 24 L13 37 M27 24 L35 37" /></G>}
        {(kind === "damsel" || kind === "dragon") && <G>
          <Path {...w} d={kind === "dragon" ? "M23 16 C14 9 6 8 2 11 C3 16 13 19 23 18 Z M25 16 C34 9 42 8 46 11 C45 16 35 19 25 18 Z M23 20 C13 20 5 24 3 29 C9 32 18 27 23 22 Z M25 20 C35 20 43 24 45 29 C39 32 30 27 25 22 Z"
            : "M23 17 C14 12 7 13 3 17 C9 20 16 20 23 18 Z M25 17 C34 12 41 13 45 17 C39 20 32 20 25 18 Z M23 20 C14 22 8 27 6 32 C13 31 19 27 23 21 Z M25 20 C34 22 40 27 42 32 C35 31 29 27 25 21 Z"} />
          {kind === "dragon" ? <><Ellipse {...f} cx={24} cy={8} rx={5} ry={3.6} /><Ellipse {...f} cx={24} cy={16} rx={4} ry={6} /><Path {...f} d="M22 20 H26 L25.5 46 H22.5 Z" /></>
            : <><Circle {...f} cx={20.5} cy={9} r={2.6} /><Circle {...f} cx={27.5} cy={9} r={2.6} /><Ellipse {...f} cx={24} cy={15} rx={2.6} ry={5.5} /><Path {...f} d="M23.1 19 H24.9 L24.9 47 H23.1 Z" /></>}</G>}
        {kind === "boatman" && <G>
          <Path {...w} d="M15 17 C14 30 18 42 24 45 C30 42 34 30 33 17 Z" /><Path {...f} d="M15 16 C15 9 19 6 24 6 C29 6 33 9 33 16 Z" />
          <Path {...l} d="M24 18 L18 34 M24 18 L30 34 M16 24 L4 20 L1 29 M32 24 L44 20 L47 29 M17 31 L10 38 M31 31 L38 38" /></G>}
      </Svg>
    </View>
  );
}
