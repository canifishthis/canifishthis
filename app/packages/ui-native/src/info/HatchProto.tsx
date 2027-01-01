/** TRIAL ONLY (hatch schedule looks, second round): never merge. `__hatch` = D|E|F picks the look. */
import { useState } from "react";
import { View } from "react-native";
import Svg, { Circle, Ellipse, G, Path } from "react-native-svg";
import { Divider } from "../Divider";
import { Icon } from "../icons";
import { Pressable } from "../Pressable";
import { Text } from "../Text";
import { MIN_HIT } from "../regs/hit";
import { SPACE, type Palette } from "../theme";
import { LABEL_PROPS, TYPE } from "../type";

type Kind = "mayfly" | "stonefly" | "caddis" | "midge" | "damsel" | "dragon" | "boatman";
type Warm = "warm" | "middle" | "cold";
/** [some from, main from, main to, some to] as month.day */
type Span = readonly [number, number, number, number];
type Spans = readonly Span[];
interface Bug { name: string; kind: Kind; when: Spans | Partial<Record<Warm, Spans>>; time?: string; fly?: string; from: string }
const SIGHT = "Dates: sightings of adult insects in B.C. and nearby, by how warm the spring is.";
const ONE = "Dates: sightings of adult insects in B.C. and nearby. One list for all rivers.";
const GUIDE = "Dates: B.C. fishing guides. Few sightings to check them.";
const RIVER: readonly Bug[] = [
  { name: "Salmonflies", kind: "stonefly", when: { warm: [[4.09, 4.23, 5.31, 7.03]], middle: [[5.19, 5.29, 6.21, 7.11]], cold: [[5.26, 5.27, 6.22, 7.15]] }, from: SIGHT },
  { name: "Golden stoneflies", kind: "stonefly", when: [[5.10, 6.01, 7.17, 8.13]], from: ONE },
  { name: "Yellow sallies", kind: "stonefly", when: { warm: [[4.25, 5.16, 7.13, 7.21]], middle: [[6.26, 7.03, 7.30, 8.05]], cold: [[7.21, 7.29, 8.14, 8.24]] }, time: "afternoon", fly: "Yellow Sally, size 14 nymph before the hatch", from: SIGHT },
  { name: "Blue-winged olives", kind: "mayfly", when: [[5.01, 5.10, 7.05, 7.15], [9.01, 9.10, 10.15, 10.31]], fly: "Olive dry fly, size 18", from: GUIDE },
  { name: "Green drakes", kind: "mayfly", when: [[6.03, 6.15, 7.29, 8.31]], time: "late afternoon", from: "Dates: 20 sightings, B.C. guides and river reports from the Elk." },
  { name: "Pale morning duns", kind: "mayfly", when: [[5.19, 6.08, 7.14, 7.27]], from: ONE },
  { name: "Pale evening duns", kind: "mayfly", when: [[6.01, 6.15, 8.15, 8.31]], time: "late afternoon, evening", fly: "Soft hackle wet fly", from: GUIDE },
  { name: "Spring grannom", kind: "caddis", when: { warm: [[4.24, 4.28, 5.16, 5.30]], middle: [[5.15, 5.25, 6.15, 6.30]] }, fly: "Green body, grey wings, size 16", from: GUIDE },
  { name: "Summer grannom", kind: "caddis", when: { warm: [[6.14, 6.18, 7.24, 8.09]], middle: [[7.11, 7.12, 8.22, 8.25]], cold: [[7.19, 7.29, 8.06, 8.17]] }, fly: "Green body, grey wings, size 16", from: SIGHT },
  { name: "Net-spinning caddis", kind: "caddis", when: [[6.22, 7.09, 8.15, 9.06]], from: ONE },
  { name: "October caddis", kind: "caddis", when: { warm: [[8.17, 9.05, 10.12, 10.28]], middle: [[8.11, 8.12, 9.01, 9.18]], cold: [[7.20, 7.30, 8.20, 8.26]] }, from: SIGHT },
];
const LG = "Dates: B.C. lake fishing guides, for Interior lakes.";
const LAKE: readonly Bug[] = [
  { name: "Chironomids", kind: "midge", when: [[4.01, 5.01, 6.15, 7.31], [9.01, 9.30, 9.30, 9.30]], time: "midday", from: LG },
  { name: "Speckled mayflies", kind: "mayfly", when: [[4.21, 5.09, 8.05, 9.03]], time: "midday", from: ONE.replace("rivers", "lakes") },
  { name: "Damselflies", kind: "damsel", when: [[5.15, 6.08, 7.20, 7.31]], time: "daytime", from: LG },
  { name: "Dragonflies", kind: "dragon", when: [[6.01, 7.01, 7.31, 8.31]], from: LG },
  { name: "Sedges", kind: "caddis", when: [[6.01, 6.20, 7.15, 9.10]], time: "evening, after dark", from: LG },
  { name: "Water boatmen", kind: "boatman", when: [[4.01, 4.30, 4.30, 4.30], [8.15, 9.01, 9.30, 10.31]], time: "midday", from: LG },
];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const CUM = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334, 365];
const doy = (md: number) => { const m = Math.floor(md + 1e-6); return CUM[m - 1]! + Math.round((md - m) * 100); };
const say = (md: number) => { const m = Math.floor(md + 1e-6), d = Math.round((md - m) * 100); return `${d <= 10 ? "early" : d <= 20 ? "mid" : "late"} ${MONTHS[m - 1]}`; };
const g = globalThis as { __hatch?: string; __warm?: Warm };
export const hatchLook = (): string | null => g.__hatch ?? null;

