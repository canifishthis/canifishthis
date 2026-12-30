/** (T1411 step 2; the owner's pick A, 2026-12-06) Saving a satellite corridor on a phone. See `./useCorridorSave.d.ts`. */
import { MAP_GUARD_WORDS, now, reportFailure } from "@app/core";
import { corridorDownloadVM, corridorSpaceVM } from "@app/core/corridor-download";
import { corridorBlockVM, corridorFit, corridorPartKey, corridorReplaces, corridorScope, cutLines, stretchParts, SATELLITE_HOME_WORDS, wholeStart,
         corridorCovered, corridorEstimate, corridorNoun, corridorOf, corridorPieceSlowly, corridorSavedVM, corridorSaveVM, dragRing, isWhole, moveRing, pointAtKm,
         riverLine, riverPoint, startStretch, stepRing, stretchDraw, stretchLines, stretchPart, type CorridorPiece, type CorridorScope, type RiverLine,
         type Stretch } from "@app/core/corridor-save";
import type { CorridorDetail, CorridorStretch, LonLat } from "@app/core/corridors";
import { useMapGuard, type MapStretch } from "@app/map";
import { corridorLines } from "@app/map/corridors";
import { useBackLayer } from "@app/ui";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Linking, Platform, ScrollView, useWindowDimensions, View } from "react-native";
import { announce } from "../announce";
import { Button } from "../Button";
import { Icon } from "../icons";
import { Pressable } from "../Pressable";
import { Text } from "../Text";
import { LABEL_PROPS, LABEL_SCALE, TYPE } from "../type";
import { growingRead } from "./growingRead";
import { pickMark } from "./pickMark";
import { detailMinWidth } from "./detailMinWidth";
import { SPACE, type Palette } from "../theme";
import { MIN_HIT } from "../regs/hit";
import { DownloadPanel } from "./native/DownloadPanel";
import { LivePicture } from "./native/LivePicture";
import { SEED, useSeed } from "./native/testSeed";
import { SatelliteBlock } from "./native/SatelliteBlock";
import { OverBox, SpaceCard } from "./native/SpaceCard";
import { StretchSlider } from "./native/StretchSlider";
import { CORRIDORS, saver } from "./native/store";
import { SATELLITE_ASK, SATELLITE_HOME } from "./satelliteHome";
import { Paths } from "expo-file-system";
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
 *  window's pictures look at; or that they could not be read (reported). */
type Read = { readonly key: string; readonly lines: LonLat[][]; readonly river: RiverLine | null; readonly at: LonLat | null }
  | { readonly key: string; readonly unread: true };
/** The outline of the stretch chosen (worked out once the rings rest); null piece: it could not be made (reported). */
type Sized = { readonly key: string; readonly piece: CorridorPiece | null; readonly at: Stretch | null; readonly lines: readonly (readonly LonLat[])[];
    readonly spot: LonLat | null };

/** How long the rings rest before the size is worked out again (the outline is too slow to make on every move). */
const SIZE_AFTER_MS = 250;
/** The window's share of the screen at most, under the map: the map above it keeps the rest to drag the rings on. */
const PANEL_SHARE = 0.5;
/** The window's pictures look at the river where it is wide: this far up from the stretch's lower end, km (T1505). */
const LOOK_KM = 2;

const lookAt = (river: RiverLine | null, at: Stretch | null, other: LonLat | null): LonLat | null =>
  river && at ? pointAtKm(river, Math.min(at[1], at[0] + LOOK_KM)) : other;

/** What the window opens on: the whole river (null), or (the Map tab's "Choose another part") the part saved, its detail,
 *  and the corridor the new part replaces. */
type Start = { readonly at: CorridorStretch | null; readonly detail: CorridorDetail; readonly replaces: string; readonly whole: boolean } | null;

/** The box that holds these lines (null: none). */
function linesBox(lines: readonly (readonly LonLat[])[]): [number, number, number, number] | null {
  let b: [number, number, number, number] | null = null;
  for (const l of lines) for (const [x, y] of l) b = b ? [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)] : [x, y, x, y];
  return b;
}

