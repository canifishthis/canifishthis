/**
 * One spot — the ONLY thing that renders one, in every state it has.
 *
 *   draft   before it is saved: title and notes editable, Back and Save
 *   view    saved: read-only, Edit and Delete
 *   edit    saved and being changed: editable, Discard and Save changes
 *
 * ONE COMPONENT ON PURPOSE. There used to be a second, `Details`, inside the capture flow,
 * and it drifted exactly the way rule 23 predicts: it showed a temperature and nothing else
 * while this screen showed wind, rain, the cloud window and the observation time. A person
 * saved a spot, opened it, and found more than they had been shown. What you confirm before
 * saving must be what you get.
 *
 * EVERYTHING HERE IS A RECORD, NOT A READING. The gauge figure and the weather were copied
 * in when the spot was made and are never recomputed, so nothing on this screen may imply
 * they are current. Each carries its own date, and a value filled in
 * after the fact says so.
 *
 * The trace panel is the same component the Conditions tab shows, fed from the spot's
 * frozen copy instead of a live query. A gauge's representativeness is the most misread
 * number in the app; it may not have two explanations.
 */
import { ErrorState } from "./ErrorState";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, TextInput, View, useWindowDimensions } from "react-native";
import { Selectable, Text } from "./Text";
import { Pressable } from "./Pressable";
import { isUntitled, needsRefresh, refreshReason, spotHeadline, spotLabel, spotPlaceLine, spotRecordSummary, spotTraceLine,
         spotWaterLine, type PhotoStore, type VisitSpot } from "@app/data/spots";
import { SPOT_WORDS as W } from "@app/core";
import { leadUpView, useBackLayer, usePhotoUris, type DayFlowView, type LikeVisitView, type PhotoEdit,
         type VisitsView } from "@app/ui";
import { LeadUpStrip } from "./LeadUpStrip";
import { LikeVisitStrip } from "./LikeVisitStrip";
import { TYPE } from "./type";
import type { Palette } from "./theme";
import { Button } from "./Button";
import { Icon } from "./icons";
import { Confirm } from "./spot/Confirm";
import { DayFlowBlock } from "./spot/DayFlow";
import { Block, Link, Section } from "./spot/parts";
import { WIDE_PANEL } from "./DonorPanel";
import { WaterRecord, WeatherRecord } from "./spot/Record";
import { SpotPhotos } from "./spot/SpotPhotos";
import { RateBlock, VisitsBlock } from "./spot/Visits";
import { ParkingBlock } from "./spot/Parking";
import { hitProps } from "./regs/hit";
import { CoachSpot } from "./CoachMarks";
import { KeyboardBar } from "./KeyboardBar";


export type SpotMode = "draft" | "view" | "edit";

export interface SpotScreenProps {
  /** (T1317) the spot read as the visit the page shows (`visitSpot`); a draft is the new spot's one visit */
  spot: VisitSpot;
  palette: Palette;
  mode?: SpotMode;
  /** Draft and edit only. Absent means the fields are read-only. */
  title?: string;
  notes?: string;
  onTitle?: (s: string) => void;
  onNotes?: (s: string) => void;
  /** (T1317) edit only: the spot's own description. (A draft's one text field IS the description: `notes` there.) */
  about?: string;
  onAbout?: (s: string) => void;
  /** view: leave the screen. draft: back to picking. edit: handled by onDiscard. */
  onBack?: () => void;
  /** (T131) view: where back goes, in words (`@app/core` `spotBack`: the tab it is over, or "Back"). Absent: Spots. */
  back?: string;
  onEdit?: () => void;
  onSave?: () => void;
  onDiscard?: () => void;
  onDelete?: () => void;
  onRefresh?: () => void;
  refreshing?: boolean;
  /** Centre the map here and go to it. Absent in the draft, where there is nothing to go to. */
  onShowOnMap?: () => void;
  /** True in edit mode once something has actually changed. Gates the discard prompt. */
  dirty?: boolean;
  /** A save or delete that failed, said in full (P01); the screen stays open. */
  error?: string | null;
  /** The shell asks before dropping an unsaved edit (a tab change, P01); `onKeepEditing` answers "keep". */
  askToDiscard?: boolean;
  onKeepEditing?: () => void;
  /** S1: where the photos are drawn from (their references resolved). Absent -> a reference cannot be drawn. */
  photoStore?: Pick<PhotoStore, "uri">;
  /** S1, draft and edit: the photos being edited, with add and remove (`usePhotoEdit`). */
  photoEdit?: PhotoEdit;
  /**
   * T51, a saved spot only: its conditions then against today and the next four days (`useLikeVisit`). Absent or null:
   * no strip (a draft has no visit to compare with yet).
   */
  likeVisit?: LikeVisitView | null;
  /**
   * T170, a saved spot only: the visit day's own flow from the day's record, and "Get the flow for that day"
   * (`useDayFlow`). Absent, or a null view: nothing to say (no station, or the reading is the day's own).
   */
  dayFlow?: { view: DayFlowView | null; onAsk: (() => void) | null };
  /**
   * (T294) A saved spot's visits: which is shown (`spot` is the spot read as that visit), its rating, and the actions.
   * Absent (a draft): no visits block and no rating.
   */
  visits?: VisitsView | null;
  onPickVisit?: (id: string) => void;
  /** A star pressed (the shown visit's rating, saved at once). */
  onRate?: (n: number) => void;
  onAddVisit?: () => void;
  /** Remove the shown visit (asked first); offered only while the spot has another. */
  onRemoveVisit?: () => void;
  /**
   * (T310) The spot's parking (view: shown with Directions; edit: set / pick / remove). Absent `parking` and no edit
   * actions: nothing is drawn (a draft has no parking yet).
   */
  parking?: { lat: number; lon: number } | null;
  onParkingHere?: () => void;
  onParkingPick?: () => void;
  onParkingRemove?: () => void;
  onDirections?: () => void;
  /** a line when "Use my location" found nothing */
  parkingNotice?: string | null;
  /** (T819 item 7) the release's station names (`useStationNames`), so a gauge is named, its code after it */
  names?: ReadonlyMap<string, string>;
}

