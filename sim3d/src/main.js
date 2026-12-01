// Omniscia 3D search simulator: guided story (hospital equipment), explore mode for four settings,
// ROI calculators and sources. One offline page. Engine, finance and worlds are shared with ../simulator.
import * as E from '../../simulator/src/engine.js';
import * as F from '../../simulator/src/finance.js';
import { createScene, webglAvailable } from './scene.js';
import { WORLDS, WORLD_TABS, hospital, hospitalInCabinet, withTargetIn, BASE_COND } from './worlds3d.js';
import { overlays } from './overlays.js';
import { BEATS, SOURCES, CHIP, VISION, IDEA, QUERY_TEXT, WALK, MARKETS, LADDER, NEXT_STEP, LIMIT_TEXT, ECON, LINKS, TOUR_ZONES } from './content.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const money = (n) => `CAD ${Math.round(n).toLocaleString('en-CA')}`;
const src = (id) => (id && SOURCES[id] ? `<button class="src" data-src="${id}" title="${esc(SOURCES[id].title)}">${id}</button>` : '');
const MARK = '<svg viewBox="0 0 100 100" aria-hidden="true"><defs><mask id="omk"><rect x="-50" y="-50" width="200" height="200" fill="white"/><circle cx="74.04" cy="25.96" r="10" fill="black"/></mask></defs><circle cx="50" cy="50" r="34" fill="none" stroke="currentColor" stroke-width="7" mask="url(#omk)"/><circle cx="74.04" cy="25.96" r="9" fill="#ffb547"/></svg>';
const cond = (w, o = {}) => ({ ...E.defaultConditions(w), ...BASE_COND, ...o });
const stateCls = (s) => (s === E.STATES.CONFIRMED || s === E.STATES.VISIBLE ? 'ok' : s === E.STATES.BLOCKED || s === E.STATES.LOST || s === E.STATES.AMBIG || s === E.STATES.NOTFOUND || s === E.STATES.REGION ? 'warn' : '');

// ---------- story runs (real engine actions, not canned results) ----------
const R = (w, c, acts) => E.runScript(w, cond(w, c), acts);
const A_REMEMBER = [{ type: 'record' }, { type: 'inspect', zone: 'A1' }, { type: 'read', zone: 'A1' }];
const A_SENSE = [...A_REMEMBER, { type: 'scan', zone: 'CART' }];
const A_VERIFY = [...A_SENSE, { type: 'reveal', zone: 'CART' }, { type: 'inspect', zone: 'CART' }, { type: 'read', zone: 'CART' }, { type: 'confirm' }];
const STORY = {
  empty: R(hospital, {}, []),
  look: R(hospital, {}, [{ type: 'record' }, { type: 'inspect', zone: 'A1' }]),
  remember: R(hospital, {}, A_REMEMBER),
  sense: R(hospital, {}, A_SENSE),
  verify: R(hospital, {}, A_VERIFY),
  metal: R(hospitalInCabinet, {}, [{ type: 'record' }, { type: 'scan', zone: 'CART' }, { type: 'scan', zone: 'STOR' }]),
  absent: R(hospital, { targetPresent: false }, [...A_SENSE.slice(0, 4), { type: 'reveal', zone: 'CART' }, { type: 'inspect', zone: 'CART' }, { type: 'read', zone: 'CART' }, { type: 'flag' }]),
  twinsLook: R(hospital, { unseenMove: false }, [{ type: 'inspect', zone: 'A1' }]),
  twinsRead: R(hospital, { unseenMove: false }, [{ type: 'inspect', zone: 'A1' }, { type: 'read', zone: 'A1' }]),
};

// ---------- state ----------
const params = new URLSearchParams(location.search);
const S = {
  mode: params.get('mode') === 'explore' ? 'explore' : 'story', beat: Math.max(0, Math.min(BEATS.length - 1, (+params.get('beat') || 1) - 1)),
  notes: location.hash.includes('notes'), roi: false, sources: false,
  fin: { storeroom: { ...WORLDS.industrial.finance.illustrative }, hospital: { ...WORLDS.hospital.finance.illustrative }, price: F.emptyCosts(), tab: 'storeroom' },
  ex: { world: 'hospital', cond: {}, where: null, zone: null, session: null, truthOn: false, log: [] },
};

