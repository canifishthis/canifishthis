/**
 * T354 (NATIVE) — the rule book inside the app (owner 2026-11-03): react-native-pdf (pdfium on Android, PDFKit on iOS)
 * opens the local file at the cited page, the highlight drawn on the page in its place (`appendPdf.ts`). Full screen over
 * everything (a Modal: a sheet's Modal would cover the Shell); Close and the one back close it. A file it cannot draw is
 * SAID on its face (`failPdf`), never handed off quietly. `PdfViewer.web.tsx` draws nothing: the browser's tab is the
 * web's viewer.
 */
import { useEffect, useMemo, useState } from "react";
import { Modal, View } from "react-native";
import { Text } from "../Text";
import { Pressable } from "../Pressable";
import Pdf from "react-native-pdf";
import { reportFailure, useBackLayer } from "@app/ui";
import { SPACE, type Palette } from "../theme";
import { TYPE } from "../type";
import { WindowInsets } from "../WindowInset";
import { ModalBack } from "../ModalBack";
import { openLink } from "../openLink";
import { MIN_HIT } from "./hit";
import { closePdf, failPdf, getPdfView, usePdfView } from "./pdfView";
import { dropMarkedCopy } from "./synopsisPdf";
import { now, SYNOPSIS_WORDS as W } from "@app/core";

/** (T1584) the marked copy dropped; a failure is logged and reported (the book itself is untouched) */
const drop = () => {
  dropMarkedCopy().catch((e: unknown) => { console.warn("synopsis: the marked copy was not deleted", e); reportFailure(e); });
};

/** how far a pinch goes: the book's is the package's own; (T1910, owner 2026-12-31: "the chart pdf should be more zoomable") a depth chart is one big sheet with small numbers */
const BOOK_ZOOM = 3, CHART_ZOOM = 8;

export function PdfViewer({ palette }: { palette: Palette }) {
  const v = usePdfView();
  const [at, setAt] = useState<{ page: number; of: number } | null>(null);
  // (T1584) the marked copy goes when the viewer closes; at mount (the Shell's, once a run), one left by an earlier run,
  // unless a book is open (a remount of the tree with the viewer up keeps the file it shows)
  const close = () => { setAt(null); closePdf(); drop(); };
  useEffect(() => { if (!getPdfView()) drop(); }, []);
  const requestClose = useBackLayer(v !== null, close);
  // (T360) one `source` per file: a new object each render (the page label below re-renders it) is a props change, and
  // react-native-pdf reloads on every props transaction (the patch skips a reload of the same file and page too)
  const uri = v?.uri;
  const source = useMemo(() => ({ uri }), [uri]);
  if (!v) return null;
  return (
    <Modal visible animationType="slide" onRequestClose={requestClose} statusBarTranslucent={false}>
      {/* the status bar and the gesture bar are the window's, as on a menu page (an Android 15+ Modal draws under them) */}
      {/* (T723 F7) iOS: the left-edge swipe closes it, as its Close does (the Modal is its own window) */}
      <ModalBack onBack={requestClose}>
      <WindowInsets style={{ flex: 1, backgroundColor: palette.card }}>
      <View style={{ flex: 1, backgroundColor: palette.page }} testID="pdf-viewer">
        <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: SPACE.s3, borderBottomWidth: 1,
                       borderBottomColor: palette.line, backgroundColor: palette.card }}>
          <Text style={[TYPE.bodyStrong, { color: palette.ink, flex: 1 }]} accessibilityRole="header">{v.title ?? W.title}</Text>
          {at && <Text style={[TYPE.small, { color: palette.sub, marginRight: SPACE.s3 }]}>{W.pageOf(at.page, at.of)}</Text>}
          <Pressable onPress={requestClose} accessibilityRole="button" accessibilityLabel={W.close} testID="pdf-viewer-close"
                     hitSlop={4} style={({ pressed }) => ({ minHeight: MIN_HIT, minWidth: MIN_HIT, justifyContent: "center",
                                                           alignItems: "flex-end", opacity: pressed ? 0.6 : 1 })}>
            <Text style={[TYPE.bodyStrong, { color: palette.accent }]}>{W.close}</Text>
          </Pressable>
        </View>
        {v.failed ? (
          <View style={{ flex: 1, padding: SPACE.s4, gap: SPACE.s2 }} testID="pdf-viewer-failed">
            <Text style={[TYPE.bodyStrong, { color: palette.ink }]}>{W.cantShow}</Text>
            <Text style={[TYPE.small, { color: palette.sub }]} selectable>{v.failed}</Text>
          </View>
        ) : (
          <Pdf source={source} page={v.page} enableAnnotationRendering trustAllCerts={false}
               maxScale={v.title === null ? BOOK_ZOOM : CHART_ZOOM}
               style={{ flex: 1, backgroundColor: palette.page }}
               onLoadComplete={(of) => { setAt({ page: v.page, of }); console.info(`[synopsis] drawn p.${v.page} of ${of} in ${now() - v.at} ms`); }}
               onPageChanged={(page, of) => setAt({ page, of })}
               // (T1757) the package only REPORTS a tapped web or email link; the page links inside the book it follows itself
               onPressLink={(url) => { void openLink(url); }}
               onError={(e) => {
                 // said on its face AND reported (owner 2026-11-03: every shown failure reaches us)
                 console.warn("synopsis: the in-app viewer could not draw the PDF", e);
                 reportFailure(e);
                 failPdf(String((e as Error)?.message ?? e));
               }} />
        )}
      </View>
      </WindowInsets>
      </ModalBack>
    </Modal>
  );
}
