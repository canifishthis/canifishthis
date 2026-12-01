/**
 * (T1315) What is left of the old four-step capture: the WHEN page and the busy face, which `shell/SpotHost` still draws
 * for "Add a visit" until the spot-pages lane replaces them with the add page's step 3 (`add/AddSpot`). Adding a spot is
 * `add/AddSpot` now.
 */
import { ErrorState } from "./ErrorState";
import { SPOT_CAPTURE_WORDS as CW, VISIT_QUICK_DAYS, type VisitSteps } from "@app/core";
import { View } from "react-native";
import { Text } from "./Text";
import { Pressable } from "./Pressable";
import { LoadingState } from "./LoadingState";
import { TYPE, typeAt } from "./type";
import type { Palette } from "./theme";
import { Button } from "./Button";
import { Icon, IconText, type IconName } from "./icons";
import { hitProps } from "./regs/hit";
import { Chip } from "./Chip";
import { CoachSpot } from "./CoachMarks";

/**
 * When were you there.
 *
 * Deliberately NOT a calendar. Almost every spot is today, yesterday or the day before —
 * the drive home, the evening after, the next morning — so those are one tap each, and the
 * arrows handle the rest without a date picker that has to be styled twice and behaves
 * differently on two platforms.
 *
 * The hour matters as much as the day: cloud cover and flow at 6 a.m. are not cloud cover
 * and flow at 4 p.m., and the whole record is fetched against this instant.
 *
 * A future date is refused rather than allowed and then quietly failing at the fetch. The
 * archive has nothing for tomorrow, and a spot that records a visit that has not happened
 * is not a spot.
 */
export function WhenScreen({ palette, steps, onShiftDay, onDay, onHour, water, onBack, onNext, error, title, coach }: {
  palette: Palette; steps: VisitSteps;
  onShiftDay: (n: number) => void; onDay: (offset: number) => void; onHour: (h: number) => void;
  water: string | null; onBack: () => void; onNext: () => void; error?: string | null;
  /** (T294) the page's question; "Add a visit" asks it of the visit. Absent: "When were you there?" */
  title?: string;
  /** (T466) the walkthrough's key for this page's Next (adding a spot's "When you were there") */
  coach?: string;
}) {
  const { dayOffset } = steps;
  const { hour } = steps;

  return (
    <View style={{ flex: 1, backgroundColor: palette.card, padding: 20, gap: 26 }}>
      <Pressable {...hitProps({ w: 60, h: 44 })} onPress={onBack} accessibilityRole="button" accessibilityLabel={CW.back}
                 style={{ alignSelf: "flex-start", minHeight: 44, justifyContent: "center" }}>
        <IconText name="back" text={CW.back} style={{ ...TYPE.micro, fontSize: 13, color: palette.accent }} />
      </Pressable>
      {error ? <ErrorState palette={palette} message={error} /> : null}

      <View style={{ gap: 6 }}>
        <Text style={{ ...TYPE.title, color: palette.ink }}>{title ?? CW.when}</Text>
        <Text style={{ ...TYPE.small, color: palette.sub }}>{CW.whenDetail(water)}</Text>
      </View>

      <View style={{ gap: 10 }}>
        <Text style={{ ...TYPE.section, fontSize: 10.5, letterSpacing: 1.5,
                       color: palette.faint }}>{CW.day.toUpperCase()}</Text>
        <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
          {VISIT_QUICK_DAYS.map(([label, off]) => (
            <Chip key={label} palette={palette} look="day" role="button" label={label} on={dayOffset === off} onPress={() => onDay(off)} />
          ))}
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 14, paddingTop: 4 }}>
          <Step palette={palette} label={CW.earlierDay} icon="back" onPress={() => onShiftDay(-1)} />
          <Text style={{ ...TYPE.bodyStrong, flex: 1, textAlign: "center", color: palette.ink }}>
            {steps.dayText}
          </Text>
          <Step palette={palette} label={CW.laterDay} icon="next" onPress={() => onShiftDay(1)}
                disabled={!steps.laterDay} />
        </View>
      </View>

      <View style={{ gap: 10 }}>
        <Text style={{ ...TYPE.section, fontSize: 10.5, letterSpacing: 1.5,
                       color: palette.faint }}>{CW.hour.toUpperCase()}</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
          <Step palette={palette} label={CW.earlierHour} icon="back"
                onPress={() => onHour(hour - 1)} disabled={!steps.earlierHour} />
          <Text style={{ ...typeAt("figureBig", 30), flex: 1, textAlign: "center",
                         color: palette.ink }}>
            {steps.hourLabel}
          </Text>
          <Step palette={palette} label={CW.laterHour} icon="next"
                onPress={() => onHour(hour + 1)} disabled={!steps.laterHour} />
        </View>
      </View>

      <View style={{ flex: 1 }} />
      {/* (T257) the one button: this step's Next had been typed out (15 px padding, no slab, 14.5 px words) beside the
          Button the next step uses */}
      <CoachSpot k={coach ?? "visit:when"}><Button palette={palette} label={CW.next} onPress={onNext} grow={false} /></CoachSpot>
    </View>
  );
}

function Step({ palette, label, icon, onPress, disabled }: {
  palette: Palette; label: string; icon: IconName; onPress: () => void; disabled?: boolean;
}) {
  return (
    <Pressable {...hitProps({ w: 44, h: 44 })} onPress={onPress} disabled={disabled} accessibilityRole="button"
               accessibilityLabel={label} aria-disabled={!!disabled}
               style={{ width: 44, height: 44, borderRadius: palette.r.box, alignItems: "center",
                        justifyContent: "center", borderWidth: 1, borderColor: palette.line2,
                        opacity: disabled ? 0.35 : 1 }}>
      <Icon name={icon} colour={palette.ink} size={22} />
    </Pressable>
  );
}

export function Busy({ palette, label }: { palette: Palette; label: string }) {
  return (
    <LoadingState palette={palette} size={96} label={label}
                  style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 14, backgroundColor: palette.card }}>
      <Text style={{ ...TYPE.small, color: palette.sub }}>{label}…</Text>
    </LoadingState>
  );
}