interface Row { b: Bug; spans: Spans }
const rowsOf = (kind: string | null): Row[] => (kind === "lake" ? LAKE : RIVER).flatMap((b) => {
  const spans = Array.isArray(b.when) ? (b.when as Spans) : (b.when as Partial<Record<Warm, Spans>>)[g.__warm ?? "middle"];
  return spans ? [{ b, spans }] : [];
});
const real = (s: Span) => doy(s[2]) > doy(s[1]);
const inMonth = (r: Row, m: number, main: boolean) => r.spans.some((s) => (main ? real(s) : true) && doy(main ? s[1] : s[0]) <= CUM[m + 1]! && doy(main ? s[2] : s[3]) > CUM[m]!);
const onDay = (r: Row, d: number): 0 | 1 | 2 => r.spans.reduce<0 | 1 | 2>((v, s) => (real(s) && d >= doy(s[1]) && d <= doy(s[2]) ? 2 : d >= doy(s[0]) && d <= doy(s[3]) ? (v === 2 ? 2 : 1) : v), 0);
const GROUPS: readonly { key: string; words: string; kinds: readonly Kind[]; hue: string }[] = [
  { key: "stonefly", words: "Stoneflies", kinds: ["stonefly"], hue: "Coho" },
  { key: "mayfly", words: "Mayflies", kinds: ["mayfly"], hue: "Chinook" },
  { key: "caddis", words: "Caddisflies", kinds: ["caddis"], hue: "Chum" },
  { key: "midge", words: "Midges", kinds: ["midge"], hue: "Steelhead" },
  { key: "dragon", words: "Dragonflies and damselflies", kinds: ["damsel", "dragon"], hue: "Sockeye" },
  { key: "boatman", words: "Water boatmen", kinds: ["boatman"], hue: "Pink" },
];
const groupOf = (k: Kind) => GROUPS.find((x) => x.kinds.includes(k))!;
const hue = (k: Kind, p: Palette) => p.runSpecies[groupOf(k).hue]!;
const bestOf = (r: Row, d: number) => { const s = [...r.spans].filter(real).sort((a, b) => +(doy(a[2]) < d) - +(doy(b[2]) < d))[0]!; const a = say(s[1]), b = say(s[2]); return a === b ? a : a.split(" ")[1] === b.split(" ")[1] ? `${a.split(" ")[0]} to ${b}` : `${a} to ${b}`; };

