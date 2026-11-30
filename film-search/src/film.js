// Omniscia concept film. One rAF loop: Lenis advances, then each chapter reads its own progress.
// Scroll position chooses how many real engine actions have run; the camera eases between zones.
import Lenis from 'lenis';
import * as E from '../../simulator/src/engine.js';
import healthcare from '../../simulator/src/worlds/healthcare.js';
import defense from '../../simulator/src/worlds/defense.js';
import warehouse from '../../simulator/src/worlds/warehouse.js';
import industrial from '../../simulator/src/worlds/industrial.js';
import { HERO, CHAPTERS, CLOSE, SIM_URL } from './content.js';

const WORLDS = { healthcare, defense, warehouse, industrial };
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const range = (v, a, b) => clamp((v - a) / (b - a));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Beats as windows (per chapter):
// 0.00–0.08  chapter title card holds, then lifts
// 0.08–0.94  beats: each beat's first 35% moves the camera, then its action lands
// 0.94–1.00  outcome holds before the next chapter
const WIN = { title: [0.015, 0.06], beats: [0.07, 0.94] };
const ACT_AT = 0.35;

// ---------- precompute every state with the real engine ----------
for (const ch of CHAPTERS) {
  const w = WORLDS[ch.world];
  ch.w = w;
  ch.cond = { ...E.defaultConditions(w), ...ch.cond };
  const truth = E.buildTruth(w, ch.cond);
  let s = E.createSession(w, ch.cond);
  ch.snaps = [];
  ch.beats.forEach((b) => {
    if (b.a) {
      let a = b.a;
      if (a.type === 'confirm') a = { ...a, key: E.infer(E.inferenceInput(w, s)).selected };
      s = E.act(w, truth, s, a);
    }
    ch.snaps.push({ s, inf: E.infer(E.inferenceInput(w, s)) });
  });
  // camera focus per beat
  let focus = null;
  ch.focus = ch.beats.map((b) => {
    if (!b.a) focus = null;
    else if (b.a.zone) focus = b.a.zone;
    else if (b.a.type === 'record') focus = w.record.zone;
    else if (b.a.type === 'flag' || b.a.type === 'correct') focus = null;
    return focus;
  });
}

const FULL = [0, 0, 100, 62];
function vbFor(w, zoneId) {
  if (!zoneId) return FULL;
  const z = E.zoneOf(w, zoneId);
  const wd = Math.max(z.w * 2.4, 64); const ht = wd * 0.62;
  const cx = z.x + z.w / 2; const cy = z.y + z.h / 2;
  return [clamp(cx - wd / 2, -2, 102 - wd), clamp(cy - ht / 2, -2, 64 - ht), wd, ht];
}

