// (T1493 D1) A NATIVE CRASH OR ANR OF THE APP IN A LOGCAT DUMP. The JS reporter never sees these (Mapbox, JNI, Hermes
// abort), and the runner's crash-buffer check reads only Java FATAL EXCEPTIONs, so phone-shot reads the whole log once at
// the end. Pure: `nativeCrashes(text, appId)` returns the offending lines (trimmed, at most `max`), [] when clean.
const APP = 'ca.canifishthis.app';
const SIGNAL = /Fatal signal \d+ \((SIG[A-Z]+)\)/;

export function nativeCrashes(text, appId = APP, max = 6) {
  const lines = String(text ?? '').split('\n');
  const hits = [];
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    // "Fatal signal 11 (SIGSEGV), code 1, fault addr 0x0 in tid 123 (RenderThread), pid 456 (ca.canifishthis.app)"
    if (SIGNAL.test(l) && l.includes(appId)) hits.push(l);
    // the tombstone's "pid: 456, tid: 456, name: x  >>> ca.canifishthis.app <<<" line
    else if (l.includes(`>>> ${appId} <<<`)) hits.push(l);
    else if (new RegExp(`ANR in ${appId.replace(/\./g, '\\.')}`).test(l)) hits.push(l);
    else if (/FATAL EXCEPTION/.test(l) && lines.slice(i, i + 4).some((x) => x.includes(`Process: ${appId}`))) hits.push(l);
  }
  return hits.map((l) => l.replace(/\s+/g, ' ').trim().slice(0, 240)).slice(0, max);
}
