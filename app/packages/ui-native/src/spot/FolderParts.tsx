/**
 * (T1334) THE PIECES OF THE SPOTS LIST'S FOLDERS: a folder's row, the name form (new folder, rename), "Move spots in" (tick
 * spots, move them) and the question before a folder is deleted. They draw words and presses the host hands them
 * (`@app/ui` `spotFolders`, `mapRail` `folderPage`); none decides anything.
 */
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from "react-native";
import { Text } from "../Text";
import { Pressable } from "../Pressable";
import { SPOT_FOLDER_WORDS as W } from "@app/core";
import { useBackLayer, useDraft, type FolderRow, type MoveInChoice } from "@app/ui";
import { ErrorState } from "../ErrorState";
import { Button } from "../Button";
import { Icon } from "../icons";
import { CAPPED_SCALE, TYPE } from "../type";
import { GUTTER, type Palette } from "../theme";
import { hitProps } from "../regs/hit";

/** A folder in the list: its name over its count, and a chevron. A tap opens its page. */
export function FolderRowView({ row, palette, onOpen }: { row: FolderRow; palette: Palette; onOpen: () => void }) {
  return (
    <Pressable {...hitProps({ w: 300, h: 56 })} onPress={onOpen} accessibilityRole="button" accessibilityLabel={row.label}
               testID={`folder-row-${row.id}`}
               style={({ pressed }) => ({ minHeight: 56, flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 10,
                                          paddingHorizontal: GUTTER, borderTopWidth: 1, borderTopColor: palette.line,
                                          backgroundColor: pressed ? palette.wash : palette.card })}>
      <Icon name="folder" colour={palette.accent} size={24} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={{ ...TYPE.bodyStrong, color: palette.ink }} >{row.name}</Text>
        <Text style={{ ...TYPE.small, color: palette.sub, marginTop: 2 }}>{row.countLine}</Text>
      </View>
      <Icon name="next" colour={palette.faint} size={20} />
    </Pressable>
  );
}

const SCRIM = { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, justifyContent: "center", padding: 18 } as const;
const cardStyle = (palette: Palette) => ({ gap: 10, padding: 16, borderRadius: palette.r.box, borderWidth: 1, borderColor: palette.line2,
                                           backgroundColor: palette.card });

/**
 * New folder / Rename: one text field and Save. A refused name (empty, taken) is said under the field and the form stays open;
 * `onSave` answers with the reason or null (done).
 */