// ---------- scene drawing (dark) ----------
function icon(shape, x, y, cls) {
  const c = `class="o ${cls}"`;
  switch (shape) {
    case 'pump': return `<rect ${c} x="${x - 2.4}" y="${y - 4}" width="4.8" height="5.2" rx=".8"/><line class="o" x1="${x}" y1="${y + 1.2}" x2="${x}" y2="${y + 3.4}"/>`;
    case 'pole': return `<line class="o" x1="${x}" y1="${y - 4.5}" x2="${x}" y2="${y + 3}"/><circle ${c} cx="${x}" cy="${y - 4}" r="1.1"/>`;
    case 'cart': return `<rect ${c} x="${x - 3}" y="${y - 3}" width="6" height="4.4" rx=".6"/><circle class="o" cx="${x - 2}" cy="${y + 2.2}" r=".7"/><circle class="o" cx="${x + 2}" cy="${y + 2.2}" r=".7"/>`;
    case 'chair': return `<rect ${c} x="${x - 2.6}" y="${y - 3.6}" width="5.2" height="3.6" rx=".6"/><circle ${c} cx="${x}" cy="${y + 1.4}" r="1.8"/>`;
    case 'case-long': return `<rect ${c} x="${x - 4.2}" y="${y - 2.2}" width="8.4" height="4.4" rx=".8"/>`;
    case 'case-square': return `<rect ${c} x="${x - 2.6}" y="${y - 2.6}" width="5.2" height="5.2" rx=".6"/>`;
    case 'drum': return `<circle ${c} cx="${x}" cy="${y}" r="3"/><circle class="o" cx="${x}" cy="${y}" r="1"/>`;
    case 'carton-s': return `<rect ${c} x="${x - 2.4}" y="${y - 2.4}" width="4.8" height="4.8" rx=".3"/><line class="o" x1="${x}" y1="${y - 2.4}" x2="${x}" y2="${y + 2.4}"/>`;
    case 'carton-w': return `<rect ${c} x="${x - 3.8}" y="${y - 2}" width="7.6" height="4" rx=".3"/>`;
    case 'tall-box': return `<rect ${c} x="${x - 1.8}" y="${y - 3.6}" width="3.6" height="7.2" rx=".3"/>`;
    case 'coupling': return `<circle ${c} cx="${x - 1.4}" cy="${y}" r="1.9"/><circle ${c} cx="${x + 1.4}" cy="${y}" r="1.9"/>`;
    case 'ring': return `<circle ${c} cx="${x}" cy="${y}" r="2.2"/><circle class="o" cx="${x}" cy="${y}" r=".9"/>`;
    case 'motor': return `<rect ${c} x="${x - 3.6}" y="${y - 2.4}" width="6" height="4.8" rx=".8"/><circle ${c} cx="${x + 3}" cy="${y}" r="1.3"/>`;
    default: return `<rect ${c} x="${x - 2}" y="${y - 2}" width="4" height="4"/>`;
  }
}

function drawScene(ch, snap, focusZone) {
  const w = ch.w; const { s, inf } = snap;
  const seen = new Map();
  for (const o of s.observations) for (const d of o.descriptors) if (d.kind === 'object') {
    const k = `${d.zone}:${d.slot}`; const p = seen.get(k) || {};
    seen.set(k, { ...p, ...d, marking: d.marking || p.marking, qty: d.qty ?? p.qty });
  }
  const cands = new Map(inf.candidates.map((c) => [c.key, c]));
  let g = '';
  for (const z of w.zones) {
    const covered = z.cover && !s.revealed.includes(z.id);
    const b = E.barrierFor(w, ch.cond, z.id);
    const blocked = inf.blocked.some((x) => x.zone === z.id) && covered;
    const nf = inf.notFound.includes(z.id);
    g += `<g class="z ${focusZone === z.id ? 'on' : ''} ${nf ? 'nf' : ''}"><rect class="box" x="${z.x}" y="${z.y}" width="${z.w}" height="${z.h}" rx="1.8"/>`;
    g += `<text class="zl" x="${z.x + 1.6}" y="${z.y + 3.4}">${esc(z.label)}</text>`;
    if (covered) {
      const x = z.x + 1.2; const y = z.y + 5.2; const ww = z.w - 2.4; const h = z.h - 6.4;
      g += `<rect class="cover ${z.cover.type}" x="${x}" y="${y}" width="${ww}" height="${h}" rx="1.2"/>`;
      if (z.cover.type === 'cabinet') g += `<line class="seam" x1="${x + ww / 2}" y1="${y}" x2="${x + ww / 2}" y2="${y + h}"/>`;
      g += `<text class="zs" x="${x + 1.4}" y="${y + h - 1.3}">${b === 'metal' ? 'metal · closed' : `${z.cover.type} · permitted cover`}</text>`;
    }
    if (blocked) g += `<rect x="${z.x}" y="${z.y}" width="${z.w}" height="${z.h}" rx="1.8" fill="url(#${ch.hx})"/><text class="zs warn" x="${z.x + z.w - 1.4}" y="${z.y + 3.4}" text-anchor="end">scan blocked</text>`;
    if (nf && !(inf.lastSeen && inf.lastSeen.zone === z.id)) g += `<text class="zs" x="${z.x + 1.6}" y="${z.y + 6.3}">not found here</text>`;
    g += '</g>';
  }
  for (const rg of inf.regions) {
    if (inf.inspected.includes(rg.zone)) continue;
    const d = s.observations.flatMap((o) => o.descriptors).find((x) => x.region === rg.id);
    const [a, bb] = d ? d.slots : [0, 0];
    const p1 = E.slotPos(w, rg.zone, a); const p2 = E.slotPos(w, rg.zone, bb);
    if (!rg.compatible) continue;
    g += `<ellipse class="cue" cx="${(p1[0] + p2[0]) / 2}" cy="${(p1[1] + p2[1]) / 2}" rx="${4 + Math.abs(p2[0] - p1[0]) / 2}" ry="3.8"/>`;
  }
  for (const [k, d] of seen) {
    const z = E.zoneOf(w, d.zone);
    if (z.cover && !s.revealed.includes(z.id)) continue;
    const c = cands.get(k);
    const cls = !c ? 'bg' : c.markingStatus === 'mismatch' ? 'mis' : c.markingStatus === 'match' ? 'hit' : 'cmp';
    const [x, y] = d.pos;
    if (inf.selected === k) g += `<circle class="ring" cx="${x}" cy="${y}" r="5"/>`;
    g += icon(d.shape, x, y, cls);
    if (d.marking) g += `<text class="mk ${cls}" x="${x}" y="${y + 7.4}" text-anchor="middle">${esc(d.marking)}${d.qty != null ? ` ×${d.qty}` : ''}</text>`;
    if (c && c.markingStatus === 'mismatch') g += `<line class="strike" x1="${x - 4}" y1="${y + 6.8}" x2="${x + 4}" y2="${y + 6.8}"/>`;
  }
  if (inf.lastSeen) {
    const z = E.zoneOf(w, inf.lastSeen.zone); const px = z.x + 2.4; const py = z.y + 4.2;
    g += `<g class="rec"><path d="M${px} ${py + 2.6} l-1 -1.7 a1.2 1.2 0 1 1 2 0 z"/><text x="${px + 1.5}" y="${py + 2.1}">record · ${E.fmtAge(inf.lastSeen.ageMin)} ago${inf.notFound.includes(z.id) ? ' · not found' : ''}</text></g>`;
  }
  return g;
}