// ---------- DOM ----------
const root = document.getElementById('app');
root.innerHTML = `
<div class="stage"><canvas class="gl" aria-label="3D hospital floor with Omniscia units mounted in each bay"></canvas><div class="labels" aria-hidden="true"></div>
  <div class="nogl" hidden><p class="k">3D view unavailable</p><p>This browser has WebGL turned off, so the 3D floor can't be drawn. The story, the evidence panels, explore mode and the calculator still work. In Chrome, check Settings → System → "Use graphics acceleration".</p></div></div>
<header class="top">
  <a class="brand" href="#" aria-label="Omniscia">${MARK}<span>Omniscia <b>3D search</b></span></a>
  <nav class="modes" role="tablist"><button role="tab" data-mode="story">Story</button><button role="tab" data-mode="explore">Explore</button><button role="tab" data-act="roi">ROI calculator</button><button role="tab" data-act="sources">Sources</button></nav>
  <span class="sp"></span>
  <span class="keys mono">← → step · 1 to 8 jump · E explore · R ROI · O sources · N notes · F fullscreen</span>
  <span class="chip" role="note">${esc(CHIP)}</span>
</header>
<section class="cap" aria-live="polite"></section>
<aside class="panel"></aside>
<footer class="bar"><button class="nav-btn" data-prev aria-label="Previous beat">←</button><ol class="dots"></ol><button class="nav-btn primary" data-next aria-label="Next beat">Next →</button></footer>
<div class="notes" hidden></div>
<div class="pop" hidden role="dialog"></div>
<div class="drawer" data-d="roi" hidden role="dialog" aria-label="ROI calculator"></div>
<div class="drawer" data-d="sources" hidden role="dialog" aria-label="Sources"></div>`;
const $ = (s) => root.querySelector(s);
const cap = $('.cap'); const panel = $('.panel'); const dots = $('.dots'); const notes = $('.notes'); const pop = $('.pop');
const drawers = { roi: $('[data-d="roi"]'), sources: $('[data-d="sources"]') };

// ---------- 3D ----------
let scene = null;
if (webglAvailable()) { try { scene = createScene({ canvas: $('.gl'), labelLayer: $('.labels'), onPick: showPick }); } catch (e) { console.warn('3D unavailable', e); scene = null; } }
if (!scene) { $('.nogl').hidden = false; $('.gl').hidden = true; document.documentElement.classList.add('no-gl'); }
let heroVersion = null;
function hero(world, c = {}) {
  if (!scene) return null;
  const key = `${world.version}|${JSON.stringify(c)}`;
  if (heroVersion !== key) { scene.buildSite('hero', world, E.buildTruth(world, cond(world, c))); heroVersion = key; }
  return scene.sites.get('hero');
}
const TOUR = [['defense', -14, -26], ['warehouse', 14, -26], ['industrial', 0, -46]];
function tour(on) {
  if (!scene) return;
  for (const [id, x, z] of TOUR) {
    if (on && !scene.sites.get(`tour-${id}`)) scene.buildSite(`tour-${id}`, WORLDS[id], E.buildTruth(WORLDS[id], cond(WORLDS[id])), scene.V(x, 0, z));
    if (!on) scene.disposeSite(`tour-${id}`);
  }
}
function insets() {
  if (!scene) return;
  const r = (el) => (el && !el.hidden && getComputedStyle(el).display !== 'none' ? el.getBoundingClientRect() : null);
  const a = r(cap); const b = r(panel); scene.setInsets(a ? a.right : 0, b ? innerWidth - b.left : 0);
}

