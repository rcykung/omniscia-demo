// Omniscia LinenCheck: guided story, sandbox, ROI calculator and sources. One offline page.
import * as E from './engine.js';
import * as F from './finance.js';
import { createScene, webglAvailable } from './scene.js';
import { BEATS, SOURCES, STORY_BAG, LIMIT_CASES, TAG, TIMELINE, LADDER, NEXT_STEP, INPUT_INFO, MIX_INFO, MIX_NOTE, CHIP, LINKS } from './content.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const money = (n) => `CAD ${Math.round(n).toLocaleString('en-CA')}`;
const num1 = (n) => (Math.abs(n) >= 10 ? Math.round(n).toLocaleString('en-CA') : (Math.round(n * 10) / 10).toLocaleString('en-CA'));
const src = (id) => (id ? `<button class="src" data-src="${id}" title="${esc(SOURCES[id].title)}">${id}</button>` : '<span class="src none">assumption</span>');
const KIND_LABEL = Object.fromEntries(Object.entries(E.CATALOG).map(([k, v]) => [k, v.label]));
const MARK = '<svg viewBox="0 0 100 100" aria-hidden="true"><defs><mask id="omk"><rect x="-50" y="-50" width="200" height="200" fill="white"/><circle cx="74.04" cy="25.96" r="10" fill="black"/></mask></defs><circle cx="50" cy="50" r="34" fill="none" stroke="currentColor" stroke-width="7" mask="url(#omk)"/><circle cx="74.04" cy="25.96" r="9" fill="#ffb547"/></svg>';

// ---------- engine runs for the story (real engine, not scripted results) ----------
const sceneBag = (bag) => ({ layers: bag.layers, wetness: bag.wetness, fillCm: E.fillHeightCm(bag), items: bag.items.map((it) => ({ kind: it.kind, cm: E.itemCm(bag, it) })) });
const run = (spec, opts, acts) => E.runScript(spec, { tag: TAG, ...opts }, acts);
const STORY = run(STORY_BAG, { calibrated: true }, [{ type: 'scan' }]);
const RETRIEVE = run(STORY_BAG, { calibrated: true }, [{ type: 'scan' }, ...['R1', 'R2', 'R3', 'R4'].flatMap((l) => [{ type: 'inspect', label: l }, { type: 'confirm', label: l }])]);
const LIMITS = LIMIT_CASES.map((c) => {
  const first = run(c.bag, c.opts, c.scans.map((b) => ({ type: 'scan', band: b })));
  let second = null;
  if (c.then) second = run(c.bag, c.opts, [...c.scans.map((b) => ({ type: 'scan', band: b })), { type: 'scan', band: c.then }]);
  if (c.fix) second = run(c.bag, { ...c.opts, ...c.fix }, [{ type: 'scan' }]);
  return { ...c, first, second };
});

// ---------- state ----------
const params = new URLSearchParams(location.search);
const S = {
  mode: params.get('mode') || 'story', beat: Math.max(0, Math.min(BEATS.length - 1, (+params.get('beat') || 1) - 1)),
  notes: location.hash.includes('notes'), roi: false, sources: false, period: 'month',
  fin: { inputs: structuredClone(F.PRESETS.base), preset: 'base', price: F.emptyPrice() },
  sb: { items: [], depth: 'middle', spot: 'centre', layers: 8, wetness: 'dry', band: 'mmwave', frame: true, calibrated: true, seed: E.DEFAULT_SEED, showTruth: false, session: null, scanning: false },
};

// ---------- DOM ----------
const root = document.getElementById('app');
root.innerHTML = `
<div class="stage"><canvas class="gl" aria-label="3D cutaway of a hospital inpatient unit with the LinenCheck hamper station"></canvas><div class="labels" aria-hidden="true"></div>
  <div class="nogl" hidden><p class="k">3D view unavailable</p><p>This browser has WebGL turned off, so the 3D unit can't be drawn. The story, the scan results, the sandbox and the calculator still work. In Chrome, check Settings → System → "Use graphics acceleration".</p></div></div>
<header class="top">
  <a class="brand" href="#" aria-label="Omniscia LinenCheck">${MARK}<span>Omniscia <b>LinenCheck</b></span></a>
  <nav class="modes" role="tablist">
    <button role="tab" data-mode="story">Story</button><button role="tab" data-mode="sandbox">Sandbox</button><button role="tab" data-act="roi">ROI calculator</button><button role="tab" data-act="sources">Sources</button>
  </nav>
  <span class="sp"></span>
  <span class="keys mono">← → step · 1 to 8 jump · S sandbox · R ROI · O sources · N notes · F fullscreen</span>
  <span class="chip" role="note">${esc(CHIP)}</span>
</header>
<section class="cap" aria-live="polite"></section>
<aside class="panel"></aside>
<footer class="bar">
  <button class="nav-btn" data-prev aria-label="Previous beat">←</button>
  <ol class="dots"></ol>
  <button class="nav-btn primary" data-next aria-label="Next beat">Next →</button>
</footer>
<div class="notes" hidden></div>
<div class="pop" hidden role="dialog"></div>
<div class="drawer" data-d="roi" hidden role="dialog" aria-label="ROI calculator"></div>
<div class="drawer" data-d="sources" hidden role="dialog" aria-label="Sources"></div>`;
const $ = (s) => root.querySelector(s);
const cap = $('.cap'); const panel = $('.panel'); const dots = $('.dots'); const notes = $('.notes'); const pop = $('.pop');
const drawers = { roi: $('[data-d="roi"]'), sources: $('[data-d="sources"]') };

