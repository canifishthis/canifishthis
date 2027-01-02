/** One row of search's sheet, drawn from its `Row` (search/rows.ts): a heading, a note, a pointer, a place or a water. */
import type { ComponentProps } from "react";
import { View, type GestureResponderEvent } from "react-native";
import { Text } from "../Text";
import { ErrorState } from "../ErrorState";
import { Pressable } from "../Pressable";
import { Button } from "../Button";
import { capFirst, LAKE_GROUP_WORDS, lakeOfGroupWords, type LatLon, searchAlsoLine, searchNameLine, SEARCH_BAR, SEARCH_FIND, nearRowSub, waterRowWords } from "@app/core";
import type { ItemId } from "@app/data";
import { isSelected, useRowDots, type DotReads, type SearchAction, type SearchPick, type SearchTarget } from "@app/ui";
import { Icon, IconText } from "../icons";
import { TYPE } from "../type";
import { GUTTER, SPACE, type Palette } from "../theme";
import { Hit, UNDER } from "./Hit";
import { PointRow } from "./PointRow";
import { openRow, waterTarget, type OpensWater, type Row } from "./rows";
import { hitProps } from "../regs/hit";
import { goStop, recentStop, seeStop } from "./keys";
import { stopProps } from "./listKeys";

export function SheetRow({ r, palette, pick, act, onOpenWater, onOpenPlace, onOpenGauge, onAddSpot, dots, onRecent, onClearRecents,
                          active = null }: {
  r: Row; palette: Palette; pick: SearchPick; act: (a: SearchAction, press?: GestureResponderEvent) => void;
  /** (T1482) the point row's "Add a spot here": the add flow at that point (absent: no such button) */
  onAddSpot?: (at: LatLon) => void;
  /** (T1733, T1734) what a water's row reads its dots from */
  dots: DotReads;
  /** (T247) a recent search tapped: search it again */
  onRecent?: (q: string) => void;
  /** (T247) the recents' Clear */
  onClearRecents?: () => void;
  /** (T858) the stop the web's keyboard highlights (`keyStops`); null: none */
  active?: string | null;
} & OpensWater) {
  const go = () => openRow(r, pick, { onOpenWater, onOpenPlace, onOpenGauge });
  if (r.t === "point")
    return (
      <PointRow point={r.point} palette={palette} selected={isSelected(pick, { kind: "point", point: r.point })} stop={r.key}
                highlighted={active === r.key} onAddSpot={onAddSpot}
                onSelect={() => act({ t: "select", target: { kind: "point", point: r.point } })} />
    );
  if (r.t === "head")
    return (
      <View style={{ flexDirection: "row", alignItems: "baseline", gap: 10,
                     paddingHorizontal: 18, paddingTop: 12, paddingBottom: 8,
                     borderTopWidth: r.key === "near-h" || r.key === "back" ? 0 : 1,
                     borderTopColor: palette.line,
                     backgroundColor: r.band ? palette.placeBand : undefined }}>
        {r.back ? (
          <Pressable {...hitProps({ w: 80, h: 14 })} onPress={() => act({ t: "back" })} accessibilityRole="button"
                     accessibilityLabel={SEARCH_BAR.backToAll} {...stopProps(r.key)}
                     style={active === r.key ? ring(palette.accent, 3) : undefined}>
            <IconText name="back" text={r.label} size={14} gap={2}
                      style={{ ...TYPE.section, color: palette.accent }} />
          </Pressable>
        ) : (
          <Text accessibilityRole="header"
                style={{ ...TYPE.section, color: r.place ? palette.place : palette.faint }}>
            {r.label}
          </Text>
        )}
        {r.right ? (
          <Text style={{ ...TYPE.section, marginLeft: "auto",
                         // `faint` is under 4.5:1 on the band; `place` is not.
                         color: r.band ? palette.place : palette.faint }}>
            {r.right}
          </Text>
        ) : null}
      </View>
    );
  if (r.t === "more") {
    const place = r.of === "places", ink = place ? palette.place : palette.accent;
    return (
      <Pressable {...hitProps({ w: 200, h: 48 })} testID={`search-all-${r.of}`} onPress={() => act({ t: r.of })}
                 accessibilityRole="button" accessibilityLabel={r.text} {...stopProps(r.key)}
                 style={({ pressed }) => ({ minHeight: 48, flexDirection: "row", alignItems: "center", gap: SPACE.s1, paddingHorizontal: 18,
                                            borderTopWidth: 1, borderTopColor: palette.line,
                                            backgroundColor: pressed ? palette.tint : place ? palette.placeBand : palette.card,
                                            ...(active === r.key ? ring(ink, -2) : null) })}>
        <Text style={{ ...TYPE.bodyStrong, color: ink }}>{r.text}</Text>
        <Icon name="expand" colour={ink} size={20} />
      </Pressable>
    );
  }
  if (r.t === "failed")
    return <ErrorState palette={palette} message={r.text} style={NOTE} testID="search-failed" />;
  if (r.t === "note")
    return (
      <Text style={{ ...TYPE.small, color: palette.sub, ...NOTE }}>
        {r.text}
      </Text>
    );
  if (r.t === "recents")
    return (
      /*
       * (T730, owner 2026-11-14: "recent searchs take up a huge amount") THE RECENTS, ONE COMPACT BLOCK: a heading line
       * with its Clear, then a small tag per search (the one button's `small` kind: card, hairline, square), wrapping —
       * four short searches fit on one or two lines where six 48 px rows took most of the sheet.
       */
      <View testID="search-recents" style={{ borderTopWidth: 1, borderTopColor: palette.line, marginTop: 10,
                                             paddingHorizontal: 18, paddingTop: 10, paddingBottom: 12, gap: 8 }}>
        {/* (T1418) at the largest text size the heading and Clear are wider than the row: Clear drops under the heading, whole */}
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", columnGap: 12 }}>
          <Text accessibilityRole="header" style={{ ...TYPE.section, color: palette.faint, flexShrink: 1 }}>{SEARCH_FIND.recent}</Text>
          <Pressable {...hitProps({ w: 40, h: 14 })} testID="search-clear-recents" onPress={onClearRecents} accessibilityRole="button"
                     accessibilityLabel={SEARCH_FIND.clearLabel} style={{ marginLeft: "auto" }}>
            <Text style={{ ...TYPE.section, color: palette.accent }}>{SEARCH_FIND.clear}</Text>
          </Pressable>
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {r.list.map((q) => (
            <Button key={q} palette={palette} kind="small" icon="search" label={q} testID={`search-recent-${q}`}
                    a11yLabel={SEARCH_FIND.again(q)} onPress={() => onRecent?.(q)} nativeID={stopProps(recentStop(q)).nativeID}
                    style={active === recentStop(q) ? ring(palette.accent, 2) : undefined} />
          ))}
        </View>
      </View>
    );
  if (r.t === "see")
    return (
      /*
       * A GROUP NAME THAT ONLY POINTS (owner 2026-10-22): its line, then each water it names as its own way
       * in — straight to that water (`onOpenWater`, the one opener); a named row that matched no water is
       * said in the line and has no button.
       */
      <View testID={`search-see-${r.key}`}
            style={{ borderTopWidth: 1, borderTopColor: palette.line, paddingHorizontal: 18,
                     paddingTop: 12, paddingBottom: 14, gap: 10 }}>
        <Text style={{ ...TYPE.body, color: palette.ink }}>{r.line}</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {r.see.map((t, at) => t.item === null ? null : (
            <Pressable {...hitProps({ w: 80, h: 44 })} key={`${at}:${t.item}`} onPress={() => onOpenWater(t.item!)}
                       accessibilityRole="button" accessibilityLabel={SEARCH_BAR.open(t.name)}
                       {...stopProps(seeStop(r.key, at))}
                       style={({ pressed }) => ({
                         ...(active === seeStop(r.key, at) ? ring(palette.ink, 2) : null),
                         flexDirection: "row", alignItems: "center", gap: 2, minHeight: 44,
                         paddingLeft: 12, paddingRight: 6, borderWidth: 1.5,
                         borderColor: palette.accent, borderRadius: palette.r.box,
                         backgroundColor: pressed ? palette.tint : palette.card })}>
              <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{t.name}</Text>
              <Icon name="next" colour={palette.accent} size={20} />
            </Pressable>
          ))}
        </View>
      </View>
    );
  if (r.t === "place") {
    const t: SearchTarget = { kind: "place", place: r.place };
    return (
      <Hit palette={palette} tone={palette.place} bar band name={r.place.name}
           sub={SEARCH_BAR.placeSub(capFirst(r.place.kind), r.place.apart)}
           label={SEARCH_BAR.showPlace(r.place.name, r.place.apart)}
           onPress={() => act({ t: "select", target: t })}
           stop={r.key} highlight={active === r.key ? "row" : null} />
    );
  }
  if (r.t === "gauge")
    return (
      <Pressable {...hitProps({ w: 200, h: 56 })} testID={`search-gauge-${r.gauge.station}`} onPress={go} accessibilityRole="button"
                 accessibilityLabel={SEARCH_FIND.gaugeOpen(r.gauge.name)} {...stopProps(r.key)}
                 style={({ pressed }) => ({ minHeight: 56, flexDirection: "row", alignItems: "center", gap: SPACE.s3, paddingHorizontal: GUTTER + SPACE.s1 / 2, paddingVertical: SPACE.s2,
                                            borderTopWidth: 1, borderTopColor: palette.line, backgroundColor: pressed ? palette.tint : palette.card,
                                            ...(active === r.key ? ring(palette.accent, -2) : null) })}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{r.gauge.name}</Text>
          <Text style={{ ...TYPE.meta, color: palette.sub }}>{SEARCH_FIND.gaugeLine(r.gauge.now ?? null)}</Text>
        </View>
        <Icon name="next" colour={palette.accent} size={20} />
      </Pressable>
    );
  if (r.t === "near") {
    const t: SearchTarget = { kind: "water", item: r.near.item, name: r.near.name };
    return (
      <WaterHit palette={palette} tone={palette.accent} name={r.near.name}
           item={r.near.item} dots={dots}
           sub={nearRowSub(r.near.kind, r.near.km)}
           selected={isSelected(pick, t)}
           label={SEARCH_BAR.show(r.near.name)}
           goLabel={SEARCH_BAR.open(r.near.name)}
           onPress={(e) => act({ t: "select", target: t }, e)}
           onGo={go}
           stop={r.key} highlight={highlightOf(r.key, active)} />
    );
  }
  if (r.t === "cut") {
    // (T927) A BOUNDARY PLACE: its words, the water it is on and that its rules change there; select frames it on the
    // map (its mark, the water lit), go opens the water at the part holding it
    const c = r.cut;
    const t: SearchTarget = { kind: "cut", cut: c };
    return (
      <WaterHit palette={palette} tone={palette.accent} name={c.words}
           item={c.item} dots={dots}
           alias={c.matchedAs !== null ? searchAlsoLine(c.matchedAs) : null}
           sub={SEARCH_FIND.cutLine(c.water)}
           selected={isSelected(pick, t)}
           label={SEARCH_FIND.cutShow(c.words, c.water)}
           goLabel={SEARCH_FIND.cutOpen(c.words, c.water)}
           onPress={(e) => act({ t: "select", target: t }, e)}
           onGo={go}
           stop={r.key} highlight={highlightOf(r.key, active)} />
    );
  }
  if (r.t === "lakes")
    return (
      <Pressable {...hitProps({ w: 200, h: 48 })} testID="search-all-lakes" onPress={() => act({ t: "lakes", item: r.item })}
                 accessibilityRole="button" accessibilityLabel={LAKE_GROUP_WORDS.allOf(r.name, r.n)} {...stopProps(r.key)}
                 style={({ pressed }) => ({ minHeight: 48, flexDirection: "row", alignItems: "center", gap: SPACE.s1, paddingLeft: UNDER, paddingRight: GUTTER,
                                            borderTopWidth: 1, borderTopColor: palette.line, backgroundColor: pressed ? palette.tint : palette.card,
                                            ...(active === r.key ? ring(palette.accent, -2) : null) })}>
        <Text style={{ ...TYPE.bodyStrong, color: palette.accent, flexShrink: 1 }}>{LAKE_GROUP_WORDS.all(r.n)}</Text>
        <Icon name="expand" colour={palette.accent} size={20} />
      </Pressable>
    );
  const h = r.hit;
  // (T1425 pick B) a water whose name another shares says the card's line, its region and town once (`waterRowWords`)
  const under = r.under ? lakeOfGroupWords(h, r.same) : null, words = under ?? r.words ?? waterRowWords(h, r.dup, r.same);
  const named = words.spoken;
  const t = waterTarget(r);
  return (
    <WaterHit palette={palette} tone={palette.accent} name={under?.name ?? h.name} said={named} under={r.under}
         item={h.item} dots={dots}
         alias={under ? null : searchNameLine(h)}
         sub={words.sub}
         strongSub={r.dup && !r.under}
         selected={isSelected(pick, t)}
         label={SEARCH_BAR.show(named)}
         goLabel={SEARCH_BAR.open(named)}
         onPress={(e) => act({ t: "select", target: t }, e)}
         onGo={go}
         stop={r.key} highlight={highlightOf(r.key, active)} />
  );
}

/** Where a line of plain words stands in the list. */
const NOTE = { paddingHorizontal: 18, paddingTop: 10 } as const;

/** A water's row: `Hit` with the dots its water wears on the map's day, in the map's view. (T2200) A lake under its group has the group's. */
function WaterHit({ item, dots, ...row }: { item: ItemId; dots: DotReads } & Omit<ComponentProps<typeof Hit>, "status" | "salmon" | "day">) {
  return row.under ? <Hit {...row} /> : <DottedHit item={item} dots={dots} {...row} />;
}
function DottedHit({ item, dots, ...row }: ComponentProps<typeof WaterHit>) {
  return <Hit {...row} {...useRowDots(item, dots)} day={dots.day} />;
}

/** (T858) which of a result's two controls the keyboard highlights: the row, its open action, or neither. */
const highlightOf = (key: string, active: string | null): "row" | "go" | null =>
  active === key ? "row" : active === goStop(key) ? "go" : null;

/** (T858) the keyboard's highlight on a control: the ring its own keyboard focus draws (web outline; never on a phone). */
const ring = (colour: string, offset: number) =>
  ({ outlineWidth: 2, outlineStyle: "solid" as const, outlineColor: colour, outlineOffset: offset });

