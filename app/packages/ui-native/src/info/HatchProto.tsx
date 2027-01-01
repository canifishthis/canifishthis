/** TRIAL ONLY (hatch schedule looks): never merge. `?hatch=A|B|C` picks the look. */
import { useState } from "react";
import { View } from "react-native";
import { Divider } from "../Divider";
import { Disclosure } from "../Disclosure";
import { Pressable } from "../Pressable";
import { Text } from "../Text";
import { MIN_HIT } from "../regs/hit";
import { SPACE, type Palette } from "../theme";
import { LABEL_PROPS, TYPE } from "../type";

// 0 none, 1 some, 2 main; January to December
type Bug = { name: string; what: string; m: string };
const LAKE: Bug[] = [
  { name: "Chironomids", what: "Small midges", m: "000122101000" },
  { name: "Mayflies", what: "Speckled, on lakes", m: "000012111000" },
  { name: "Damselflies", what: "Thin, often blue", m: "000012200000" },
  { name: "Caddisflies", what: "Sedges", m: "000002211000" },
  { name: "Dragonflies", what: "Big, strong fliers", m: "000001210000" },
  { name: "Water boatmen", what: "Small swimming bugs", m: "000100012100" },
];
const RIVER: Bug[] = [
  { name: "Salmonflies", what: "Very big stoneflies", m: "000122100000" },
  { name: "Grannom caddis", what: "Small dark caddisflies", m: "000122011000" },
  { name: "Blue-winged olives", what: "Small mayflies", m: "000022101100" },
  { name: "Golden stoneflies", what: "Big stoneflies", m: "000002210000" },
  { name: "Yellow sallies", what: "Small stoneflies", m: "000012210000" },
  { name: "Green drakes", what: "Big mayflies", m: "000002210000" },
  { name: "Pale evening duns", what: "Mayflies", m: "000002220000" },
  { name: "October caddis", what: "Big orange caddisflies", m: "000000012100" },
];
const L = "JFMAMJJASOND".split("");
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const at = (b: Bug, m: number) => Number(b.m[(m + 12) % 12]);

export const hatchLook = (): string | null => {
  const w = globalThis as { location?: { search?: string } };
  return new URLSearchParams(w.location?.search ?? "").get("hatch") ?? (globalThis as { __hatch?: string }).__hatch ?? null;
};
const bugs = (kind: string | null) => (kind === "lake" ? LAKE : RIVER);
export const hatchNow = (kind: string | null, month: number) => bugs(kind).filter((b) => at(b, month) === 2).map((b) => b.name);

function Cell({ v, palette, height }: { v: number; palette: Palette; height: number }) {
  const c = palette.runSeason.summer;
  return (
    <View style={{ flex: 1, height, backgroundColor: palette.wash, justifyContent: "flex-end" }}>
      {v > 0 && <View style={{ height: v === 2 ? height : height * 0.4, backgroundColor: c }} />}
    </View>
  );
}
function Key({ palette }: { palette: Palette }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: SPACE.s3, rowGap: SPACE.s1 }}>
      {([[2, "Main time"], [1, "Some"]] as const).map(([v, w]) => (
        <View key={v} style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s1 }}>
          <View style={{ width: 16, height: 16, flexDirection: "row" }}><Cell v={v} palette={palette} height={16} /></View>
          <Text style={{ ...TYPE.small, color: palette.ink }}>{w}</Text>
        </View>
      ))}
    </View>
  );
}
function Table({ kind, month, palette }: { kind: string | null; month: number; palette: Palette }) {
  return (
    <View style={{ gap: SPACE.s3 }}>
      <View>
        <View style={{ flexDirection: "row", gap: 2 }}>
          {L.map((l, m) => <Text key={m} {...LABEL_PROPS} style={{ ...TYPE.small, flex: 1, textAlign: "center", color: m === month ? palette.ink : palette.sub, fontWeight: m === month ? "700" : "400" }}>{l}</Text>)}
        </View>
        {bugs(kind).map((b) => (
          <View key={b.name}>
            <Divider palette={palette} />
            <View style={{ paddingVertical: SPACE.s2, gap: SPACE.s1 }}>
              <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "baseline", columnGap: SPACE.s2 }}>
                <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", columnGap: SPACE.s2, flexShrink: 1 }}>
                  <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{b.name}</Text>
                  <Text style={{ ...TYPE.small, color: palette.sub }}>{b.what}</Text>
                </View>
                {at(b, month) > 0 && <Text style={{ ...TYPE.small, color: palette.ink, fontWeight: "600" }}>{at(b, month) === 2 ? "Main time now" : "Some now"}</Text>}
              </View>
              <View style={{ flexDirection: "row", gap: 2 }}>
                {L.map((_, m) => (
                  <View key={m} style={{ flex: 1, flexDirection: "row", ...(m === month ? { outlineWidth: 2, outlineStyle: "solid", outlineColor: palette.ink } : null) }}>
                    <Cell v={at(b, m)} palette={palette} height={22} />
                  </View>
                ))}
              </View>
            </View>
          </View>
        ))}
      </View>
      <Key palette={palette} />
    </View>
  );
}
const guess = (kind: string | null) => kind === "lake"
  ? "Usual months for lakes in B.C., not checked on this lake. Some of these insects may not live here. High, cold lakes are later."
  : "Usual months for rivers in B.C., not checked on this river. Some of these insects may not live here. Cold rivers are often about 2 weeks later.";
