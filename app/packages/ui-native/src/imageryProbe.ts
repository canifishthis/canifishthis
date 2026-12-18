/**
 * ONE IMAGERY TILE: what does it answer? The probe `useImageryReach` runs (satellite is online-only, owner 2026-10-21).
 * The one request is this platform's (`imageryStatus`, split by file): the web asks it with `fetch`; a phone asks its
 * native `ImageryProbe` module, which adds the build's Mapbox token itself (T1415: the token never reaches the JavaScript).
 * Never throws: a timeout, a network error or a status other than 2xx is an answer (`probeAnswer`, @app/core).
 *
 * (T277) A "down" is asked once more (after `againMs`) before it is said: on a phone the probe is the ONLY signal that the
 * imagery is down, and one slow or dropped request (a Wi-Fi handover, a cold DNS) turned satellite off for the 30 s
 * until the next probe. (T1415) A refusal (401 / 403: the key or token; 429: rate-limited) is said at once: asking again
 * would only spend another request on the same answer. Each no names itself in the log (logcat / the Updates log), so a
 * phone that says satellite is off while online tells why.
 */
import { IMAGERY, probeAnswer, type ProbeAnswer } from "@app/core";
import { imageryStatus } from "./imageryStatus";

export function imageryProbe(template: string, timeoutMs = 8000, againMs = 1500): () => Promise<ProbeAnswer> {
  // (T1411, T1415) the provider in use names its probe: Esri's z0 tile of the template; Mapbox's z0 satellite tile
  const url = IMAGERY.probe(template);
  const once = async (): Promise<{ answer: ProbeAnswer; why: string }> => {
    const r = await imageryStatus(url, timeoutMs);
    return { answer: probeAnswer(r.status), why: r.status === undefined ? r.why : `HTTP ${r.status}` };
  };
  return async () => {
    let r = await once();
    if (r.answer === "up") return "up";
    if (r.answer === "down") {
      await new Promise<void>((res) => setTimeout(res, againMs));
      r = await once();
      if (r.answer === "up") return "up";
    }
    console.error(`[imagery] satellite tile probe: ${r.answer} (${r.why})${r.answer === "down" ? ", twice" : ""}`);
    return r.answer;
  };
}