// ---------- 3D ----------
let scene = null;
if (webglAvailable()) {
  try { scene = createScene({ canvas: $('.gl'), labelLayer: $('.labels'), onPick: showPick }); }
  catch (e) { console.warn('3D unavailable', e); scene = null; }
}
if (!scene) { $('.nogl').hidden = false; $('.gl').hidden = true; document.documentElement.classList.add('no-gl'); }

function insets() {
  if (!scene) return;
  const r = (el) => (el && !el.hidden && getComputedStyle(el).display !== 'none' ? el.getBoundingClientRect() : null);
  const a = r(cap); const b = r(panel);
  scene.setInsets(a ? a.right : 0, b ? innerWidth - b.left : 0);
}

// ---------- story ----------
function titleHTML(t) { return `${esc(t[0])}<em>${esc(t[1])}</em>${esc(t[2])}`; }
function renderStory() {
  const b = BEATS[S.beat];
  cap.innerHTML = `<p class="eyebrow">${esc(b.eyebrow)}</p><h1>${titleHTML(b.title)}</h1><p class="body">${esc(b.body)}</p>${b.id === 'expand' ? `<div class="capnext"><b>Next step</b>${esc(NEXT_STEP)}<br><a href="${LINKS.waitlist}" target="_blank" rel="noopener">${esc(LINKS.waitlistLabel)}</a></div>` : ''}`;
  panel.innerHTML = PANELS[b.id]();
  dots.innerHTML = BEATS.map((x, i) => `<li><button data-go="${i}" class="${i === S.beat ? 'on' : i < S.beat ? 'done' : ''}" aria-label="Beat ${i + 1}: ${esc(x.short)}"><i></i><span>${esc(x.short)}</span></button></li>`).join('');
  notes.innerHTML = `<p class="k">Say (beat ${S.beat + 1})</p><p>${esc(b.say)}</p>`;
  notes.hidden = !S.notes;
  $('[data-prev]').disabled = S.beat === 0;
  $('[data-next]').textContent = S.beat === BEATS.length - 1 ? 'Sandbox →' : 'Next →';
  if (scene) {
    const data = {
      strip: { bag: sceneBag(STORY.bag) }, without: { bag: sceneBag(STORY.bag) }, scan: { bag: sceneBag(STORY.bag), inf: STORY.inference },
      infer: { bag: sceneBag(STORY.bag), inf: STORY.inference }, retrieve: { bag: sceneBag(RETRIEVE.bag), inf: RETRIEVE.inference },
      limits: { bag: sceneBag(LIMITS[0].first.bag), inf: LIMITS[0].first.inference }, dashboard: { bag: sceneBag(STORY.bag) }, expand: { bag: sceneBag(STORY.bag) },
    }[b.id];
    scene.playBeat(b.id, data);
  }
  bindPanel();
  requestAnimationFrame(insets);
}
const go = (k) => { S.beat = Math.max(0, Math.min(BEATS.length - 1, k)); render(); };

