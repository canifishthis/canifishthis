/**
 * (T1739, Dawson 2026-12-23: "it could show a spinner somewhere or something?", then his pick on the card with pictures: "C: a small box at
 * the bottom") THE SIGN THAT THE PAGE IS CHECKING. While the prerendered pane is up, a small box at the bottom of the window says so, with
 * the app's loading fish. It floats, so it moves nothing; a press goes through it.
 *
 *   it ends   with the still page, when the app takes over (it stands inside `#prerender`)
 *   it stops  when the device is offline, when the app's script did not come, or after `GIVE_UP_MS`: it says it could not check, with no
 *             fish, and stays so while the page does not work (T1928, Dawson 2026-12-25 "yes": "The small box “Could not check for updates”
 *             stays as long as the page does not work."). Back online, or when the script is asked for again, it checks again.
 *   a press   on the still page while the script is lost asks for the script at once (the links are real links and need no script).
 *
 * Made by the script, so a page read with scripts off never says that it is checking.
 */
import { createHash } from "node:crypto";
import { STILL_PAGE_WORDS } from "@app/core";
import { FISH_SPRITE } from "../../packages/ui-native/src/fish-sprite.generated";

/** the longest it says it is checking (a slow phone line takes tens of seconds for the app) */
export const GIVE_UP_MS = 60_000;
/** the app's shared wait before a loading sign shows (ui-native LoadingState `SPINNER_TIMING.showAfterMs`): a quick load flashes none */
const SHOW_AFTER_MS = 300;

const png = Buffer.from(FISH_SPRITE.uri.slice(FISH_SPRITE.uri.indexOf(",") + 1), "base64");
/** The fish's strip as a file of the site, so no page carries its 18 KB. */
export const FISH_FILE: { readonly path: string; readonly bytes: Uint8Array } = { path: `assets/fish.${createHash("sha256").update(png).digest("hex").slice(0, 10)}.png`, bytes: png };

const SIZE = 28, ring = SIZE * FISH_SPRITE.ring.radius * 2, { frames, orbitMs, cycleMs } = FISH_SPRITE;
/** `c`: a colour of both themes as a CSS value (pane.tsx `ThemeVars`). The fish is drawn as `FishSpinner.web.tsx` draws it. */
export const signCss = (c: { card: string; ink: string; live: string; line: string; lift: string }): string =>
  `#still-sign{position:absolute;left:50%;bottom:calc(20px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:2;display:flex;align-items:center;gap:6px;` +
  `box-sizing:border-box;width:max-content;max-width:calc(100% - 32px);min-height:44px;padding:6px 14px 6px 8px;background:${c.card};color:${c.ink};border:1.5px solid ${c.ink};box-shadow:${c.lift};` +
  `font:14px/20px Archivo_600SemiBold,sans-serif;pointer-events:none;animation:sign-in 0s ${SHOW_AFTER_MS}ms both}` +
  `#still-sign i{position:relative;flex:none;width:${SIZE}px;height:${SIZE}px}#still-sign[data-off]{padding-left:14px}#still-sign[data-off] i{display:none}` +
  `#still-sign i:before{content:"";position:absolute;left:50%;top:50%;width:${ring}px;height:${ring}px;margin:-${ring / 2}px 0 0 -${ring / 2}px;box-sizing:border-box;border-radius:50%;border:1px solid ${c.line}}` +
  `#still-sign b{position:absolute;inset:0;overflow:hidden;animation:sign-orbit ${orbitMs}ms linear infinite}` +
  `#still-sign b:before{content:"";display:block;width:${SIZE * frames}px;height:${SIZE}px;background:${c.live};-webkit-mask:url(/${FISH_FILE.path}) 0 0/100% 100% no-repeat;` +
  `mask:url(/${FISH_FILE.path}) 0 0/100% 100% no-repeat;animation:sign-page ${cycleMs}ms steps(${frames}) infinite}` +
  `@keyframes sign-in{from{visibility:hidden}to{visibility:visible}}@keyframes sign-orbit{to{transform:rotate(360deg)}}@keyframes sign-page{to{transform:translateX(-${SIZE * frames}px)}}`;

/** the page's own messages: the app's script did not come (prerender.ts `afterPaint`); ask for it again */
export const NO_APP = "cift:no-app", ASK_APP = "cift:ask-app";

/** Part of the hand-over script, after the page has its day (daysScript.ts: its "Checking today's rules" line says it could not, too). */
export const SIGN_SCRIPT = `{const p=document.getElementById("prerender"),c=document.createElement("div"),x=document.createElement("span");c.id="still-sign";c.setAttribute("role","status");` +
  `c.innerHTML='<i aria-hidden="true"><b></b></i>';c.append(x);let t,lost=false;` +
  `const say=ok=>{clearTimeout(t);if(!c.isConnected)p.append(c);c.toggleAttribute("data-off",!ok);x.textContent=ok?${JSON.stringify(STILL_PAGE_WORDS.checking)}:${JSON.stringify(STILL_PAGE_WORDS.failed)};` +
  `for(const e of p.querySelectorAll(".old-day"))e.textContent=ok?${JSON.stringify(STILL_PAGE_WORDS.today)}:${JSON.stringify(STILL_PAGE_WORDS.failed)};` +
  `if(ok)t=setTimeout(()=>say(false),${GIVE_UP_MS})},on=()=>navigator.onLine!==false;` +
  `addEventListener("offline",()=>say(false));addEventListener("${NO_APP}",()=>{lost=true;say(false)});` +
  `addEventListener("${ASK_APP}",()=>{lost=false;say(on())});p.addEventListener("click",()=>{if(lost)dispatchEvent(new Event("${ASK_APP}"))});` +
  `addEventListener("online",()=>{if(lost)dispatchEvent(new Event("${ASK_APP}"));else say(true)});say(on())}`;