const BADGE = (st) => (st === E.STATES.CONFIRMED || st === E.STATES.VISIBLE ? 'hit' : st === E.STATES.BLOCKED || st === E.STATES.NOTFOUND || st === E.STATES.AMBIG ? 'warn' : '');

// ---------- build the page ----------
const MARK = (id) => `<svg viewBox="0 0 100 100" aria-hidden="true"><defs><mask id="${id}"><rect x="-50" y="-50" width="200" height="200" fill="white"/><circle cx="74.04" cy="25.96" r="10" fill="black"/></mask></defs><circle cx="50" cy="50" r="34" fill="none" stroke="#f4f4f6" stroke-width="3.2" mask="url(#${id})"/><circle cx="74.04" cy="25.96" r="7" fill="#ffb547"/></svg>`;

function chapterHTML(ch, i) {
  const N = ch.beats.length;
  return `<section class="stage" id="ch-${ch.world}" style="height:${(N + 2) * 62}svh" aria-label="${esc(ch.label)}">
    <div class="pin">
      <header class="bar"><span class="lab">${esc(ch.label)}</span><span class="ticks" aria-hidden="true">${ch.beats.map(() => '<i></i>').join('')}<b class="fill"></b></span><span class="hud mono"><span class="clk">T+0.0 min</span> · <span class="oid">no observation</span></span></header>
      <div class="body">
        <div class="copy">
          <p class="req">${esc(ch.w.query.text)} <span class="mono">${esc(ch.w.query.markingLabel)} ${esc(ch.w.query.marking)}</span>${ch.w.query.qty ? ` <span class="mono">qty ${ch.w.query.qty}</span>` : ''}</p>
          <h3 class="cap" aria-live="polite"></h3>
          <div class="state"><span class="badge"></span><p class="det"></p></div>
          <p class="out" hidden></p>
        </div>
        <div class="view">
          <svg class="map" viewBox="0 0 100 62" role="img" aria-label="${esc(ch.w.facility)}"><defs><pattern id="hx${i}" width="2" height="2" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="2" stroke="rgb(255 181 71 / .35)" stroke-width=".5"/></pattern></defs><g class="scene"></g></svg>
          ${ch.w.downtime ? `<div class="dt" aria-label="Synthetic downtime timeline"><span class="fx" style="flex:${ch.w.downtime.diagnosisMin}">diagnosis ${ch.w.downtime.diagnosisMin}m</span><span class="sr">search</span><span class="fx" style="flex:${ch.w.downtime.repairMin}">repair ${ch.w.downtime.repairMin}m</span></div>` : ''}
          <p class="fac">${esc(ch.w.facility)} · synthetic concept · sensing unvalidated</p>
        </div>
      </div>
      <div class="titlecard"><p class="lab">${esc(ch.label)}</p><h2>${esc(ch.title)}</h2></div>
    </div>
  </section>`;
}

