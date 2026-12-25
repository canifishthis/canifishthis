/**
 * (T1910, NATIVE) — a depth chart to read, in the app's own PDF viewer (`regs/PdfViewer.native.tsx`: pinch, back closes it). The file is
 * about 50 KB; it is kept in the cache folder, so a second look needs no line. `openDepthChart.web.ts` is the browser's.
 */
import { File, Paths } from "expo-file-system";
import { fetchResilient } from "@app/data";
import { showPdf } from "../regs/pdfView";

/** "%PDF": a sign-in page of a public wifi answers 200 too, and is no chart */
const isPdf = (b: Uint8Array) => b.length > 4 && b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46;

export async function openDepthChart({ sheet, url, title }: { readonly sheet: string; readonly url: string; readonly title: string }): Promise<void> {
  const f = new File(Paths.cache, `depth-chart-${sheet}.pdf`);
  if (!f.exists) {
    const bytes = await fetchResilient(url, { attempts: 2 });
    if (!isPdf(bytes)) throw new Error(`${url}: not a PDF`);
    // written beside it, then moved: a half-written file is never taken for the chart
    const part = new File(Paths.cache, `depth-chart-${sheet}.part`);
    if (part.exists) part.delete();
    await part.write(bytes);
    if (f.exists) part.delete(); else await part.move(f);      // a second tap may have placed it meanwhile (a move never replaces)
  }
  showPdf(f.uri, 1, title);
}