function List({ kind, m, v, palette, title, none = "No hatch on our list" }: { none?: string; kind: string | null; m: number; v: (b: Bug) => boolean; palette: Palette; title: string }) {
  const r = bugs(kind).filter(v);
  return (
    <View style={{ gap: SPACE.s1 }}>
      <Text style={{ ...TYPE.small, color: palette.sub }}>{title}</Text>
      {r.length === 0 && <Text style={{ ...TYPE.body, color: palette.ink }}>{none}</Text>}
      {r.map((b) => (
        <View key={b.name} style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "baseline", columnGap: SPACE.s2 }}>
          <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{b.name}</Text>
          <Text style={{ ...TYPE.small, color: palette.sub }}>{at(b, m) === 2 ? "Main time" : "Some"}</Text>
        </View>
      ))}
    </View>
  );
}
export function HatchBody({ look, kind, month, palette }: { look: string; kind: string | null; month: number; palette: Palette }) {
  const [open, setOpen] = useState(false), [pick, setPick] = useState(month);
  const note = <Text style={{ ...TYPE.small, color: palette.sub }}>{guess(kind)}</Text>;
  if (look === "A") return <><Table kind={kind} month={month} palette={palette} />{note}</>;
  if (look === "B") return (
    <>
      <List kind={kind} m={month} v={(b) => at(b, month) > 0} palette={palette} title={`Now, in ${MONTHS[month]}`} />
      <Divider palette={palette} />
      <List kind={kind} m={month + 1} v={(b) => at(b, month + 1) > 0 && at(b, month) === 0} palette={palette} title={`Starts in ${MONTHS[(month + 1) % 12]}`} none="Nothing new" />
      <Disclosure palette={palette} look="strong" title="Whole year" open={open} onToggle={() => setOpen((o) => !o)} testID="hatch-year">
        <View style={{ paddingTop: SPACE.s2 }}><Table kind={kind} month={month} palette={palette} /></View>
      </Disclosure>
      {note}
    </>
  );
  const count = L.map((_, m) => bugs(kind).reduce((n, b) => n + at(b, m), 0)), top = Math.max(...count);
  return (
    <>
      <View style={{ flexDirection: "row", gap: 2 }}>
        {L.map((l, m) => (
          <Pressable key={m} accessibilityRole="button" accessibilityLabel={MONTHS[m]} aria-pressed={m === pick} onPress={() => setPick(m)} testID={`hatch-month-${m}`}
                     style={{ flex: 1, minHeight: MIN_HIT, borderBottomWidth: 3, borderBottomColor: m === pick ? palette.accent : "transparent" }}>
            <View style={{ height: 56, justifyContent: "flex-end", backgroundColor: palette.wash }}>
              <View style={{ height: (56 * (count[m] ?? 0)) / top, backgroundColor: palette.runSeason.summer }} />
            </View>
            <Text {...LABEL_PROPS} style={{ ...TYPE.small, textAlign: "center", color: palette.ink, fontWeight: m === pick ? "700" : "400" }}>{l}</Text>
          </Pressable>
        ))}
      </View>
      <List kind={kind} m={pick} v={(b) => at(b, pick) > 0} palette={palette} title={MONTHS[pick]! + (pick === month ? ", now" : "")} />
      {note}
    </>
  );
}