function returnRow(r, { anon = false } = {}) {
  if (anon) return `<li class="ret"><b class="mono">${r.label}</b><span>Something is there</span><span class="mono dim">${r.depth} · ${r.evidence} return</span></li>`;
  return `<li class="ret ${r.care ? 'care' : ''} ${r.evidence}">
    <b class="mono">${r.label}</b>
    <span class="cls">${esc(r.classText)}<small>${esc(r.classDetail)}</small></span>
    <span class="loc mono">${r.depth}, ${r.quadrant}<br>± ${Math.round(r.uncCm)} cm · ${r.evidence}</span>
    ${r.care ? '<em class="flag">handle with care</em>' : ''}</li>`;
}
const PANELS = {
  strip: () => `
    <h2 class="ph">Where dentures get lost ${src('S5')}</h2>
    <ul class="facts"><li><b>In bed linen</b></li><li><b>Wrapped in tissue on meal trays</b></li><li><b>During transfer</b></li></ul>
    <p class="note">A new denture can take <b>6 to 8 weeks</b> to remake ${src('S5')}. Lost hearing aids are absorbed by the system, not the patient ${src('S6')}.</p>
    <h2 class="ph">Why not just tag it?</h2>
    <p class="note">You can't put an RTLS tag on a patient's own denture at admission. Tags work for equipment ${src('S11')}, but then the answer is "it's in the laundry", which is too late.</p>`,
  without: () => `
    <h2 class="ph">The day, today <span class="pill">illustrative clock</span></h2>
    <ol class="timeline">${TIMELINE.map((x) => `<li class="${x.hazard ? 'haz' : ''}"><span class="mono t">${esc(x.t)}</span><span>${esc(x.what)} ${x.src ? src(x.src) : ''}${x.tag ? ' <span class="pill">assumption</span>' : ''}</span></li>`).join('')}</ol>
    <div class="tiles two"><div class="tile"><b>&gt;$15,000</b><span>of equipment reached one plant in linen in one month ${src('S1')}</span></div><div class="tile"><b>67.9%</b><span>of hospital laundry workers exposed to sharps, one study ${src('S8')}</span></div></div>`,
  scan: () => { const o = STORY.session.observations[0]; const i = STORY.inference; return `
    <h2 class="ph">Station readout <span class="pill">synthetic</span></h2>
    <dl class="readout mono">
      <dt>Aperture</dt><dd>60 × 45 cm, hamper lid</dd>
      <dt>Band</dt><dd>mmWave, non-ionizing</dd>
      <dt>Fill height</dt><dd>${o.fillCm} cm</dd>
      <dt>Reference</dt><dd>${o.refDb != null ? `seen · linen reads ${i.condition}` : 'not seen'}</dd>
      <dt>Bag tag</dt><dd>${esc(TAG)} <small>(typed by staff)</small></dd>
    </dl>
    <h2 class="ph">${i.returns.length} anonymous returns</h2>
    <ul class="rets">${i.returns.map((r) => returnRow(r, { anon: true })).join('')}</ul>
    <p class="note">At this stage it only knows that something is there and roughly how deep. No classes yet.</p>`; },
  infer: () => { const i = STORY.inference; return `
    <h2 class="ph big">${esc(i.headline)}</h2>
    <ul class="rets">${i.returns.map((r) => returnRow(r)).join('')}</ul>
    ${i.ambiguous.map((a) => `<p class="amb">${esc(a.text)}</p>`).join('')}
    <p class="note">Classes come from size, shape and material only. No identities and no confidence percentages. "Clear" and "weak" come from a synthetic signal-to-noise model.</p>`; },
  retrieve: () => { const i = RETRIEVE.inference; const act = { denture: 'Back to the patient, same shift', hearing: 'Back to the patient, same shift', needle: 'Sharps container. Handle with care', pump: 'Back to the unit, not the plant' };
    return `
    <h2 class="ph big">Confirmed by staff, logged</h2>
    <ul class="log">${i.returns.filter((r) => r.confirmed).map((r) => { const k = r.inspected.found[0]; return `<li class="${r.care ? 'care' : ''}"><b class="mono">${r.label} ✓</b><span><strong>${esc(r.inspected.found.map((f) => KIND_LABEL[f]).join(' + '))}</strong><small>${esc(act[k] || 'Logged')}</small></span><span class="mono dim">${esc(r.confirmed.tag)}</span></li>`; }).join('')}</ul>
    <p class="note">The scan narrowed the search to one spot in the bag. A person confirms every find. The room tag was typed when the bag was closed; it is not sensed.</p>`; },
  limits: () => `
    <div class="cases">${LIMITS.map((c) => { const a = c.first.inference; const b = c.second && c.second.inference; return `
      <div class="case ${c.id}"><p class="k">${esc(c.title)}</p>
      <p class="st">${esc(a.headline)}<small>${esc(a.ambiguous[0] ? a.ambiguous[0].text : a.state === E.STATES.DETECTED ? a.detail : a.state)}</small></p>
      ${b ? `<p class="then mono">${c.then ? 'after low-band re-scan' : 'after calibration'} → ${esc(b.headline)}</p>` : ''}
      <p class="say">${esc(c.say)}</p></div>`; }).join('')}</div>
    <p class="note">Each card is a live run of the same engine. The 3D view shows the wet bag. Water is the biggest known risk for mmWave, so it is the first bench test ${src('S14')}.</p>`,
  dashboard: () => dashboardHTML(),
  expand: () => `
    <ol class="ladder">${LADDER.map((l, i) => `<li class="${l.final ? 'final' : ''}"><span class="mono n">${i + 1}</span><span><b>${esc(l.k)}</b><small>${esc(l.where)}</small><small class="gate">Gate: ${esc(l.gate)} ${l.src ? src(l.src) : ''}</small></span></li>`).join('')}</ol>
`,
};