/** our own drawings, one per group, on a 48 grid */
function BugArt({ kind, colour, size }: { kind: Kind; colour: string; size: number }) {
  const l = { stroke: colour, strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, fill: "none" };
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

const state = (v: 0 | 1 | 2) => (v === 2 ? "Best now" : v === 1 ? "Some now" : null);
function State({ v, palette }: { v: 0 | 1 | 2; palette: Palette }) {
  const w = state(v);
  return w ? <Text style={{ ...TYPE.small, color: palette.ink, fontWeight: v === 2 ? "700" : "400" }}>{w}</Text> : null;
}
/** the year as a soft band: thin for some, full for the best time; the day shown is a line */
function Band({ r, day, palette, height }: { r: Row; day: number; palette: Palette; height: number }) {
  const c = hue(r.b.kind, palette), x = (d: number) => (d / 365) * 1000;
  return (
    <View style={{ height, backgroundColor: palette.wash }}>
      <Svg width="100%" height={height} viewBox={`0 0 1000 ${height}`} preserveAspectRatio="none">
        {r.spans.map((s) => {
          const [a, b, e, z] = s.map((v) => x(doy(v))) as [number, number, number, number], h = height, lo = h * 0.33, hi = h * 0.67;
          return real(s) ? <Path key={a} fill={c} d={`M${a} ${lo} L${b} 1 L${e} 1 L${z} ${lo} L${z} ${hi} L${e} ${h - 1} L${b} ${h - 1} L${a} ${hi} Z`} />
            : <Path key={a} fill={c} d={`M${a} ${lo} H${z} V${hi} H${a} Z`} />;
        })}
      </Svg>
      <View style={{ position: "absolute", top: -1, bottom: -1, left: `${(day / 365) * 100}%`, width: 2, backgroundColor: palette.ink }} />
    </View>
  );
}
function Letters({ pick, palette }: { pick: number; palette: Palette }) {
  return <View style={{ flexDirection: "row" }}>{MONTHS.map((m, i) => (
    <Text key={m} {...LABEL_PROPS} style={{ ...TYPE.small, flex: 1, textAlign: "center", color: i === pick ? palette.ink : palette.sub, fontWeight: i === pick ? "700" : "400" }}>{m[0]}</Text>))}</View>;
}
function Detail({ r, palette, time = true }: { r: Row; palette: Palette; time?: boolean }) {
  const line = (k: string, v: string) => <View style={{ flexDirection: "row", gap: SPACE.s2 }}><Text style={{ ...TYPE.small, color: palette.sub, width: 76 }}>{k}</Text><Text style={{ ...TYPE.small, color: palette.ink, flex: 1 }}>{v}</Text></View>;
  return <View style={{ gap: SPACE.s1, paddingBottom: SPACE.s2 }}>
    {time && r.b.time && line("Time of day", r.b.time[0]!.toUpperCase() + r.b.time.slice(1))}{r.b.fly && line("Fly", r.b.fly)}
    <Text style={{ ...TYPE.small, color: palette.sub }}>{r.b.from}</Text></View>;
}
function BugRow({ r, v, day, open, onPress, palette }: { r: Row; v: 0 | 1 | 2; day: number; open: boolean; onPress: () => void; palette: Palette }) {
  return (
    <View><Divider palette={palette} />
      <Pressable testID={`hatch-row-${r.b.name}`} accessibilityRole="button" accessibilityLabel={r.b.name} aria-expanded={open} onPress={onPress}
                 style={{ minHeight: MIN_HIT, flexDirection: "row", alignItems: "center", gap: SPACE.s3, paddingVertical: SPACE.s2 }}>
        <BugArt kind={r.b.kind} colour={hue(r.b.kind, palette)} size={40} />
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "baseline", columnGap: SPACE.s2 }}>
            <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{r.b.name}</Text><State v={v} palette={palette} /></View>
          <Text style={{ ...TYPE.small, color: palette.sub }}>{`Best ${bestOf(r, day)}${r.b.time ? `, ${r.b.time}` : ""}`}</Text>
        </View>
        <Icon name={open ? "collapse" : "expand"} colour={palette.sub} size={16} />
      </Pressable>
      {open && <Detail r={r} palette={palette} time={false} />}
    </View>
  );
}
const warmWords: Record<Warm, string> = { warm: "Dates are for rivers with a warm spring, like this one.", middle: "Dates are for rivers with a cool spring, like this one.", cold: "Dates are for rivers with a cold spring, like this one." };
function Note({ kind, palette }: { kind: string | null; palette: Palette }) {
  return <Text style={{ ...TYPE.small, color: palette.sub }}>{kind === "lake" ? "Usual dates for B.C. lakes, not checked on this lake. Some of these insects may not live here."
    : `${warmWords[g.__warm ?? "middle"]} Some of these insects may not live here.`}</Text>;
}