/**
 * THREE HEADED BLOCKS (T284, owner 2026-10-29; reordered T819 item 5): What you added (notes, photographs — then the
 * parking and the visits), That day (the record: water, weather, the week before), The next few days (how alike each
 * looks to that day, and why). A phone reads them in that order in ONE column; from `WIDE_PANEL` up the first two stack in the left column and the third sits beside them, so the
 * comparison is on screen with the day it compares to. The page keeps a reading measure and centres, its header over
 * the same width. The donor panel measures its own column and stays one column inside it.
 */
const MEASURE = { width: "100%", maxWidth: 760, alignSelf: "center" } as const;
const MEASURE_WIDE = { width: "100%", maxWidth: 1120, alignSelf: "center" } as const;
/**
 * (T723) the iOS keyboard's bars that carry the Save button while the title or the notes are typed (`KeyboardBar`): ONE
 * PER FIELD. React Native's InputAccessoryView hands itself to the FIRST text input in the window that names it (Fabric
 * `RCTInputAccessoryComponentView`), so a bar both fields named showed over the title only (simulator, L6 2026-11-20).
 */
const SPOT_SAVE_BARS = { title: "spot-save-bar-title", notes: "spot-save-bar-notes" } as const;

export function SpotScreen(p: SpotScreenProps) {
  const { spot, palette, mode = "view" } = p;
  const wide = useWindowDimensions().width >= WIDE_PANEL;
  const MEASURE_NOW = wide ? MEASURE_WIDE : MEASURE;
  const editable = mode === "draft" || mode === "edit";
  const [confirm, setConfirm] = useState<"delete" | "discard" | "visit" | null>(null);

  // S1: the week before the visit, decided in @app/ui; and the photos — the edit's while editing, else the spot's
  const lead = leadUpView(spot.leadUp, spot.reading, p.names);
  // (T819 items 3, 6) how the spot reaches its gauge, one plain sentence; nothing when no station was traced
  const traceLine = spotTraceLine(spot.trace, p.names);
  const waterLine = spotWaterLine(spot, spotLabel(spot));
  // (T819 item 5) the draft's record starts folded to one card
  const [recordOpen, setRecordOpen] = useState(false);
  const pe = editable ? p.photoEdit : undefined;
  // (T723) a field with the keyboard up carries the Save button on the keyboard's bar (iOS), so Save is never under it
  const saveBar = editable && p.onSave ? SPOT_SAVE_BARS : undefined;
  const photos = pe ? pe.refs : spot.photos;
  const uris = usePhotoUris(p.photoStore, photos);
  const df = p.dayFlow?.view ?? null;

  // Edit with nothing changed is not a decision worth interrupting someone for.
  const leaveEdit = () => (p.dirty ? setConfirm("discard") : p.onDiscard?.());
  const shown = confirm ?? (p.askToDiscard ? "discard" : null);
  // "Keep it" / "Keep editing": nothing deleted, nothing dropped
  const keep = () => { setConfirm(null); if (!confirm) p.onKeepEditing?.(); };
  /*
   * BACK, ON A SPOT (app/BACK.md "Back, everywhere"): an open question is answered "keep"; an edit is left the
   * way Cancel leaves it — asking first when something changed, so no back ever drops an unsaved edit unasked; a spot
   * only viewed is left by the route (to the list). A draft's own steps are the capture's (SpotCapture).
   */
  useBackLayer(shown !== null || mode === "edit", () => (shown ? keep() : leaveEdit()));

  const thatDay = (
    <Section palette={palette} title={W.thatDay} testID="spot-that-day">
    <WaterRecord spot={spot} palette={palette} names={p.names} />
    {traceLine && <Text selectable testID="spot-trace" style={{ ...TYPE.small, color: palette.sub }}>{traceLine}</Text>}

    {/* the trip day's own flow; in the draft too, where a spot added for an earlier day shows what it read */}
    {df && (mode !== "draft" || df.line || df.status) && (
      <DayFlowBlock df={df} onAsk={p.dayFlow?.onAsk} palette={palette} />
    )}

    <WeatherRecord spot={spot} palette={palette} />

    {lead && (
      <Block palette={palette} title={lead.heading}>
        <LeadUpStrip view={lead} palette={palette} />
      </Block>
    )}

    </Section>
  );
  // (T1317) a draft's one text field is the spot's description (owner: "first time addign a spot it has spot info then
  // adds the visit"); a saved spot shows its description, then the shown visit's notes
  const draft = mode === "draft";
  const inputStyle = { ...TYPE.body, color: palette.ink, minHeight: 96, textAlignVertical: "top" as const, borderWidth: 1,
                       borderColor: palette.line, borderRadius: palette.r.box, padding: 12 };
  const added = (
    <Section palette={palette} title={W.added} testID="spot-added">
    {!draft && (spot.about.trim() !== "" || (editable && p.onAbout)) && (
      <Block palette={palette} title={W.about}>
        {editable && p.onAbout ? (
          <TextInput value={p.about ?? ""} onChangeText={p.onAbout} multiline placeholder={W.aboutHint}
                     placeholderTextColor={palette.faint} accessibilityLabel={W.about} style={inputStyle} />
        ) : (
          <Text selectable style={{ ...TYPE.body, color: palette.ink }}>{spot.about}</Text>
        )}
      </Block>
    )}
    <Block palette={palette} title={draft ? W.about : W.notes}>
      {editable && p.onNotes ? (
        <TextInput value={p.notes ?? ""} onChangeText={p.onNotes} multiline inputAccessoryViewID={saveBar?.notes}
                   placeholder={draft ? W.aboutHint : W.notesHint}
                   placeholderTextColor={palette.faint} accessibilityLabel={draft ? W.about : W.notes}
                   style={inputStyle} />
      ) : spot.notes.trim() !== "" ? (
        <Text selectable style={{ ...TYPE.body, color: palette.ink }}>{spot.notes}</Text>
      ) : (
        <Text style={{ ...TYPE.small, color: palette.faint }}>{W.noNotes}</Text>
      )}
    </Block>

    {(photos.length > 0 || (pe && pe.sources.length > 0)) && (
      <SpotPhotos photos={photos} uris={uris} pe={pe} palette={palette} />
    )}
    </Section>
  );
  /*
   * (T819 item 5) WHAT THE PERSON ADDED COMES FIRST: their notes and photos, the spot's parking, its visits and the
   * shown visit's rating; then the record of the day. The draft folds the record into one card that opens to it all,
   * so a new spot's notes are not three to five screens of numbers down.
   */
  const mine = (
    <>
      {added}
      {/* (T310) where to park: the spot's own, not a visit's */}
      {mode !== "draft" && (p.parking || (editable && p.onParkingPick)) && (
        <ParkingBlock palette={palette} parking={p.parking ?? null} editable={editable} notice={p.parkingNotice ?? null}
                      onHere={p.onParkingHere} onPick={p.onParkingPick} onRemove={p.onParkingRemove}
                      onDirections={p.onDirections} />
      )}
      {/* (T294) the spot's visits: pick one (the page shows it), add another, remove the one shown */}
      {mode === "view" && p.visits && (
        <VisitsBlock view={p.visits} palette={palette} onPick={p.onPickVisit} onAdd={p.onAddVisit}
                     onRemove={p.onRemoveVisit && (() => setConfirm("visit"))} />
      )}
      {/* the shown visit's rating, under the visit it rates: one press saves it */}
      {mode === "view" && p.visits && <RateBlock view={p.visits.rate} palette={palette} onRate={p.onRate} />}
    </>
  );
  const record = mode !== "draft" ? thatDay : (
    <View testID="spot-record-fold" style={{ gap: 18 }}>
      <Pressable {...hitProps({ w: 300, h: 44 })} onPress={() => setRecordOpen(!recordOpen)} accessibilityRole="button"
                 aria-expanded={recordOpen} accessibilityLabel={recordOpen ? W.hideRecord : W.showRecord}
                 style={{ gap: 4, padding: 14, borderRadius: palette.r.box, borderWidth: 1, borderColor: palette.line2 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Text style={{ ...TYPE.bodyStrong, flex: 1, color: palette.ink }}>{W.thatDay}</Text>
          <Icon name={recordOpen ? "collapse" : "expand"} colour={palette.accent} size={18} />
        </View>
        <Text testID="spot-record-summary" style={{ ...TYPE.small, color: palette.ink }}>{spotRecordSummary(spot)}</Text>
        <Text style={{ ...TYPE.caption, color: palette.faint }}>{W.recordDetail}</Text>
      </Pressable>
      {recordOpen && thatDay}
    </View>
  );
  const nextDays = mode !== "draft" && p.likeVisit && (
      <Section palette={palette} title={W.nextDays} testID="spot-next-days">
        <LikeVisitStrip view={p.likeVisit} palette={palette} />
      </Section>
  );

  // (T342) the spot screen is a pane: its reading text copies with the phone's own long-press
  return (
    <Selectable>
    {/* (T819, the owner's Android spots) ANDROID 15 IS EDGE-TO-EDGE: the window no longer shrinks for the keyboard, so
        the Save row at the foot sat under it while the notes were typed (the test bed's "is Save changes above it?").
        The page is padded by the keyboard's overlap on Android; iOS keeps its own (the scroll view's keyboard insets,
        T723) and the web has no soft keyboard to avoid: one value, so `Platform.select`. */}
    <KeyboardAvoidingView behavior={Platform.select({ android: "padding" as const, default: undefined })}
                          style={{ flex: 1, backgroundColor: palette.card }}>
      <View style={{ flexDirection: "row", alignItems: "center",
                     justifyContent: "space-between",
                     paddingHorizontal: 18, paddingTop: 14, paddingBottom: 6, ...MEASURE_NOW }}>
        {mode === "edit" ? (
          <Link palette={palette} label={W.cancelEditing} text={W.cancel} onPress={leaveEdit} />
        ) : p.onBack ? (
          <Link palette={palette} label={W.back} icon="back"
                text={mode === "draft" ? W.back : p.back ?? W.spots} onPress={p.onBack} />
        ) : <View />}

        <View style={{ flexDirection: "row", gap: 18 }}>
          {mode === "view" && p.onEdit && (
            <Link palette={palette} label={W.editSpot} text={W.edit} onPress={p.onEdit} />
          )}
          {mode === "view" && p.onDelete && (
            <Link palette={palette} label={W.deleteSpot} text={W.delete} tone={palette.closed}
                  onPress={() => setConfirm("delete")} />
          )}
        </View>
      </View>

      {p.error ? (
        <ErrorState palette={palette} message={p.error} style={{ paddingHorizontal: 18 }} />
      ) : null}

      {shown && (
        <Confirm palette={palette}
                 kind={shown}
                 onCancel={keep}
                 onConfirm={() => {
                   setConfirm(null);
                   if (shown === "delete") p.onDelete?.();
                   else if (shown === "visit") p.onRemoveVisit?.();
                   else p.onDiscard?.();
                 }}
                 onSaveInstead={shown === "discard" ? p.onSave : undefined} />
      )}

      {/* (T723 F2, G10) iOS: the focused title / notes kept above the keyboard (iOS-only prop: Android resizes its
          window), a tap on a button with the keyboard up acts at once instead of only closing the keyboard, and a drag
          of the page puts the keyboard away ("on-drag": Save rides on the keyboard now, so nothing is under it).
          NOT "interactive" (L6 2026-11-20, simulator): a drag down the page with the keyboard's Save bar up left the
          keyboard half way down and the app's main thread in a loop (~7,000 keyboard preference reads a second for
          45 minutes, until the bench's cap) */}
      <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
                  contentContainerStyle={{ padding: 18, paddingTop: 6, gap: 22,
                                           paddingBottom: 40, ...MEASURE_NOW }}>
        <View style={{ gap: 4 }}>
          {editable && p.onTitle ? (
            // (T466) the walkthrough's "Name it" rings the name (a draft's)
            <CoachSpot k={mode === "draft" ? "capture:title" : "spot:title"}>
            <TextInput value={p.title ?? ""} onChangeText={p.onTitle} inputAccessoryViewID={saveBar?.title}
                       placeholder={W.name} placeholderTextColor={palette.faint}
                       accessibilityLabel={W.name}
                       style={{ ...TYPE.title, color: palette.ink }} />
            </CoachSpot>
          ) : (
            <Text style={{ ...TYPE.title, color: palette.ink }}>{spotLabel(spot)}</Text>
          )}
          {/* A title is optional, so the prompt is an offer rather than a warning — but it
              is worth offering, because the list shows this and a coordinate is hard to
              pick out of twenty. */}
          {!editable && isUntitled(spot) && p.onEdit && (
            <Pressable {...hitProps({ w: 80, h: 44 })} onPress={p.onEdit} accessibilityRole="button"
                       accessibilityLabel={W.addTitle} style={{ minHeight: 44, justifyContent: "center" }}>
              <Text style={{ ...TYPE.small, color: palette.accent }}>{W.addTitle}</Text>
            </Pressable>
          )}
          {/* The visit, in the reader's own time (P12b) — the day they were at the water. */}
          <Text testID="spot-when" style={{ ...TYPE.small, color: palette.sub }}>
            {spotHeadline(spot)}
          </Text>
          {/* The name it had when it was pinned, even if the registry has renamed it; never the title said twice (T819) */}
          {waterLine && <Text testID="spot-water" style={{ ...TYPE.small, color: palette.faint }}>{waterLine}</Text>}
        </View>

        {p.onRefresh && needsRefresh(spot) && (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 14,
                         borderRadius: palette.r.box, backgroundColor: palette.tint }}>
            <Text style={{ ...TYPE.small, flex: 1, color: palette.sub }}>
              {refreshReason(spot)}
            </Text>
            <Button palette={palette} kind="small" label={W.refresh} a11yLabel={W.refreshSpot} onPress={p.onRefresh} busy={p.refreshing} />
          </View>
        )}

        {p.onShowOnMap && (
          // (T466) the walkthrough's "On the map" rings it
          <CoachSpot k="spot:show">
          <Pressable {...hitProps({ w: 120, h: 44 })} onPress={p.onShowOnMap} accessibilityRole="button"
                     accessibilityLabel={W.showOnMap}
                     style={{ flexDirection: "row", alignItems: "center", gap: 10,
                              paddingVertical: 12, paddingHorizontal: 14, borderRadius: palette.r.box,
                              borderWidth: 1, borderColor: palette.line2 }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{W.showOnMap}</Text>
              {/* (T819 item 10) the coordinates are said here, once, not in the header or the list */}
              <Text selectable testID="spot-place" style={{ ...TYPE.caption, color: palette.faint }}>{spotPlaceLine(spot)}</Text>
            </View>
            <Icon name="next" colour={palette.accent} size={18} />
          </Pressable>
          </CoachSpot>
        )}

        {wide ? (
          <View style={{ flexDirection: "row", gap: 36, alignItems: "flex-start" }}>
            <View style={{ flex: 1, minWidth: 0, gap: 28 }}>{mine}{record}</View>
            <View style={{ flex: 1, minWidth: 0 }}>{nextDays}</View>
          </View>
        ) : (<>{mine}{record}{nextDays}</>)}
      </ScrollView>

      {editable && p.onSave && (
        // ONE WAY OUT (T60, one surface per action): the way back / out of the edit is the ‹ / Cancel at the top, as on
        // every screen; this row had a second Back / Cancel beside Save, the same action offered twice
        <View style={{ flexDirection: "row", gap: 10, padding: 16, borderTopWidth: 1,
                       borderTopColor: palette.line }}>
          {/* (T466) the walkthrough's "Save it" rings a draft's Save */}
          <CoachSpot k={mode === "draft" ? "capture:save" : "spot:save"} style={{ flex: 1 }}>
            <Button palette={palette}
                    label={mode === "draft" ? W.save : W.saveChanges} onPress={p.onSave} />
          </CoachSpot>
        </View>
      )}
      {/* (T723, owner 2026-11-16: the Save row is lifted above the keyboard) iOS draws no page padding for the keyboard
          (the scroll's own insets keep the field in view), so the row above sat under it while a field was typed: the
          same Save rides on the keyboard instead (one action: the row under the keyboard is the same button, out of reach) */}
      {saveBar && p.onSave && [saveBar.title, saveBar.notes].map((id) => (
        <KeyboardBar key={id} id={id} palette={palette}>
          <Button palette={palette} testID={`${id}-save`}
                  label={mode === "draft" ? W.save : W.saveChanges} onPress={p.onSave} />
        </KeyboardBar>
      ))}
    </KeyboardAvoidingView>
    </Selectable>
  );
}