// ---------- story ----------
const titleHTML = (t) => `${esc(t[0])}<em>${esc(t[1])}</em>${esc(t[2])}`;
const evRow = (k, v, cls = '') => `<li class="${cls}"><span class="mono k2">${esc(k)}</span><span>${v}</span></li>`;
const stateBox = (inf) => `<p class="state ${stateCls(inf.state)}">${esc(inf.state)}</p><p class="note">${esc(inf.detail)}</p>`;
const ideaStrip = (on) => `<ol class="idea">${IDEA.map((s) => `<li class="${s.k === on ? 'on' : ''}"><b>${esc(s.k)}</b><span>${esc(s.t)}</span></li>`).join('')}</ol>`;
const PANELS = {
  need: () => `${ideaStrip(null)}<h2 class="ph">The request</h2>
    <ul class="ev">${evRow('Need', 'Infusion pump for a patient transfer')}${evRow('Asset tag', '<b class="mono">EQ-4471</b>')}${evRow('Log says', `${esc(hospital.record.text)} · 3 h ago`)}</ul>
    <p class="note">Fictional hospital floor. No patients or patient records are modelled.</p>`,
  without: () => `<h2 class="ph">The walk <span class="pill">illustrative route</span></h2>
    <ol class="walk">${WALK.map((w, i) => `<li style="--d:${i}"><span class="mono">${i + 1}</span>${esc(w)}${w.includes('again') ? ' <small>same place, twice</small>' : ''}</li>`).join('')}</ol>
    <div class="tiles two"><div class="tile"><b>~60 min</b><span>average equipment search before tagging, one NHS hospital ${src('H1')}</span></div><div class="tile"><b>298 devices</b><span>took 4 people 2 weeks to tag. Tags only find what you tagged ${src('H1')}</span></div></div>`,
  ask: () => `<div class="askbox mono"><span class="cursor">${esc(QUERY_TEXT)}</span></div>${ideaStrip('Ask')}<p class="note vision">${esc(VISION)}</p>
    <p class="note">8 units, one per bay and storage room. Each is the team's CAD enclosure: a camera and a radar module, mounted in place.</p>`,
  remember: () => { const a = STORY.look.inference; const b = STORY.remember.inference; const ls = b.lastSeen; return `${ideaStrip('Remember')}
    <ul class="ev">${evRow('Memory', `Seen at <b>Bay A1</b>, ${E.fmtAge(ls.ageMin)} ago · history, not now`)}${evRow('A1 camera now', `1 pump-shaped item. ${esc(a.detail)}`, 'amb2')}${evRow('Tag read', `<b class="mono">EQ-4417</b> · lookalike, not ours`, 'no')}</ul>
    ${stateBox(b)}`; },
  sense: () => { const i = STORY.sense.inference; const r = i.regions.find((x) => x.compatible); return `${ideaStrip('Sense')}
    <ul class="ev">${evRow('Unit', 'Over the draped cart')}${evRow('Return', `${r && r.size === 'merged' ? 'Object(s)' : 'Pump-sized object'} under the drape`)}${evRow('Identity', 'Unknown. A place to check, not an answer')}${evRow('Confidence', 'No percentage shown')}</ul>
    ${stateBox(i)}<p class="note">The radar is meant to look through soft covers like cloth, drapes and cardboard. Not metal.</p>`; },
  verify: () => { const i = STORY.verify.inference; return `${ideaStrip('Verify')}<h2 class="ph big">1 possible match · tag EQ-4471</h2>
    <ul class="ev">${evRow('Where', 'Draped cart')}${evRow('Staff', 'Lift the drape, read the tag')}${evRow('Tag', '<b class="mono">EQ-4471</b> · matches')}</ul>
    ${stateBox(i)}<p class="note">Found the right unit. That says nothing about whether it is cleaned, charged or ready for clinical use.</p>`; },
  limits: () => { const m = STORY.metal.inference; const a = STORY.absent.inference; const t1 = STORY.twinsLook.inference; const t2 = STORY.twinsRead.inference; return `
    <div class="cases one">
      <div class="case wet"><p class="k">${esc(LIMIT_TEXT.metal.title)}</p><p class="st">${esc(m.state)}<small>${esc(m.detail)}</small></p><p class="say">${esc(LIMIT_TEXT.metal.say)}</p></div>
      <div class="case"><p class="k">${esc(LIMIT_TEXT.absent.title)}</p><p class="st">${esc(a.outcome.label)}<small>${esc(a.detail)}</small></p><p class="say">${esc(LIMIT_TEXT.absent.say)}</p></div>
      <div class="case"><p class="k">${esc(LIMIT_TEXT.twins.title)}</p><p class="st">${esc(t1.state)} → ${esc(t2.state)}<small>${esc(t1.detail)}</small></p><p class="say">${esc(LIMIT_TEXT.twins.say)}</p></div>
    </div><p class="note">Each card is a live run of the same engine. The 3D view shows the metal cabinet case.</p>`; },
  expand: () => `<h2 class="ph">Markets</h2><ul class="mk">${MARKETS.map((m) => `<li class="${m.first ? 'first' : ''}"><b>${esc(m.k)}</b><span>${esc(m.t)} ${src(m.src)}</span></li>`).join('')}</ul>
    <ol class="ladder3">${LADDER.map((l) => `<li><span class="mono">${esc(l.k)}</span><b>${esc(l.t)}</b></li>`).join('')}</ol>
    <div class="tile econ"><span class="pill warn">Illustrative</span><b>≈ CAD 24,000 a year</b><span>${esc(ECON.storeroom.text)} ${src(ECON.storeroom.src)}</span><button class="link" data-act="roi">Open the calculator</button></div>`,
};