/** A breath between two steps of slow work, in which the phone draws and takes a tap; false: no longer wanted. */
const breath = async (live: () => boolean): Promise<boolean> => { await new Promise<void>((done) => { setTimeout(done, 0); }); return live(); };

/**
 * THE WATER'S LINES: all of a river. (T2158) One of several parts is read part by part, each in its own box: read in one, a long river's box is far too big
 * for the zoom its small sections are in, and the Fraser's read never ended (T1531). Of a lake of several parts, the open one. Null: no longer wanted.
 */
async function readWater(w: CorridorWater, scope: CorridorScope | null, live: () => boolean): Promise<Omit<Extract<Read, { lines: unknown }>, "key"> | null> {
  const parts: LonLat[][][] = [];
  if (scope) parts.push(await corridorLines(w.at, scope.sections, scope.box));
  else if (w.partSids.length <= 1)
    parts.push(w.tight ? await growingRead(w.at, w.sections, w.box, corridorLines, pickMark) : await corridorLines(w.at, w.sections, w.box));
  else for (const [i, sids] of w.partSids.entries()) {
    const box = w.partBoxes?.[i];
    if (!box) throw new Error(`corridor: part ${i} of ${w.item} has no box`);
    parts.push(await corridorLines(w.at, sids, box));
    if (!await breath(live)) return null;
  }
  const lines = parts.flat();
  // km 0 is the mouth where the release places it; else the lower end by the order of the parts (a river of one part runs the way its pieces were found)
  const partOf = parts.length > 1 ? parts.flatMap((p, i) => p.map(() => i)) : undefined;
  return { lines, river: w.kind === "stream" ? riverLine(lines, w.mouth, partOf, new Set(w.partSides?.flatMap((s, i) => (s ? [i] : [])))) : null, at: riverPoint(lines) };
}

