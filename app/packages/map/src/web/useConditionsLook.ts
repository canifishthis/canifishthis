// @ts-nocheck
/**
 * TRIAL, never to be merged as it is (owner's look at the whole Conditions flow, 2027-01-01): THE CONDITIONS MAP'S NEW LOOK on the web map only.
 * Flow is the line's colour; dirty water is small drops on the line, cut where the clarity changes, also partway along a river; a gauge whose
 * river changes a lot wears a round arrow in the colour it will reach, with the day beside it close up. Written from the tiles the map holds,
 * so it measures every line again after each move; the real build gets the places from a small data file (see the thread's README).
 */
import { useEffect, useRef } from "react";

const B = (v) => (v == null ? -1 : v < 10 ? 0 : v < 25 ? 1 : v < 75 ? 2 : v < 90 ? 3 : 4);
const QUIET = ["basin", "basin__edge"], LINES = ["stream", "stream-heavy", "stream-nobaseline"];
let clarity;

export function useConditionsLook(refs, look, theme, onSeen) {
  const live = useRef(); live.current = { look: look ? JSON.parse(look) : null, theme, onSeen };
  const on = !!look, redraw = useRef(null);
  useEffect(() => {
    const m = refs.map.current;
    if (m) globalThis.__map = m;   // the pictures of this trial read the map
    if (!m || !on) return;
    let gone = false, last = "", drawn = "", busy = false;
    const was = new Map();
    clarity ??= fetch("/clarity-trial.json").then((r) => (r.ok ? r.json() : null)).catch(() => null);
    const clear = () => { for (const l of m.getStyle()?.layers ?? []) if (l.id.startsWith("zz-")) m.removeLayer(l.id); for (const s of ["zz", "zd", "zs", "zt", "zn"]) if (m.getSource(s)) m.removeSource(s); };
    const run = async () => {
      if (gone || busy || !m.isStyleLoaded() && !m.getLayer("stream")) return;
      const D = await clarity, { look: L, theme: th } = live.current;
      if (gone || !D || !L) return;
      busy = true;
      try { draw(m, D, L, th === "dark"); } catch (e) { console.warn("conditions look", e); } finally { busy = false; }
    };
    const draw = (m, D, LK, dark) => {
      const { day, only, signs } = LK, NOC = day > 3;
      for (const l of [...QUIET, "gauge-label"]) if (m.getLayer(l) && m.getLayoutProperty(l, "visibility") !== "none") { was.set(l, ["visibility", m.getLayoutProperty(l, "visibility")]); m.setLayoutProperty(l, "visibility", "none"); }
      // the app's own lines stay under the finger (a tap asks them), drawn at nothing
      for (const l of LINES) if (m.getLayer(l)) { const p = m.getLayer(l).type === "symbol" ? "icon-opacity" : "line-opacity"; if (m.getPaintProperty(l, p) !== 0) { was.set(l, [p, m.getPaintProperty(l, p)]); m.setPaintProperty(l, p, 0); } }
      let sum = 0;
      for (const f of m.querySourceFeatures("atlas", { sourceLayer: "stream" })) { const v = m.getFeatureState({ source: "atlas", sourceLayer: "stream", id: f.id })?.standing; sum = (sum * 31 + (f.id % 9973) + Math.round((v ?? -1) * 10)) | 0; }
      const C0 = m.getCenter(), sig = [m.getZoom().toFixed(2), C0.lng.toFixed(4), C0.lat.toFixed(4), day, only, dark, signs.length, LK.cover, LK.temps.length, LK.unit, sum, m.getContainer().clientWidth].join();
      if (sig === last && m.getLayer("zz-flow")) return;
      last = sig;
      const z0 = m.getZoom(); if (m.getLayer('gauge-dot')) for (const k of ['circle-opacity', 'circle-stroke-opacity']) { if (!was.has('gauge-dot|' + k)) was.set('gauge-dot|' + k, [k, m.getPaintProperty('gauge-dot', k)]); m.setPaintProperty('gauge-dot', k, only ? 0.35 : z0 < 9.5 ? ['case', ['==', ['get', 'muted'], true], 0, 1] : was.get('gauge-dot|' + k)[1]); }
      const pick = (a, b) => (dark ? b : a), z = m.getZoom(), far = z < 8, own = new Set(D.own), out = [], seen = new Set();
      const FL = pick(["#933208", "#AD7107", "#00656D", "#4769FF", "#0D2A8F"], ["#EC7D43", "#FFDD36", "#3CD0B1", "#287CDC", "#AFACFF"]);
      const NO = pick("#78828C", "#7A838B"), MUD = pick("#522A19", "#AF6528"), HALO = pick("#FBFBF8", "#0C0E10"), INK = pick("#15181C", "#F0F2F0"), DIM = only ? 0.25 : 1;
      const CL = (i) => (NOC ? 0 : (globalThis.__storm ? D.r[i].h[1] : D.r[i].t[day]) ?? -1), ty = (v) => Math.atan(Math.sinh(Math.PI * (1 - 2 * v))) / (Math.PI / 180);
 const a=6378137,e2=.00669438002290,e=Math.sqrt(e2),r=Math.PI/180,q=p=>{const s=Math.sin(p);return(1-e2)*(s/(1-e2*s*s)-Math.log((1-e*s)/(1+e*s))/(2*e))},mm=p=>Math.cos(p)/Math.sqrt(1-e2*Math.sin(p)**2),n=(mm(50*r)**2-mm(58.5*r)**2)/(q(58.5*r)-q(50*r)),CC=mm(50*r)**2+n*q(50*r),ro=p=>a*Math.sqrt(CC-n*q(p))/n,r0=ro(45*r);
 const alb=([x,y])=>{const R=ro(y*r),t=n*(x+126)*r;return[(1e6+R*Math.sin(t))/100,(r0-R*Math.cos(t))/100]};
 const dist=([x,y],g)=>{let b=1e9;for(const l of g)for(let i=2;i<l.length;i+=2){const x1=l[i-2],y1=l[i-1],dx=l[i]-x1,dy=l[i+1]-y1,t=Math.max(0,Math.min(1,((x-x1)*dx+(y-y1)*dy)/(dx*dx+dy*dy||1)));b=Math.min(b,Math.hypot(x-x1-t*dx,y-y1-t*dy))}return b};
 const clip=(p,[w,s,E,N])=>{const o=[];let cur=null;for(let i=1;i<p.length;i++){const[x0,y0]=p[i-1],[x1,y1]=p[i],dx=x1-x0,dy=y1-y0;let t0=0,t1=1,ok=1;for(const[P,Q]of[[-dx,x0-w],[dx,E-x0],[-dy,y0-s],[dy,N-y0]]){if(P===0){if(Q<0)ok=0}else{const t=Q/P;if(P<0)t0=Math.max(t0,t);else t1=Math.min(t1,t)}}if(!ok||t0>=t1){cur=null;continue}const A=[x0+t0*dx,y0+t0*dy],B=[x0+t1*dx,y0+t1*dy];if(!cur||t0>0){cur=[A];o.push(cur)}cur.push(B);if(t1<1)cur=null}return o};
  for(const f of m.querySourceFeatures('atlas',{sourceLayer:'stream'})){const st=(m.getFeatureState({source:'atlas',sourceLayer:'stream',id:f.id})||{}),s=typeof st.standing==='number'&&st.standing>=0?st.standing:null;
  const T=[f._x??f.x,f._y??f.y,f._z??f.z],k2=2**T[2],box=T[2]==null?[-180,-85,180,85]:[T[0]/k2*360-180,ty((T[1]+1)/k2),(T[0]+1)/k2*360-180,ty(T[1]/k2)];
  let S=(D.k[f.id]||[]);const fb=s==null?-1:s>100?-1:s<10?0:s<25?1:s<75?2:s<90?3:4;
  if(S.length){const fl=f.geometry.type==='LineString'?f.geometry.coordinates:f.geometry.coordinates.flat(),u=[fl[0],fl[fl.length>>1],fl[fl.length-1]].map(alb);S=S.filter(i=>u.some(p=>{const q=D.r[i].g[0];return Math.hypot(p[0]-q[0],p[1]-q[1])<1500}));const tol=far?25:9;S=S.filter(i=>u.some(p=>dist(p,D.r[i].g)<tol)||fl.some(p=>dist(alb(p),D.r[i].g)<tol))}
  const ls=f.geometry.type==='LineString'?[f.geometry.coordinates]:f.geometry.coordinates;
  for(const l0 of ls)for(const l of clip(l0,box)){const id=f.id+':'+l[0]+l[l.length-1];if(seen.has(id))continue;seen.add(id);
   const base={o:+f.properties.ord||1,sc:f.properties.sc?1:0,f:fb,g:own.has(f.id)?1:0};
   if(S.length<2||new Set(S.map(i=>CL(i))).size===1){out.push({type:'Feature',properties:{...base,c:S.length?CL(S[0]):NOC?0:-1},geometry:{type:'LineString',coordinates:l}});continue}
   // a piece over several SILT stretches: cut where the nearest stretch changes
   const d=[l[0]];for(let i=1;i<l.length;i++){const A=m.project(l[i-1]),B=m.project(l[i]),nn=Math.max(1,Math.ceil(Math.hypot(A.x-B.x,A.y-B.y)/3));for(let j=1;j<=nn;j++)d.push([l[i-1][0]+(l[i][0]-l[i-1][0])*j/nn,l[i-1][1]+(l[i][1]-l[i-1][1])*j/nn])}
   const near=d.map(p=>{const u=alb(p);let b=1e9,w=0;for(const i of S){const v=dist(u,D.r[i].g);if(v<b){b=v;w=i}}return CL(w)});
   let cur=[d[0]],cc=near[0],cut=0;const push=(e=0)=>cur.length>1&&out.push({type:'Feature',properties:{...base,c:cc,cs:cut,ce:e},geometry:{type:'LineString',coordinates:cur}});
   for(let i=1;i<d.length;i++){cur.push(d[i]);if(near[i]!==cc){push(1);cur=[d[i]];cc=near[i];cut=1}}push()}}

      // ── the signs: one per river zoomed out, one per gauge close up
      const W = m.getContainer().clientWidth, H = m.getContainer().clientHeight, inv = ([X, Y]) => { const x = X * 100 - 1e6, y = r0 - Y * 100, R0 = Math.hypot(x, y), t = Math.atan2(x, y), Q = (CC - (R0 * n / a) ** 2) / n; let ph = Math.asin(Q / 2); for (let i = 0; i < 5; i++) { const s = Math.sin(ph); ph += (1 - e2 * s * s) ** 2 / (2 * Math.cos(ph)) * (Q / (1 - e2) - s / (1 - e2 * s * s) + Math.log((1 - e * s) / (1 + e * s)) / (2 * e)); } return [t / n / r - 126, ph / r]; };
      const GF = signs.filter((g) => { if (day > 0 && g.day <= day) return false; const p = m.project([g.lon, g.lat]); return p.x > 0 && p.x < W && p.y > 60 && p.y < H - LK.cover && !(LK.cardW && p.x < LK.cardW && p.y > H - LK.cardH); });
      live.current.onSeen?.(JSON.stringify(GF.map((g) => g.station)));
      const hot = [];
      if (far || only) { const dn = new Set(); for (const g of GF) { const u = alb([g.lon, g.lat]); let b = 40, w = -1; for (let i = 0; i < D.r.length; i++) { const q = D.r[i].g[0]; if (Math.hypot(u[0] - q[0], u[1] - q[1]) > 400) continue; const v = dist(u, D.r[i].g); if (v < b) { b = v; w = i; } } if (w < 0) continue; const nm = D.r[w].n; if (b > 3 && !nm.toLowerCase().includes(g.river.toLowerCase().split(' ')[0])) continue;
        for (let i = Math.max(0, w - 8); i < Math.min(D.r.length, w + 9); i++) if (D.r[i].n === nm && !dn.has(i)) { dn.add(i); for (const l of D.r[i].g) { const c = []; for (let j = 0; j < l.length; j += 2) c.push(inv([l[j], l[j + 1]])); hot.push({ type: "Feature", properties: { o: 5, sc: 0, g: 1, hot: 1, c: 0, f: B(g.days[day] == null ? null : g.days[day] * LK.scale) }, geometry: { type: "LineString", coordinates: c } }); } } } }
      const g = { type: "FeatureCollection", features: out.concat(hot.filter((x) => only || !out.some((y) => y.properties.o >= 6 && near4(m, x, y)))) };
 const O=['get','o'],own1=['==',['get','g'],1],big=(A,B)=>['case',['>=',O,5],A,B];
 const wz=(x,y=0)=>{const t=v=>['+',['*',['*',['case',own1,1,.72],v],x],y];return['interpolate',['linear'],['zoom'],5,t(['+',1.7,['*',['max',0,['-',O,6]],.6]]),7.9,t(['+',1.3,['*',['max',0,['-',O,4]],.55]]),10,t(big(['+',.6,['*',O,.5]],['+',.3,['*',O,.33]])),12,t(big(['+',1.5,O],['+',.8,['*',O,.85]])),14,t(['+',1.5,['*',O,1.5]])]};
 const COL=['match',['get','f'],0,FL[0],1,FL[1],2,FL[2],3,FL[3],4,FL[4],NO],OP=['case',['==',['get','f'],-1],1,own1,1,1];
 const HOT=['==',['get','hot'],1];const KN=['>=',['get','c'],0],UN=['==',['get','c'],-1],IS=(...v)=>['in',['get','c'],['literal',v]],FK=['>=',['get','f'],0];
 const L=(id,filter,paint,cap='round')=>({id:'zz-'+id,type:'line',source:'zz',filter,layout:{'line-cap':cap,'line-join':'round','line-sort-key':['+',['*',20,['get','g']],O]},paint});
 const lay=[L('halo',['all',own1,FK],{'line-color':HALO,'line-width':wz(1,far?1.2:2),'line-opacity':['*',.9,DIM]}),
  // no clarity estimate: short even gaps, never the whole line of clear water
  L('un0',['any',UN,['!',FK]],{'line-color':COL,'line-width':wz(1),'line-opacity':['*',.3,DIM]}),
  L('un',UN,{'line-color':COL,'line-width':wz(1),'line-opacity':['case',HOT,1,['*',OP,DIM]],'line-dasharray':[1.3,1.3]},'butt'),
  L('flow',KN,{'line-color':COL,'line-width':wz(1),'line-opacity':['case',HOT,1,['*',OP,DIM]]})];

      // the same look keeps its layers and only takes new data: taken off and put back they blinked after every move
      const kind = [dark, far, !!only].join(); if (kind !== drawn || !m.getLayer("zz-flow")) clear(); drawn = kind;
      const put = (id, o) => (m.getSource(id) ? m.getSource(id).setData(o.data) : m.addSource(id, o)), lay1 = (l, b) => { if (!m.getLayer(l.id)) m.addLayer(l, b); };
      put("zz", { type: "geojson", data: g, tolerance: 0 });
      const under = m.getLayer("river-place-marks") ? "river-place-marks" : m.getLayer("gauge-dot") ? "gauge-dot" : undefined;
      if (only) lay.unshift(L("hotline", HOT, { "line-color": INK, "line-width": wz(1, far ? 3 : 4) }));
      for (const l of lay) lay1(l, under);
      const rv = new Map(); for (const s of GF) { const k = s.river + s.dir, h = rv.get(k); if (!h || Math.abs(s.percentile - 0.5) > Math.abs(h.percentile - 0.5)) rv.set(k, s); }
      const R = 3, fam = (re, fb) => [...document.fonts].map((f) => f.family.replace(/["']/g, "")).find((f) => re.test(f)) || fb, TS = fam(/Archivo_600/, "sans-serif"), f13 = `13px "${TS}"`;
      const meas = (t) => { const x = document.createElement("canvas").getContext("2d"); x.font = f13; return Math.ceil(x.measureText(t).width); };
      const rad = far ? 8 : 10, sf = [];
      for (const s of far && !only ? rv.values() : only ? rv.values() : GF) {
        const t = only ? `${s.river} ${s.chip}` : far ? "" : s.chip, tw = t ? meas(t) + 7 : 0, x0 = m.project([s.lon, s.lat]).x, left = x0 + rad + tw > W - 62, id = ["zs", s.dir, s.to, t, left, far, dark].join("|"), w = 2 * (rad + 2 + tw), h = 2 * rad + 6;
        if (!m.hasImage(id)) { const c = document.createElement("canvas"); c.width = w * R; c.height = h * R; const x = c.getContext("2d"); x.scale(R, R); const cx = w / 2, cy = h / 2;
          x.fillStyle = HALO; x.beginPath(); x.arc(cx, cy, rad + 2, 0, 7); x.fill(); x.fillStyle = FL[s.to]; x.beginPath(); x.arc(cx, cy, rad, 0, 7); x.fill();
          x.save(); x.translate(cx, cy); if (s.dir === "down") x.rotate(Math.PI); x.strokeStyle = pick("#FFFFFF", "#0C0E10"); x.lineWidth = far ? 2 : 2.2; x.lineCap = x.lineJoin = "round"; const q = rad * 0.52; x.beginPath(); x.moveTo(0, q); x.lineTo(0, -q); x.moveTo(-q * 0.75, -q * 0.25); x.lineTo(0, -q); x.lineTo(q * 0.75, -q * 0.25); x.stroke(); x.restore();
          if (t) { x.font = f13; x.textBaseline = "middle"; x.textAlign = left ? "right" : "left"; x.lineJoin = "round"; x.strokeStyle = HALO; x.lineWidth = 4; const tx = cx + (left ? -1 : 1) * (rad + 4); x.strokeText(t, tx, cy + 0.5); x.fillStyle = INK; x.fillText(t, tx, cy + 0.5); }
          m.addImage(id, x.getImageData(0, 0, w * R, h * R), { pixelRatio: R }); }
        sf.push({ type: "Feature", properties: { id, station: s.station, k: -Math.abs(s.percentile - 0.5) }, geometry: { type: "Point", coordinates: [s.lon, s.lat] } });
      }
      const SP = GF.map((s) => m.project([s.lon, s.lat]));
      {const ft=[],G=m.getLayer('gauge-dot')&&!far?m.queryRenderedFeatures({layers:['gauge-dot']}).map(f=>m.project(f.geometry.coordinates)):[];for(const x of out){const P=x.properties;if(P.c<2)continue;const p=x.geometry.coordinates.map(v=>m.project(v));let T=0;const d=p.map((v,i)=>i?T+=Math.hypot(v.x-p[i-1].x,v.y-p[i-1].y):0),N=Math.max(1,Math.round(T/(far?14:26)));const at=[...Array(N).keys()].map(j=>[(j+.5)/N*T,0]);if(z>9&&P.g&&T>30){if(P.cs)at.push([15,1]);if(P.ce)at.push([T-15,1])}for(const[t,pr]of at){const i=Math.max(1,d.findIndex(v=>v>=t)),u=(t-d[i-1])/(d[i]-d[i-1]||1),X=p[i-1].x+u*(p[i].x-p[i-1].x),Y=p[i-1].y+u*(p[i].y-p[i-1].y);if(G.concat(SP).some(g=>Math.hypot(g.x-X,g.y-Y)<19))continue;ft.push({type:'Feature',properties:{c:P.c,o:P.o+P.g*20,pr},geometry:{type:'Point',coordinates:m.unproject([p[i-1].x+u*(p[i].x-p[i-1].x),p[i-1].y+u*(p[i].y-p[i-1].y)]).toArray()}})}}
  for(const q of[2,3])if(!m.hasImage('zd'+q)){const s=4,cv=document.createElement('canvas');cv.width=72;cv.height=88;const x=cv.getContext('2d');x.scale(s,s);const P=new Path2D('M9 2C6.2 6.5 3 9.800 3 14a6 6 0 0 0 12 0C15 9.800 11.800 6.500 9 2z');x.strokeStyle=x.fillStyle=HALO;x.lineWidth=4;x.lineJoin='round';x.stroke(P);x.fill(P);x.save();x.clip(P);x.fillStyle=MUD;x.fillRect(0,q===3?0:12,18,22);x.restore();x.lineWidth=1.9;x.strokeStyle=pick(MUD,'#F4E7DA');x.stroke(P);m.addImage('zd'+q,x.getImageData(0,0,72,88),{pixelRatio:4})}
  put('zd',{type:'geojson',data:{type:'FeatureCollection',features:ft}});
  for(const pr of[0,1])lay1({id:'zz-drop'+pr,type:'symbol',source:'zd',filter:['==',['get','pr'],pr],layout:{'icon-image':['concat','zd',['to-string',['get','c']]],'icon-size':['interpolate',['linear'],['zoom'],5,.66,8,.84,11,1.05],'icon-padding':pr?2:['interpolate',['linear'],['zoom'],5,12,8,20,11,34],'symbol-sort-key':['-',0,['get','o']]}},pr?undefined:m.getLayer('stream__label')?'stream__label':undefined)}

      for (const l of ["zz-drop0", "zz-drop1"]) if (only && m.getLayer(l)) m.setPaintProperty(l, "icon-opacity", DIM);
      // water temperature (Layers): a small label over the gauge's dot; from 18 °C it is a filled sign with a "!"
      const tf = [];
      for (const q of only ? [] : LK.temps) { const warm = q.c >= 20 ? 2 : q.c >= 18 ? 1 : 0; const t = Math.round(LK.unit === "imperial" ? q.c * 9 / 5 + 32 : q.c) + "°", id = ["zt", t, warm, dark].join("|");
        if (!m.hasImage(id)) { const w = meas(t) + 12 + (warm ? 15 : 0), h = 22, c = document.createElement("canvas"); c.width = w * R; c.height = h * R; const x = c.getContext("2d"); x.scale(R, R);
          const bg = warm === 2 ? pick("#A3161D", "#FF9C93") : warm ? pick("#FFC629", "#FFC629") : pick("#FFFFFF", "#15181C"), fg = warm === 2 ? pick("#FFFFFF", "#15181C") : warm ? "#15181C" : INK;
          x.fillStyle = bg; x.strokeStyle = warm ? bg : pick("#8C9499", "#6B747C"); x.lineWidth = 1; x.beginPath(); x.roundRect(1, 1, w - 2, h - 4, 6); x.fill(); x.stroke(); x.font = f13; x.fillStyle = fg; x.textBaseline = "middle";
          if (warm) { x.strokeStyle = fg; x.lineWidth = 1.6; x.lineJoin = "round"; x.beginPath(); x.moveTo(11.5, 5); x.lineTo(17, 14.5); x.lineTo(6, 14.5); x.closePath(); x.stroke(); x.fillRect(10.8, 8, 1.5, 3.2); x.fillRect(10.8, 12, 1.5, 1.4); }
          x.fillText(t, warm ? 20 : 6, 10.5); m.addImage(id, x.getImageData(0, 0, w * R, h * R), { pixelRatio: R }); }
        tf.push({ type: "Feature", properties: { id, k: -q.c }, geometry: { type: "Point", coordinates: [q.lon, q.lat] } }); }
      put("zt", { type: "geojson", data: { type: "FeatureCollection", features: tf } });
      lay1({ id: "zz-temp", type: "symbol", source: "zt", layout: { "icon-image": ["get", "id"], "icon-anchor": "bottom", "icon-offset": [0, far ? -9 : -11], "icon-padding": far ? ["case", ["<=", ["get", "k"], -18], 8, 22] : 1, "symbol-sort-key": ["get", "k"] } });
      put("zs", { type: "geojson", data: { type: "FeatureCollection", features: sf } });
      lay1({ id: "zz-sign", type: "symbol", source: "zs", layout: { "icon-image": ["get", "id"], "icon-padding": far ? (only ? 3 : 15) : 0, "symbol-sort-key": ["get", "k"], "icon-allow-overlap": only && sf.length <= 8 } });
      // the river's name under its sign, where it fits (close up the map names it itself)
      const nf = [];
      if (!far && !only && z < 9.5) for (const s of rv.values()) { const id = ["zn", s.river, dark].join("|");
        if (!m.hasImage(id)) { const w = meas(s.river) + 8, h = 20, c = document.createElement("canvas"); c.width = w * R; c.height = h * R; const x = c.getContext("2d"); x.scale(R, R); x.font = f13; x.textBaseline = "middle"; x.textAlign = "center"; x.lineJoin = "round"; x.strokeStyle = HALO; x.lineWidth = 4; x.strokeText(s.river, w / 2, 10); x.fillStyle = INK; x.fillText(s.river, w / 2, 10); m.addImage(id, x.getImageData(0, 0, w * R, h * R), { pixelRatio: R }); }
        nf.push({ type: "Feature", properties: { id }, geometry: { type: "Point", coordinates: [s.lon, s.lat] } }); }
      put("zn", { type: "geojson", data: { type: "FeatureCollection", features: nf } });
      lay1({ id: "zz-name", type: "symbol", source: "zn", layout: { "icon-image": ["get", "id"], "icon-anchor": "top", "icon-offset": [0, 16], "icon-padding": 0 } }, "zz-sign");
    };
    const near4 = (m, x, y) => { const c = x.geometry.coordinates, p = m.project(c[c.length >> 1]); return y.geometry.coordinates.some((v) => { const q = m.project(v); return Math.hypot(q.x - p.x, q.y - p.y) < 4; }); };
    // zoomed out a sign is a way in: one press goes to the river
    const press = (ev) => { if (m.getZoom() < 8 && m.getLayer("zz-sign")) { const f = m.queryRenderedFeatures([[ev.point.x - 14, ev.point.y - 14], [ev.point.x + 14, ev.point.y + 14]], { layers: ["zz-sign"] })[0]; if (f) m.easeTo({ center: f.geometry.coordinates, zoom: 10.5 }); } };
    const css = document.createElement('style'); css.textContent = '.maplibregl-ctrl-group:not(:empty){border:0!important;border-radius:12px!important;overflow:hidden;box-shadow:0 2px 10px rgba(20,24,28,.16)!important}'; document.head.append(css);
    const t = setInterval(run, 900);   // the flow's labels land without an event of their own
    m.on("idle", run); m.on("click", press); redraw.current = run; run();
    return () => {
      gone = true; css.remove(); clearInterval(t); m.off("idle", run); m.off("click", press); redraw.current = null;
      if (!m.getStyle?.()) return;
      clear();
      for (const [l0, [p, v]] of was) for (const l of [l0.split('|')[0]]) if (m.getLayer(l)) p === "visibility" ? m.setLayoutProperty(l, p, v ?? "visible") : m.setPaintProperty(l, p, v);
    };
  }, [on, refs.map.current]);
  useEffect(() => { redraw.current?.(); }, [look, theme]);
}
