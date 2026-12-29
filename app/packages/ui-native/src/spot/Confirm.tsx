/** The spot screens' confirm: a destructive or lossy step, asked before it happens. */
import { View, type TextInstance } from "react-native";
import { Text } from "../Text";
import { DRAFT_WORDS } from "@app/data/spots";
import { ADD_SPOT_WORDS, SPOT_CONFIRM_WORDS, VISIT_CONFIRM_WORDS } from "@app/core";
import { TYPE } from "../type";
import type { Palette } from "../theme";
import { Button } from "../Button";
import { errorTone } from "@app/core";
import { toneColour } from "../tone";
import { useReadFirst } from "../useSay";

const { keep, discard: go } = DRAFT_WORDS;
const WORDS = {
  discard: SPOT_CONFIRM_WORDS.discard, visit: VISIT_CONFIRM_WORDS, skip: ADD_SPOT_WORDS.skipAsk,
  draft: { ...DRAFT_WORDS, go }, draftVisit: { ...ADD_SPOT_WORDS.visitAsk, label: ADD_SPOT_WORDS.visitAsk.title, keep, go },
};

/**
 * `delete` a spot; `visit`: remove one visit (T1317 E: the last one too, the spot stays). `discard`: an edit left unsaved. `skip`: "Save
 * spot only" with a visit typed in. `draft`: leaving a new spot that holds what the reader put in; `draftVisit` (T2097): a new visit.
 *
 * (T2097, owner 2026-12-28 "A: Keep on top") Where work can be kept, the button that keeps it is the solid one, on its own line; the one
 * that loses it is a plain frame with red words. The two Delete questions keep their row.
 */
export function Confirm({ palette, kind, spot, onCancel, onConfirm, onSaveInstead, saving = false }: {
  palette: Palette; kind: keyof typeof WORDS | "delete";
  /** `delete`: the spot's name, and how many visits go with it */
  spot?: { name: string; visits: number };
  onCancel: () => void; onConfirm: () => void; onSaveInstead?: () => void;
  /** the save is running already, or waits for a photo */
  saving?: boolean;
}) {
  const title = useReadFirst<TextInstance>();   // (T2125) said as it comes up
  const { delete: ask } = SPOT_CONFIRM_WORDS;
  const w = kind === "delete" ? { ...ask, title: ask.title(spot!.name), detail: ask.detail(spot!.visits) } : WORDS[kind], del = kind === "delete" || kind === "visit", draft = kind === "draft" || kind === "draftVisit";
  return (
    <View accessibilityLabel={w.label}
          style={{ marginHorizontal: draft ? 0 : 18, marginBottom: draft ? 4 : 8, padding: 16, borderRadius: palette.r.box,
                   borderWidth: 1, borderColor: toneColour(palette, errorTone(del, "line2")),
                   backgroundColor: palette.wash, gap: 12 }}>
      <Text ref={title} style={{ ...TYPE.bodyStrong, color: palette.ink }}>
        {w.title}
      </Text>
      <Text style={{ ...TYPE.small, color: palette.sub }}>
        {w.detail}
      </Text>
      {/* NOT "Save changes" — the footer already has a button with that label, and two
          identically-named buttons on one screen is how somebody presses the wrong one.
          This one saves AND leaves, so it says so. */}
      {!del && (onSaveInstead
        ? <Button palette={palette} label={SPOT_CONFIRM_WORDS.saveAndClose} onPress={onSaveInstead} busy={saving} />
        : <Button palette={palette} label={w.keep} onPress={onCancel} />)}
      <View style={{ flexDirection: "row", gap: 10, flexWrap: "wrap" }}>
        {(del || onSaveInstead) && <Button palette={palette} kind="ghost" label={w.keep} onPress={onCancel} />}
        <Button palette={palette} kind={del ? "danger" : "lose"} label={w.go} onPress={onConfirm} />
      </View>
    </View>
  );
}