// ---------- dashboard (illustrative model, editable) ----------
function dashboardHTML() {
  const y = F.unitYear(S.fin.inputs);
  const head = `<div class="dash-head"><span class="pill warn">Illustrative · not customer data</span>
    <div class="seg" role="group" aria-label="Period">${['week', 'month', 'year'].map((p) => `<button data-period="${p}" class="${S.period === p ? 'on' : ''}">${p[0].toUpperCase() + p.slice(1)}</button>`).join('')}</div>
    <div class="seg" role="group" aria-label="Preset">${['low', 'base', 'high'].map((p) => `<button data-preset="${p}" class="${S.fin.preset === p ? 'on' : ''}">${p[0].toUpperCase() + p.slice(1)}</button>`).join('')}</div></div>`;
  if (!y.ok) return `${head}<p class="note">${y.status === 'unknown' ? 'Some inputs are empty, so the dashboard is unknown (not zero).' : esc(y.errors.join('. '))}</p><button class="btn" data-act="roi">Open the calculator</button>`;
  const p = F.perPeriod(y, S.period);
  const types = F.ITEM_TYPES; const max = Math.max(...types.map((t) => p.caught[t]), 0.0001);
  return `${head}
    <div class="tiles four">
      <div class="tile"><b>${num1(p.caughtTotal)}</b><span>items caught before they left ${src('S1')}</span></div>
      <div class="tile"><b>${money(p.valueKept)}</b><span>belongings and equipment kept ${src('S3')}</span></div>
      <div class="tile hot"><b>${num1(p.sharpsFlagged)}</b><span>sharps flagged before the plant ${src('S8')}</span></div>
      <div class="tile"><b>${num1(p.searchMin / 60)} h</b><span>staff search avoided ${src('S9')}</span></div>
    </div>
    <p class="ph sm">Items caught per ${S.period}, by type</p>
    <ul class="bars">${types.map((t) => `<li data-tip="${esc(F.ITEM_LABEL[t])}: ${num1(p.caught[t])} per ${S.period}"><span>${esc(F.ITEM_LABEL[t])}</span><i style="--w:${((p.caught[t] / max) * 100).toFixed(1)}%"></i><b class="mono">${num1(p.caught[t])}</b></li>`).join('')}</ul>
    <div class="quick">
      ${quickInput('itemsPer1000Bags', 1)}${quickInput('captureRate', 0.05)}${quickInput('beds', 1)}
    </div>
    <p class="note">Model per unit. The unmeasured input that matters most is <b>foreign objects per 1,000 bags</b>. Price is unknown, so ROI is unknown. <button class="link" data-act="roi">Open the full calculator</button></p>`;
}
function quickInput(k, step) {
  const I = INPUT_INFO[k];
  return `<label class="q"><span>${esc(I.label)} ${src(I.src)}</span><input type="number" step="${step}" data-in="${k}" value="${S.fin.inputs[k] ?? ''}"></label>`;
}

// ---------- ROI drawer ----------
function roiHTML() {
  const i = S.fin.inputs; const y = F.unitYear(i); const r = F.roi(y.ok ? y.gross : null, S.fin.price);
  const row = (k) => { const I = INPUT_INFO[k]; return `<tr><th>${esc(I.label)}</th><td><input type="number" step="any" data-in="${k}" value="${i[k] ?? ''}"></td><td class="u mono">${esc(I.unit)}</td><td>${src(I.src)} <small>${esc(I.note)}</small></td></tr>`; };
  const mixRow = (t) => { const M = MIX_INFO[t]; return `<tr><th>${esc(F.ITEM_LABEL[t])}</th><td><input type="number" step="0.01" data-mix="${t}" data-f="share" value="${i.mix[t].share ?? ''}"></td><td>${t === 'sharp' ? '<span class="dim">via injury cost</span>' : `<input type="number" step="10" data-mix="${t}" data-f="value" value="${i.mix[t].value ?? ''}">`}</td><td>${src(M.src)} <small>${esc(M.note)}</small></td></tr>`; };
  const price = S.fin.price;
  return `<div class="dhead"><h2>ROI <em>calculator</em></h2><span class="pill warn">Illustrative, not customer data</span><button class="x" data-close aria-label="Close">×</button></div>
  <div class="dbody">
    <div class="seg" role="group" aria-label="Preset">${['low', 'base', 'high'].map((p) => `<button data-preset="${p}" class="${S.fin.preset === p ? 'on' : ''}">${p[0].toUpperCase() + p.slice(1)}</button>`).join('')}<button data-preset="clear" class="${S.fin.preset === 'clear' ? 'on' : ''}">Clear</button></div>
    <p class="note">Presets are illustrative assumptions, not measurements. Edit any value. Each row shows its source or says it is an assumption.</p>
    <table class="inputs"><colgroup><col class="c1"><col class="c2"><col class="c3"><col></colgroup><tbody>${F.SCALAR_KEYS.map(row).join('')}</tbody></table>
    <table class="inputs mix"><colgroup><col class="c1"><col class="c2"><col class="c3"><col></colgroup><thead><tr><th>Item type</th><th>Share of items</th><th>Value if it leaves (CAD)</th><th>Where it comes from</th></tr></thead><tbody>${F.ITEM_TYPES.map(mixRow).join('')}</tbody></table>
    <p class="note">${esc(MIX_NOTE)}</p>
    <div class="formula mono">${y.ok ? y.formula.map(esc).join('<br>') : 'bags × rate × share × capture × value … (fill every input)'}</div>
    <div class="tiles four">${y.ok ? `
      <div class="tile"><b>${num1(y.caughtTotal)}</b><span>items caught / unit / year</span></div>
      <div class="tile"><b>${money(y.valueKept)}</b><span>belongings and equipment kept</span></div>
      <div class="tile"><b>${money(y.sharpsAvoided)}</b><span>sharps injury cost avoided</span></div>
      <div class="tile"><b>${money(y.searchValue)}</b><span>${num1(y.searchMin / 60)} h search avoided</span></div>` : `<div class="tile wide"><b>${y.status === 'unknown' ? 'Unknown' : 'Check inputs'}</b><span>${esc(y.status === 'unknown' ? `Missing: ${y.missing.slice(0, 4).join(', ')}${y.missing.length > 4 ? '…' : ''}. Unknown is not zero.` : y.errors.join('. '))}</span></div>`}</div>
    ${y.ok ? `<p class="gross">${esc(y.label)}: <b>${money(y.gross)}</b></p>` : ''}
    <h3>Price <span class="pill">unknown until we have a pilot</span></h3>
    <div class="price">
      <label>Yearly price per station (CAD)<input type="number" step="100" data-price="annualPerStation" value="${price.annualPerStation ?? ''}" placeholder="unknown"></label>
      <label>Hardware per station (CAD)<input type="number" step="100" data-price="upfrontPerStation" value="${price.upfrontPerStation ?? ''}" placeholder="unknown"></label>
      <label>Useful life (years)<input type="number" step="1" data-price="usefulLifeYears" value="${price.usefulLifeYears ?? ''}" placeholder="unknown"></label>
    </div>
    <div class="roi-out">${r.error ? `<p class="err">${esc(r.error)}</p>` : r.netAvailable ? `<p><b>Net per unit per year (hypothetical price): ${money(r.net)}</b> · value ÷ cost ${r.ratio ?? 'n/a'}×${r.paybackAvailable ? ` · hardware payback ${r.paybackYears} years` : ''}</p>` : ''}${r.notes.map((n) => `<p class="dim">${esc(n)}</p>`).join('')}</div>
  </div>`;
}