export function FolderNameForm({ palette, initial, onSave, onCancel }: {
  palette: Palette; initial: string | null; onSave: (name: string) => Promise<string | null>; onCancel: () => void;
}) {
  useBackLayer(true, onCancel);
  const [name, setName] = useState(initial ?? "");
  const [refused, setRefused] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  useDraft(name !== (initial ?? ""));   // (T1765) no restart onto an update over a typed name
  // one save at a time: a second tap while the first is writing does nothing
  const save = async () => {
    if (saving) return;
    setSaving(true);
    try { const why = await onSave(name); if (why !== null) setRefused(why); } finally { setSaving(false); }
  };
  const title = initial === null ? W.form.newTitle : W.form.renameTitle;
  return (
    <KeyboardAvoidingView testID="folder-name-form" behavior={Platform.select({ ios: "padding", default: "height" })}
                          style={{ ...SCRIM, backgroundColor: palette.wash }}>
      <View accessibilityLabel={title} style={cardStyle(palette)}>
        <Text accessibilityRole="header" style={{ ...TYPE.bodyStrong, color: palette.ink }}>{title}</Text>
        <TextInput maxFontSizeMultiplier={CAPPED_SCALE} value={name} onChangeText={(t) => { setName(t); setRefused(null); }} autoFocus onSubmitEditing={save}
                   returnKeyType="done" placeholder={W.form.placeholder} placeholderTextColor={palette.faint}
                   accessibilityLabel={W.form.nameLabel} testID="folder-name-input" maxLength={60}
                   style={{ ...TYPE.body, color: palette.ink, minHeight: 48, borderWidth: 1.5, borderColor: palette.ink,
                            borderRadius: palette.r.box, paddingHorizontal: 12 }} />
        {refused !== null && <ErrorState palette={palette} message={refused} />}
        <View style={{ flexDirection: "row", gap: 10 }}>
          <View style={{ flex: 1 }}><Button palette={palette} kind="ghost" label={W.form.cancel} onPress={onCancel} testID="folder-name-cancel" /></View>
          <View style={{ flex: 1 }}><Button palette={palette} label={W.form.save} onPress={() => void save()} busy={saving} testID="folder-name-save" /></View>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

/** "Move spots in": the spots that are not in this folder, each ticked or not, and one button that moves the ticked ones. */
export function MoveInPick({ palette, choices, onMove, onCancel }: {
  palette: Palette; choices: readonly MoveInChoice[]; onMove: (ids: string[]) => void; onCancel: () => void;
}) {
  useBackLayer(true, onCancel);
  const [ticked, setTicked] = useState<readonly string[]>([]);
  const toggle = (id: string) => setTicked((t) => (t.includes(id) ? t.filter((x) => x !== id) : [...t, id]));
  return (
    <View testID="folder-move-in" style={{ ...SCRIM, backgroundColor: palette.wash }}>
      <View accessibilityLabel={W.pick.title} style={{ ...cardStyle(palette), maxHeight: "90%" }}>
        <Text accessibilityRole="header" style={{ ...TYPE.bodyStrong, color: palette.ink }}>{W.pick.title}</Text>
        {choices.length === 0 ? <Text style={{ ...TYPE.small, color: palette.sub }}>{W.pick.none}</Text> : (
          <ScrollView style={{ flexGrow: 0 }}>
            {choices.map((c) => {
              const on = ticked.includes(c.id);
              return (
                <Pressable key={c.id} {...hitProps({ w: 280, h: 52 })} onPress={() => toggle(c.id)} accessibilityRole="checkbox"
                           aria-checked={on} accessibilityLabel={W.pick.row(c.title, c.now)} testID={`move-in-${c.id}`}
                           style={{ minHeight: 52, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 6 }}>
                  <View style={{ width: 24, height: 24, borderRadius: palette.r.box, borderWidth: 1.5, borderColor: on ? palette.accent : palette.line2,
                                 alignItems: "center", justifyContent: "center" }}>
                    {on ? <Icon name="check" colour={palette.accent} size={16} /> : null}
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={{ ...TYPE.body, color: palette.ink }} numberOfLines={2}>{c.title}</Text>
                    <Text style={{ ...TYPE.caption, color: palette.sub }}>{c.now}</Text>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        )}
        <View style={{ flexDirection: "row", gap: 10 }}>
          <View style={{ flex: 1 }}><Button palette={palette} kind="ghost" label={W.pick.cancel} onPress={onCancel} testID="folder-move-in-cancel" /></View>
          <View style={{ flex: 1 }}>
            <Button palette={palette} label={W.pick.go(ticked.length)} testID="folder-move-in-go"
                    onPress={ticked.length > 0 ? () => onMove([...ticked]) : undefined} />
          </View>
        </View>
      </View>
    </View>
  );
}

/** The question before a folder is deleted: what stays (its spots) and what goes (the folder). */
export function FolderConfirm({ palette, title, detail, onCancel, onConfirm }: {
  palette: Palette; title: string; detail: string; onCancel: () => void; onConfirm: () => void;
}) {
  useBackLayer(true, onCancel);
  return (
    <View accessibilityLabel={W.confirm.label} testID="folder-confirm"
          style={{ marginHorizontal: 18, marginBottom: 8, padding: 16, borderRadius: palette.r.box, borderWidth: 1,
                   borderColor: palette.closed, backgroundColor: palette.wash, gap: 12 }}>
      {/* a question for a screen reader too: the title is announced when it appears (role alert on web, the live
          region on Android, as NetBanner and AlertMe do) */}
      <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={{ ...TYPE.bodyStrong, color: palette.ink }}>{title}</Text>
      <Text style={{ ...TYPE.small, color: palette.sub }}>{detail}</Text>
      <View style={{ flexDirection: "row", gap: 10, flexWrap: "wrap" }}>
        <Button palette={palette} kind="ghost" label={W.confirm.keep} onPress={onCancel} testID="folder-confirm-keep" />
        <Button palette={palette} kind="danger" label={W.confirm.go} onPress={onConfirm} testID="folder-confirm-go" />
      </View>
    </View>
  );
}