function renderStory() {
  const b = BEATS[S.beat];
  cap.innerHTML = `<p class="eyebrow">${esc(b.eyebrow)}</p><h1>${titleHTML(b.title)}</h1><p class="body">${esc(b.body)}</p>${b.id === 'expand' ? `<div class="capnext"><b>Next step</b>${esc(NEXT_STEP)}<br><a href="${LINKS.waitlist}" target="_blank" rel="noopener">${esc(LINKS.waitlistLabel)}</a></div>` : ''}`;
  panel.innerHTML = PANELS[b.id]();
  dots.innerHTML = BEATS.map((x, i) => `<li><button data-go="${i}" class="${i === S.beat ? 'on' : i < S.beat ? 'done' : ''}" aria-label="Beat ${i + 1}: ${esc(x.short)}"><i></i><span>${esc(x.short)}</span></button></li>`).join('');
  notes.innerHTML = `<p class="k">Say (beat ${S.beat + 1})</p><p>${esc(b.say)}</p>`; notes.hidden = !S.notes;
  $('[data-prev]').disabled = S.beat === 0;
  $('[data-next]').textContent = S.beat === BEATS.length - 1 ? 'Explore →' : 'Next →';
  storyScene(b.id);
  requestAnimationFrame(insets);
}
function storyScene(id) {
  if (!scene) return;
  tour(id === 'expand');
  const world = id === 'limits' ? hospitalInCabinet : hospital;
  const s = hero(world);
  const run = { need: STORY.empty, without: STORY.empty, ask: STORY.empty, remember: STORY.remember, sense: STORY.sense, verify: STORY.verify, limits: STORY.metal, expand: STORY.verify }[id];
  const ovIds = scene.applyOverlays('hero', overlays(world, run.session, run.inference));
  const zl = (z) => `hero:zone:${z}`; const allZones = scene.zoneLabelIds('hero');
  const V = scene.V; const A1 = s.zones.A1.b;
  let labels = [];
  scene.setNurse(null);
  switch (id) {
    case 'need':
      scene.flyTo(scene.SHOTS.overview); scene.setNurse(V(A1.cx + 1.6, 0, 0.1), Math.PI);
      scene.label('hero:log', () => V(A1.x1 - 1.2, 2.3, A1.z1 - 0.6), 'Log: returned to Bay A1 · 3 h ago', 'mem');
      labels = [...allZones, 'hero:log']; break;
    case 'without': {
      scene.flyTo(scene.SHOTS.overview, 1.2);
      const z = (k) => s.zones[k].b; const pt = (k) => V(z(k).cx, 0, z(k).north ? 0.35 : -0.35);
      scene.walkNurse([pt('A1'), pt('A2'), pt('A3'), pt('B2'), pt('B1'), pt('A1'), pt('A2'), pt('B2'), pt('UTIL')].map((p, i) => (i ? p : p)), 14);
      labels = [...allZones]; break;
    }
    case 'ask': {
      const A2 = s.zones.A2; scene.flyTo({ pos: V(A2.b.cx + 1.2, 3.4, 2.6), target: V(A2.b.cx + 0.6, 1.7, A2.b.z0) }, 1.6);
      scene.setZoneStates('hero', Object.fromEntries(Object.keys(s.zones).map((k) => [k, 'glow'])));
      scene.setNurse(V(A2.b.cx - 0.8, 0, 0.3), Math.PI);
      scene.label('hero:unit', () => V(A2.mnt.x + 0.25, A2.mnt.y + 0.1, A2.mnt.z + 0.1), 'Omniscia unit · camera + radar (team CAD)', 'hot');
      scene.label('hero:unit3', () => V(s.zones.A3.mnt.x, s.zones.A3.mnt.y + 0.1, s.zones.A3.mnt.z + 0.1), 'One per bay and storage room', '');
      labels = ['hero:unit', 'hero:unit3', zl('A2'), zl('A3'), zl('A1')]; break;
    }
    case 'remember': scene.flyTo(scene.zoneShot('hero', 'A1', 1.75)); scene.setZoneStates('hero', { A1: 'look' }); labels = [...ovIds]; break;
    case 'sense': scene.flyTo(scene.zoneShot('hero', 'CART', 1.6)); scene.setZoneStates('hero', { CART: 'sense' }); labels = [zl('CART')]; break;
    case 'verify': scene.flyTo(scene.zoneShot('hero', 'CART', 1.0)); scene.setZoneStates('hero', { CART: 'look' }); scene.setNurse(V(s.zones.CART.b.cx - 1.25, 0, s.zones.CART.b.cz + 0.6), Math.PI / 2); labels = [...ovIds.slice(-3), zl('CART')]; break;
    case 'limits': scene.flyTo(scene.zoneShot('hero', 'STOR', 1.35)); labels = [...ovIds, zl('STOR')]; break;
    case 'expand': {
      scene.flyTo({ pos: V(2, 78, 74), target: V(0, 0, -14) }, 2.4);
      const T = [['hero', 0, 0, 'Hospital floor · now, first'], ...TOUR.map(([w, x, z]) => [`tour-${w}`, x, z, TOUR_ZONES[w]])];
      for (const [k, x, z, t] of T) scene.label(`site:${k}`, () => V(x, 4, z - 7.5), t, k === 'hero' ? 'world hot' : 'world');
      scene.label('site:layer', () => V(-14, 10, -46), 'One room → whole buildings → a search layer', 'world big');
      labels = [...T.map(([k]) => `site:${k}`)]; break;
    }
    default: break;
  }
  scene.showLabels(labels);
}
const go = (k) => { S.beat = Math.max(0, Math.min(BEATS.length - 1, k)); render(); };

