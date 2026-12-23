/** (T1739) What a water page's own later days (days.ts) need in the browser: the styles and the lines that pick the reader's day. */
import { bcOffsetHours, fmtDay } from "@app/core";

/** NEW WORDS (T1739, a proposal until Dawson agrees): shown while the app looks up a day the page cannot speak for */
export const CHECKING = "Checking today’s rules";
/** the months as the app writes a day ("Jan 3") */
const MONTHS = Array.from({ length: 12 }, (_, i) => fmtDay({ month: i + 1, day: 1 }).split(" ")[0]!);
/** the start of the day's mark on a year bar (ui-native YearStrip `Tick`), its place in percent after it */
export const MARK = "position:absolute;top:-4px;left:";

export const DAYS_CSS = "#prerender[data-day] [data-testid=regs-sun]{visibility:hidden}" +
  "#prerender[data-old] :is([data-testid=regs-scroll],[data-testid=water-map-parts-list])>*,#prerender[data-old] [data-testid=regs-dot]{visibility:hidden}" +
  "#prerender[data-old] .old-day.old-day{visibility:visible;margin:0;padding:24px 16px;text-align:center;font:16px/1.5 Archivo_400Regular,sans-serif;color:var(--cift-ink)}";

/**
 * The hand-over's first lines (prerender.ts `HANDOFF`): the page ships no script that blocks it (budget.ts). The day is B.C.'s, by its
 * fixed hours (core clock.ts), never the reader's zone. Anything unlike what the build left (a count, a missing place) is said in the
 * console and shows the checking line, never another day's answer.
 */
export const DAYS_SCRIPT = `{const p=document.getElementById("prerender"),b=document.getElementById("days");if(b)try{` +
  `const j=JSON.parse(b.textContent),t=new Date(Date.now()+${bcOffsetHours(Date.UTC(2027, 0, 1))}*36e5).toISOString().slice(0,10),M=${JSON.stringify(MONTHS)},` +
  `s=d=>M[d.slice(5,7)-1]+" "+ +d.slice(8),k=d=>(Date.UTC(2027,d.slice(5,7)-1,d.slice(8))-Date.UTC(2027,0,1))/864e5/365*100;b.remove();` +
  `if(t!==j.day){if(t<j.day||t>=j.end)throw 0;if(p.querySelectorAll("*").length!==j.n)throw Error("the page is not as built");` +
  `const v=j.later.filter(v=>v[0]<=t).pop();if(v)for(const[e,o,x,h]of v[1].map(([w,i,k,h])=>{const e=w.reduce((e,n)=>e.childNodes[n],p),c=[...e.childNodes];if(c.length<i+k)throw Error("the page is not as built");return[e,c.slice(i,i+k),c[i+k]??null,h]})){` +
  `const m=e.cloneNode(false);m.innerHTML=h;for(const n of[...m.childNodes])e.insertBefore(n,x);for(const n of o)n.remove()}` +
  `p.setAttribute("data-day",t);for(const e of p.querySelectorAll('[style*="${MARK}'+k(j.day)+'%"]'))e.style.left=k(t)+"%"}` +
  `const a=s(j.day),y=s(t),w=document.createTreeWalker(p,4);for(let n;n=w.nextNode();){const x=n.nodeValue;if(x==="As of "+a)n.nodeValue="Today, "+y;else if(n.parentElement.closest("[data-testid=regs-date]")){if(x==="As of")n.nodeValue="Today";else if(x===a)n.nodeValue=y}}` +
  `for(const e of p.querySelectorAll('[aria-label^="As of "]')){const x=e.getAttribute("aria-label");if(x.startsWith("As of "+a+","))e.setAttribute("aria-label","Today "+y+x.slice(6+a.length))}` +
  `}catch(e){if(e)console.error("still page:",e);p.setAttribute("data-old","");for(const x of p.querySelectorAll("[data-testid=regs-scroll],[data-testid=water-map-parts-list]")){` +
  `const q=document.createElement("p");q.className="old-day";q.setAttribute("role","status");q.textContent=${JSON.stringify(CHECKING)};x.prepend(q)}}}`;