export function useCorridorSave(w: CorridorWater | null, palette: Palette): CorridorSaveUI {
  const snap = useSyncExternalStore(CORRIDORS.subscribe, CORRIDORS.get);
  const [open, setOpen] = useState(false);
  const [detail, setDetail] = useState<CorridorDetail>("standard");
  const [read, setRead] = useState<Read | null>(null);
  const [range, setRange] = useState<Stretch | null>(null);
  const [sized, setSized] = useState<Sized | null>(null);
  const [start, setStart] = useState<Start>(null);
  /** (T2158) the outlines worked out for the water read last, by stretch: the whole of a long river takes a while */
  const outlines = useRef(new Map<string, Sized>());
  /** (T1580) Download pressed before the size of the stretch between the ends was found: the stretch it was pressed for (`sizeKey`) */
  const [want, setWant] = useState<string | null>(null);
  /** (T1502) the satellite's own place is open: the card with the bar, its buttons */
  const [home, setHome] = useState(false);
  /** (T1505) what the phone has free, read when the window opens; null: not known */
  const [free, setFree] = useState<number | null>(null);
  /** (T1549) the phone's whole storage, for the space bar; null: not known */
  const [total, setTotal] = useState<number | null>(null);
  /** (T1549) the corridor the window is showing the download of (Download keeps the window; Close or Done ends it) */
  const [dl, setDl] = useState<string | null>(null);
  /** (T1579) a finger holds a ring: the size and the pictures wait for its release, so the ring follows the finger */
  const [holding, setHolding] = useState(false);
  const seed = useSeed();
  const { height } = useWindowDimensions();
  /** (T1386) the owner's switch, step 1 up: no NEW satellite saves (the window never opens; what is saved stays: seen, stopped, removed) */
  const savesOff = !useMapGuard().view.saves;

  // the test bed's seed links (its build only)
  const water = useRef(w);
  water.current = w;
  useEffect(() => {
    if (!seedLink) return;
    const sub = Linking.addEventListener("url", ({ url }) => { seedLink(url, water.current); });
    return () => sub.remove();
  }, []);

  /** a river of several parts: the window works on all of it, told of its parts */
  const several = w?.kind === "stream" && w.partSids.length > 1;
  /** (T1958) the open part, by which a saved corridor is told to be of it */
  const here = useMemo(() => w && { ...corridorScope(w), name: w.partName ?? "" }, [w]);
  /** (T1531) a lake of several parts: the open one alone is saved */
  const lakePart = w && w.kind !== "stream" && here?.part ? here : null;
  // another water opened: start again
  const item = w?.item ?? null;
  /** the read's key: another part of a lake is read afresh */
  const readKey = lakePart ? `${item}|${lakePart.key}` : item;
  useEffect(() => { setOpen(false); setHome(false); setRead(null); setRange(null); setSized(null); setStart(null); setDl(null); setWant(null); outlines.current.clear(); }, [item]);
  // (T1579) a window closed with a ring held hears no release: nothing stays held
  useEffect(() => { if (!open) { setHolding(false); setWant(null); } }, [open]);
  // (T1696) a read that failed is not kept past its window: opened again, the water is read again
  useEffect(() => { if (!open) setRead((r) => (r && "unread" in r ? null : r)); }, [open]);
  /** the window opened: on the whole river, or on the part saved (its detail) to choose another. (T2158) A long river starts on Standard, the smaller size */
  const begin = (s: Start) => {
    if (savesOff) return;
    pickMark("window-begin");
    setStart(s);
    setDetail(s && (!several || s.at || s.whole) ? s.detail : several ? "standard" : "closeup");
    setHome(false);
    setOpen(true);
  };
  // what the phone has free, read each time the window opens and (T1696) each time a size is found: another area may be
  // downloading into it meanwhile
  useEffect(() => {
    if (!open) return;
    try { setFree(Paths.availableDiskSpace); setTotal(Number.isFinite(Paths.totalDiskSpace) ? Paths.totalDiskSpace : null); } catch (e) { reportFailure(e); setFree(null); setTotal(null); }
  }, [open, sized?.key]);

  // THE WATER'S LINES, read from the map's tiles once the window opens (once per water)
  useEffect(() => {
    if (!open || !w || !readKey || read?.key === readKey) return;
    let live = true;
    pickMark("read-start");
    readWater(w, lakePart, () => live).then(
      (r) => { pickMark("read-done"); if (live && r) { setRead({ key: readKey, ...r }); setRange(r.river ? startStretch(r.river, start?.at ?? null) : null); } },
      (e) => { reportFailure(e); if (live) setRead({ key: readKey, unread: true }); });
    return () => { live = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, readKey]);
  const got = read && read.key === readKey && "lines" in read ? read : null;
  const river = got?.river ?? null;
  // (review 1) each time the window opens the rings start again: on the whole river, or on the part saved
  useEffect(() => { if (open && river) setRange(startStretch(river, start?.at ?? null)); }, [open]);  // eslint-disable-line react-hooks/exhaustive-deps
  const at: Stretch | null = river && range ? range : null;

  // THE OUTLINE OF THE STRETCH, worked out once the rings rest
  const sizeKey = got ? `${got.key}:${at?.join("-") ?? "all"}` : null;
  // (T1579) never while a finger holds an end: worked out (and the pictures moved) once it lets go and the ends rest. (T2158) With pauses: a long river's
  // outline takes seconds, and the ends can be moved meanwhile
  useEffect(() => {
    if (!open || !got || !sizeKey || holding || sized?.key === sizeKey) return;
    const had = outlines.current.get(sizeKey);
    if (had) { setSized(had); return; }
    let live = true;
    const t = setTimeout(() => {
      const lines = river && at ? stretchLines(river, at) : got.lines;
      void corridorPieceSlowly(lines, { lake: w?.kind !== "stream" }, () => breath(() => live)).catch((e: unknown) => { reportFailure(e); return null; }).then((piece) => {
        if (!live) return;
        // (T1505) the pictures look at the river itself where it is wide: LOOK_KM up from the stretch's lower end, not its middle
        // (a lake: a point of its shore)
        const s = { key: sizeKey, piece, at, lines, spot: lookAt(river, at, got.at) };
        if (piece) outlines.current.set(sizeKey, s);
        setSized(s);
      });
    }, at && river && !isWhole(at, river.km) ? SIZE_AFTER_MS : 0);
    return () => { live = false; clearTimeout(t); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, sizeKey, holding]);
  /** the stretch between the rings now has its outline (else what is shown is the last one's, until it is worked out) */
  const sizedNow = sized !== null && sized.key === sizeKey;
  // (T1579, T1580) WHILE THE RINGS MOVE the last stretch's sizes, pictures and Download stay as they were (never blanked on every
  // move, nor Download turned off): they change once the new outline is worked out. Only this read's (another part: none)
  const last = sized && got && sized.key.startsWith(`${got.key}:`) ? sized : null;
  const piece = last?.piece ?? null;
  // the pictures' spot: kept while the rings move, so the two live maps are not made again on every move
  // (T2158) before the first size is found: the river's own start, so a long river's pictures do not wait for its outline
  const first = useMemo(() => got && lookAt(got.river, got.river && startStretch(got.river, start?.at ?? null), got.at), [got, start]);
  const spot = last?.spot ?? first;
  const unread = (read !== null && read.key === readKey && "unread" in read) || (sizedNow && !sized!.piece);

  const held = snap.corridors;
  const dlId = dl ?? seed.watch;
  const dlC = dlId ? held.find((c) => c.id === dlId) ?? null : null;
  // a download cancelled or removed elsewhere: its view ends
  useEffect(() => { if (dl && !dlC && !snap.corridors.some((c) => c.id === dl)) setDl(null); }, [dl, dlC, snap.corridors]);
  // (T1997) THE PHONE SAYS ALOUD that a download started or tried again here stopped or is done, also with its window closed: a blind angler
  // would wait, hear nothing, and leave home without the map. Once for each run: only what was going is said to have ended
  const [follow, setFollow] = useState<string | null>(null);
  const going = useRef<string | null>(null);
  const followed = follow ? held.find((c) => c.id === follow) ?? null : null;
  useEffect(() => {
    if (!followed) return;
    if (followed.state === "downloading" || followed.state === "waiting-wifi") { going.current = followed.id; return; }
    if (going.current !== followed.id) return;
    going.current = null;
    const said = corridorDownloadVM(followed, { ios: false, failure: followed.failure ?? null });
    announce(`${said.head}. ${said.note}`);
  }, [followed?.id, followed?.state]);  // eslint-disable-line react-hooks/exhaustive-deps
  // the part a new one replaces is removed once it is kept: what it holds is not counted as already here
  const from = open && start ? held.find((c) => c.id === start.replaces) ?? null : null;
  const replaces = useMemo(() => from && (!several || (last?.at && river && corridorReplaces(from, { detail, at: last.at, total: river.km, stem: cutLines(river, last.at[0], last.at[1]) }))) ? from.id : null,
                           [from, last, detail, river, several]);
  const estimate = useMemo(() => {
    if (!piece) return null;
    const stays = replaces ? held.filter((c) => c.id !== replaces) : held;
    return { standard: corridorEstimate({ ...piece, detail: "standard" }, stays),
             closeup: corridorEstimate({ ...piece, detail: "closeup" }, stays) };
  }, [piece, held, replaces]);
  // (T1958) every picture of it on the phone is not the water saved: only its own save draws it
  const covered = useMemo(() => !!w && !!last && estimate?.[detail].packs === 0
    && corridorCovered({ item: w.item, detail, lines: last.lines }, replaces ? held.filter((c) => c.id !== replaces) : held), [w, last, estimate, detail, held, replaces]);
  const vm = w && corridorSaveVM({
    name: w.name, noun: corridorNoun(w.kind), lake: w.kind !== "stream", detail,
    stretch: river && at ? { at, total: river.km, fromMouth: river.fromMouth } : null,
    replacing: replaces !== null,
    estimate: unread ? "unread" : want ? null : estimate, covered,
  });
  const saved = useMemo(() => (item ? corridorSavedVM(held, item, here) : null), [held, item, here]);

  // (T1549) the window's way out: Close, Done, Back. A download in it keeps going (the grey ring, More > Offline maps); only Cancel stops it
  const leave = () => { setDl(null); SEED.set({ watch: null }); setOpen(false); };
  useBackLayer(open, leave);
  useBackLayer(home && !open, () => setHome(false));
  // the Layers sheet's way in, while this water is open
  const name = w?.name ?? null;
  useEffect(() => {
    if (!name) return;
    SATELLITE_HOME.set({ name, item: item!, open: () => setHome(true), window: () => begin(null) });
    return () => SATELLITE_HOME.set(null);
  }, [name]);  // eslint-disable-line react-hooks/exhaustive-deps
  // (T1540) a water picked on the map that was not open: its window opens as its Map tab comes up
  useEffect(() => { if (item && SATELLITE_ASK.take(item)) begin(null); }, [item]);  // eslint-disable-line react-hooks/exhaustive-deps

  /** the ends moved; they stand still while a Download pressed waits for its size, so what was pressed is what is saved */
  const reshape = (to: (s: Stretch) => Stretch) => { if (!want) setRange((s) => s && to(s)); };
  // THE MAP'S STRETCH: drawn, and its rings dragged (snapped to the river) or stepped
  const draw = useMemo(() => river && at ? stretchDraw(river, at) : null, [river, at]);
  const labels = vm?.rings ?? null, values = vm?.ringValues ?? null;
  const stretch = useMemo((): MapStretch | null => !open || dlC || !river || !draw || !labels || !values ? null : {
    draw, labels, values,
    drag: (i, p) => reshape((s) => dragRing(river, s, i, p)),
    step: (i, dir) => reshape((s) => stepRing(s, i, dir, river.km)),
    hold: setHolding,
  }, [open, dlC !== null, river, want, draw, labels?.[0], labels?.[1], values?.[0], values?.[1]]);  // eslint-disable-line react-hooks/exhaustive-deps

  const save = (z: Sized) => {
    if (!w || !z.piece) return;
    const whole = !river || !z.at || isWhole(z.at, river.km);
    const c = corridorOf(z.piece, { id: `${w.item}-${now().toString(36)}`, item: w.item, name: w.name, kind: w.kind, detail,
                                    part: river && z.at ? stretchPart(z.at, river.km) : lakePart ? "middle" : "whole",
                                    ...(river && z.at ? { km: z.at[1] - z.at[0] } : {}),
                                    stretch: whole ? null : { from: z.at![0], to: z.at![1], total: river!.km },
                                    area: lakePart && { key: lakePart.key, name: lakePart.name },
                                    // what the part open says is saved of it (`corridorIsHere`)
                                    parts: several && !whole ? stretchParts(river, z.at!).map((i) => ({ key: corridorPartKey(w.partSids[i]!), name: w.partNames?.[i] ?? "" })) : null,
                                    replaces });
    // (T1549, owner 2026-12-13) the window stays: it shows this download (its bar), then Done
    setDl(c.id);
    // the ends go with this: one still under a finger may never tell its release
    setHolding(false);
    going.current = c.id;
    setFollow(c.id);
    try { void saver().save(c); } catch (e) { reportFailure(e); }
  };
  // (T1580) Download is on while the last outline fits; pressed before the ends' new one is worked out, it waits for it, so what is saved is exactly the
  // stretch between the ends. Shown, and not saved, if that one does not fit
  const download = () => { if (sizedNow) save(sized!); else setWant(sizeKey); };
  useEffect(() => {
    if (!want) return;
    if (want !== sizeKey) setWant(null);
    else if (sizedNow) { setWant(null); if (sized!.piece && fit.fits !== false && !(adding0?.packs === 0 && covered)) save(sized!); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [want, sizeKey, sizedNow]);
  /** (T1696) "Try again" on a failed area: that same area again, its stretch and detail; never a new one beside it. The
   *  owner's switch that stops new saves stops it too, as it stops the window */
  const retry = (id: string) => { if (savesOff) return; setFollow(id); try { void saver().retry(id).catch(reportFailure); } catch (e) { reportFailure(e); } };
  const cancelDl = () => { const id = dlC?.id; leave(); if (id) void saver().stop(id).catch(reportFailure); };

  // (T1502, owner 2026-12-10) THE SATELLITE'S OWN PLACE: the Map tab's body holds no save block (the map keeps its room); a
  // download button on the map and a row in the Layers sheet open the card with the bar. Once a part is saved the card says
  // which, and its main button opens the rings on it again to choose another (owner 2026-12-06).
  const kind = w?.kind ?? "", block = useMemo(() => (item ? corridorBlockVM(held, item, corridorNoun(kind), here) : null), [held, item, kind, here]);
  const H = SATELLITE_HOME_WORDS;
  const rail = !w || !block ? null : (
    <Pressable onPress={() => setHome(true)} accessibilityRole="button" accessibilityLabel={H.button(w.name)} testID="satellite-home-rail"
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
        {savesOff ? <Text testID="satellite-saves-off" style={{ ...TYPE.small, color: palette.sub, marginBottom: SPACE.s2 }}>{MAP_GUARD_WORDS.savesOff}</Text> : null}
        <SatelliteBlock vm={block} palette={palette}
                        onMain={() => (block.state === "failed" && block.id ? retry(block.id) : saved ? begin({ at: wholeStart(saved.start), detail: saved.detail, replaces: saved.id, whole: held.some((c) => c.id === saved.id && c.part === "whole") }) : begin(null))}
                        onSecond={(id, act) => { try { void (act === "stop" ? saver().stop(id) : saver().remove(id)); } catch (e) { reportFailure(e); } }} />
      </ScrollView>
    </View>
  );

  // (T1505) whether this save fits: on the phone and in the engine's limit, for the detail chosen
  const adding0 = estimate ? estimate[detail] : null;
  // (T1549) the test bed's near-limit: some packs counted as held already
  const adding = adding0 && seed.extraPacks ? { ...adding0, packs: adding0.packs + seed.extraPacks } : adding0;
  const fit = corridorFit({ held: replaces ? held.filter((c) => c.id !== replaces) : held, free,
                            adding, bytes: adding0 ? adding0.bytes : null, lake: w?.kind !== "stream", detail });
  const space = corridorSpaceVM({ total, free, held: replaces ? held.filter((c) => c.id !== replaces) : held, adding });
  const panel = !open || !w || !vm ? null : (
    <View testID="corridor-save" style={{ backgroundColor: palette.card, borderTopWidth: 1.5, borderTopColor: palette.ink,
                                          maxHeight: height * PANEL_SHARE }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2, paddingHorizontal: SPACE.s3,
                     paddingTop: SPACE.s2 }}>
        <Text accessibilityRole="header" style={{ ...TYPE.small, color: palette.sub, flex: 1 }}>{vm.head}</Text>
        {!dlC && <Button palette={palette} kind="ghost" grow={false} label={vm.cancel} testID="corridor-save-cancel"
                         onPress={() => setOpen(false)} />}
      </View>
      {dlC ? (
        <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ padding: SPACE.s3 }}>
          <DownloadPanel vm={corridorDownloadVM(dlC, { ios: Platform.OS === "ios", failure: dlC.failure ?? seed.failure })}
                         palette={palette} onStop={cancelDl} onLeave={leave} />
        </ScrollView>
      ) : <>
      {/* still while an end is held: an iPhone's scroll view runs beside the slide, so a finger drifting up scrolled the window too */}
      <ScrollView testID="corridor-save-scroll" scrollEnabled={!holding} style={{ flexShrink: 1 }} contentContainerStyle={{ gap: SPACE.s3, paddingHorizontal: SPACE.s3, paddingBottom: SPACE.s2 }}>
        {vm.range !== null && (
          // (review 2) no live region: it would speak on every move of a drag; a ring's own value is said after a step
          <View testID="corridor-stretch">
            <Text style={{ ...TYPE.lead, color: palette.ink }} testID="corridor-stretch-range">{vm.range}</Text>
            {vm.length && <Text style={{ ...TYPE.small, color: palette.sub }} testID="corridor-stretch-length">{vm.length}</Text>}
            {river && at && vm.rings && vm.ringValues && (
              <StretchSlider at={at} total={river.km} labels={vm.rings} values={vm.ringValues} palette={palette} hold={setHolding}
                             move={(i, km) => reshape((s) => moveRing(s, i, km, river.km))} step={(i, dir) => reshape((s) => stepRing(s, i, dir, river.km))} />
            )}
            {vm.hint && <Text style={{ ...TYPE.small, color: palette.sub }}>{vm.hint}</Text>}
            {/* in sight with the rings: what happens to the part saved */}
            {vm.replaces && <Text style={{ ...TYPE.small, color: palette.ink }} testID="corridor-save-replaces">{vm.replaces}</Text>}
          </View>
        )}
        {/* over the pictures: in sight as the ends are slid */}
        {fit.over && !want && <OverBox over={fit.over} palette={palette} />}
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
                           style={{ flex: 1, minHeight: MIN_HIT, minWidth: detailMinWidth(o.t), gap: SPACE.s1, padding: on ? 3 : 4, borderWidth: on ? 2 : 1,
                                    borderColor: on ? palette.accent : palette.line2, backgroundColor: on ? palette.tint : palette.card }}>
                  {spot ? <LivePicture key={`${o.k}-${spot.join(",")}`} at={spot} detail={o.k} palette={palette} />
                    // (T1531, W46) never a grey box that says nothing: the river being read, or why it could not be
                    : <View testID={`corridor-picture-${o.k}-wait`}
                            style={{ width: "100%", aspectRatio: 1, backgroundColor: palette.line2, justifyContent: "center", padding: SPACE.s2 }}>
                        <Text maxFontSizeMultiplier={LABEL_SCALE} style={{ ...TYPE.small, color: palette.ink, textAlign: "center" }}>{vm.pictureWait}</Text>
                      </View>}
                  <View style={{ paddingHorizontal: SPACE.s1 }}>
                    <Text {...LABEL_PROPS} style={{ ...TYPE.bodyStrong, color: palette.ink }}>{o.t}</Text>
                    {o.size !== "" && <Text style={{ ...TYPE.small, color: palette.sub }}>{o.size}</Text>}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
        <SpaceCard vm={space} fit={fit} palette={palette} />
        {vm.held && <Text style={{ ...TYPE.small, color: palette.ink }} testID="corridor-save-held">{vm.held}</Text>}
        <Text style={{ ...TYPE.small, color: palette.sub }}>{vm.note}</Text>
      </ScrollView>
      {/* Download stays in sight under what scrolls: the window is never scrolled to find it */}
      <View style={{ paddingHorizontal: SPACE.s3, paddingVertical: SPACE.s2 }}>
        <Button palette={palette} label={vm.download.label} icon="download" testID="corridor-save-download"
                onPress={vm.download.enabled && fit.fits !== false ? download : undefined} />
      </View>
      </>}
    </View>
  );

  return {
    rail, panel: panel ?? homePanel, stretch,
    // the map frames the whole water while its window is open ((T1531) the open part under the satellite place alone)
    frame: !w ? null : open ? lakePart?.box ?? (w.tight && got ? linesBox(got.lines) ?? w.box : w.box) : home ? here!.box : null,
    whole: open && several,
    lit: open && w ? lakePart?.sections ?? w.sections : null,
    // while the window is open a tap on the river is the window's: it never steps to another part under the rings
    tap: () => open,
  };
}