// ---------- explore ----------
function exWorld() { const base = WORLDS[S.ex.world]; return S.ex.where && S.ex.cond.unseenMove !== false && S.ex.cond.targetPresent !== false ? withTargetIn(base, S.ex.where) : base; }
function exCond() { return cond(exWorld(), S.ex.cond); }
function exReset() { const w = exWorld(); S.ex.session = E.createSession(w, exCond()); S.ex.log = []; if (!S.ex.zone || !w.zones.some((z) => z.id === S.ex.zone)) S.ex.zone = w.record.zone; }
function exInfer() { return E.infer(E.inferenceInput(exWorld(), S.ex.session)); }
function exAct(a) {
  const w = exWorld(); const truth = E.buildTruth(w, exCond());
  let aa = a; if (a.type === 'confirm') aa = { ...a, key: exInfer().selected };
  S.ex.session = E.act(w, truth, S.ex.session, aa);
}
function exMacro(k) {
  const w = exWorld(); const inf0 = exInfer();
  if (k === 'ask') { S.ex.log.push(`Ask: where's ${w.query.text.toLowerCase()} ${w.query.marking}?`); exAct({ type: 'record' }); }
  else if (k === 'remember') { exAct({ type: 'record' }); exAct({ type: 'inspect', zone: w.record.zone }); exAct({ type: 'read', zone: w.record.zone }); S.ex.zone = w.record.zone; S.ex.log.push(`Remember: last seen ${w.record.zone}, look and read there`); }
  else if (k === 'sense') { const zs = w.zones.filter((z) => z.cover); for (const z of zs) exAct({ type: 'scan', zone: z.id }); S.ex.log.push(`Sense: radar scan of covered zones (${zs.map((z) => z.label).join(', ')})`); }
  else if (k === 'verify') {
    let z = null; const live = inf0.candidates.find((c) => c.markingStatus !== 'mismatch'); const reg = inf0.regions.find((r) => r.compatible && !inf0.inspected.includes(r.zone));
    z = (live && live.zone) || (reg && reg.zone) || S.ex.zone;
    const zone = w.zones.find((q) => q.id === z);
    if (zone.cover && !S.ex.session.revealed.includes(z)) exAct({ type: 'reveal', zone: z });
    exAct({ type: 'inspect', zone: z }); exAct({ type: 'read', zone: z });
    const inf = exInfer(); const sel = inf.candidates.find((c) => c.key === inf.selected);
    if (sel && sel.markingStatus === 'match') exAct({ type: 'confirm' });
    S.ex.zone = z; S.ex.log.push(`Verify: check ${zone.label}${sel && sel.markingStatus === 'match' ? ', tag matches, confirmed' : ', no matching tag'}`);
  }
  render();
}
function renderExplore() {
  const w = exWorld(); const c = exCond(); const inf = exInfer(); const acts = E.availableActions(w, S.ex.session, inf);
  const seg = (k, opts, cur) => `<div class="seg" role="group">${opts.map(([v, l]) => `<button data-exc="${k}" data-v="${v}" class="${String(cur) === String(v) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  const cz = w.zones.find((z) => z.id === w.coverZone);
  cap.innerHTML = `<p class="eyebrow">Explore · try to break it</p><h1 class="sm">Ask once. Check <em>one</em> spot.</h1>
    <div class="sbx">
      <div class="seg wtabs" role="tablist">${WORLD_TABS.map((t) => `<button data-world="${t.id}" class="${S.ex.world === t.id ? 'on' : ''}">${esc(t.label)}</button>`).join('')}</div>
      <p class="note q" title="${esc(w.opener)}"><b>Ask:</b> where's ${esc(w.query.text.toLowerCase())} <b class="mono">${esc(w.query.marking)}</b>${w.query.qty ? ` × ${w.query.qty}` : ''}?</p>
      <p class="lbl">Synthetic conditions</p>
      <div class="toggles"><label><input type="checkbox" data-ext="targetPresent" ${c.targetPresent ? 'checked' : ''}> Target is on site</label><label><input type="checkbox" data-ext="unseenMove" ${c.unseenMove ? 'checked' : ''}> Moved without a log update</label></div>
      ${c.targetPresent && c.unseenMove ? `<label class="range">Really in <select data-where>${w.zones.map((z) => `<option value="${z.id}" ${(S.ex.where || WORLDS[S.ex.world].fixture.target.movedZone) === z.id ? 'selected' : ''}>${esc(z.label)}</option>`).join('')}</select></label>` : ''}
      <label class="range">Lookalikes <b class="mono">${c.lookalikes}</b><input type="range" min="0" max="${WORLDS[S.ex.world].fixture.lookalikes.length}" value="${c.lookalikes}" data-exr="lookalikes"></label>
      ${cz ? `<span class="lbl">${esc(cz.label)} cover</span>${seg('barrier', [['permitted', 'soft (radar passes)'], ['metal', 'metal (blocks)'], ['unknown', 'unknown']], c.barrier)}` : ''}
      <label class="seed">Seed <input type="number" data-exn="seed" value="${c.seed}"></label>
      <p class="lbl">Run it</p>
      <div class="macro">${IDEA.map((s) => `<button data-macro="${s.k.toLowerCase()}">${esc(s.k)}</button>`).join('')}</div>
      <p class="lbl">Or act on one zone <span class="dim">(click a zone in 3D)</span></p>
      <select data-zone class="zsel">${w.zones.map((z) => `<option value="${z.id}" ${S.ex.zone === z.id ? 'selected' : ''}>${esc(z.label)}</option>`).join('')}</select>
      <div class="palette">${acts.filter((a) => a.zone === S.ex.zone).map((a) => `<button data-a="${a.type}" ${a.enabled ? '' : `disabled title="${esc(a.reason || '')}"`}>${esc(a.type === 'scan' ? 'Radar scan' : a.type === 'inspect' ? 'Camera look' : a.type === 'read' ? 'Read tag' : a.label)}</button>`).join('')}</div>
      <div class="palette">${acts.filter((a) => !a.zone && a.type !== 'record').map((a) => `<button data-a="${a.type}" ${a.enabled ? '' : `disabled title="${esc(a.reason || '')}"`}>${esc(a.label)}</button>`).join('')}<button data-a="${S.ex.session.tracking === 'lost' ? 'relocalize' : 'lose-tracking'}">${S.ex.session.tracking === 'lost' ? 'Re-localize units' : 'Knock a unit out of place'}</button><button data-exreset>Reset run</button></div>
    </div>`;
  const ev = S.ex.truthOn ? E.evaluate(w, E.buildTruth(w, c), inf) : null;
  panel.innerHTML = `<p class="state ${stateCls(inf.state)}">${esc(inf.state)}</p><h2 class="ph big">${esc(inf.state === E.STATES.CONFIRMED ? `Found · ${w.query.marking}` : inf.state)}</h2><p class="note">${esc(inf.detail)}</p>
    ${inf.outcome.final ? `<p class="amb">${esc(inf.outcome.label)}</p>` : ''}
    <ul class="ev">${inf.lastSeen ? evRow('Memory', `${esc(inf.lastSeen.text)} · ${E.fmtAge(inf.lastSeen.ageMin)} ago`) : ''}
    ${inf.candidates.map((x) => evRow(w.zones.find((z) => z.id === x.zone).label, `${esc(w.catalog[w.query.cat].label)} shape · ${x.markingStatus === 'unread' ? 'tag unread' : `${esc(w.query.markingLabel)} <b class="mono">${esc(x.marking)}</b>${x.markingStatus === 'match' ? ' matches' : ' not this one'}`}${x.qty != null ? ` · qty ${x.qty}` : ''}`, x.markingStatus === 'mismatch' ? 'no' : x.markingStatus === 'match' ? 'yes' : '')).join('')}
    ${inf.regions.filter((r) => r.compatible).map((r) => evRow(w.zones.find((z) => z.id === r.zone).label, `Radar: ${r.size === 'merged' ? 'object(s)' : `${r.size} object`} under the cover · not an identity`)).join('')}
    ${inf.blocked.map((b) => evRow(w.zones.find((z) => z.id === b.zone).label, esc(b.reason), 'no')).join('')}</ul>
    <p class="note dim">Run log: ${S.ex.log.length ? S.ex.log.map(esc).join(' → ') : 'nothing yet'} · ${S.ex.session.observations.length} observations · clock ${S.ex.session.clock} min (synthetic)</p>
    <div class="sbfoot"><label><input type="checkbox" data-truth ${S.ex.truthOn ? 'checked' : ''}> Show truth (evaluator)</label></div>
    ${ev ? `<div class="eval mono"><p>Evaluator reads truth. Inference never sees it.</p><p>${esc(ev.verdict)}</p></div>` : ''}
    <p class="note"><b>Alternative today:</b> ${esc(w.alternative)}</p><p class="note dim"><b>Boundary:</b> ${esc(w.boundary)}</p>`;
  if (scene) {
    tour(false); const s = hero(w, S.ex.cond);
    const ovIds = scene.applyOverlays('hero', overlays(w, S.ex.session, inf));
    scene.setNurse(null);
    scene.showLabels([...scene.zoneLabelIds('hero'), ...ovIds]); void s;
  }
}
function enterExplore() { exReset(); if (scene) { heroVersion = null; scene.flyTo(scene.SHOTS.overview); } }

