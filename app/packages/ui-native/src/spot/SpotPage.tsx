/**
 * (T1317, owner 2026-11-30: "A: spot + visit pages") THE SPOT PAGE: what does not change about a spot, then its visits. Back
 * ("Spots"), Edit, ⋯; the name large over "<water> · <folder> · N visits"; (T2098) "Open today" or
 * "Closed today" when that is sure; the buttons Rules / Map / Parking (when one is saved) / Share; THE NEXT FEW DAYS first,
 * drawn with the Conditions forecast row's own tiles (`ForecastRow`, T1189) and the likeness line; About this spot; then
 * VISITS · N and a card per visit, NEWEST FIRST (a press opens the visit's page). (T2098, owner 2026-12-28 "A: At the bottom") "Add a
 * visit" is a full button that stays under the page; after a visit is added the page opens at the visits, under "Visit saved". (T1317 E) A spot with no
 * visit: "VISITS · 0", the line that none is saved, and the next days say they need a rated visit (the row's "none" line).
 *
 * Editing the spot changes what is the spot's alone (its name, description, parking, folder); a visit's notes, photos, stars and
 * clarity are edited on the visit's page. It draws `SpotPageVM` (@app/ui) and decides nothing.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { TextInput, useWindowDimensions, View } from "react-native";
import { Text } from "../Text";
import { Pressable } from "../Pressable";
import { FOLDER_WORDS, headerDotTone, SPOT_PAGE_WORDS as W, SPOT_WORDS, labelled } from "@app/core";
import { nextDaysState, useBackLayer, type LikeVisitView, type SpotPageVM, type SpotToday } from "@app/ui";
import type { PhotoStore } from "@app/data/spots";
import { ForecastRow } from "../shell/ForecastRow";
import { Button } from "../Button";
import { CoachSpot, useCoachTarget } from "../CoachMarks";
import { Icon, type IconName } from "../icons";
import { CAPPED_SCALE, labelMinWidth, TYPE } from "../type";
import { SectionHead } from "../SectionHead";
import { SPACE, type Palette } from "../theme";
import { toneColour } from "../tone";
import { CaveatBlock } from "../regs/KeepBlocks";
import { NO_ACTIONS } from "../regs/LineText";
import { hitProps } from "../regs/hit";
import { Confirm } from "./Confirm";
import { ParkingBlock } from "./Parking";
import { Block, Section } from "./parts";
import { usePageName } from "../useSay";
import { SpotDays } from "./SpotDays";
import { PAGE_END, PageFrame } from "./PageFrame";
import { SpotMenu, type MenuRow } from "./SpotMenu";
import { useKeepInView } from "./useKeepInView";
import { useBarId } from "../useBarId";
import { VisitCard } from "./VisitCard";

/** the spot's edit: what is the spot's alone */
export interface SpotDraft { title: string; about: string; parking: { lat: number; lon: number } | null; folder: string | null }

export interface SpotPageProps {
  palette: Palette; theme: string;
  vm: SpotPageVM;
  /** the spot's description as saved */
  about: string;
  /** the spot has no title of its own: the prompt to name it */
  untitled: boolean;
  /** the coming days against the visits (`useLikeVisit`); null: not read yet */
  like: LikeVisitView | null;
  photoStore?: Pick<PhotoStore, "uri">;
  /** the ‹: where it goes, in words, and the press */
  back: string; onBack: () => void;
  /** (T2098) the water's rules at the part nearest to the spot; absent: no Rules button. `openingRules`: that part is being looked up */
  onRules?: () => void; openingRules?: boolean;
  /** the water by name, for the Rules button said aloud */
  waterName?: string | null;
  /** (T2098) the line under the name; null: nothing sure to say. "reading": its room is kept, so the page does not move when it comes, or when none does */
  today?: SpotToday | "reading";
  /** (T2098) a visit was added a moment ago: said over the cards, and the page opens there */
  visitSaved?: boolean;
  onMap?: () => void;
  parking: { lat: number; lon: number } | null;
  onDirections?: () => void;
  /** the Share button (the water's link): null where there is no share port; `said` is its line ("Link copied") */
  share: { press: () => void; said: string | null; busy: boolean } | null;
  onOpenVisit: (id: string) => void;
  onAddVisit?: () => void;
  /** the ⋯ rows the host offers; absent rows are not drawn */
  onMove?: () => void; onReport?: () => void; onDelete?: () => void;
  /** a delete / save that failed, said in full */
  error: string | null;
  // editing
  edit: SpotDraft | null; folderName: string | null; dirty: boolean;
  onEdit?: () => void; onSave?: () => void; onDiscard: () => void;
  onTitle?: (s: string) => void; onAbout?: (s: string) => void;
  onParkingHere?: () => void; onParkingPick?: () => void; onParkingRemove?: () => void; parkingNotice: string | null;
  /** the folder row of the edit: opens the picker */
  onFolder?: () => void;
  /** the shell asks before dropping an unsaved edit (a tab change, P01) */
  askToDiscard: boolean; onKeepEditing: () => void;
  /** the folder picker, drawn over the page when open (the host's, it holds the folders) */
  overlay?: React.ReactNode;
}