/** the Elk River's 73 federal stream surveys with insects: how many held the insect's young */
const ELK: Record<string, number> = { Salmonflies: 1, "Golden stoneflies": 26, "Yellow sallies": 5, "Blue-winged olives": 68, "Green drakes": 62, "Pale morning duns": 30, "Pale evening duns": 0, "Spring grannom": 13, "Summer grannom": 13, "Net-spinning caddis": 22, "October caddis": 1 };
const fnow = () => { const n = new Date(), m = n.getMonth(); return { m, d: CUM[m]! + n.getDate(), n }; };
function YearBars({ rows, pick, onPick, H, palette, count = true }: { rows: Row[]; pick: number; onPick?: (m: number) => void; H: number; palette: Palette; count?: boolean }) {
  const groups = GROUPS.filter((x) => rows.some((r) => x.kinds.includes(r.b.kind)));
  const counts = MONTHS.map((_, m) => groups.map((gr) => rows.filter((r) => gr.kinds.includes(r.b.kind) && inMonth(r, m, false)).length));
  const sum = counts.map((c) => c.reduce((a, b) => a + b, 0)), top = Math.max(...sum);
  return <View style={{ flexDirection: "row", gap: 3 }}>{MONTHS.map((m, i) => {
    const on = i === pick, body = <>
      <View style={{ height: H + (count ? 20 : 0), justifyContent: "flex-end" }}>
        {on && count && <Text {...LABEL_PROPS} style={{ ...TYPE.bodyStrong, textAlign: "center", color: palette.ink }}>{sum[i]}</Text>}
        {sum[i] === 0 ? <View style={{ height: 3, backgroundColor: palette.line2 }} /> : <View style={{ height: (H * sum[i]!) / top, opacity: on ? 1 : 0.38, gap: 1 }}>
          {groups.map((gr, k) => counts[i]![k]! > 0 && <View key={gr.key} style={{ flex: counts[i]![k]!, backgroundColor: palette.runSpecies[gr.hue] }} />)}</View>}
      </View>
      <View style={{ borderTopWidth: onPick ? 3 : 1, borderTopColor: on && onPick ? palette.accent : "transparent", justifyContent: "center", minHeight: onPick ? 24 : 18 }}>
        <Text {...LABEL_PROPS} style={{ ...TYPE.small, textAlign: "center", color: on ? palette.ink : palette.sub, fontWeight: on ? "700" : "400" }}>{m[0]}</Text></View></>;
    return onPick ? <Pressable key={m} testID={`hatch-month-${i}`} accessibilityRole="button" accessibilityLabel={`${m}: ${sum[i]} hatches`} aria-pressed={on} onPress={() => onPick(i)} style={{ flex: 1 }}>{body}</Pressable>
      : <View key={m} style={{ flex: 1 }}>{body}</View>;
  })}</View>;
}
const nowOf = (kind: string | null) => { const { d, m } = fnow(), rows = rowsOf(kind); const on = rows.filter((r) => onDay(r, d) > 0).sort((a, b) => onDay(b, d) - onDay(a, d));
  const ahead = rows.flatMap((r) => r.spans.map((s) => ({ r, at: doy(s[0]), s }))).sort((a, b) => +(a.at < d) - +(b.at < d) || a.at - b.at)[0]!; return { rows, on, m, d, ahead }; };
