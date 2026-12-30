/**
 * REPORT A PROBLEM (owner 2026-10-21): what is wrong, in the reader's words, and the diagnostics they can SEE and switch
 * off before anything leaves the device. Nothing is sent in the background and nothing is sent without a press. The
 * exact message is shown before it goes ("This is what will be sent").
 *
 * (T237) "Send report" POSTs it (the reason, the words, an optional email and the rows left on — `reportPayload`) to the
 * report endpoint through the app's outbox: sent, or kept on the device while offline and sent with the update
 * service's retry. Email and the share sheet stay as the way to send it yourself.
 *
 * Draws `diagnosticRows` / `reportMessage` (core/menu/report.ts) and `useReportSend` (@app/ui); decides nothing.
 */
import { ErrorState } from "../ErrorState";
import { useEffect, useMemo, useState } from "react";
import { Share, Switch, TextInput, View } from "react-native";
import { Text } from "../Text";
import { Pressable } from "../Pressable";
import { contactVM, diagnosticRows, emailProblem, mailtoUrl, MENU_WORDS, PRIVACY_URL, REPORT_LIMITS, REPORT_REASONS, reportMessage, reportPreview, type DiagKey,
         type Diagnostics, type ReportReason } from "@app/core";
import { useDraft, useReportSend, type ReportDrafts, type ReportSender } from "@app/ui";
import { Button } from "../Button";
import { Choice } from "../Sheet";
import { CAPPED_SCALE, TYPE } from "../type";
import { SPACE, type Palette } from "../theme";
import { hitProps } from "../regs/hit";
import { Fold } from "../regs/sheet/Fold";
import { NoneLine } from "../EmptyState";
import { linkTo, openLink } from "../openLink";
import { errorTone } from "@app/core";
import { toneColour } from "../tone";