// ---------- sources drawer ----------
function sourcesHTML() {
  return `<div class="dhead"><h2>Sources and what they are <em>not</em></h2><button class="x" data-close aria-label="Close">×</button></div>
  <div class="dbody"><ol class="srcs">${Object.entries(SOURCES).map(([id, s]) => `<li id="src-${id}"><p class="k mono">${id} · ${esc(s.type)} · ${esc(s.year)}</p><p class="t">${s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a>` : esc(s.title)}</p><p>${esc(s.claim)}</p><p class="not"><b>Not:</b> ${esc(s.notThis)}</p></li>`).join('')}</ol>
  <div class="note"><p><b>What is synthetic here.</b> The unit, the patients, the room tag, the clock times and every dashboard number are illustrative. The scan engine is a physics-inspired toy (two-way loss per linen layer, wetness, resolution, shadowing, clutter) with made-up dB units. It is not a radio simulation, not MITO or mmNorm code, and not a measured result. Inference only ever sees observations; <span class="mono">npm test</span> checks that.</p>
  <p><b>Hardware history.</b> v0 was a handheld CAD concept. v1 is this fixed station: a fixed, controlled aperture is what the research we rely on uses (S14).</p></div></div>`;
}

// ---------- sandbox ----------
const SPOTS = { 'back-left': [-0.5, -0.5], 'back-right': [0.5, -0.5], centre: [0, 0], 'front-left': [-0.5, 0.5], 'front-right': [0.5, 0.5] };
const DEPTH = { top: 0.15, middle: 0.5, bottom: 0.85 };
const SB_PRESETS = {
  story: () => ({ items: STORY_BAG.items.map((x) => ({ ...x })), layers: 8, wetness: 'dry', frame: true, calibrated: true, band: 'mmwave' }),
  wet: () => ({ items: STORY_BAG.items.map((x) => ({ ...x })), layers: 8, wetness: 'wet', frame: true, calibrated: true, band: 'mmwave' }),
  similar: () => ({ items: LIMIT_CASES[1].bag.items.map((x) => ({ ...x })), layers: 6, wetness: 'dry', frame: true, calibrated: true, band: 'mmwave' }),
  frame: () => ({ items: [], layers: 6, wetness: 'dry', frame: true, calibrated: false, band: 'mmwave' }),
  empty: () => ({ items: [], layers: 6, wetness: 'dry', frame: true, calibrated: true, band: 'mmwave' }),
};
function sbBagSpec() { return { layers: S.sb.layers, wetness: S.sb.wetness, frame: S.sb.frame, items: S.sb.items }; }
function sbReset() { S.sb.session = null; if (scene && S.mode === 'sandbox') { const bag = E.buildBag(sbBagSpec()); scene.setBag(sceneBag(bag)); scene.setMarkers(null); scene.setLid(true); scene.drawScreen('READY', `${S.sb.items.length} item(s) in`); } }
function sbAddItem(kind) {
  const [x, y] = SPOTS[S.sb.spot]; const n = S.sb.items.length;
  const jitter = ((n * 37) % 7) / 100 - 0.03;
  S.sb.items.push({ id: `sb-${n}-${kind}`, kind, x: x + jitter, y: y - jitter, d: DEPTH[S.sb.depth] + jitter });
  sbReset(); render();
}
function sbScan(band) {
  const bag = E.buildBag(sbBagSpec());
  if (!S.sb.session) S.sb.session = E.createSession({ seed: S.sb.seed, tag: TAG, calibrated: S.sb.calibrated });
  S.sb.session = E.act(bag, S.sb.session, { type: 'scan', band: band || S.sb.band });
  const inf = E.infer(E.inferenceInput(S.sb.session));
  if (scene) { S.sb.scanning = true; scene.runScan(inf, () => { S.sb.scanning = false; renderSandboxPanel(); }); }
  render();
}
function sbAct(type, label) {
  const bag = E.buildBag(sbBagSpec());
  const inf = E.infer(E.inferenceInput(S.sb.session)); const r = inf.returns.find((x) => x.label === label);
  if (!r) return;
  S.sb.session = E.act(bag, S.sb.session, { type, returnId: r.id });
  const inf2 = E.infer(E.inferenceInput(S.sb.session));
  if (scene) scene.setMarkers(inf2, 'class');
  render();
}
function renderSandbox() {
  const sb = S.sb;
  const seg = (k, opts) => `<div class="seg" role="group">${opts.map(([v, l]) => `<button data-sb="${k}" data-v="${v}" class="${String(sb[k]) === String(v) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  cap.innerHTML = `<p class="eyebrow">Sandbox · try to break it</p><h1>Build a bag, then <em>scan</em>.</h1>
    <div class="sbx">
      <p class="lbl">1 · Where the next item goes</p>${seg('depth', [['top', 'Top'], ['middle', 'Middle'], ['bottom', 'Bottom']])}
      ${seg('spot', [['back-left', 'Back-L'], ['back-right', 'Back-R'], ['centre', 'Centre'], ['front-left', 'Front-L'], ['front-right', 'Front-R']])}
      <p class="lbl">2 · Drop an item in</p>
      <div class="palette">${E.ITEM_KINDS.map((k) => `<button data-add="${k}">+ ${esc(E.CATALOG[k].label)}</button>`).join('')}<button data-clear>Nothing (empty bag)</button></div>
      <ul class="inbag">${sb.items.length ? sb.items.map((it, i) => `<li><span>${esc(E.CATALOG[it.kind].label)}</span><span class="mono dim">${it.d < 0.33 ? 'top' : it.d < 0.66 ? 'middle' : 'bottom'}</span><button data-rm="${i}" aria-label="Remove">×</button></li>`).join('') : '<li class="dim">Empty bag</li>'}</ul>
      <p class="lbl">3 · Linen and station</p>
      ${seg('wetness', [['dry', 'Dry'], ['damp', 'Damp'], ['wet', 'Wet']])}
      <label class="range">Linen layers <b class="mono">${sb.layers}</b><input type="range" min="2" max="12" value="${sb.layers}" data-sbr="layers"></label>
      ${seg('band', [['mmwave', 'mmWave (fine)'], ['lowband', 'Low band (deeper)']])}
      <div class="toggles"><label><input type="checkbox" data-sbc="frame" ${sb.frame ? 'checked' : ''}> Metal cart frame</label><label><input type="checkbox" data-sbc="calibrated" ${sb.calibrated ? 'checked' : ''}> Calibrated</label><label class="seed">Seed <input type="number" data-sbn="seed" value="${sb.seed}"></label></div>
      <div class="presets"><span class="lbl">Presets</span>${Object.keys(SB_PRESETS).map((k) => `<button data-sbp="${k}">${{ story: 'Story bag', wet: 'Wet', similar: 'Similar pair', frame: 'Uncalibrated frame', empty: 'Empty' }[k]}</button>`).join('')}</div>
      <button class="scanbtn" data-scan>Close lid and scan</button>
    </div>`;
  renderSandboxPanel();
}
function renderSandboxPanel() {
  const sb = S.sb;
  if (!sb.session) { panel.innerHTML = `<h2 class="ph big">No scan yet</h2><p class="note">Drop items in, set the linen, then close the lid. The inference only sees the scan's anonymous returns, never what you put in.</p>`; bindPanel(); return; }
  const inf = E.infer(E.inferenceInput(sb.session));
  if (sb.scanning) { panel.innerHTML = '<h2 class="ph big">Scanning…</h2>'; return; }
  const ev = sb.showTruth ? E.evaluate(E.buildBag(sbBagSpec()), inf) : null;
  panel.innerHTML = `
    <p class="state ${inf.state === E.STATES.DETECTED ? 'ok' : inf.state.startsWith('Nothing') ? '' : 'warn'}">${esc(inf.state)}</p>
    <h2 class="ph big">${esc(inf.headline)}</h2><p class="note">${esc(inf.detail)}</p>
    ${inf.coverage ? `<div class="cov mono">${['top', 'middle', 'bottom'].map((b) => `<span class="${inf.coverage[b]}">${b}: ${inf.coverage[b] === 'ok' ? 'covered' : inf.coverage[b]}</span>`).join('')}<span>linen: ${inf.condition}</span></div>` : ''}
    <ul class="rets">${inf.returns.map((r) => `${returnRow(r)}${r.cls !== 'edge' ? `<li class="acts">${r.inspected ? `<span class="dim">Opened: ${r.inspected.found.length ? esc(r.inspected.found.map((f) => KIND_LABEL[f]).join(' + ')) : 'nothing found here'}</span>${r.inspected.found.length && !r.confirmed ? `<button data-sba="confirm" data-l="${r.label}">Confirm and log</button>` : r.confirmed ? `<span class="okk">Logged to ${esc(r.confirmed.tag)}</span>` : ''}` : `<button data-sba="inspect" data-l="${r.label}">Open bag here</button>`}</li>` : ''}`).join('')}</ul>
    ${inf.ambiguous.map((a) => `<p class="amb">${esc(a.text)}</p>`).join('')}${inf.notes.map((n) => `<p class="amb">${esc(n)}</p>`).join('')}
    <div class="sbfoot"><button class="btn" data-scan2="lowband">Re-scan in low band</button><button class="btn" data-scan2="mmwave">Re-scan mmWave</button>
    <label><input type="checkbox" data-truth ${sb.showTruth ? 'checked' : ''}> Show truth (evaluator)</label></div>
    ${ev ? `<div class="eval mono"><p>Evaluator, reads truth. Inference never sees this.</p><p>Hits: ${ev.hits.map((h) => `${KIND_LABEL[h.kind]}→${h.by}`).join(', ') || 'none'}</p><p>Missed: ${ev.misses.map((m) => KIND_LABEL[m.kind]).join(', ') || 'none'}</p><p>Extra returns: ${ev.extra.join(', ') || 'none'}</p></div>` : ''}
    <p class="note dim">Evidence log: ${sb.session.observations.map((o) => o.id).join(' · ')}${sb.session.actions.some((a) => a.duplicate) ? ' · repeat scans add no evidence' : ''}</p>`;
  bindPanel();
}

// ---------- render ----------
function render() {
  document.documentElement.dataset.mode = S.mode;
  root.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.mode === S.mode)));
  root.querySelector('[data-act="roi"]').setAttribute('aria-selected', String(S.roi));
  root.querySelector('[data-act="sources"]').setAttribute('aria-selected', String(S.sources));
  $('.bar').hidden = S.mode !== 'story';
  if (S.mode === 'story') renderStory(); else { notes.hidden = true; renderSandbox(); }
  drawers.roi.hidden = !S.roi; if (S.roi) drawers.roi.innerHTML = roiHTML();
  drawers.sources.hidden = !S.sources; if (S.sources) drawers.sources.innerHTML = sourcesHTML();
  requestAnimationFrame(insets);
}
function setMode(m) {
  if (S.mode === m) return; S.mode = m; S.roi = false; S.sources = false;
  if (m === 'sandbox' && scene) { scene.playBeat('sandbox', { bag: sceneBag(E.buildBag(sbBagSpec())) }); if (S.sb.session) scene.setMarkers(E.infer(E.inferenceInput(S.sb.session)), 'class'); }
  render();
}

