/**
 * (T1317, owner 2026-11-30: "A: spot + visit pages") A VISIT'S PAGE: one day at the spot. Back (the spot's name), Edit, ⋯; the day
 * ("Thu 28 Nov, 7:30") over "<water> · visit 3 of 3"; THE DAY's stars and the water's CLARITY drops; the summary card (the app's
 * flow band and four weather tiles); the notes; the photos; THE ONE TABLE (days across, the hours at the far right where it opens);
 * and the two folds, "Gauges behind the estimate" and "Source and notes", LAST, always.
 *
 * Editing changes what is the person's own on this visit: its day, the two ratings, the notes and the photos. The record (the water,
 * the weather, the week before) is frozen and never recomputed, so a changed day moves the visit, not its record.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { TextInput, View } from "react-native";
import { Text } from "../Text";
import { Pressable } from "../Pressable";
import { now, SPOT_PAGE_WORDS as W, SPOT_WORDS, SPOTS_MENU, visitTitle } from "@app/core";
import { clarityOf, leadUpView, starsOf, useBackLayer, usePhotoUris, useUnits, type DayFlowView, type PhotoEdit, type RefreshNone, type VisitPageVM } from "@app/ui";
import { flowHoursFillable, needsRefresh, refreshReason, spotTraceLine, windowFillable, type PhotoStore, type VisitSpot } from "@app/data/spots";
import { Button } from "../Button";
import { Icon } from "../icons";
import { LeadUpStrip } from "../LeadUpStrip";
import { CAPPED_SCALE, TYPE } from "../type";
import { SectionHead } from "../SectionHead";
import type { Palette } from "../theme";
import { hitProps } from "../regs/hit";
import { Confirm } from "./Confirm";
import { DayFlowBlock } from "./DayFlow";
import { Fold } from "./Fold";
import { PageFrame } from "./PageFrame";
import { useBarId } from "../useBarId";
import { Block, Meta } from "./parts";
import { usePageName } from "../useSay";
import { WaterRecord } from "./Record";
import { Drops, Stars } from "./Rating";
import { SpotMenu, type MenuRow } from "./SpotMenu";
import { SpotPhotos } from "./SpotPhotos";
import { VisitSummaryCard } from "./VisitSummaryCard";
import { VisitTableView } from "./VisitTableView";

/** a visit's edit: what is the person's own on it */
export interface VisitDraft { visitedAt: number; rating: number | null; clarity: number | null; notes: string }

export interface VisitPageProps {
  palette: Palette; theme: string;
  vm: VisitPageVM;
  /** the spot read as this visit: its frozen record, for the two folds */
  record: VisitSpot;
  names?: ReadonlyMap<string, string>;
  photoStore?: Pick<PhotoStore, "uri">;
  /** the ‹: the spot's name */
  back: string; onBack: () => void;
  dayFlow?: { view: DayFlowView | null; onAsk: (() => void) | null };
  onRefresh?: () => void; refreshing?: boolean;
  /** (T1982) why the last pressed Refresh got nothing, said under this page's button as the Spots list says it */
  refreshNone?: RefreshNone | null;
  /** read the day's record again (the page says its record is of another day) */
  onReread?: () => void;
  /** (T1658) that read is running: the button waits */
  rereading?: boolean;
  /** the ⋯ rows: remove this visit (the spot has another), report a problem */
  onRemove?: () => void; onReport?: () => void;
  /** (T2171) "Tell us" under the drops: this visit's clarity, sent when pressed (`ClarityTell`) */
  tell?: ReactNode;
  error: string | null;
  // editing
  /** (T1700) the edit is being saved (a changed day is read first, which can take a while): Save waits, the fields keep still */
  saving?: boolean;
  edit: VisitDraft | null; dirty: boolean; photoEdit?: PhotoEdit;
  onEdit?: () => void; onSave?: () => void; onDiscard: () => void;
  onRating?: (n: number) => void; onClarity?: (n: number) => void; onNotes?: (s: string) => void; onDay?: (n: number) => void;
  askToDiscard: boolean; onKeepEditing: () => void;
}