const root = document.getElementById('film');
root.innerHTML = `
<nav class="nav"><a href="#top" class="brand">${MARK('mk0')}<span>Omniscia</span></a><span class="sp"></span><a class="lnk" href="${SIM_URL}">Try the simulator</a></nav>
<section class="hero" id="top">
  <div class="hero-copy">
    <p class="eyebrow">${esc(HERO.eyebrow)}</p>
    <h1>${esc(HERO.title[0])}<br>${esc(HERO.title[1])}<em>${esc(HERO.title[2])}</em>${esc(HERO.title[3])}</h1>
    <p class="sub">${esc(HERO.sub)}</p>
    <div class="ctas"><button class="pill primary" data-play>Play the film</button><a class="pill" href="${SIM_URL}">Try it yourself</a></div>
    <p class="note">${esc(HERO.note)}</p>
  </div>
  <div class="hero-pic" aria-hidden="true">
    <div class="orb">${MARK('mk1')}</div>
    <div class="find"><span class="mag">⌕</span><span class="typed"></span><span class="caret"></span><span class="res">0 results</span></div>
    <p class="hint">Scroll to search</p>
  </div>
</section>
${CHAPTERS.map(chapterHTML).join('')}
<section class="close" id="close">
  <h2>${esc(CLOSE.title[0])}<br>${esc(CLOSE.title[1])}<em>${esc(CLOSE.title[2])}</em>${esc(CLOSE.title[3])}</h2>
  <ol class="flow">${CLOSE.flow.map(([a, b]) => `<li class="rv"><b>${esc(a)}</b><span>${esc(b)}</span></li>`).join('')}</ol>
  <div class="device rv"><img src="assets/concept-device.png" alt="Omniscia handheld CAD concept render"><div><p>${esc(CLOSE.device)}</p><p class="ms">${esc(CLOSE.milestone)}</p></div></div>
  <p class="line rv">${esc(CLOSE.line)}</p>
  <div class="ctas rv"><a class="pill primary" href="${SIM_URL}">Try the interactive simulator</a><button class="pill" data-top>Watch again</button></div>
  <details class="src"><summary>Sources and what they do not show</summary>${CLOSE.sources.map(([a, b]) => `<p><b>${esc(a)}.</b> ${esc(b)}</p>`).join('')}<p>Facilities, assets, identifiers and calculator inputs in this film are fictional or illustrative.</p></details>
  <footer>Omniscia · @inomniscia · concept film, engine ${E.ENGINE_VERSION}, seed ${E.DEFAULT_SEED}</footer>
</section>
<div class="player" role="group" aria-label="Film controls"><button class="pp" data-play aria-label="Play">Play</button><span class="now">Intro</span><span class="pbar"><b></b></span></div>`;

