/** (T1411 step 2; the owner's pick A, 2026-12-06) Saving a satellite corridor on a phone. See `./useCorridorSave.d.ts`. */
import { megabytes, now, reportFailure } from "@app/core";
import { CORRIDOR_SAVE_WORDS, CORRIDOR_SHARP_WORDS, corridorBlockVM, corridorFit, sharpestBytes,
         SATELLITE_HOME_WORDS,
         corridorEstimate, corridorNoun, corridorOf, corridorPiece, corridorSavedVM, corridorSaveVM, dragRing, isWhole, pointAtKm,
         riverLine, riverPoint, startStretch, stepRing, stretchDraw, stretchLines, stretchPart, type CorridorPiece, type RiverLine,
         type Stretch } from "@app/core/corridor-save";
import type { CorridorDetail, CorridorStretch, LonLat } from "@app/core/corridors";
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
import { LABEL_PROPS, TYPE } from "../type";
import { detailMinWidth } from "./detailMinWidth";
import { SPACE, type Palette } from "../theme";
import { MIN_HIT } from "../regs/hit";
import { LivePicture } from "./native/LivePicture";
import { CORRIDORS, saver } from "./native/store";
import type { CorridorSaveUI, CorridorWater } from "./useCorridorSave";
import { useProposalLook } from "../proposalLook";
import { SatelliteBlock } from "./native/SatelliteBlock";
import { SaveLevels, type SaveLevel } from "./native/SaveLevels";
import { SATELLITE_HOME } from "./satelliteHome";
import { LOOK_PROBE } from "./native/lookProbe";
import { Chevron } from "../Chevron";
import { Paths } from "expo-file-system";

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

/** What the window opens on: the whole river (null), or (the Map tab's "Choose another part") the part saved, its detail,
 *  and the corridor the new part replaces. */
type Start = { readonly at: CorridorStretch | null; readonly detail: CorridorDetail; readonly replaces: string } | null;

