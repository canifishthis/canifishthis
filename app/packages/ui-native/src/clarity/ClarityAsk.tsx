/**
 * (T2171, owner 2027-01-01) HOW CLEAR IS THE WATER, ASKED OF A READER WHO IS THERE: the five answers of a visit as
 * the drops of the page above, what they measured if they did, and Send. On a river's Conditions page, in a build that has somewhere to send it
 * (`ClaritySendContext`, set by the Shell). One answer a press; the outbox keeps it while there is no line.
 */
import { createContext, useContext, useState } from "react";
import { TextInput, View } from "react-native";
import { CLARITY, CLARITY_ASK_WORDS as W, CLARITY_ASKED, measureOf } from "@app/core";
import { useClaritySend, type ClarityPlace, type ClaritySender } from "@app/ui";
import { Button } from "../Button";
import { Pressable } from "../Pressable";
import { radioKeyProps } from "../radioKeys";
import { hitProps } from "../regs/hit";
import { SoftCard, SoftSwitch } from "../Soft";
import { ClarityDrop } from "../StandingCharts";
import { Text } from "../Text";
import { useStackedRows } from "../textScale";
import { SPACE, type Palette } from "../theme";
import { CAPPED_SCALE, LABEL_PROPS, TYPE } from "../type";

/** who takes an answer, and what this build and its data are called; null: nowhere to send one, the question is not asked */
export const ClaritySendContext = createContext<{ readonly sender: ClaritySender; readonly release: string; readonly app: string | null } | null>(null);

type By = "card" | "meter";
function Form({ palette, sender, place }: { palette: Palette; sender: ClaritySender; place: ClarityPlace }) {
  const [picked, setPicked] = useState<number | null>(null), [open, setOpen] = useState(false), [by, setBy] = useState<By>("card"), [typed, setTyped] = useState("");
  const { state, send } = useClaritySend(sender, place);
  const m = measureOf(by, typed), done = state.kind === "sent" || state.kind === "queued", fixed = done || state.kind === "sending";   // what was sent is what stands beside the thanks
  const under = useStackedRows();   // large text, or a narrow window: an answer a row, its word beside its drop
  const meta = { ...TYPE.meta, color: palette.sub } as const;
  return (
    <View style={{ gap: SPACE.s3 }}>
      <Text accessibilityRole="header" style={{ ...TYPE.bodyStrong, color: palette.ink }}>{W.title}</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={W.title} {...radioKeyProps()} style={{ flexDirection: under ? "column" : "row", borderWidth: 1, borderColor: palette.ink, borderRadius: palette.r.box }}>
        {CLARITY_ASKED.map((c, i) => {
          const on = picked === c.clarity, word = CLARITY.words[c.clarity - 1]!;
          return (
            <Pressable key={c.clarity} testID={`clarity-pick-${c.clarity}`} onPress={fixed ? undefined : () => setPicked(c.clarity)} aria-disabled={fixed} accessibilityRole="radio" accessibilityLabel={word} aria-checked={on} {...hitProps({ w: 50, h: 72 })}
                       style={{ ...(under ? { flexDirection: "row", minHeight: 48, paddingHorizontal: SPACE.s3, gap: SPACE.s3, borderTopWidth: i ? 1 : 0, borderTopColor: palette.ink, borderLeftWidth: 4, borderLeftColor: on ? palette.accent : "transparent" }
                                                 : { flex: 1, minWidth: 0, paddingVertical: SPACE.s2, borderLeftWidth: i ? 1 : 0, borderLeftColor: palette.ink, borderTopWidth: 3, borderTopColor: on ? palette.accent : "transparent" }),
                                alignItems: "center", backgroundColor: on ? palette.wash : palette.card }}>
              <ClarityDrop palette={palette} clarity={{ steps: palette.clarity }} step={0} fill={c.fill} size={28} />
              <Text {...LABEL_PROPS} numberOfLines={2} style={{ ...(under ? TYPE.bodyStrong : TYPE.microMid), letterSpacing: 0, color: palette.ink, textAlign: under ? "left" : "center" }}>{word}</Text>
            </Pressable>
          );
        })}
      </View>
      {open && !done && (
        <View style={{ gap: SPACE.s3 }}>
          <View style={{ alignItems: "flex-start" }}>
            <SoftSwitch palette={palette} label={W.by} testID="clarity-by" options={(["card", "meter"] as const).map((k) => ({ key: k, label: W[k], on: by === k, onPress: () => { setBy(k); setTyped(""); } }))} />
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2 }}>
            <Text style={{ ...TYPE.body, color: palette.ink, flex: 1 }}>{by === "card" ? W.cardHow : W.meterHow}</Text>
            <TextInput maxFontSizeMultiplier={CAPPED_SCALE} testID="clarity-number" value={typed} onChangeText={setTyped} inputMode="decimal" maxLength={6} accessibilityLabel={by === "card" ? W.cardHow : W.meterHow}
                       style={{ ...TYPE.name, color: palette.ink, borderWidth: 1.5, borderColor: palette.ink, borderRadius: palette.r.box, paddingHorizontal: SPACE.s3, height: 48, width: 80 }} />
            <Text style={{ ...TYPE.body, color: palette.ink }}>{by === "card" ? W.cm : W.ntu}</Text>
          </View>
          {m === "bad" && <Text testID="clarity-bad" style={{ ...TYPE.metaBold, color: palette.ink }}>{W.bad[by]}</Text>}
        </View>
      )}
      <View style={{ minHeight: 49, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: SPACE.s3 }}>
        {picked === null ? <Text style={meta}>{W.noName}</Text> : done ? <Text testID="clarity-thanks" accessibilityLiveRegion="polite" style={{ ...TYPE.bodyStrong, color: palette.ink, flex: 1 }}>{state.kind === "queued" && !state.kept ? W.memory : state.kind === "queued" && state.offline ? W.queued : W.sent}</Text> : <>
          {!open ? <Button palette={palette} kind="link" label={W.depth} testID="clarity-depth" onPress={() => setOpen(true)} /> : <View />}
          <Button palette={palette} grow={false} label={state.kind === "sending" ? W.sending : W.send} busy={state.kind === "sending"} testID="clarity-send" onPress={m === "bad" ? undefined : () => send(picked, m)} />
        </>}
      </View>
      {state.kind === "refused" && <Text testID="clarity-refused" accessibilityRole="alert" style={{ ...TYPE.metaBold, color: palette.ink }}>{W.refused}</Text>}
    </View>
  );
}

export function ClarityAsk({ palette, water, section }: { palette: Palette; water: string | null; /** the stretch tapped; null: the water was opened by its name, so which stretch is not known */ section: number | null }) {
  const to = useContext(ClaritySendContext);
  if (!to) return null;
  return (
    <SoftCard palette={palette} testID="clarity-ask">
      <Form key={`${water}:${section}`} palette={palette} sender={to.sender} place={{ water, section, release: to.release, app: to.app }} />
    </SoftCard>
  );
}