// ---------- ROI drawer ----------
const FIELDS = {
  storeroom: [['incidents', 'Search-delayed repairs per month'], ['alpha', 'Share that is avoidable (0 to 1)'], ['baselineH', 'Hours lost per delay today'], ['assistedH', 'Hours lost per delay with Omniscia'], ['lossPerHour', 'Downtime cost per hour (CAD)']],
  hospital: [['events', 'Equipment searches per week'], ['periodsPerYear', 'Weeks per year'], ['alpha', 'Share Omniscia could address (0 to 1)'], ['baselineMin', 'Minutes per search today'], ['assistedMin', 'Minutes per search with Omniscia'], ['staff', 'Staff per search'], ['hourly', 'Staff cost per hour (CAD)']],
};
function roiHTML() {
  const t = S.fin.tab; const inputs = S.fin[t]; const r = t === 'storeroom' ? F.downtimeOpportunity(inputs) : F.laborCapacity(inputs);
  const n = F.netAndPayback(r.ok ? r.gross : null, S.fin.price); const E2 = ECON[t];
  return `<div class="dhead"><h2>ROI <em>calculator</em></h2><span class="pill warn">Illustrative, not customer data</span><button class="x" data-close aria-label="Close">×</button></div>
  <div class="dbody">
    <div class="seg">${['storeroom', 'hospital'].map((k) => `<button data-fintab="${k}" class="${t === k ? 'on' : ''}">${esc(ECON[k].title)}</button>`).join('')}</div>
    <p class="note">${esc(E2.text)} ${src(E2.src)}</p>
    <table class="inputs"><colgroup><col class="c1"><col class="c2"></colgroup><tbody>${FIELDS[t].map(([k, l]) => `<tr><th>${esc(l)}</th><td><input type="number" step="any" data-fin="${k}" value="${inputs[k] ?? ''}"></td></tr>`).join('')}</tbody></table>
    <div class="seg"><button data-finload>Load the illustrative example</button><button data-finclear>Clear (unknown)</button></div>
    <div class="formula mono">${r.ok ? esc(r.formula) : 'Fill every input. Unknown is not zero.'}</div>
    ${r.ok ? `<p class="gross">${esc(r.label)}: <b>${money(r.gross)}</b>${r.hoursPerYear != null ? ` · ${Math.round(r.hoursPerYear).toLocaleString('en-CA')} h a year` : ''}</p>` : `<p class="err">${esc(r.status === 'unknown' ? `Unknown: missing ${r.missing.join(', ')}` : r.errors.join('. '))}</p>`}
    ${t === 'hospital' ? `<p class="note">Context only, not an input: before tagging, one NHS hospital averaged about 60 min per equipment search; after tagging about 10 ${src('H1')}. That is the tagged alternative.</p>` : `<p class="note">Context only, not an input: ${esc(SOURCES.I1b.claim)} ${src('I1b')}</p>`}
    <h3>Price <span class="pill">unknown until a pilot</span></h3>
    <div class="price">
      <label>Yearly price (CAD)<input type="number" step="100" data-price="recurring" value="${S.fin.price.recurring ?? ''}" placeholder="unknown"></label>
      <label>Hardware and setup (CAD)<input type="number" step="100" data-price="upfront" value="${S.fin.price.upfront ?? ''}" placeholder="unknown"></label>
      <label>Useful life (years)<input type="number" step="1" data-price="usefulLifeYears" value="${S.fin.price.usefulLifeYears ?? ''}" placeholder="unknown"></label>
    </div>
    <div class="roi-out">${n.error ? `<p class="err">${esc(n.error)}</p>` : n.netAvailable ? `<p><b>Net per year (hypothetical price): ${money(n.net)}</b>${n.paybackAvailable ? ` · payback ${n.paybackYears} years` : ''}</p>` : ''}${n.notes.map((x) => `<p class="dim">${esc(x)}</p>`).join('')}</div>
    <p class="note dim">${esc(t === 'storeroom' ? WORLDS.industrial.finance.note : WORLDS.hospital.finance.note)}</p>
  </div>`;
}
function sourcesHTML() {
  return `<div class="dhead"><h2>Sources and what they are <em>not</em></h2><button class="x" data-close aria-label="Close">×</button></div>
  <div class="dbody"><ol class="srcs">${Object.entries(SOURCES).map(([id, s]) => `<li id="src-${id}"><p class="k mono">${id} · ${esc(s.type)} · ${esc(s.year)}</p><p class="t">${s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a>` : esc(s.title)}</p><p>${esc(s.claim)}</p><p class="not"><b>Not:</b> ${esc(s.notThis)}</p></li>`).join('')}</ol>
  <div class="note"><p><b>What is synthetic here.</b> The floor, the bays, the pumps, the clock and every calculator default are illustrative. Sensing is a scripted toy: camera looks, tag reads and anonymous radar cues with no confidence percentage. It is not a radio simulation and not MITO or mmNorm code. Inference only ever sees observations; <span class="mono">npm test</span> checks that.</p>
  <p><b>Hardware.</b> Each mounted unit is the team's real CAD enclosure (camera + radar module), shown in place. CAD concept, not a tested sensing device.</p></div></div>`;
}

