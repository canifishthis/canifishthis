/** (T1411 step 2; the owner's pick A, 2026-12-06) Saving a satellite corridor on a phone. See `./useCorridorSave.d.ts`. */
import { now, reportFailure } from "@app/core";
import { corridorEstimate, corridorNoun, corridorOf, corridorPiece, corridorSaveVM, isWhole, moveRing, pointAtKm, riverLine, riverPoint,
         snapKm, stepRing, stretchDraw, stretchLines, stretchPart, type CorridorPiece, type RiverLine,
         type Stretch } from "@app/core/corridor-save";
import type { CorridorDetail, LonLat } from "@app/core/corridors";
import type { MapStretch } from "@app/map";
import { corridorLines } from "@app/map/corridors";
import { useBackLayer } from "@app/ui";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Linking, ScrollView, useWindowDimensions, View } from "react-native";
import { Button } from "../Button";
import { Card } from "../Card";
import { Icon } from "../icons";
import { Pressable } from "../Pressable";
import { Text } from "../Text";
import { TYPE } from "../type";
import { SPACE, type Palette } from "../theme";
import { MIN_HIT } from "../regs/hit";
import { LivePicture } from "./native/LivePicture";
import { CORRIDORS, saver } from "./native/store";
import type { CorridorSaveUI, CorridorWater } from "./useCorridorSave";

/**
 * The test bed's seed (`./native/bench.ts`), in the test bed's build only: Metro inlines EXPO_PUBLIC_PAN_PROBE, so any
 * other build's bundle need not carry the seed (and app.config.js refuses the flag in production; build-apk.sh `--prod`
 * and build-ios-testflight.sh unset it).
 */
const seedLink: typeof import("./native/bench").seedLink | null =
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  process.env.EXPO_PUBLIC_PAN_PROBE === "1" ? require("./native/bench").seedLink : null;

/** The water's lines read from the map's tiles (once per water): the river as one line (null: a lake), and the point the
 *  window's pictures look at; or why not (reported). */
type Read = { readonly key: string; readonly lines: LonLat[][]; readonly river: RiverLine | null; readonly at: LonLat | null }
  | { readonly key: string; readonly unread: true };
/** The outline of the stretch chosen (worked out once the rings rest); null piece: it could not be made (reported). */
type Sized = { readonly key: string; readonly piece: CorridorPiece | null; readonly spot: LonLat | null };

/** How long the rings rest before the size is worked out again (the outline is too slow to make on every move). */
const SIZE_AFTER_MS = 250;
/** The window's share of the screen at most, under the map: the map above it keeps the rest to drag the rings on. */
const PANEL_SHARE = 0.5;