// ---------- chapter drivers ----------
const stages = CHAPTERS.map((ch, i) => {
  const el = document.getElementById(`ch-${ch.world}`);
  const q = (s) => el.querySelector(s);
  const st = {
    ch, el, map: q('.map'), scene: q('.scene'), cap: q('.cap'), copy: q('.body'), badge: q('.badge'), det: q('.det'), out: q('.out'),
    clk: q('.clk'), oid: q('.oid'), fill: q('.fill'), ticks: [...el.querySelectorAll('.ticks i')], title: q('.titlecard'),
    sr: q('.sr'), lastState: -1, lastCap: -1, lastFocus: undefined,
  };
  ch.hx = `hx${i}`;
  return st;
});

function renderStage(st, p) {
  const { ch } = st; const N = ch.beats.length;
  const pos = range(p, ...WIN.beats) * N;
  const k = Math.min(N - 1, Math.floor(pos)); const f = pos - k;
  const applied = k === 0 ? 0 : (f >= ACT_AT || pos >= N ? k : k - 1);
  // camera
  const from = vbFor(ch.w, ch.focus[Math.max(0, k - 1)]); const to = vbFor(ch.w, ch.focus[k]);
  const t = k === 0 ? 1 : smooth(clamp(f / ACT_AT));
  st.map.setAttribute('viewBox', from.map((v, j) => lerp(v, to[j], t).toFixed(2)).join(' '));
  // title card
  const tt = range(p, ...WIN.title);
  st.title.style.opacity = String(1 - tt);
  st.title.style.transform = `translate3d(0, ${-tt * 4}vh, 0)`;
  st.title.style.visibility = tt >= 1 ? 'hidden' : 'visible';
  st.copy.style.opacity = String(range(p, 0.035, 0.07));
  st.fill.style.transform = `scaleX(${range(p, ...WIN.beats)})`;
  if (k !== st.lastCap) {
    st.lastCap = k;
    st.cap.textContent = ch.beats[k].cap;
    st.cap.classList.remove('in'); void st.cap.offsetWidth; st.cap.classList.add('in');
    st.ticks.forEach((tk, j) => tk.classList.toggle('on', j <= k));
  }
  if (applied !== st.lastState || ch.focus[applied] !== st.lastFocus) {
    st.lastState = applied; st.lastFocus = ch.focus[applied];
    const snap = ch.snaps[applied];
    st.scene.innerHTML = drawScene(ch, snap, ch.focus[k]);
    st.badge.textContent = snap.inf.state;
    st.badge.className = `badge ${BADGE(snap.inf.state)}`;
    st.det.textContent = snap.inf.detail;
    const last = snap.s.observations[snap.s.observations.length - 1];
    st.clk.textContent = `T+${snap.s.clock.toFixed(1)} min`;
    st.oid.textContent = last ? `${last.id} · ${last.modality} · ${last.result}` : 'no observation';
    st.out.hidden = !snap.inf.outcome.final;
    st.out.innerHTML = snap.inf.outcome.final ? `<b>${esc(snap.inf.outcome.label)}</b><span class="alt"> Today's alternative: ${esc(ch.w.alternative)}</span>` : '';
    st.out.className = `out ${snap.inf.outcome.kind === 'confirmed' ? 'hit' : 'warn'}`;
    if (st.sr) { st.sr.style.flex = String(Math.max(8, snap.s.clock * 3)); st.sr.textContent = `search ${snap.s.clock.toFixed(0)}m`; }
  }
}

// ---------- hero typing (ambient, off under reduced motion) ----------
const typed = document.querySelector('.typed');
if (reduced) typed.textContent = HERO.queries[0];
else {
  let qi = 0; let ci = 0; let dir = 1; let hold = 0;
  setInterval(() => {
    const qs = HERO.queries[qi];
    if (hold > 0) { hold -= 1; return; }
    ci += dir;
    if (ci > qs.length) { dir = -1; hold = 22; ci = qs.length; }
    else if (ci < 0) { dir = 1; ci = 0; qi = (qi + 1) % HERO.queries.length; hold = 4; }
    typed.textContent = qs.slice(0, ci);
  }, 70);
}

