/**
 * (T1317) THE FRAME OF A SPOT'S PAGE AND OF A VISIT'S PAGE: the header (back or Cancel on the left; Edit and ⋯ on the right), an
 * error line, a question to answer (delete, discard), the page's scroll and, while editing, the Save row. One frame for both
 * pages, so their edit behaves the same: the iPhone's Save bar rides above the keyboard of every text field (T723, `KeyboardBar`),
 * Android's page is padded by the keyboard (T819), a drag puts the keyboard away.
 *
 * A text field names ONE bar by `inputAccessoryViewID` (React Native hands an InputAccessoryView to the FIRST field that names
 * it): the page gives each of its fields an id from `bars` and the frame draws a bar per id.
 */
import { useRef, type ReactNode } from "react";
import { KeyboardAvoidingView, Platform, View, useWindowDimensions, type ViewInstance } from "react-native";
import { PageScroll } from "../PageScroll";
import { Selectable } from "../Text";
import { ErrorState } from "../ErrorState";
import { Button } from "../Button";
import { KeyboardBar } from "../KeyboardBar";
import { barName } from "../useBarId";
import { WIDE_PANEL } from "../DonorPanel";
import { SPACE, type Palette } from "../theme";
import { SPOT_WORDS as W } from "@app/core";
import { Link } from "./parts";
import type { KeepInView } from "./useKeepInView";
import { Icon } from "../icons";
import { Pressable } from "../Pressable";
import { hitProps } from "../regs/hit";
import { useInert } from "../inert";
import { useGiveBack } from "../useSay";

/** the scroll's own padding; `FrameRows` goes back over it */
const PAGE_PAD = 18;
/** the room under the page's last block */
export const PAGE_END = 40;
const MEASURE = { width: "100%", maxWidth: 760, alignSelf: "center" } as const;

export function PageFrame({ palette, back, editing, onEdit, editLabel, onCancel, onMore, moreLabel, error, ask, children, onSave, saving = false,
                            saveLabel, bars, foot, scroll, overlay, covered = false }: {
  palette: Palette;
  /** the ‹ link: its words and press; null: none */
  back: { text: string; onPress: () => void } | null;
  editing: boolean;
  onEdit?: () => void; editLabel: string;
  /** Cancel while editing (the page asks first when something changed) */
  onCancel: () => void;
  onMore?: () => void; moreLabel: string;
  error: string | null;
  /** a question the reader must answer (the page's `Confirm`) */
  ask: ReactNode;
  children: ReactNode;
  /** editing only: Save */
  onSave?: () => void; saveLabel: string;
  /** a save is running, or waits for a photo: the button waits */
  saving?: boolean;
  /** the ids the page's text fields name (`inputAccessoryViewID`), each answered by a bar carrying Save */
  bars: readonly string[];
  /** (T2098) what stays under the scroll while the page is read (the spot page's Add a visit); an edit has its Save there */
  foot?: ReactNode;
  /** (T2098) a page that opens at its last block (`useKeepInView`) */
  scroll?: KeepInView["scroll"];
  /** drawn over the whole page (the ⋯ menu, the folder picker) */
  overlay?: ReactNode;
  /** (T2125) the ⋯ menu is open: the page under it takes no focus and is not read out */
  covered?: boolean;
}) {
  const wide = useWindowDimensions().width >= WIDE_PANEL;
  const measure = wide ? { ...MEASURE, maxWidth: 1120 } : MEASURE;
  const page = useRef<ViewInstance>(null);
  useInert(page, covered);
  useGiveBack(covered || !!ask);
  return (
    <Selectable>
      <KeyboardAvoidingView behavior={Platform.select({ android: "padding" as const, default: undefined })}
                            style={{ flex: 1, backgroundColor: palette.card }}>
        <View ref={page} collapsable={false} style={{ flex: 1 }} accessibilityElementsHidden={covered} importantForAccessibility={covered ? "no-hide-descendants" : "auto"}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: SPACE.s2,
                       paddingHorizontal: 18, paddingTop: 14, paddingBottom: 6, ...measure }}>
          {editing ? (
            <Link palette={palette} label={W.cancelEditing} text={W.cancel} onPress={onCancel} />
          ) : back ? (
            <Link palette={palette} label={W.back} icon="back" shrink text={back.text} onPress={back.onPress} />
          ) : <View />}
          {/* (T2033) Edit and ⋯ keep their place: a long name in the back link gives way */}
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 0 }}>
            {!editing && onEdit && <Link palette={palette} label={editLabel} text={W.edit} onPress={onEdit} />}
            {!editing && onMore && (
              <Pressable {...hitProps({ w: 44, h: 44 })} onPress={onMore} accessibilityRole="button" accessibilityLabel={moreLabel}
                         testID="page-more" style={{ minHeight: 44, minWidth: 44, alignItems: "center", justifyContent: "center" }}>
                <Icon name="more" colour={palette.accent} size={24} />
              </Pressable>
            )}
          </View>
        </View>
        {error ? <ErrorState palette={palette} message={error} style={{ paddingHorizontal: 18 }} /> : null}
        {ask}
        {/* (T723) the focused field kept above the keyboard (iOS; Android resizes its window), a tap on a button with the keyboard
            up acts at once, a drag of the page puts the keyboard away. NOT "interactive" (L6 2026-11-20: a hang on the iPhone) */}
        <PageScroll automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" {...scroll}
                    contentContainerStyle={{ padding: PAGE_PAD, paddingTop: 6, gap: 22, paddingBottom: PAGE_END, ...measure }}>
          {children}
        </PageScroll>
        {!editing && foot ? (
          <View style={{ borderTopWidth: 1, borderTopColor: palette.line }}>
            <View style={{ padding: SPACE.s4, ...measure }}>{foot}</View>
          </View>
        ) : null}
        {editing && onSave && (
          <View style={{ flexDirection: "row", gap: 10, padding: 16, borderTopWidth: 1, borderTopColor: palette.line }}>
            <View style={{ flex: 1 }}><Button palette={palette} label={saveLabel} onPress={onSave} busy={saving} testID="page-save" /></View>
          </View>
        )}
        {editing && onSave && bars.map((id) => (
          <KeyboardBar key={id} id={id} palette={palette}>
            <Button palette={palette} testID={`${barName(id)}-save`} label={saveLabel} onPress={onSave} busy={saving} />
          </KeyboardBar>
        ))}
        </View>
        {overlay}
      </KeyboardAvoidingView>
    </Selectable>
  );
}

/** A page's list of spot rows, edge to edge: out of the scroll's own padding, closer to the title over them. */
export function FrameRows({ children }: { children: ReactNode }) {
  return <View style={{ marginHorizontal: -PAGE_PAD, marginTop: -SPACE.s2 }}>{children}</View>;
}