export function useCorridorSave(w: CorridorWater | null, palette: Palette): CorridorSaveUI {
  const snap = useSyncExternalStore(CORRIDORS.subscribe, CORRIDORS.get);
  const [open, setOpen] = useState(false);
  const [detail, setDetail] = useState<CorridorDetail>("standard");
  const [read, setRead] = useState<Read | null>(null);
  const [range, setRange] = useState<Stretch | null>(null);
  const [sized, setSized] = useState<Sized | null>(null);
  const [start, setStart] = useState<Start>(null);
  const { height } = useWindowDimensions();
  // (0.12.1 proposals, lane P4: AGENTS 34d) the looks the owner picks from: T1502 + T1503 the block, T1505 the details
  const look = useProposalLook("t1502");
  const sharpLook = useProposalLook("t1505");
  /** (T1505 B, C) the Sharpest level chosen (drawn only: no build saves past z15 yet) */
  const [sharp, setSharp] = useState(false);
  /** (T1502 round 2) the satellite's own place is open (the C card, its buttons) */
  const [home, setHome] = useState(false);
  /** (T1505 round 2) what the phone has free, read when the window opens; null: not known */
  const [free, setFree] = useState<number | null>(null);
  const levels2 = sharpLook !== "today";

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
  useEffect(() => { setOpen(false); setHome(false); setRead(null); setRange(null); setSized(null); setStart(null); }, [item]);
  /** the window opened: on the whole river (Standard), or on the part saved (its detail) to choose another */
  const begin = (s: Start) => {
    setStart(s); setDetail(levels2 ? "closeup" : s?.detail ?? "standard"); setSharp(false); setHome(false); setOpen(true);
  };
  // (T1505 round 2) what the phone has free, read each time the window opens on the two levels
  useEffect(() => {
    if (!open || !levels2) return;
    try { setFree(Paths.availableDiskSpace); } catch (e) { reportFailure(e); setFree(null); }
    if (detail === "standard") setDetail("closeup");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, levels2]);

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
      (r) => { if (live) { setRead({ key: w.item, ...r }); setRange(r.river ? startStretch(r.river, start?.at ?? null) : null); } },
      (e) => { reportFailure(e); if (live) setRead({ key: w.item, unread: true }); });
    return () => { live = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, item]);
  const got = read && read.key === item && "lines" in read ? read : null;
  const river = got?.river ?? null;
  // (review 1) each time the window opens the rings start again: on the whole river, or on the part saved
  useEffect(() => { if (open && river) setRange(startStretch(river, start?.at ?? null)); }, [open]);  // eslint-disable-line react-hooks/exhaustive-deps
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
  // the part a new one replaces is removed once it is kept: what it holds is not counted as already here
  const replaces = open ? start?.replaces ?? null : null;
  const estimate = useMemo(() => {
    if (!piece) return null;
    const stays = replaces ? held.filter((c) => c.id !== replaces) : held;
    return { standard: corridorEstimate({ ...piece, detail: "standard" }, stays),
             closeup: corridorEstimate({ ...piece, detail: "closeup" }, stays) };
  }, [piece, held, replaces]);
  const vm = w && corridorSaveVM({
    name: w.name, noun: corridorNoun(w.kind), lake: w.kind !== "stream", detail,
    stretch: river && at ? { at, total: river.km, fromMouth: river.fromMouth } : null,
    replacing: start !== null,
    estimate: unread ? "unread" : estimate,
  });
  const saved = w ? corridorSavedVM(held, w.item) : null;

  useBackLayer(open, () => setOpen(false));
  useBackLayer(home && !open, () => setHome(false));
  // (T1502 round 2 proposal B) the Layers sheet's way in, while this water is open
  const name = w?.name ?? null;
  useEffect(() => {
    if (look !== "B" || !name) return;
    SATELLITE_HOME.set({ name, open: () => setHome(true) });
    return () => SATELLITE_HOME.set(null);
  }, [look, name]);

  // THE MAP'S STRETCH: drawn, and its rings dragged (snapped to the river) or stepped
  const draw = useMemo(() => river && at ? stretchDraw(river, at) : null, [river, at]);
  const labels = vm?.rings ?? null, values = vm?.ringValues ?? null;
  const stretch = useMemo((): MapStretch | null => !open || !river || !draw || !labels || !values ? null : {
    draw, labels, values,
    drag: (i, p) => setRange((s) => s && dragRing(river, s, i, p)),
    step: (i, dir) => setRange((s) => s && stepRing(s, i, dir, river.km)),
  }, [open, river, draw, labels?.[0], labels?.[1], values?.[0], values?.[1]]);  // eslint-disable-line react-hooks/exhaustive-deps

  const download = () => {
    if (!w || !piece) return;
    const c = corridorOf(piece, { id: `${w.item}-${now().toString(36)}`, item: w.item, name: w.name, kind: w.kind, detail,
                                  part: river && at ? stretchPart(at, river.km) : "whole",
                                  ...(river && at ? { km: at[1] - at[0] } : {}),
                                  stretch: river && at && !isWhole(at, river.km) ? { from: at[0], to: at[1], total: river.km } : null,
                                  replaces: start?.replaces ?? null });
    setOpen(false);
    void saver().save(c);
  };

  // (owner 2026-12-06 "make sure users can get back to section picking map from download map in the map card") once a part
  // is saved, the card says which, and its button opens the rings on it again to choose another
  const todayBar = !w || !vm ? null : saved ? (
    <View testID="corridor-saved" style={{ gap: SPACE.s1, paddingBottom: SPACE.s3 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2, minHeight: 32 }}>
        <Icon name="check" colour={palette.accent} size={20} />
        <Text style={{ ...TYPE.body, flex: 1, color: palette.ink }} testID="corridor-saved-line">{saved.line}</Text>
      </View>
      {saved.again && (
        <Button palette={palette} kind="small" grow={false} icon="change" label={saved.again} testID="corridor-save-again"
                onPress={() => begin({ at: saved.start, detail: saved.detail, replaces: saved.id })} />
      )}
    </View>
  ) : (
    <Pressable onPress={() => begin(null)} accessibilityRole="button" accessibilityLabel={vm.open}
               testID="corridor-save-open"
               style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: SPACE.s2 }}>
      <Icon name="download" colour={palette.accent} size={20} />
      <Text style={{ ...TYPE.body, flex: 1, color: palette.accent }}>{vm.open}</Text>
    </Pressable>
  );
  // (T1502 round 2, owner 2026-12-11) the save block leaves the Map tab's body for its own place, the C card inside;
  // the way in: A the map's rail, B the Layers sheet, C one short row in the card
  const block = w ? corridorBlockVM(held, w.item, corridorNoun(w.kind)) : null;
  const H = SATELLITE_HOME_WORDS;
  const row = !w || !block ? null : (
    <Pressable onPress={() => setHome(true)} accessibilityRole="button" accessibilityLabel={`${block.title}. ${block.line}`}
               testID="satellite-home-row"
               style={{ minHeight: MIN_HIT, flexDirection: "row", alignItems: "center", gap: SPACE.s2 }}>
      <Icon name={block.state === "saved" ? "check" : "download"} colour={palette.accent} size={20} />
      <View style={{ flex: 1 }}>
        <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{block.title}</Text>
        <Text style={{ ...TYPE.small, color: palette.sub }}>{block.line}</Text>
      </View>
      <Chevron kind="next" colour={palette.sub} />
    </Pressable>
  );
  const bar = !w || !vm || look === "today" ? todayBar : look === "C" ? row : null;
  const rail = look !== "A" || !w || !block ? null : (
    <Pressable onPress={() => setHome(true)} accessibilityRole="button" accessibilityLabel={H.rail(w.name)} testID="satellite-home-rail"
               style={{ width: MIN_HIT, height: MIN_HIT, alignItems: "center", justifyContent: "center", backgroundColor: palette.card,
                        borderWidth: 1, borderColor: palette.line2, borderRadius: palette.r.box, ...palette.lift }}>
      <Icon name={block.state === "saved" ? "check" : "download"} colour={palette.ink} size={24} />
    </Pressable>
  );
  const homePanel = !home || open || !w || !block ? null : (
    <View testID="satellite-home" style={{ backgroundColor: palette.card, borderTopWidth: 1.5, borderTopColor: palette.ink,
                                           maxHeight: height * PANEL_SHARE }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2, paddingHorizontal: SPACE.s3, paddingTop: SPACE.s2 }}>
        <Text accessibilityRole="header" style={{ ...TYPE.small, color: palette.sub, flex: 1 }}>{H.head(w.name)}</Text>
        <Button palette={palette} kind="ghost" grow={false} label={H.close} testID="satellite-home-close" onPress={() => setHome(false)} />
      </View>
      <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ padding: SPACE.s3 }}>
        <SatelliteBlock look="C" vm={block} palette={palette}
                        onMain={() => (saved ? begin({ at: saved.start, detail: saved.detail, replaces: saved.id }) : begin(null))}
                        onSecond={(id, act) => { try { void (act === "stop" ? saver().stop(id) : saver().remove(id)); } catch (e) { reportFailure(e); } }} />
      </ScrollView>
    </View>
  );

  // (T1505 proposal) the details offered: today's two; B adds Sharpest (a guessed size); C is Standard and Sharpest. B and C
  // draw every picture one camera zoom closer (15: tile 16), so the sharper level shows its difference.
  type Opt = { name: string; k: CorridorDetail; t: string; size: string; label: string; on: boolean; press: () => void;
               zoom?: number; tileMax?: number };
  const SW = CORRIDOR_SHARP_WORDS.sharpest;
  const sharpSize = estimate ? CORRIDOR_SHARP_WORDS.guess(megabytes(sharpestBytes(estimate.closeup, estimate.standard))) : "";
  const close = sharpLook === "B" || sharpLook === "C" ? { zoom: 15 } : {};
  const base: Opt[] = (vm?.details ?? []).map((o) => ({ name: o.k, k: o.k, t: o.t, size: o.size, label: o.label,
    on: !sharp && o.k === detail, press: () => { setSharp(false); setDetail(o.k); }, ...close }));
  const sharpest: Opt = { name: "sharpest", k: "closeup", t: SW.name, size: sharpSize,
    label: CORRIDOR_SAVE_WORDS.detailLabel(SW.name, sharpSize, SW.note), on: sharp, press: () => setSharp(true), zoom: 15, tileMax: 16 };
  const options: Opt[] = base;
  void sharpest;
  // (T1505 round 2, owner 2026-12-11 "standard is useless") Close-up and Sharpest; Sharpest is shown, marked: no tile pack holds
  // satellite past z15, so this engine cannot save it (MEASURED 2026-12-10)
  const closeOpt = vm?.details.find((o) => o.k === "closeup") ?? null;
  const levels: SaveLevel[] = !closeOpt ? [] : [
    { name: "closeup", title: closeOpt.t, note: CORRIDOR_SAVE_WORDS.details.closeup.note, size: closeOpt.size, label: closeOpt.label,
      on: !sharp, cant: false, tileMax: 15, press: () => { setSharp(false); setDetail("closeup"); } },
    { name: "sharpest", title: SW.name, note: SW.note, size: sharpSize, label: sharpest.label, on: sharp, cant: true, tileMax: LOOK_PROBE.sharpMax ?? 16,
      press: () => setSharp(true) },
  ];
  const stays = replaces ? held.filter((c) => c.id !== replaces) : held;
  const fit = corridorFit({ held: stays, adding: estimate?.closeup ?? null, free, cant: sharp,
                            bytes: !estimate ? null : sharp ? sharpestBytes(estimate.closeup, estimate.standard) : estimate.closeup.bytes });
  // (T1505 round 2) the pictures look at the river itself where it is wide: 2 km up from the stretch's lower end, not its middle
  const lookSpot = levels2 && river && at ? pointAtKm(river, Math.min(at[1], at[0] + (LOOK_PROBE.km ?? 2))) : spot;
  const canSave = levels2 ? !sharp && fit.fits !== false && !!vm?.download.enabled : !!vm?.download.enabled;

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
          // (review 2) no live region: it would speak on every move of a drag; a ring's own value is said after a step
          <View testID="corridor-stretch">
            <Text style={{ ...TYPE.lead, color: palette.ink }} testID="corridor-stretch-range">{vm.range}</Text>
            {vm.length && <Text style={{ ...TYPE.small, color: palette.sub }} testID="corridor-stretch-length">{vm.length}</Text>}
            {vm.hint && <Text style={{ ...TYPE.small, color: palette.sub }}>{vm.hint}</Text>}
            {/* in sight with the rings: what happens to the part saved */}
            {vm.replaces && <Text style={{ ...TYPE.small, color: palette.ink }} testID="corridor-save-replaces">{vm.replaces}</Text>}
          </View>
        )}
        {/* (owner's pick A, 2026-12-06 "Side by side") the two details as two square pictures of the same spot; each
            picture is the choice, its name and size under it */}
        {levels2 && <SaveLevels look={sharpLook} levels={levels} fit={fit} spot={lookSpot} palette={palette} pick={vm.pick} />}
        {!levels2 && <View style={{ gap: SPACE.s1 }}>
          <Text style={{ ...TYPE.small, color: palette.sub }}>{vm.pick}</Text>
          <View accessibilityRole="radiogroup" accessibilityLabel={vm.detailHead} style={{ flexDirection: "row", gap: SPACE.s2 }}>
            {options.map((o) => {
              const on = o.on;
              return (
                <Pressable key={o.name} onPress={o.press} accessibilityRole="radio" aria-checked={on}
                           accessibilityLabel={o.label} testID={`option-${o.name}`}
                           style={{ flex: 1, minHeight: MIN_HIT, minWidth: detailMinWidth(o.t), gap: SPACE.s1, padding: on ? 3 : 4, borderWidth: on ? 2 : 1,
                                    borderColor: on ? palette.accent : palette.line2, backgroundColor: on ? palette.tint : palette.card }}>
                  {spot ? <LivePicture key={`${o.name}-${spot.join(",")}`} at={spot} detail={o.k} palette={palette} name={o.name}
                                       {...(o.zoom ? { zoom: o.zoom } : {})} {...(o.tileMax ? { tileMax: o.tileMax } : {})} />
                    : <View style={{ width: "100%", aspectRatio: 1, backgroundColor: palette.line2 }} />}
                  <View style={{ paddingHorizontal: SPACE.s1 }}>
                    <Text {...LABEL_PROPS} style={{ ...TYPE.bodyStrong, color: palette.ink }}>{o.t}</Text>
                    {o.size !== "" && <Text style={{ ...TYPE.small, color: palette.sub }}>{o.size}</Text>}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>}
        {!levels2 && <Card palette={palette} testID="corridor-save-size">
          <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{vm.size.line}</Text>
          {vm.size.sub && <Text style={{ ...TYPE.small, color: palette.sub }}>{vm.size.sub}</Text>}
        </Card>}
        {vm.refused && <Text style={{ ...TYPE.small, color: palette.closed }} testID="corridor-save-refused">{vm.refused}</Text>}
        <Text style={{ ...TYPE.small, color: palette.sub }}>{vm.note}</Text>
      </ScrollView>
      {/* Download stays in sight under what scrolls: the window is never scrolled to find it */}
      <View style={{ paddingHorizontal: SPACE.s3, paddingVertical: SPACE.s2 }}>
        <Button palette={palette} label={vm.download.label} icon="download" testID="corridor-save-download"
                onPress={canSave ? download : undefined} />
      </View>
    </View>
  );

  return {
    bar, panel: panel ?? homePanel, stretch, rail,
    lit: open && w ? w.sections : null,
    // while the window is open a tap on the river is the window's: it never steps to another part under the rings
    tap: () => open,
  };
}