export function useCorridorSave(w: CorridorWater | null, palette: Palette): CorridorSaveUI {
  const snap = useSyncExternalStore(CORRIDORS.subscribe, CORRIDORS.get);
  const [open, setOpen] = useState(false);
  const [detail, setDetail] = useState<CorridorDetail>("standard");
  const [read, setRead] = useState<Read | null>(null);
  const [range, setRange] = useState<Stretch | null>(null);
  const [sized, setSized] = useState<Sized | null>(null);
  const { height } = useWindowDimensions();

  // the test bed's seed links (its build only)
  const water = useRef(w);
  water.current = w;
  useEffect(() => {
    if (!seedLink) return;
    const sub = Linking.addEventListener("url", ({ url }) => { seedLink(url, water.current); });
    return () => sub.remove();
  }, []);

  // another water opened: start again
  const item = w?.item ?? null;
  useEffect(() => { setOpen(false); setRead(null); setRange(null); setSized(null); }, [item]);

  // THE WATER'S LINES, read from the map's tiles once the window opens (once per water); the river as one line, its km
  // counted from the mouth: the release's mouth, or else the lowest part's own lines (a river of one part with no mouth
  // placed runs the way its pieces were found)
  useEffect(() => {
    if (!open || !w || read?.key === w.item) return;
    let live = true;
    const lake = w.kind !== "stream";
    (async () => {
      const lines = await corridorLines(w.at, w.sections, w.box);
      const mouth = lake || w.mouth ? w.mouth
        : w.partSids.length > 1 ? riverPoint(await corridorLines(w.at, w.partSids[0]!, w.box)) : null;
      return { lines, river: lake ? null : riverLine(lines, mouth), at: riverPoint(lines) };
    })().then(
      (r) => { if (live) { setRead({ key: w.item, ...r }); setRange(r.river ? [0, r.river.km] : null); } },
      (e) => { reportFailure(e); if (live) setRead({ key: w.item, unread: true }); });
    return () => { live = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, item]);
  const got = read && read.key === item && "lines" in read ? read : null;
  const river = got?.river ?? null;
  const at: Stretch | null = river && range ? range : null;

  // THE OUTLINE OF THE STRETCH, worked out once the rings rest
  const sizeKey = got ? `${got.key}:${at?.join("-") ?? "all"}` : null;
  useEffect(() => {
    if (!open || !got || !sizeKey || sized?.key === sizeKey) return;
    const t = setTimeout(() => {
      let piece: CorridorPiece | null = null;
      try { piece = corridorPiece(river && at ? stretchLines(river, at) : got.lines); } catch (e) { reportFailure(e); }
      // the pictures look at the middle of the stretch (a lake: a point of its shore)
      setSized({ key: sizeKey, piece, spot: river && at ? pointAtKm(river, (at[0] + at[1]) / 2) : got.at });
    }, at && river && !isWhole(at, river.km) ? SIZE_AFTER_MS : 0);
    return () => clearTimeout(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, sizeKey]);
  const piece = sized && sized.key === sizeKey ? sized.piece : null;
  // the pictures' spot: kept while the rings move, so the two live maps are not made again on every move
  const spot = sized?.spot ?? null;
  const unread = (read !== null && read.key === item && "unread" in read) || (sized !== null && sized.key === sizeKey && !piece);

  const held = snap.corridors;
  const estimate = useMemo(() => piece && {
    standard: corridorEstimate({ ...piece, detail: "standard" }, held),
    closeup: corridorEstimate({ ...piece, detail: "closeup" }, held),
  }, [piece, held]);
  const vm = w && corridorSaveVM({
    name: w.name, noun: corridorNoun(w.kind), lake: w.kind !== "stream", detail,
    stretch: river && at ? { at, total: river.km } : null,
    estimate: unread ? "unread" : estimate,
  });

  useBackLayer(open, () => setOpen(false));

  // THE MAP'S STRETCH: drawn, and its rings dragged (snapped to the river) or stepped
  const draw = useMemo(() => river && at ? stretchDraw(river, at) : null, [river, at]);
  const labels = vm?.rings ?? null;
  const stretch = useMemo((): MapStretch | null => !open || !river || !draw || !labels ? null : {
    draw, labels,
    drag: (i, p) => setRange((s) => {
      const next = s && moveRing(s, i, snapKm(river, p), river.km);
      return next && s && next[0] === s[0] && next[1] === s[1] ? s : next;
    }),
    step: (i, dir) => setRange((s) => s && stepRing(s, i, dir, river.km)),
  }, [open, river, draw, labels?.[0], labels?.[1]]);  // eslint-disable-line react-hooks/exhaustive-deps

  const download = () => {
    if (!w || !piece) return;
    const c = corridorOf(piece, { id: `${w.item}-${now().toString(36)}`, item: w.item, name: w.name, kind: w.kind, detail,
                                  part: river && at ? stretchPart(at, river.km) : "whole",
                                  ...(river && at ? { km: at[1] - at[0] } : {}) });
    setOpen(false);
    void saver().save(c);
  };

  const bar = !w || !vm ? null : (
    <Pressable onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={vm.open}
               testID="corridor-save-open"
               style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: SPACE.s2 }}>
      <Icon name="download" colour={palette.accent} size={20} />
      <Text style={{ ...TYPE.body, flex: 1, color: palette.accent }}>{vm.open}</Text>
    </Pressable>
  );

  const panel = !open || !w || !vm ? null : (
    <View testID="corridor-save" style={{ backgroundColor: palette.card, borderTopWidth: 1.5, borderTopColor: palette.ink,
                                          maxHeight: height * PANEL_SHARE }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2, paddingHorizontal: SPACE.s3,
                     paddingTop: SPACE.s2 }}>
        <Text accessibilityRole="header" style={{ ...TYPE.small, color: palette.sub, flex: 1 }}>{vm.head}</Text>
        <Button palette={palette} kind="ghost" grow={false} label={vm.cancel} testID="corridor-save-cancel"
                onPress={() => setOpen(false)} />
      </View>
      <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ gap: SPACE.s3, paddingHorizontal: SPACE.s3, paddingBottom: SPACE.s2 }}>
        {vm.range !== null && (
          <View testID="corridor-stretch" accessibilityLiveRegion="polite">
            <Text style={{ ...TYPE.lead, color: palette.ink }} testID="corridor-stretch-range">{vm.range}</Text>
            {vm.length && <Text style={{ ...TYPE.small, color: palette.sub }} testID="corridor-stretch-length">{vm.length}</Text>}
            {vm.hint && <Text style={{ ...TYPE.small, color: palette.sub }}>{vm.hint}</Text>}
          </View>
        )}
        {/* (owner's pick A, 2026-12-06 "Side by side") the two details as two square pictures of the same spot; each
            picture is the choice, its name and size under it */}
        <View style={{ gap: SPACE.s1 }}>
          <Text style={{ ...TYPE.small, color: palette.sub }}>{vm.pick}</Text>
          <View accessibilityRole="radiogroup" accessibilityLabel={vm.detailHead} style={{ flexDirection: "row", gap: SPACE.s2 }}>
            {vm.details.map((o) => {
              const on = o.k === detail;
              return (
                <Pressable key={o.k} onPress={() => setDetail(o.k)} accessibilityRole="radio" aria-checked={on}
                           accessibilityLabel={o.label} testID={`option-${o.k}`}
                           style={{ flex: 1, minHeight: MIN_HIT, gap: SPACE.s1, padding: on ? 3 : 4, borderWidth: on ? 2 : 1,
                                    borderColor: on ? palette.accent : palette.line2, backgroundColor: on ? palette.tint : palette.card }}>
                  {spot ? <LivePicture key={`${o.k}-${spot.join(",")}`} at={spot} detail={o.k} palette={palette} />
                    : <View style={{ width: "100%", aspectRatio: 1, backgroundColor: palette.line2 }} />}
                  <View style={{ paddingHorizontal: SPACE.s1 }}>
                    <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{o.t}</Text>
                    {o.size !== "" && <Text style={{ ...TYPE.small, color: palette.sub }}>{o.size}</Text>}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
        <Card palette={palette} testID="corridor-save-size">
          <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{vm.size.line}</Text>
          {vm.size.sub && <Text style={{ ...TYPE.small, color: palette.sub }}>{vm.size.sub}</Text>}
        </Card>
        {vm.refused && <Text style={{ ...TYPE.small, color: palette.closed }} testID="corridor-save-refused">{vm.refused}</Text>}
        <Text style={{ ...TYPE.small, color: palette.sub }}>{vm.note}</Text>
      </ScrollView>
      {/* Download stays in sight under what scrolls: the window is never scrolled to find it */}
      <View style={{ paddingHorizontal: SPACE.s3, paddingVertical: SPACE.s2 }}>
        <Button palette={palette} label={vm.download.label} icon="download" testID="corridor-save-download"
                onPress={vm.download.enabled ? download : undefined} />
      </View>
    </View>
  );

  return {
    bar, panel, stretch,
    lit: open && w ? w.sections : null,
    // while the window is open a tap on the river is the window's: it never steps to another part under the rings
    tap: () => open,
  };
}