/** the gap between the buttons, a button's side padding, and what it holds beside its word: the icon (16), its gap (6), the padding and the
 *  border (1.5 a side). 0.54 of the size a letter: the button draws its word at 15, a little over `bodyStrong`. */
const ACTION_GAP = 8, ACTION_PAD = SPACE.s1, ACTION_FRAME = 16 + 6 + 2 * ACTION_PAD + 3;
/** (T2098) How many of `n` buttons stand in one row: four stand two by two. */
const perRow = (n: number): number => (n > 3 ? 2 : n);
/** (T1989) True when the buttons of these words do not fit in their rows in `room` px at this text size; before the first layout, false. */
export const actionsStack = (room: number, fontScale: number, words: readonly string[]): boolean => {
  const scale = Math.min(Math.max(fontScale || 1, 1), CAPPED_SCALE);
  const widest = Math.max(...words.map((w) => labelMinWidth(w, TYPE.bodyStrong, scale, ACTION_FRAME, 0.54)));
  const across = perRow(words.length);
  return room > 0 && across * widest + (across - 1) * ACTION_GAP > room;
};

export function SpotPage(p: SpotPageProps) {
  const { palette, vm } = p;
  const editing = p.edit !== null;
  const titleBar = useBarId("spot-save-bar-title", editing), aboutBar = useBarId("spot-save-bar-about", editing);
  const heading = usePageName(vm.title);
  const [menu, setMenu] = useState(false);
  /** Share pressed with no share port: said, not silent */
  const [noShare, setNoShare] = useState(false);
  const [room, setRoom] = useState(0);
  const { fontScale } = useWindowDimensions();
  // (T2098) once the line of today had its room, it keeps it: an answer that says nothing moves nothing on the page
  const todayRoom = useRef(false);
  if (p.today) todayRoom.current = true;
  const visits = useKeepInView(!!p.visitSaved, PAGE_END);
  const [confirm, setConfirm] = useState<"delete" | "discard" | null>(null);
  const [openDay, setOpenDay] = useState<number | null>(null);
  const coachDays = useCoachTarget("spot:days");
  const days = useMemo(() => nextDaysState(p.like, vm.title, openDay), [p.like, vm.title, openDay]);
  const shown = confirm ?? (p.askToDiscard ? "discard" : null);
  // (T1700) an edit that ended (its save finished under the question) takes its question with it
  useEffect(() => { if (!editing) setConfirm((c) => (c === "discard" ? null : c)); }, [editing]);
  const keep = () => { setConfirm(null); if (!confirm) p.onKeepEditing(); };
  const leaveEdit = () => (p.dirty ? setConfirm("discard") : p.onDiscard());
  // BACK (app/BACK.md): an open question is answered "keep"; an edit is left as Cancel leaves it, asking first when something changed
  useBackLayer(shown !== null || editing, () => (shown ? keep() : leaveEdit()));

  const rows: MenuRow[] = [
    ...(p.onMove ? [{ key: "move", label: W.menu.move, onPress: p.onMove }] : []),
    ...(p.share ? [{ key: "share", label: W.menu.share, onPress: p.share.press }] : []),
    ...(p.onReport ? [{ key: "report", label: W.menu.report, detail: W.menu.reportDetail, onPress: p.onReport }] : []),
    ...(p.onDelete ? [{ key: "delete", label: W.menu.delete, detail: W.menu.deleteDetail(vm.cards.length), danger: true,
                       onPress: () => setConfirm("delete") }] : []),
  ];
  const inputStyle = { ...TYPE.body, color: palette.ink, minHeight: 96, textAlignVertical: "top" as const, borderWidth: 1.5,
                       borderColor: palette.ink, borderRadius: palette.r.box, padding: 12 };
  const actions: { word: string; icon: IconName; testID: string; a11y: string; press?: () => void; busy?: boolean }[] = [
    ...(p.onRules ? [{ word: W.rules, icon: "chart" as const, testID: "spot-rules", a11y: W.rulesLabel(p.waterName ?? null), press: p.onRules, busy: p.openingRules }] : []),
    { word: W.map, icon: "map", testID: "spot-map", a11y: W.mapLabel, press: p.onMap },
    ...(p.parking ? [{ word: W.parking, icon: "locate" as const, testID: "spot-parking-button", a11y: W.parkingLabel, press: p.onDirections }] : []),
    { word: W.share, icon: "share", testID: "spot-share", a11y: W.shareLabel, press: p.share ? p.share.press : () => setNoShare(true), busy: p.share?.busy },
  ];
  const stacked = actionsStack(room, fontScale, actions.map((a) => a.word));
  // two by two: each takes over a third of the row, so a third never fits beside them
  const cell = stacked ? undefined : actions.length > 3 ? { flexGrow: 1, flexBasis: "40%" as const } : { flex: 1 };
  const pickedDay = openDay !== null && p.like?.days ? p.like.days[openDay] ?? null : null;

  return (
    <PageFrame palette={palette} back={{ text: p.back, onPress: p.onBack }} editing={editing}
               onEdit={p.onEdit} editLabel={SPOT_WORDS.editSpot} onCancel={leaveEdit}
               onMore={rows.length ? () => setMenu(true) : undefined} moreLabel={W.more}
               error={p.error} onSave={p.onSave} saveLabel={SPOT_WORDS.saveChanges} bars={[titleBar, aboutBar]}
               scroll={visits?.scroll}
               foot={p.onAddVisit && <Button palette={palette} icon="plus" label={W.addVisit} a11yLabel={W.addVisitLabel} onPress={p.onAddVisit} testID="visit-add" />}
               ask={shown && (
                 <Confirm palette={palette} kind={shown} spot={{ name: vm.title, visits: vm.cards.length }} onCancel={keep}
                          onConfirm={() => { setConfirm(null); if (shown === "delete") p.onDelete?.(); else p.onDiscard(); }}
                          // (T1700) the question closes with its answer
                          onSaveInstead={shown === "discard" && p.onSave ? () => { setConfirm(null); p.onSave!(); } : undefined} />
               )}
               covered={menu} overlay={<>{menu && <SpotMenu palette={palette} rows={rows} onClose={() => setMenu(false)} />}{p.overlay}</>}>
      {p.edit ? (
        <View testID="spot-edit" style={{ gap: 22 }}>
          <CoachSpot k="spot:title">
            <TextInput maxFontSizeMultiplier={CAPPED_SCALE} value={p.edit.title} onChangeText={p.onTitle} inputAccessoryViewID={titleBar} placeholder={SPOT_WORDS.name}
                       placeholderTextColor={palette.faint} accessibilityLabel={SPOT_WORDS.name} style={{ ...TYPE.title, color: palette.ink }} />
          </CoachSpot>
          <Block palette={palette} title={W.about}>
            <TextInput maxFontSizeMultiplier={CAPPED_SCALE} value={p.edit.about} onChangeText={p.onAbout} multiline inputAccessoryViewID={aboutBar} placeholder={SPOT_WORDS.aboutHint}
                       placeholderTextColor={palette.faint} accessibilityLabel={W.about} style={inputStyle} />
          </Block>
          <ParkingBlock palette={palette} parking={p.edit.parking} editable notice={p.parkingNotice}
                        onHere={p.onParkingHere} onPick={p.onParkingPick} onRemove={p.onParkingRemove} />
          {p.onFolder && (
            <Pressable {...hitProps({ w: 300, h: 48 })} onPress={p.onFolder} accessibilityRole="button" testID="spot-edit-folder"
                       accessibilityLabel={labelled(W.menu.move, p.folderName ?? FOLDER_WORDS.none)}
                       style={{ minHeight: 48, flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderRadius: palette.r.box,
                                borderWidth: 1, borderColor: palette.line2 }}>
              <Text style={{ ...TYPE.body, flex: 1, color: palette.ink }}>{p.folderName ?? FOLDER_WORDS.none}</Text>
              <Icon name="next" colour={palette.accent} size={20} />
            </Pressable>
          )}
        </View>
      ) : (
        <>
          <View style={{ gap: 4 }}>
            <Text ref={heading} accessibilityRole="header" testID="spot-title" style={{ ...TYPE.title, color: palette.ink }}>{vm.title}</Text>
            <Text testID="spot-subtitle" style={{ ...TYPE.small, color: palette.sub }}>{vm.subtitle}</Text>
            {todayRoom.current && (
              <View testID="spot-today-room" style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2, paddingTop: 4 }}>
                {p.today && p.today !== "reading" && <View style={{ width: 10, height: 10, backgroundColor: toneColour(palette, headerDotTone(p.today)) }} />}
                <Text testID="spot-today" style={{ ...TYPE.bodyStrong, color: palette.ink }}>{p.today && p.today !== "reading" ? W.today[p.today] : " "}</Text>
              </View>
            )}
            {p.untitled && p.onEdit && (
              <Pressable {...hitProps({ w: 80, h: 44 })} onPress={p.onEdit} accessibilityRole="button" accessibilityLabel={SPOT_WORDS.addTitle}
                         style={{ minHeight: 44, justifyContent: "center" }}>
                <Text style={{ ...TYPE.small, color: palette.accent }}>{SPOT_WORDS.addTitle}</Text>
              </Pressable>
            )}
          </View>

          {/* (T1989, owner 2026-12-25) with very big text the buttons stand one under the other */}
          <View testID="spot-actions" onLayout={(e) => setRoom(e.nativeEvent.layout.width)}
                style={{ flexDirection: stacked ? "column" : "row", flexWrap: stacked ? "nowrap" : "wrap", gap: ACTION_GAP }}>
            {actions.map((a) => {
              const button = <Button palette={palette} kind="ghost" style={{ paddingHorizontal: ACTION_PAD }} icon={a.icon} label={a.word} a11yLabel={a.a11y}
                                     onPress={a.press} busy={a.busy} testID={a.testID} />;
              return a.testID === "spot-map" ? <CoachSpot key={a.testID} k="spot:show" style={cell}>{button}</CoachSpot>
                : <View key={a.testID} style={cell}>{button}</View>;
            })}
          </View>
          {p.share?.said ? <Text testID="spot-share-said" accessibilityRole="alert" style={{ ...TYPE.small, color: palette.sub }}>{p.share.said}</Text> : null}
          {!p.share && noShare ? <Text testID="spot-share-said" accessibilityRole="alert" style={{ ...TYPE.small, color: palette.sub }}>{W.shareUnavailable}</Text> : null}

          {days && (
            <View testID="spot-next-days" ref={coachDays} collapsable={false} style={{ gap: 8 }}>
              <Section palette={palette} title={W.nextDays} testID="spot-next-days-section">
                {/* (T2088, owner 2026-12-28 "B: warning over the days") who may not fish here, and when: the Rules page's own note */}
                {p.like?.barred && <CaveatBlock caveat={p.like.barred} palette={palette} actions={NO_ACTIONS} inset={false} />}
                {p.like?.mode === "predict" ? (
                  // (T1476) the days predicted from rated visits: score tiles, and the picked day's pane
                  <SpotDays like={p.like} picked={openDay} palette={palette} onPick={(i) => setOpenDay(i)} />
                ) : (<>
                <Text style={{ ...TYPE.caption, color: palette.faint }}>{W.nextDaysKey}</Text>
                <ForecastRow state={days} palette={palette} testID="spot-forecast" selectable
                             onPick={(h) => setOpenDay(typeof h === "number" && h !== openDay ? h : null)} />
                {pickedDay && (
                  <View testID="spot-day-why" style={{ gap: 2 }}>
                    {pickedDay.basis ? <Text style={{ ...TYPE.caption, color: palette.faint }}>{pickedDay.basis}</Text> : null}
                    {pickedDay.reasons.map((r) => <Text key={r} style={{ ...TYPE.small, color: palette.sub }}>{r}</Text>)}
                  </View>
                )}
                </>)}
                {p.like?.age ? <Text testID="like-age" style={{ ...TYPE.caption, color: palette.faint }}>{p.like.age}</Text> : null}
              </Section>
            </View>
          )}

          <Block palette={palette} title={W.about}>
            {p.about.trim() !== "" ? (
              <Text selectable testID="spot-about" style={{ ...TYPE.body, color: palette.ink }}>{p.about}</Text>
            ) : (
              <Text style={{ ...TYPE.small, color: palette.faint }}>{W.aboutNone}</Text>
            )}
          </Block>

          <View testID="spot-visits" onLayout={visits?.onBlockLayout} style={{ gap: 10 }}>
            <SectionHead palette={palette}>{vm.heading}</SectionHead>
            {p.visitSaved && (
              <View testID="visit-saved" accessibilityRole="alert" style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2, padding: 12, backgroundColor: palette.tint }}>
                <Icon name="check" colour={palette.accent} size={20} />
                <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{W.visitSaved}</Text>
              </View>
            )}
            {vm.none ? <Text testID="spot-visits-none" style={{ ...TYPE.small, color: palette.faint }}>{vm.none}</Text> : null}
            {vm.cards.map((c) => (
              <VisitCard key={c.id} card={c} palette={palette} photoStore={p.photoStore} onOpen={() => p.onOpenVisit(c.id)} />
            ))}
          </View>
        </>
      )}
    </PageFrame>
  );
}