// ---------- events ----------
function bindPanel() { /* panel content uses delegated events below */ }
root.addEventListener('click', (e) => {
  const t = e.target.closest('button, a'); if (!t) { if (!e.target.closest('.pop') && !e.target.closest('canvas')) pop.hidden = true; return; }
  const d = t.dataset;
  if (d.mode) setMode(d.mode);
  else if (d.act === 'roi') { S.roi = !S.roi; S.sources = false; render(); }
  else if (d.act === 'sources') { S.sources = !S.sources; S.roi = false; render(); }
  else if (d.close !== undefined) { S.roi = false; S.sources = false; render(); }
  else if (d.next !== undefined) { if (S.beat === BEATS.length - 1) setMode('sandbox'); else go(S.beat + 1); }
  else if (d.prev !== undefined) go(S.beat - 1);
  else if (d.go) go(+d.go);
  else if (d.src) { S.sources = true; S.roi = false; render(); const el = drawers.sources.querySelector(`#src-${d.src}`); if (el) { el.scrollIntoView({ block: 'center' }); el.classList.add('flash'); } }
  else if (d.period) { S.period = d.period; render(); }
  else if (d.preset) { S.fin.preset = d.preset; S.fin.inputs = d.preset === 'clear' ? F.emptyInputs() : structuredClone(F.PRESETS[d.preset]); render(); }
  else if (d.add) sbAddItem(d.add);
  else if (d.clear !== undefined) { S.sb.items = []; sbReset(); render(); }
  else if (d.rm) { S.sb.items.splice(+d.rm, 1); sbReset(); render(); }
  else if (d.sb) { S.sb[d.sb] = d.v; if (['wetness', 'band'].includes(d.sb)) { if (d.sb === 'wetness') sbReset(); } render(); }
  else if (d.sbp) { Object.assign(S.sb, SB_PRESETS[d.sbp]()); sbReset(); render(); }
  else if (d.scan !== undefined) { S.sb.session = null; sbScan(); }
  else if (d.scan2) sbScan(d.scan2);
  else if (d.sba) sbAct(d.sba, d.l);
  else if (d.focus && scene) { scene.flyTo(d.focus); pop.hidden = true; }
  else if (t.classList.contains('brand')) { e.preventDefault(); setMode('story'); go(0); }
});
root.addEventListener('change', (e) => {
  const t = e.target; const d = t.dataset;
  const v = t.value === '' ? null : Number(t.value);
  if (d.in) { S.fin.inputs[d.in] = v; S.fin.preset = 'custom'; render(); }
  else if (d.mix) { S.fin.inputs.mix[d.mix][d.f] = v; S.fin.preset = 'custom'; render(); }
  else if (d.price) { S.fin.price[d.price] = v; render(); }
  else if (d.sbr) { S.sb[d.sbr] = v; sbReset(); render(); }
  else if (d.sbc) { S.sb[d.sbc] = t.checked; sbReset(); render(); }
  else if (d.sbn) { S.sb[d.sbn] = v ?? E.DEFAULT_SEED; sbReset(); render(); }
  else if (d.truth !== undefined) { S.sb.showTruth = t.checked; renderSandboxPanel(); }
});
root.addEventListener('input', (e) => { const d = e.target.dataset; if (d.sbr) { const b = e.target.parentElement.querySelector('b'); if (b) b.textContent = e.target.value; } });
addEventListener('keydown', (e) => {
  if (e.target.closest && e.target.closest('input, select, textarea')) { if (e.key === 'Escape') e.target.blur(); return; }
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key;
  if (k === 'Escape') { if (!pop.hidden) pop.hidden = true; else if (S.roi || S.sources) { S.roi = S.sources = false; render(); } return; }
  if (S.roi || S.sources) { if (k.toLowerCase() === 'r') { S.roi = !S.roi; S.sources = false; render(); } if (k.toLowerCase() === 'o') { S.sources = !S.sources; S.roi = false; render(); } return; }
  if (['ArrowRight', 'PageDown', ' '].includes(k)) { e.preventDefault(); if (S.mode !== 'story') setMode('story'); else if (S.beat < BEATS.length - 1) go(S.beat + 1); }
  else if (['ArrowLeft', 'PageUp'].includes(k)) { e.preventDefault(); if (S.mode !== 'story') setMode('story'); else go(S.beat - 1); }
  else if (k === 'Home') { setMode('story'); go(0); }
  else if (/^[1-8]$/.test(k)) { if (S.mode !== 'story') setMode('story'); go(+k - 1); }
  else if (k.toLowerCase() === 's') setMode('sandbox');
  else if (k.toLowerCase() === 'g') setMode('story');
  else if (k.toLowerCase() === 'r') { S.roi = true; render(); }
  else if (k.toLowerCase() === 'o') { S.sources = true; render(); }
  else if (k.toLowerCase() === 'n') { S.notes = !S.notes; notes.hidden = !S.notes || S.mode !== 'story'; }
  else if (k.toLowerCase() === 'f') { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.(); }
});
addEventListener('resize', () => requestAnimationFrame(insets));

function showPick(info, at) {
  if (!info) { pop.hidden = true; return; }
  pop.innerHTML = `<p class="t">${esc(info.title)}</p><p>${esc(info.text)}</p>${info.focus ? `<button class="btn" data-focus="${info.focus === 'room3' ? 'room3' : 'hamper'}">Fly to it</button>` : ''}<p class="dim small">Click empty space or Esc to close</p>`;
  pop.hidden = false;
  const w = 340; pop.style.left = `${Math.min(innerWidth - w - 16, at.x + 14)}px`; pop.style.top = `${Math.min(innerHeight - 220, at.y + 14)}px`;
}

// test hook for screenshots and live recovery
window.__lc = { speed: (v) => scene && scene.setSpeed(v), go: (k) => { setMode('story'); go(k); }, mode: setMode, state: S, story: STORY, limits: LIMITS };
if (S.mode === 'sandbox') { S.mode = 'story'; setMode('sandbox'); } else render();