// ---------- render ----------
function render() {
  document.documentElement.dataset.mode = S.mode;
  root.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.mode === S.mode)));
  root.querySelector('[data-act="roi"]').setAttribute('aria-selected', String(S.roi));
  root.querySelector('[data-act="sources"]').setAttribute('aria-selected', String(S.sources));
  $('.bar').hidden = S.mode !== 'story';
  if (S.mode === 'story') renderStory(); else { notes.hidden = true; renderExplore(); }
  drawers.roi.hidden = !S.roi; if (S.roi) drawers.roi.innerHTML = roiHTML();
  drawers.sources.hidden = !S.sources; if (S.sources) drawers.sources.innerHTML = sourcesHTML();
  requestAnimationFrame(insets);
}
function setMode(m) { if (S.mode === m) return; S.mode = m; S.roi = S.sources = false; if (m === 'explore') enterExplore(); else heroVersion = null; render(); }

// ---------- events ----------
root.addEventListener('click', (e) => {
  const t = e.target.closest('button, a'); if (!t) { if (!e.target.closest('.pop') && !e.target.closest('canvas')) pop.hidden = true; return; }
  const d = t.dataset;
  if (d.mode) setMode(d.mode);
  else if (d.act === 'roi') { S.roi = !S.roi; S.sources = false; render(); }
  else if (d.act === 'sources') { S.sources = !S.sources; S.roi = false; render(); }
  else if (d.close !== undefined) { S.roi = S.sources = false; render(); }
  else if (d.next !== undefined) { if (S.beat === BEATS.length - 1) setMode('explore'); else go(S.beat + 1); }
  else if (d.prev !== undefined) go(S.beat - 1);
  else if (d.go) go(+d.go);
  else if (d.src) { S.sources = true; S.roi = false; render(); const el = drawers.sources.querySelector(`#src-${d.src}`); if (el) { el.scrollIntoView({ block: 'center' }); el.classList.add('flash'); } }
  else if (d.world) { S.ex.world = d.world; S.ex.cond = {}; S.ex.where = null; S.ex.zone = null; exReset(); render(); }
  else if (d.exc) { S.ex.cond[d.exc] = d.v; exReset(); render(); }
  else if (d.macro) exMacro(d.macro);
  else if (d.a) { exAct({ type: d.a, zone: ['inspect', 'read', 'reveal', 'scan'].includes(d.a) ? S.ex.zone : undefined }); S.ex.log.push(`${t.textContent} ${['inspect', 'read', 'reveal', 'scan'].includes(d.a) ? S.ex.zone : ''}`.trim()); render(); }
  else if (d.exreset !== undefined) { exReset(); render(); }
  else if (d.fintab) { S.fin.tab = d.fintab; render(); }
  else if (d.finload !== undefined) { S.fin[S.fin.tab] = { ...(S.fin.tab === 'storeroom' ? WORLDS.industrial : WORLDS.hospital).finance.illustrative }; render(); }
  else if (d.finclear !== undefined) { S.fin[S.fin.tab] = { ...F.emptyInputs(S.fin.tab === 'storeroom' ? 'downtime' : 'labor'), currency: 'CAD' }; render(); }
  else if (d.zonego && scene) { pop.hidden = true; if (S.mode === 'explore') { S.ex.zone = d.zonego; render(); } scene.flyTo(scene.zoneShot('hero', d.zonego)); }
  else if (t.classList.contains('brand')) { e.preventDefault(); setMode('story'); go(0); }
});
root.addEventListener('change', (e) => {
  const t = e.target; const d = t.dataset; const v = t.value === '' ? null : Number(t.value);
  if (d.fin) { S.fin[S.fin.tab][d.fin] = v; render(); }
  else if (d.price) { S.fin.price[d.price] = v; render(); }
  else if (d.ext) { S.ex.cond[d.ext] = t.checked; exReset(); render(); }
  else if (d.exr) { S.ex.cond[d.exr] = v; exReset(); render(); }
  else if (d.exn) { S.ex.cond[d.exn] = v ?? E.DEFAULT_SEED; exReset(); render(); }
  else if (d.where !== undefined) { S.ex.where = t.value; exReset(); render(); }
  else if (d.zone !== undefined) { S.ex.zone = t.value; render(); if (scene) scene.flyTo(scene.zoneShot('hero', t.value)); }
  else if (d.truth !== undefined) { S.ex.truthOn = t.checked; render(); }
});
root.addEventListener('input', (e) => { const d = e.target.dataset; if (d.exr) { const b = e.target.parentElement.querySelector('b'); if (b) b.textContent = e.target.value; } });
addEventListener('keydown', (e) => {
  if (e.target.closest && e.target.closest('input, select, textarea')) { if (e.key === 'Escape') e.target.blur(); return; }
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key; const kl = k.toLowerCase();
  if (k === 'Escape') { if (!pop.hidden) pop.hidden = true; else if (S.roi || S.sources) { S.roi = S.sources = false; render(); } return; }
  if (S.roi || S.sources) { if (kl === 'r') { S.roi = !S.roi; S.sources = false; render(); } if (kl === 'o') { S.sources = !S.sources; S.roi = false; render(); } return; }
  if (['ArrowRight', 'PageDown', ' '].includes(k)) { e.preventDefault(); if (S.mode !== 'story') setMode('story'); else if (S.beat < BEATS.length - 1) go(S.beat + 1); }
  else if (['ArrowLeft', 'PageUp'].includes(k)) { e.preventDefault(); if (S.mode !== 'story') setMode('story'); else go(S.beat - 1); }
  else if (k === 'Home') { setMode('story'); go(0); }
  else if (/^[1-8]$/.test(k)) { if (S.mode !== 'story') setMode('story'); go(+k - 1); }
  else if (kl === 'e') setMode('explore');
  else if (kl === 'g') setMode('story');
  else if (kl === 'r') { S.roi = true; render(); }
  else if (kl === 'o') { S.sources = true; render(); }
  else if (kl === 'n') { S.notes = !S.notes; notes.hidden = !S.notes || S.mode !== 'story'; }
  else if (kl === 'f') { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.(); }
});
addEventListener('resize', () => requestAnimationFrame(insets));
function showPick(info, at) {
  if (!info) { pop.hidden = true; return; }
  if (S.mode === 'explore' && info.focus && WORLDS[S.ex.world].zones.some((z) => z.id === info.focus)) { S.ex.zone = info.focus; render(); }
  pop.innerHTML = `<p class="t">${esc(info.title)}</p><p>${esc(info.text)}</p>${info.focus ? `<button class="btn" data-zonego="${esc(info.focus)}">Fly to this zone</button>` : ''}<p class="dim small">Click empty space or Esc to close</p>`;
  pop.hidden = false; pop.style.left = `${Math.min(innerWidth - 356, at.x + 14)}px`; pop.style.top = `${Math.min(innerHeight - 230, at.y + 14)}px`;
}

window.__sim = { speed: (v) => scene && scene.setSpeed(v), go: (k) => { setMode('story'); go(k); }, mode: setMode, state: S, story: STORY, macro: exMacro, world: (w) => { S.ex.world = w; S.ex.cond = {}; S.ex.where = null; S.ex.zone = null; exReset(); render(); } };
if (S.mode === 'explore') { S.mode = 'story'; setMode('explore'); } else render();