/** the small piece on the Facts page: one press target, opens the hatch page */
export function HatchSmall({ look, kind, palette, onOpen }: { look: string; kind: string | null; palette: Palette; onOpen: (group: string | null) => void }) {
  const { rows, on, m, ahead } = nowOf(kind), groups = GROUPS.filter((x) => rows.some((r) => x.kinds.includes(r.b.kind)));
  const frame = { borderWidth: 1, borderColor: palette.accent, backgroundColor: palette.card } as const;
  const names = on.slice(0, look === "B" ? 1 : 2).map((r, i) => (i ? r.b.name.toLowerCase() : r.b.name)).join(", ");
  const big = on.length ? `${on.length} likely now` : "None likely now", sub = on.length ? names : `First: ${ahead.r.b.name.toLowerCase()}, ${say(ahead.s[0])}`;
  const kinds = [...new Set(on.map((r) => r.b.kind))].slice(0, 3);
  const go = <Icon name="next" colour={palette.accent} size={20} />;
  if (look === "C") return (
    <View testID="info-hatch" style={{ gap: SPACE.s1 }}>
      <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>Insects likely now</Text>
      <View style={{ flexDirection: "row", gap: SPACE.s2, flexWrap: kind === "lake" ? "wrap" : "nowrap" }}>
        {groups.filter((gr) => kind !== "lake" || !on.length || on.some((r) => gr.kinds.includes(r.b.kind))).map((gr) => { const n = on.filter((r) => gr.kinds.includes(r.b.kind)).length, c = palette.runSpecies[gr.hue]!; return (
          <Pressable key={gr.key} testID={`hatch-open-${gr.key}`} accessibilityRole="button" accessibilityLabel={`${gr.words}: ${n} likely now`} onPress={() => onOpen(gr.key)}
                     style={{ ...frame, ...(kind === "lake" ? { width: "48.5%" } : { flex: 1 }), padding: SPACE.s2, opacity: 1 }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <BugArt kind={gr.kinds[gr.kinds.length - 1]!} colour={n ? c : palette.sub} size={32} />
              <Text style={{ ...TYPE.figureBig, color: n ? palette.ink : palette.sub }}>{n}</Text>
              <Icon name="next" colour={palette.accent} size={16} /></View>
            <Text style={{ ...TYPE.small, color: palette.ink }}>{gr.key === "dragon" ? "Dragonflies" : gr.key === "boatman" ? "Boatmen" : gr.words}</Text>
          </Pressable>); })}
      </View>
    </View>);
  return (
    <Pressable testID="info-hatch" accessibilityRole="button" accessibilityLabel={`Insect hatches: ${big}. ${sub}`} onPress={() => onOpen(null)}
               style={{ ...frame, padding: SPACE.s2, flexDirection: "row", alignItems: "center", gap: SPACE.s3, minHeight: MIN_HIT }}>
      {look === "A" && <View style={{ flexDirection: "row" }}>{(kinds.length ? kinds : [ahead.r.b.kind]).map((k) => <BugArt key={k} kind={k} colour={hue(k, palette)} size={34} />)}</View>}
      <View style={{ flex: 1 }}>
        <Text style={{ ...TYPE.small, color: palette.sub }}>Insect hatches</Text>
        <Text style={{ ...TYPE.figureBig, color: palette.ink }}>{big}</Text>
        <Text style={{ ...TYPE.small, color: palette.sub }}>{sub}</Text>
      </View>
      {look === "B" && <View style={{ width: 150 }}><YearBars rows={rows} pick={m} H={44} palette={palette} count={false} /></View>}
      {go}
    </Pressable>);
}
/** the page behind the small piece: the year chart (D), the insects with their bands (E), what is on now (F) */
export function HatchPage({ kind, group, palette, onBack }: { kind: string | null; group: string | null; palette: Palette; onBack: () => void }) {
  const { rows: all, m, d } = nowOf(kind), [pick, setPick] = useState(m), [only, setOnly] = useState(group), [open, setOpen] = useState<string | null>(null);
  const groups = GROUPS.filter((x) => all.some((r) => x.kinds.includes(r.b.kind))), sel = groups.find((x) => x.key === only), rows = sel ? all.filter((r) => sel.kinds.includes(r.b.kind)) : all;
  const val = (r: Row): number => (pick === m ? onDay(r, d) : inMonth(r, pick, true) ? 2 : inMonth(r, pick, false) ? 1 : 0);
  const list = [...rows].sort((a, b) => val(b) - val(a)), n = list.filter((r) => val(r) > 0).length;
  const row = (r: Row) => { const v = val(r), o = open === r.b.name, seen = ELK[r.b.name]; return (
    <View key={r.b.name}><Divider palette={palette} />
      <Pressable testID={`hatch-row-${r.b.name}`} accessibilityRole="button" accessibilityLabel={r.b.name} aria-expanded={o} onPress={() => setOpen(o ? null : r.b.name)}
                 style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s3, paddingVertical: SPACE.s2, minHeight: MIN_HIT }}>
        <BugArt kind={r.b.kind} colour={hue(r.b.kind, palette)} size={40} />
        <View style={{ flex: 1, gap: 3 }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "baseline", columnGap: SPACE.s2 }}>
            <Text style={{ ...TYPE.bodyStrong, color: v ? palette.ink : palette.sub }}>{r.b.name}</Text>
            {v > 0 && <Text style={{ ...TYPE.small, color: palette.ink, fontWeight: v === 2 ? "700" : "400" }}>{v === 2 ? "Best" : "Some"}</Text>}</View>
          <Band r={r} day={d} palette={palette} height={12} />
        </View>
        <Icon name={o ? "collapse" : "expand"} colour={palette.sub} size={16} />
      </Pressable>
      {o && <View style={{ paddingBottom: SPACE.s2, gap: SPACE.s1 }}>
        {[["Best", bestOf(r, d).replace(/^./, (c) => c.toUpperCase())], ["Time of day", r.b.time && r.b.time[0]!.toUpperCase() + r.b.time.slice(1)], ["Fly", r.b.fly], ["This river", kind === "lake" || seen === undefined ? null : `Young found in ${seen} of 73 stream surveys`]].map(([k, w]) => w ? (
          <View key={k} style={{ flexDirection: "row", gap: SPACE.s2 }}><Text style={{ ...TYPE.small, color: palette.sub, width: 76 }}>{k}</Text><Text style={{ ...TYPE.small, color: palette.ink, flex: 1 }}>{w}</Text></View>) : null)}
        <Text style={{ ...TYPE.small, color: palette.sub }}>{r.b.from}</Text></View>}
    </View>); };
  return (
    <View testID="hatch-page" style={{ gap: SPACE.s3 }}>
      <Pressable testID="hatch-back" accessibilityRole="button" accessibilityLabel="Back to Facts" onPress={onBack} style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2, minHeight: MIN_HIT }}>
        <Icon name="back" colour={palette.accent} size={20} /><Text style={{ ...TYPE.screen, color: palette.ink }}>Insect hatches</Text></Pressable>
      <YearBars rows={rows} pick={pick} onPick={setPick} H={96} palette={palette} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: SPACE.s2 }}>
        {groups.map((gr) => { const on = only === gr.key; return (
          <Pressable key={gr.key} testID={`hatch-group-${gr.key}`} accessibilityRole="button" accessibilityLabel={gr.words} aria-pressed={on} onPress={() => setOnly(on ? null : gr.key)}
                     style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s1, minHeight: MIN_HIT, paddingHorizontal: SPACE.s2, borderWidth: on ? 2 : 1, borderColor: on ? palette.accent : palette.line2 }}>
            <View style={{ width: 12, height: 12, backgroundColor: palette.runSpecies[gr.hue] }} /><Text style={{ ...TYPE.small, color: palette.ink, fontWeight: on ? "700" : "400" }}>{gr.key === "dragon" ? "Dragonflies" : gr.words}</Text></Pressable>); })}
      </View>
      <View>
        <Text style={{ ...TYPE.sectionHead, color: palette.ink, paddingBottom: SPACE.s1 }}>{pick === m ? (n ? `${n} likely now` : "None likely now") : `${MONTHS[pick]}: ${n || "none"}`}</Text>
        {list.map(row)}<Divider palette={palette} />
      </View>
      <Text style={{ ...TYPE.small, color: palette.sub }}>{`Thick: best time. Thin: some. Line: today. ${kind === "lake" ? "Usual dates for B.C. lakes, not checked on this lake." : warmWords[g.__warm ?? "middle"]}`}</Text>
    </View>);
}