export function VisitPage(p: VisitPageProps) {
  const { palette, vm, record } = p;
  const editing = p.edit !== null;
  const notesBar = useBarId("visit-save-bar-notes", editing);
  const [menu, setMenu] = useState(false);
  const [confirm, setConfirm] = useState<"visit" | "discard" | null>(null);
  const shown = confirm ?? (p.askToDiscard ? "discard" : null);
  // (T1700) an edit that ended (its save finished under the question) takes its question with it
  useEffect(() => { if (!editing) setConfirm((c) => (c === "discard" ? null : c)); }, [editing]);
  const keep = () => { setConfirm(null); if (!confirm) p.onKeepEditing(); };
  const leaveEdit = () => (p.dirty ? setConfirm("discard") : p.onDiscard());
  useBackLayer(shown !== null || editing, () => (shown ? keep() : leaveEdit()));

  // (T1317) an empty hour that can now be filled is asked for ONCE per visit shown, quietly: no reason line, a blank cell filling in
  const asked = useRef<string | null>(null);
  // (T1982) the visit whose Refresh was pressed here: the page's own quiet ask (below) says nothing when it gets nothing
  const [pressed, setPressed] = useState<string | null>(null);
  const fillable = flowHoursFillable(record) || windowFillable(record);
  useEffect(() => {
    if (!fillable || editing || !p.onRefresh || p.refreshing || asked.current === record.visitId) return;
    asked.current = record.visitId;
    p.onRefresh();
  });

  // (T1700) while the save reads the new day the photos cannot change; while a photo is on its way Save waits for it
  const pe = editing && !p.saving ? p.photoEdit : undefined;
  const busy = !!p.saving || (editing && !!p.photoEdit?.busy);
  const photos = editing && p.photoEdit ? p.photoEdit.refs : vm.photos;
  const uris = usePhotoUris(p.photoStore, photos);
  const rows: MenuRow[] = [
    ...(p.onRemove ? [{ key: "remove", label: W.menu.removeVisit, onPress: () => setConfirm("visit") }] : []),
    ...(p.onReport ? [{ key: "report", label: W.menu.report, detail: W.menu.reportDetail, onPress: p.onReport }] : []),
  ];
  const lead = leadUpView(record.leadUp, record.reading, p.names, useUnits());
  const traceLine = spotTraceLine(record.trace, p.names);
  const df = p.dayFlow?.view ?? null;
  const inputStyle = { ...TYPE.body, color: palette.ink, minHeight: 96, textAlignVertical: "top" as const, borderWidth: 1.5,
                       borderColor: palette.ink, borderRadius: palette.r.box, padding: 12 };
  // the stars and drops as the edit has them while editing (the page's own are the saved ones)
  const stars = p.edit ? starsOf(p.edit.rating) : vm.stars;
  const clarity = p.edit ? clarityOf(p.edit.clarity) : vm.clarity;
  const title = p.edit ? visitTitle(p.edit.visitedAt, now()) : vm.title;
  const heading = usePageName(title);
  return (
    <PageFrame palette={palette} back={{ text: p.back, onPress: p.onBack }} editing={editing}
               onEdit={p.onEdit} editLabel={W.visit.editVisit} onCancel={leaveEdit}
               onMore={rows.length ? () => setMenu(true) : undefined} moreLabel={W.moreVisit}
               error={p.error} onSave={p.onSave} saving={busy} saveLabel={W.visit.saveChanges} bars={[notesBar]}
               ask={shown && (
                 <Confirm palette={palette} kind={shown} onCancel={keep}
                          onConfirm={() => { setConfirm(null); if (shown === "visit") p.onRemove?.(); else p.onDiscard(); }}
                          saving={busy}
                          onSaveInstead={shown === "discard" && p.onSave ? () => { setConfirm(null); p.onSave!(); } : undefined} />
               )}
               covered={menu} overlay={menu ? <SpotMenu palette={palette} rows={rows} onClose={() => setMenu(false)} /> : null}>
      <View style={{ gap: 4 }}>
        <Text ref={heading} accessibilityRole="header" testID="visit-title" style={{ ...TYPE.title, color: palette.ink }}>{title}</Text>
        <Text testID="visit-subtitle" style={{ ...TYPE.small, color: palette.sub }}>{vm.subtitle}</Text>
      </View>

      {p.edit && p.onDay && (
        <View testID="visit-edit-day" style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <View style={{ flex: 1 }}><SectionHead palette={palette}>{W.visit.editDay}</SectionHead></View>
          <Pressable {...hitProps({ w: 44, h: 44 })} onPress={() => p.onDay!(-1)} accessibilityRole="button" accessibilityLabel={W.visit.earlierDay}
                     testID="visit-day-earlier" style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
            <Icon name="back" colour={palette.accent} size={24} />
          </Pressable>
          <Pressable {...hitProps({ w: 44, h: 44 })} onPress={() => p.onDay!(1)} accessibilityRole="button" accessibilityLabel={W.visit.laterDay}
                     testID="visit-day-later" style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
            <Icon name="next" colour={palette.accent} size={24} />
          </Pressable>
        </View>
      )}

      <Block palette={palette} title={W.visit.day}>
        <Stars vm={stars} palette={palette} size={20} testID="visit-stars" onPress={editing ? p.onRating : undefined} />
      </Block>
      <Block palette={palette} title={W.visit.clarity}>
        {/* not said: words, as five drops with none chosen ask for an answer */}
        {clarity.value === null && !editing ? <Text testID="visit-drops" style={{ ...TYPE.small, color: palette.faint }}>{clarity.label}</Text>
          : <Drops vm={clarity} palette={palette} testID="visit-drops" onPress={editing ? p.onClarity : undefined} />}
        {!editing && p.tell}
      </Block>

      {/* (T1701) a record of another day is read again as a whole by the button below: one ask, not two */}
      {!editing && p.onRefresh && !(vm.stale && p.onReread) && needsRefresh(record) && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: palette.r.box, backgroundColor: palette.tint }}>
          <Text style={{ ...TYPE.small, flex: 1, color: palette.sub }}>{[refreshReason(record), ...(pressed === record.visitId && p.refreshNone ? [SPOTS_MENU.refreshNone[p.refreshNone]] : [])].join(" ")}</Text>
          <Button palette={palette} kind="small" label={SPOT_WORDS.refresh} a11yLabel={SPOT_WORDS.refreshSpot} onPress={() => { setPressed(record.visitId); p.onRefresh!(); }} busy={p.refreshing} />
        </View>
      )}

      {!editing && vm.stale && (
        <View testID="visit-stale" accessibilityRole="alert" style={{ gap: 10, padding: 14, borderRadius: palette.r.box, backgroundColor: palette.tint }}>
          <Text style={{ ...TYPE.small, color: palette.ink }}>{vm.stale}</Text>
          {p.onReread && <Button palette={palette} kind="small" label={W.visit.readAgain} onPress={p.onReread} busy={p.rereading} />}
        </View>
      )}
      {!editing && !vm.stale && <VisitSummaryCard summary={vm.summary} palette={palette} theme={p.theme} />}

      <Block palette={palette} title={W.visit.notes}>
        {editing && p.onNotes ? (
          <TextInput maxFontSizeMultiplier={CAPPED_SCALE} value={p.edit!.notes} onChangeText={p.onNotes} editable={!p.saving} multiline inputAccessoryViewID={notesBar} placeholder={W.visit.notesHint}
                     placeholderTextColor={palette.faint} accessibilityLabel={W.visit.notes} testID="visit-notes-field" style={inputStyle} />
        ) : vm.notes.trim() !== "" ? (
          <Text selectable testID="visit-notes" style={{ ...TYPE.body, color: palette.ink }}>{vm.notes}</Text>
        ) : (
          <Text style={{ ...TYPE.small, color: palette.faint }}>{W.visit.noNotes}</Text>
        )}
      </Block>

      {(photos.length > 0 || (pe && pe.sources.length > 0)) && (
        <SpotPhotos photos={photos} uris={uris} pe={pe} palette={palette} />
      )}

      {!editing && (
        <Block palette={palette} title={W.visit.tableHead}>
          <VisitTableView table={vm.table} palette={palette} />
        </Block>
      )}

      {/* THE TWO FOLDS ARE LAST, ALWAYS (owner 2026-11-29) */}
      {!editing && (
        <>
          <Fold palette={palette} title={W.visit.foldGauges} testID="visit-fold-gauges">
            <WaterRecord spot={record} palette={palette} names={p.names} />
          </Fold>
          <Fold palette={palette} title={W.visit.foldSource} testID="visit-fold-source">
            {traceLine && <Text selectable testID="spot-trace" style={{ ...TYPE.small, color: palette.sub }}>{traceLine}</Text>}
            {df && <DayFlowBlock df={df} onAsk={p.dayFlow?.onAsk} palette={palette} />}
            {record.weather?.at ? <Meta palette={palette} at={record.weather.at} backfilled={record.weather.backfilled} /> : null}
            {lead && (
              <Block palette={palette} title={lead.heading}>
                <LeadUpStrip view={lead} palette={palette} />
              </Block>
            )}
          </Fold>
        </>
      )}
    </PageFrame>
  );
}