export function ReportPage({ diagnostics, contact, palette, sender = null, drafts = null, fromMore = false }: {
  diagnostics: Diagnostics; contact: string | null; palette: Palette;
  /** (T237) the app's report outbox; null: this build has no report address (email / share only) */
  sender?: ReportSender | null;
  /** (T1707) the unfinished reports, held by the menu; null: a page on its own keeps none */
  drafts?: ReportDrafts | null;
  /** (T2123) opened from More, about nothing yet: no kind is chosen for the reader (none chosen is sent as "other") */
  fromMore?: boolean;
}) {
  const w = MENU_WORDS.report;
  const at = diagnostics.where;
  const [kept] = useState(() => drafts?.get(at) ?? null);
  const [reason, setReason] = useState<ReportReason | null>(kept ? kept.reason : fromMore ? null : "rule");
  const [email, setEmail] = useState(kept?.email ?? "");
  // (owner 2026-10-29) "You may contact me": only with an email, off by default, cleared with the email
  const [mayContact, setMayContact] = useState(kept?.mayContact ?? false);
  const tx = useReportSend(sender);
  const [what, setWhat] = useState(kept?.what ?? at.ask ?? "");
  const [off, setOff] = useState<Partial<Record<DiagKey, boolean>>>(kept?.off ?? {});
  const done = tx.state.kind === "sent" || tx.state.kind === "queued";
  useEffect(() => {
    if (drafts && !done) drafts.keep(at, { reason, what, email, mayContact, off });
  }, [drafts, at, done, reason, what, email, mayContact, off]);
  const [shareFailed, setShareFailed] = useState(false);
  // (T1698) no restart onto an update while a report is being written (sent, or kept to send later: it is done)
  // (T1926) nor while a report is held in memory alone
  useDraft((tx.state.kind === "queued" && !tx.state.kept) || !done && ((what.trim() !== "" && what !== (at.ask ?? "")) || email.trim() !== ""));
  const rows = useMemo(() => diagnosticRows(diagnostics), [diagnostics]);
  const on = useMemo(() => Object.fromEntries(rows.map((r) => [r.k, !off[r.k]])) as Partial<Record<DiagKey, boolean>>,
                     [rows, off]);
  const message = useMemo(() => reportMessage(what, diagnostics, on, tx.send ? reason ?? "other" : null), [what, diagnostics, on, tx.send, reason]);
  const to = contactVM(contact);
  const ready = what.trim().length > 0;
  const emailBad = emailProblem(email);
  const contactShown = email.trim().length > 0 && !emailBad;
  const preview = reportPreview(message, tx.send ? { email, contact: contactShown && mayContact } : null);
  const sendNow = tx.send && ready && !emailBad && tx.state.kind !== "sending"
    ? () => tx.send!({ reason: reason ?? "other", what, email, contact: contactShown && mayContact, diagnostics, on }, () => drafts?.forget(at)) : undefined;
  const reasons = useMemo(() => REPORT_REASONS.map((k) => ({ k, t: w.reasons[k] })), [w]);
  const ask = (reason && w.whatFor[reason]) ?? { what: w.what, hint: w.whatHint };

  const mail = to.kind === "email" && ready ? () => { void openLink(mailtoUrl(to.value, message)); } : undefined;
  const share = ready ? () => {
    setShareFailed(false);
    Share.share({ title: message.subject, message: `${message.subject}\n\n${message.body}` })
      .catch(() => setShareFailed(true));
  } : undefined;

  // (T237) sent, or kept for later: the confirmation in the form's place, and a way to report something else
  if (tx.state.kind === "sent" || tx.state.kind === "queued") {
    const said = tx.state.kind === "sent" ? w.sent : !tx.state.kept ? w.queuedOpen : tx.state.offline ? w.queued : w.queuedRetry;
    return (
      <>
        <View testID="report-done" accessibilityRole="alert"
              style={{ borderWidth: 1.5, borderColor: palette.ink, padding: SPACE.s3, backgroundColor: palette.tint }}>
          <Text testID="report-done-text" style={{ ...TYPE.bodyStrong, color: palette.ink }}>{said}</Text>
        </View>
        <Text style={{ ...TYPE.small, color: palette.sub }}>{w.privacy}</Text>
        <Button palette={palette} kind="ghost" label={w.another}
                onPress={() => { setWhat(""); setEmail(""); setMayContact(false); setOff({}); tx.reset(); }} />
      </>
    );
  }

  // (T2144) UNDER SEND, ONE CLOSED ROW: how many details go with the report. It opens their switches and exactly what will be sent,
  // which stay one press from the button (owner 2026-10-21: seen, and switched off, before anything leaves the device)
  const details = (
    <Fold summary={w.details(rows.filter((r) => on[r.k]).length)} palette={palette} testID="report-details">
      <View style={{ gap: SPACE.s4 }}>
        {rows.length > 0 && (
          <View style={{ gap: SPACE.s1 }}>
            <Text style={{ ...TYPE.small, color: palette.sub }}>{w.diagnosticsHint}</Text>
            {rows.map((r) => (
              <View key={r.k} testID={`report-diag-${r.k}`}
                    style={{ flexDirection: "row", gap: SPACE.s3, paddingVertical: SPACE.s2,
                             borderTopWidth: 1, borderTopColor: palette.line }}>
                <View style={{ flex: 1, gap: 2, opacity: on[r.k] ? 1 : 0.45 }}>
                  <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{r.label}</Text>
                  {r.lines.map((l, i) => (
                    <Text key={i} selectable style={{ ...TYPE.figureSmall, color: palette.sub, overflowWrap: "anywhere" } as never}>{l}</Text>
                  ))}
                </View>
                <Switch value={!!on[r.k]} onValueChange={(v) => setOff((o) => ({ ...o, [r.k]: !v }))}
                        accessibilityLabel={r.label} aria-checked={!!on[r.k]}
                        trackColor={{ false: palette.line2, true: palette.accent }} thumbColor={palette.card} />
              </View>
            ))}
          </View>
        )}
        {/* EXACTLY WHAT WILL BE SENT — selectable, so it can be copied when neither way out works */}
        <View style={{ gap: SPACE.s2 }}>
          <Text style={{ ...TYPE.section, color: palette.sub }}>{w.preview}</Text>
          <View style={{ borderWidth: 1, borderColor: palette.line2, padding: SPACE.s3,
                         backgroundColor: palette.wash }}>
            <Text testID="report-preview" selectable style={{ ...TYPE.figureSmall, color: palette.ink }}>
              {preview}
            </Text>
          </View>
        </View>
      </View>
    </Fold>
  );

  return (
    <>
      <Text style={{ ...TYPE.body, color: palette.sub }}>{w.intro}</Text>
      {tx.send && (
        <View style={{ gap: SPACE.s2 }} testID="report-reasons">
          <Text style={{ ...TYPE.section, color: palette.sub }}>{w.reason}</Text>
          <Choice palette={palette} options={reasons} value={reason} onChange={setReason} label={w.reason} flush />
        </View>
      )}
      <View style={{ gap: SPACE.s2 }}>
        <Text style={{ ...TYPE.section, color: palette.sub }}>{ask.what}</Text>
        <TextInput maxFontSizeMultiplier={CAPPED_SCALE} testID="report-what" value={what} onChangeText={setWhat} multiline placeholder={ask.hint}
                   // (T558) the box stops at the length the report endpoint takes, so nothing typed is cut on Send
                   maxLength={REPORT_LIMITS.text}
                   accessibilityLabel={ask.what} placeholderTextColor={palette.faint} textAlignVertical="top"
                   style={{ ...TYPE.body, color: palette.ink, minHeight: 112, borderWidth: 1.5, borderColor: palette.ink,
                            borderRadius: palette.r.box, padding: SPACE.s3, backgroundColor: palette.card }} />
      </View>

      {tx.send && (
        <View style={{ gap: SPACE.s2 }}>
          <Text style={{ ...TYPE.section, color: palette.sub }}>{w.email}</Text>
          <TextInput maxFontSizeMultiplier={CAPPED_SCALE} testID="report-email" value={email} onChangeText={setEmail} placeholder="name@example.com"
                     accessibilityLabel={w.email} placeholderTextColor={palette.faint} autoCapitalize="none"
                     autoCorrect={false} keyboardType="email-address" inputMode="email" autoComplete="email"
                     style={{ ...TYPE.body, color: palette.ink, borderWidth: 1.5,
                              borderColor: toneColour(palette, errorTone(!!emailBad, "ink")),
                              borderRadius: palette.r.box, padding: SPACE.s3, backgroundColor: palette.card }} />
          <Text testID={emailBad ? "report-email-bad" : undefined}
                style={{ ...TYPE.small, color: toneColour(palette, errorTone(!!emailBad, "sub")) }}>{emailBad ?? w.emailHint}</Text>
          {contactShown && (
            <Pressable {...hitProps({ w: 200, h: 44 })} testID="report-contact" onPress={() => setMayContact((c) => !c)} accessibilityRole="checkbox"
                       aria-checked={mayContact} accessibilityLabel={w.contact}
                       style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2, minHeight: 44 }}>
              <View style={{ width: 22, height: 22, borderWidth: 1.5, borderColor: palette.ink, borderRadius: palette.r.chip,
                             alignItems: "center", justifyContent: "center",
                             backgroundColor: mayContact ? palette.accent : palette.card }}>
                {mayContact && <Text style={{ ...TYPE.bodyStrong, fontSize: 14, lineHeight: 16, color: palette.onAccent }}>✓</Text>}
              </View>
              <Text style={{ ...TYPE.body, color: palette.ink, flex: 1 }}>{w.contact}</Text>
            </Pressable>
          )}
          {contactShown && !mayContact && <Text testID="report-contact-off" style={{ ...TYPE.small, color: palette.sub }}>{w.contactOff}</Text>}
        </View>
      )}

      {!ready && <NoneLine palette={palette} testID="report-empty">{w.empty}</NoneLine>}
      {tx.send && (
        <View style={{ gap: SPACE.s2 }}>
          <Button palette={palette} label={w.sendNow} onPress={sendNow} busy={tx.state.kind === "sending"} />
          {tx.state.kind === "refused" && (
            <ErrorState palette={palette} testID="report-refused" message={w.refused(tx.state.error)} />
          )}
          {details}
          <Text testID="report-privacy" style={{ ...TYPE.small, color: palette.sub }}>{w.privacy}</Text>
          <Pressable {...hitProps({ w: 120, h: 44 })} testID="report-privacy-link" onPress={linkTo(PRIVACY_URL)}
                     accessibilityRole="link" accessibilityLabel={MENU_WORDS.about.privacy} style={{ minHeight: 44, justifyContent: "center" }}>
            <Text style={{ ...TYPE.small, color: palette.accent }}>{MENU_WORDS.about.privacy}</Text>
          </Pressable>
          <Text style={{ ...TYPE.small, color: palette.sub }}>{w.orEmail}</Text>
        </View>
      )}
      <View style={{ gap: SPACE.s2 }}>
        {to.kind === "email" && <Button palette={palette} kind={tx.send ? "ghost" : "solid"} label={w.send} onPress={mail} />}
        <Button palette={palette} kind={to.kind === "email" || tx.send ? "ghost" : "solid"} label={w.share} onPress={share} />
      </View>
      {!tx.send && details}
      {shareFailed && <ErrorState palette={palette} testID="report-noshare" message={w.noShare} />}
    </>
  );
}