export function HatchBody({ look, kind, palette }: { look: string; kind: string | null; palette: Palette }) {
  const now = new Date(), month = now.getMonth(), day = CUM[month]! + now.getDate();
  const [pick, setPick] = useState(month), [open, setOpen] = useState<string | null>(null);
  const rows = rowsOf(kind), flip = (n: string) => setOpen((o) => (o === n ? null : n));
  const groups = GROUPS.filter((x) => rows.some((r) => x.kinds.includes(r.b.kind)));
  const order = (v: (r: Row) => number) => [...rows].filter((r) => v(r) > 0).sort((a, b) => v(b) - v(a));
  if (look === "E") return (
    <>
      <Letters pick={month} palette={palette} />
      {groups.map((gr) => (
        <View key={gr.key} style={{ gap: SPACE.s2 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2 }}>
            <BugArt kind={gr.kinds[gr.kinds.length - 1]!} colour={palette.runSpecies[gr.hue]!} size={34} /><Text style={{ ...TYPE.sectionHead, color: palette.ink }}>{gr.words}</Text></View>
          {rows.filter((r) => gr.kinds.includes(r.b.kind)).map((r) => (
            <Pressable key={r.b.name} testID={`hatch-row-${r.b.name}`} accessibilityRole="button" accessibilityLabel={r.b.name} aria-expanded={open === r.b.name} onPress={() => flip(r.b.name)} style={{ gap: 2, minHeight: MIN_HIT }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
                <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{r.b.name}</Text>
                <View style={{ flexDirection: "row", gap: SPACE.s2, alignItems: "center" }}><State v={onDay(r, day)} palette={palette} /><Icon name={open === r.b.name ? "collapse" : "expand"} colour={palette.sub} size={16} /></View></View>
              <Band r={r} day={day} palette={palette} height={16} />
              {open === r.b.name && <View style={{ paddingTop: SPACE.s1 }}><Text style={{ ...TYPE.small, color: palette.ink }}>{`Best ${bestOf(r, day)}`}</Text><Detail r={r} palette={palette} /></View>}
            </Pressable>))}
        </View>))}
      <Text style={{ ...TYPE.small, color: palette.sub }}>{`Thick: best time. Thin: some. The line is ${MONTHS[month]} ${now.getDate()}.`}</Text>
      <Note kind={kind} palette={palette} />
    </>
  );
  if (look === "F") {
    const on = order((r) => onDay(r, day)), next = rows.filter((r) => onDay(r, day) === 0 && r.spans.some((s) => doy(s[0]) > day && doy(s[0]) <= day + 45)).sort((a, b) => Math.min(...a.spans.map((q) => doy(q[0])).filter((q) => q > day)) - Math.min(...b.spans.map((q) => doy(q[0])).filter((q) => q > day)));
    const until = (r: Row) => { const s = r.spans.find((q) => day >= doy(q[0]) && day <= doy(q[3]))!; return day < doy(s[1]) && real(s) ? `Best from ${say(s[1])}` : day <= doy(s[2]) ? `Best until ${say(s[2])}` : `Ends about ${say(s[3])}`; };
    return (
      <>
        <Text style={{ ...TYPE.sectionHead, color: palette.ink }}>{on.length ? `${on.length} hatching now` : "Nothing on our list now"}</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: SPACE.s2 }}>
          {on.map((r) => (
            <View key={r.b.name} style={{ width: "48.5%", flexGrow: 0, borderWidth: 1, borderColor: palette.line2, padding: SPACE.s2, gap: 2 }}>
              <BugArt kind={r.b.kind} colour={hue(r.b.kind, palette)} size={56} />
              <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{r.b.name}</Text>
              <Text style={{ ...TYPE.small, color: palette.ink }}>{until(r)}</Text>
              {r.b.time && <Text style={{ ...TYPE.small, color: palette.sub }}>{r.b.time[0]!.toUpperCase() + r.b.time.slice(1)}</Text>}
            </View>))}
        </View>
        {next.length > 0 && <><Text style={{ ...TYPE.sectionHead, color: palette.ink, marginTop: SPACE.s2 }}>Next</Text>
          {next.map((r) => <View key={r.b.name} style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2 }}><BugArt kind={r.b.kind} colour={hue(r.b.kind, palette)} size={28} />
            <Text style={{ ...TYPE.bodyStrong, color: palette.ink, flex: 1 }}>{r.b.name}</Text><Text style={{ ...TYPE.small, color: palette.sub }}>{`From ${say(r.spans.find((s) => doy(s[0]) > day)![0])}`}</Text></View>)}</>}
        <Pressable testID="hatch-year" accessibilityRole="button" accessibilityLabel="Whole year" aria-expanded={open === "year"} onPress={() => flip("year")} style={{ minHeight: MIN_HIT, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Text style={{ ...TYPE.sectionHead, color: palette.ink }}>Whole year</Text><Icon name={open === "year" ? "collapse" : "expand"} colour={palette.sub} size={16} /></Pressable>
        {open === "year" && <><Letters pick={month} palette={palette} />{rows.map((r) => <View key={r.b.name} style={{ gap: 2 }}><Text style={{ ...TYPE.small, color: palette.ink }}>{r.b.name}</Text><Band r={r} day={day} palette={palette} height={14} /></View>)}</>}
        <Note kind={kind} palette={palette} />
      </>
    );
  }
  const counts = MONTHS.map((_, m) => groups.map((gr) => rows.filter((r) => gr.kinds.includes(r.b.kind) && inMonth(r, m, false)).length));
  const sum = counts.map((c) => c.reduce((a, b) => a + b, 0)), top = Math.max(...sum), H = 108;
  const val = (r: Row): 0 | 1 | 2 => (inMonth(r, pick, true) ? 2 : inMonth(r, pick, false) ? 1 : 0);
  const list = order(val), best = list.filter((r) => val(r) === 2).length;
  return (
    <>
      <View style={{ flexDirection: "row", gap: 3 }}>
        {MONTHS.map((m, i) => (
          <Pressable key={m} testID={`hatch-month-${i}`} accessibilityRole="button" accessibilityLabel={`${m}: ${sum[i]} hatches`} aria-pressed={i === pick} onPress={() => { setPick(i); setOpen(null); }} style={{ flex: 1 }}>
            <View style={{ height: H + 20, justifyContent: "flex-end" }}>
              {i === pick && <Text {...LABEL_PROPS} style={{ ...TYPE.bodyStrong, textAlign: "center", color: palette.ink }}>{sum[i]}</Text>}
              {sum[i] === 0 ? <View style={{ height: 3, backgroundColor: palette.line2 }} /> : <View style={{ height: (H * sum[i]!) / top, opacity: i === pick ? 1 : 0.38, gap: 1 }}>
                {[...groups].map((gr, k) => counts[i]![k]! > 0 && <View key={gr.key} style={{ flex: counts[i]![k]!, backgroundColor: palette.runSpecies[gr.hue] }} />)}</View>}
            </View>
            <View style={{ borderTopWidth: 3, borderTopColor: i === pick ? palette.accent : "transparent", minHeight: 24, justifyContent: "center" }}>
              <Text {...LABEL_PROPS} style={{ ...TYPE.small, textAlign: "center", color: i === pick ? palette.ink : palette.sub, fontWeight: i === pick ? "700" : "400" }}>{m[0]}</Text></View>
          </Pressable>))}
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: SPACE.s3, rowGap: SPACE.s1 }}>
        {groups.map((gr) => <View key={gr.key} style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s1 }}><View style={{ width: 12, height: 12, backgroundColor: palette.runSpecies[gr.hue] }} /><Text style={{ ...TYPE.small, color: palette.ink }}>{gr.words}</Text></View>)}
      </View>
      <View>
        <Text style={{ ...TYPE.screen, color: palette.ink }}>{MONTHS[pick]}</Text>
        <Text style={{ ...TYPE.small, color: palette.sub, paddingBottom: SPACE.s2 }}>{list.length ? `${list.length} hatches, ${best} at their best this month` : "No hatch on our list"}</Text>
        {list.map((r) => <BugRow key={r.b.name} r={r} v={pick === month ? onDay(r, day) : 0} day={day} open={open === r.b.name} onPress={() => flip(r.b.name)} palette={palette} />)}
      </View>
      <Note kind={kind} palette={palette} />
    </>
  );
}