// ---------- reveals ----------
document.documentElement.classList.add('js');
const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('seen'); io.unobserve(e.target); } }), { threshold: 0.15 });
document.querySelectorAll('.rv').forEach((el) => io.observe(el));

// ---------- the player hides while the hero's own Play button is on screen ----------
const playerEl = document.querySelector('.player');
new IntersectionObserver(([e]) => playerEl.classList.toggle('away', e.isIntersecting && !playing), { threshold: 0.01 }).observe(document.querySelector('.hero .ctas'));

// ---------- the loop, Lenis and the player ----------
const lenis = reduced ? null : new Lenis({ lerp: 0.09, smoothWheel: true, wheelMultiplier: 0.9 });
const ppBtns = [...document.querySelectorAll('[data-play]')];
const now = document.querySelector('.player .now');
const pbar = document.querySelector('.player .pbar b');
let playing = false; let lastT = 0; let lastNow = '';
const FILM_SECONDS = 100;
const maxScroll = () => document.documentElement.scrollHeight - innerHeight;
const scrollY0 = () => (lenis ? lenis.scroll : scrollY);
function setPlaying(v) {
  playing = v;
  document.documentElement.classList.toggle('playing', v);
  if (v) document.querySelector('.player').classList.remove('away');
  const b = document.querySelector('.pp'); b.textContent = v ? 'Pause' : 'Play'; b.setAttribute('aria-label', v ? 'Pause' : 'Play');
}
function play() {
  if (scrollY0() >= maxScroll() - 4) { if (lenis) lenis.scrollTo(0, { immediate: true }); else scrollTo(0, 0); }
  setPlaying(true);
}
ppBtns.forEach((b) => b.addEventListener('click', () => (playing ? setPlaying(false) : play())));
document.querySelector('[data-top]').addEventListener('click', () => { if (lenis) lenis.scrollTo(0, { immediate: true }); else scrollTo(0, 0); play(); });
const stopOnUser = () => { if (playing) setPlaying(false); };
addEventListener('wheel', stopOnUser, { passive: true });
addEventListener('touchstart', stopOnUser, { passive: true });
addEventListener('keydown', (e) => {
  if (e.target.matches && e.target.matches('input,textarea,select,summary')) return;
  if (e.code === 'Space' || e.key === 'k') { e.preventDefault(); playing ? setPlaying(false) : play(); return; }
  if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End'].includes(e.key)) stopOnUser();
});
document.querySelectorAll('a[href="#top"]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); lenis ? lenis.scrollTo(0) : scrollTo(0, 0); }));

function frame(time) {
  const dt = lastT ? Math.min(0.05, (time - lastT) / 1000) : 0; lastT = time;
  if (playing) {
    const next = scrollY0() + (maxScroll() / FILM_SECONDS) * dt;
    if (next >= maxScroll()) { setPlaying(false); }
    if (lenis) lenis.scrollTo(next, { immediate: true }); else scrollTo(0, next);
  }
  lenis?.raf(time);
  const vh = innerHeight;
  let label = 'Intro';
  for (const st of stages) {
    const r = st.el.getBoundingClientRect();
    if (r.top <= vh * 0.5 && r.bottom > vh * 0.5) label = st.ch.label;
    if (r.bottom < 0 || r.top > vh) continue;
    const p = clamp(-r.top / Math.max(1, r.height - vh));
    if (Math.abs(p - (st.lastP ?? -1)) < 0.00005) continue;
    st.lastP = p;
    renderStage(st, p);
  }
  if (document.getElementById('close').getBoundingClientRect().top < vh * 0.5) label = 'Close';
  if (label !== lastNow) { lastNow = label; now.textContent = label; }
  pbar.style.transform = `scaleX(${clamp(scrollY0() / Math.max(1, maxScroll()))})`;
  requestAnimationFrame(frame);
}
stages.forEach((st) => renderStage(st, 0));
requestAnimationFrame(frame);
