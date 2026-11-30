import * as E from './engine.js';
import * as F from './finance.js';
import { SOURCES } from './worlds/sources.js';
import healthcare from './worlds/healthcare.js';
import defense from './worlds/defense.js';
import warehouse from './worlds/warehouse.js';
import industrial from './worlds/industrial.js';
import { ROUTE } from './guided.js';
import { MEDIA } from './media.config.js';

const WORLDS = { healthcare, warehouse, defense, industrial };
const ORDER = ['healthcare', 'warehouse', 'defense', 'industrial'];
const APP_VERSION = 'omniscia-sim-1.0.0';

// ---------- state ----------
const S = {
  mode: 'explore', tab: 'healthcare', step: 0,
  runs: {}, zone: {}, fin: {}, evaluator: false, evaluatorUsed: {}, drawer: false, explore: false, media: null, mediaSeen: {}, restored: null,
};
function freshRun(id, over = {}) {
  const w = WORLDS[id];
  const cond = { ...E.defaultConditions(w), ...over };
  return { cond, session: E.createSession(w, cond) };
}
function resetAll() {
  for (const id of ORDER) {
    S.runs[id] = freshRun(id);
    S.zone[id] = WORLDS[id].record.zone;
    S.fin[id] = { inputs: F.emptyInputs(WORLDS[id].finance.model), prov: {}, costs: F.emptyCosts() };
    S.evaluatorUsed[id] = false;
  }
}
resetAll();

const W = () => WORLDS[S.tab];
const run = () => S.runs[S.tab];
const truthOf = (id) => E.buildTruth(WORLDS[id], S.runs[id].cond);
const inferOf = (id) => E.infer(E.inferenceInput(WORLDS[id], S.runs[id].session));

function doAction(a) {
  const id = S.tab; const w = WORLDS[id]; const r = S.runs[id];
  let aa = a;
  if (a.type === 'confirm') aa = { ...a, key: inferOf(id).selected };
  r.session = E.act(w, truthOf(id), r.session, aa);
  render();
}
function setCond(patch) {
  const id = S.tab; const r = S.runs[id];
  S.runs[id] = freshRun(id, { ...r.cond, ...patch });
  render();
}

// ---------- guided route ----------
function applyRoute(k) {
  resetAll();
  for (let i = 0; i <= k; i++) {
    const st = ROUTE[i];
    if (st.world === 'connect') continue;
    if (st.cond) S.runs[st.world] = freshRun(st.world, st.cond);
    const w = WORLDS[st.world];
    for (const a of st.actions) {
      const r = S.runs[st.world];
      let aa = a;
      if (a.type === 'confirm') aa = { ...a, key: inferOf(st.world).selected };
      r.session = E.act(w, truthOf(st.world), r.session, aa);
      if (a.zone) S.zone[st.world] = a.zone;
    }
    if (st.loadAssumptions) loadIllustrative(st.world);
  }
  S.step = k; S.tab = ROUTE[k].world;
}

// ---------- helpers ----------
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const money = (n, cur = 'CAD') => `${cur} ${Math.round(n).toLocaleString('en-CA')}`;
const stateClass = (s) => (s === E.STATES.CONFIRMED || s === E.STATES.VISIBLE ? 's-green' : s === E.STATES.BLOCKED || s === E.STATES.LOST ? 's-red' : s === E.STATES.AMBIG || s === E.STATES.NOTFOUND ? 's-amber' : '');
const zl = (w, id) => (E.zoneOf(w, id) || {}).label || id;

const MARK = `<svg viewBox="0 0 100 100" aria-hidden="true"><defs><mask id="omk"><rect x="-50" y="-50" width="200" height="200" fill="white"/><circle cx="74.04" cy="25.96" r="10" fill="black"/></mask></defs><circle cx="50" cy="50" r="34" fill="none" stroke="currentColor" stroke-width="7" mask="url(#omk)"/><circle cx="74.04" cy="25.96" r="9" fill="#ffb547"/></svg>`;

// ---------- scene ----------
function icon(shape, x, y, cls) {
  const c = `class="obj ${cls}"`;
  switch (shape) {
    case 'pump': return `<rect ${c} x="${x - 2.4}" y="${y - 4}" width="4.8" height="5.2" rx=".8"/><line x1="${x}" y1="${y + 1.2}" x2="${x}" y2="${y + 3.4}" class="obj"/>`;
    case 'pole': return `<line x1="${x}" y1="${y - 4.5}" x2="${x}" y2="${y + 3}" class="obj"/><circle ${c} cx="${x}" cy="${y - 4}" r="1.1"/>`;
    case 'cart': return `<rect ${c} x="${x - 3}" y="${y - 3}" width="6" height="4.4" rx=".6"/><circle class="obj" cx="${x - 2}" cy="${y + 2.2}" r=".7"/><circle class="obj" cx="${x + 2}" cy="${y + 2.2}" r=".7"/>`;
    case 'chair': return `<rect ${c} x="${x - 2.6}" y="${y - 3.6}" width="5.2" height="3.6" rx=".6"/><circle ${c} cx="${x}" cy="${y + 1.4}" r="1.8"/>`;
    case 'case-long': return `<rect ${c} x="${x - 4.2}" y="${y - 2.2}" width="8.4" height="4.4" rx=".8"/><line class="obj" x1="${x - 1.4}" y1="${y - 2.2}" x2="${x + 1.4}" y2="${y - 2.2}" stroke-width=".9"/>`;
    case 'case-square': return `<rect ${c} x="${x - 2.6}" y="${y - 2.6}" width="5.2" height="5.2" rx=".6"/>`;
    case 'drum': return `<circle ${c} cx="${x}" cy="${y}" r="3"/><circle class="obj" cx="${x}" cy="${y}" r="1" fill="none"/>`;
    case 'carton-s': return `<rect ${c} x="${x - 2.4}" y="${y - 2.4}" width="4.8" height="4.8" rx=".3"/><line class="obj" x1="${x}" y1="${y - 2.4}" x2="${x}" y2="${y + 2.4}"/>`;
    case 'carton-w': return `<rect ${c} x="${x - 3.8}" y="${y - 2}" width="7.6" height="4" rx=".3"/>`;
    case 'tall-box': return `<rect ${c} x="${x - 1.8}" y="${y - 3.6}" width="3.6" height="7.2" rx=".3"/>`;
    case 'coupling': return `<circle ${c} cx="${x - 1.4}" cy="${y}" r="1.9"/><circle ${c} cx="${x + 1.4}" cy="${y}" r="1.9"/>`;
    case 'ring': return `<circle ${c} cx="${x}" cy="${y}" r="2.2"/><circle class="obj" cx="${x}" cy="${y}" r=".9" fill="#fff"/>`;
    case 'motor': return `<rect ${c} x="${x - 3.6}" y="${y - 2.4}" width="6" height="4.8" rx=".8"/><circle ${c} cx="${x + 3}" cy="${y}" r="1.3"/>`;
    default: return `<rect ${c} x="${x - 2}" y="${y - 2}" width="4" height="4"/>`;
  }
}
function coverSVG(z, barrier) {
  const x = z.x + 1.2; const y = z.y + 5; const w = z.w - 2.4; const h = z.h - 6.2;
  const fill = z.cover.type === 'cabinet' ? 'oklch(0.55 0.01 250)' : z.cover.type === 'lid' ? 'oklch(0.72 0.01 250)' : z.cover.type === 'wrap' ? 'oklch(0.86 0.03 230 / .9)' : 'oklch(0.84 0.03 230 / .92)';
  const bl = barrier === 'metal' ? 'metal · closed' : barrier === 'unknown' ? 'unknown cover type' : `${z.cover.type} · permitted cover`;
  let deco = '';
  if (z.cover.type === 'cabinet') deco = `<line x1="${x + w / 2}" y1="${y}" x2="${x + w / 2}" y2="${y + h}" stroke="#333" stroke-width=".3"/><rect x="${x + w / 2 - 2}" y="${y + h / 2 - 1.5}" width=".7" height="3" fill="#ddd"/><rect x="${x + w / 2 + 1.3}" y="${y + h / 2 - 1.5}" width=".7" height="3" fill="#ddd"/>`;
  if (z.cover.type === 'drape') deco = `<path d="M${x} ${y + 3} q ${w / 8} -2 ${w / 4} 0 t ${w / 4} 0 t ${w / 4} 0 t ${w / 4} 0" fill="none" stroke="#fff" stroke-width=".4" opacity=".8"/>`;
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.2" fill="${fill}"/>${deco}<text class="sub" x="${x + 1.5}" y="${y + h - 1.4}" fill="${z.cover.type === 'cabinet' ? '#fff' : ''}" style="${z.cover.type === 'cabinet' ? 'fill:#fff' : ''}">${esc(bl)}</text>`;
}

function sceneSVG(id, inf) {
  const w = WORLDS[id]; const r = S.runs[id]; const s = r.session;
  const seen = new Map();
  for (const o of s.observations) for (const d of o.descriptors) if (d.kind === 'object') {
    const key = `${d.zone}:${d.slot}`; const prev = seen.get(key) || {};
    seen.set(key, { ...prev, ...d, marking: d.marking || prev.marking, qty: d.qty ?? prev.qty });
  }
  const candByKey = new Map(inf.candidates.map((c) => [c.key, c]));
  const blockedZ = new Set(inf.blocked.map((b) => b.zone));
  let g = '';
  for (const z of w.zones) {
    const covered = z.cover && !s.revealed.includes(z.id);
    const barrier = E.barrierFor(w, r.cond, z.id);
    const cls = `z ${S.zone[id] === z.id ? 'sel' : ''} ${inf.inspected.includes(z.id) ? 'ins' : ''}`;
    const nf = inf.notFound.includes(z.id);
    g += `<g class="${cls}" data-zone="${z.id}" tabindex="0" role="button" aria-label="${esc(z.label)}${S.zone[id] === z.id ? ', selected' : ''}">`;
    g += `<rect class="box" x="${z.x}" y="${z.y}" width="${z.w}" height="${z.h}" rx="1.6"/>`;
    g += `<text class="lbl" x="${z.x + 1.6}" y="${z.y + 3.4}">${esc(z.label)}</text>`;
    if (nf && !(inf.lastSeen && inf.lastSeen.zone === z.id)) g += `<text class="sub" x="${z.x + 1.6}" y="${z.y + 6.3}" style="font-weight:600;font-size:1.75px">not detected here</text>`;
    if (covered) g += coverSVG(z, barrier);
    if (blockedZ.has(z.id) && covered) g += `<rect x="${z.x}" y="${z.y}" width="${z.w}" height="${z.h}" rx="1.6" fill="url(#hatch)"/><text class="sub" x="${z.x + 1.6}" y="${z.y + z.h - 1.2}" style="fill:var(--red);font-weight:600">${inf.blocked.find((b) => b.zone === z.id).kind === 'blocked' ? 'scan blocked · metal' : 'scan unsupported'}</text>`;
    g += '</g>';
  }
  // cue regions
  for (const rg of inf.regions) {
    if (inf.inspected.includes(rg.zone)) continue;
    const z = E.zoneOf(w, rg.zone);
    const [a, b] = (s.observations.flatMap((o) => o.descriptors).find((d) => d.region === rg.id) || {}).slots || [0, 0];
    const p1 = E.slotPos(w, rg.zone, a); const p2 = E.slotPos(w, rg.zone, b);
    const cx = (p1[0] + p2[0]) / 2; const cy = (p1[1] + p2[1]) / 2;
    g += `<ellipse class="cue" cx="${cx}" cy="${cy}" rx="${3.8 + Math.abs(p2[0] - p1[0]) / 2}" ry="${3.6 + Math.abs(p2[1] - p1[1]) / 2}"/>`;
    g += `<text class="sub" x="${cx}" y="${Math.min(cy + 6.2, z.y + z.h - .8)}" text-anchor="middle" style="fill:#9a6200">cue · ${rg.size}</text>`;
  }
  // observed objects
  for (const [key, d] of seen) {
    const z = E.zoneOf(w, d.zone);
    if (z.cover && !s.revealed.includes(z.id)) continue;
    const c = candByKey.get(key);
    const cls = c ? (c.markingStatus === 'mismatch' ? 'cmp mis' : 'cmp') : 'mis';
    const [x, y] = d.pos;
    if (inf.selected === key) g += `<circle class="ring" cx="${x}" cy="${y}" r="5"/>`;
    g += icon(d.shape, x, y, cls);
    if (d.marking) {
      const mcls = c && c.markingStatus === 'match' ? 'match' : c && c.markingStatus === 'mismatch' ? 'mis' : '';
      g += `<text class="mk ${mcls}" x="${x}" y="${y + 7.4}" text-anchor="middle">${esc(d.marking)}${d.qty != null ? ` ×${d.qty}` : ''}</text>`;
    }
  }
  // last seen pin (historical)
  if (inf.lastSeen) {
    const z = E.zoneOf(w, inf.lastSeen.zone);
    const px = z.x + 2.4; const py = z.y + 4.2;
    g += `<g class="pin"><path d="M${px} ${py + 2.6} l-1 -1.7 a1.2 1.2 0 1 1 2 0 z"/><text x="${px + 1.5}" y="${py + 2.1}" style="font-size:1.75px">record · ${E.fmtAge(inf.lastSeen.ageMin)} ago${inf.notFound.includes(z.id) ? '<tspan style="fill:var(--text)"> · not found</tspan>' : ''}</text></g>`;
  }
  // evaluator overlay
  if (S.evaluator) {
    const t = truthOf(id);
    for (const i of t.instances) {
      if (i.role === 'other') continue;
      const [x, y] = E.slotPos(w, i.zone, i.slot);
      g += `<rect class="truth" x="${x - 4.6}" y="${y - 4.8}" width="9.2" height="9.2" rx="1"/><text class="truthtxt" x="${x}" y="${y - 5.4}" text-anchor="middle">${i.role === 'target' ? 'TRUE TARGET' : 'lookalike'} ${esc(i.marking)}</text>`;
    }
    g += `<text x="50" y="33" text-anchor="middle" transform="rotate(-14 50 33)" style="font-size:5px;fill:rgb(200 40 40 / .14);font-weight:800;font-family:var(--font)">EVALUATOR VIEW · GROUND TRUTH</text>`;
  }
  const banner = `<g class="banner"><rect x="0" y="58.2" width="100" height="3.8" fill="oklch(0.95 0.06 80)"/><text x="1.6" y="60.8" style="fill:oklch(0.38 0.07 60)">Synthetic concept · sensing unvalidated · fictional facility · seed ${r.cond.seed}</text></g>`;
  return `<svg class="scene" viewBox="0 0 100 62" role="group" aria-label="${esc(w.tab)} scene map. Select a zone to act on it.">
    <defs><pattern id="hatch" width="2" height="2" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="2" stroke="rgb(200 50 40 / .35)" stroke-width=".6"/></pattern></defs>
    ${g}${banner}</svg>`;
}

// ---------- panels ----------
function requestCard(w, inf) {
  const q = w.query;
  return `<div class="card req">
    <h3>Request</h3>
    <div class="q">${esc(q.text)} <span class="tag">${esc(q.markingLabel)} ${esc(q.marking)}</span>${q.qty ? ` <span class="tag">qty ${q.qty}</span>` : ''}</div>
    <p>${esc(w.opener)}</p>
    <p class="small">User: ${esc(w.user)} · Buyer: ${esc(w.buyer)}</p>
  </div>`;
}
function stateCard(id, w, inf) {
  const s = S.runs[id].session;
  const acts = E.availableActions(w, s, inf);
  const g = (t) => acts.find((a) => a.type === t);
  const btn = (a, cls = '') => (a ? `<button class="btn sm ${cls}" data-act="${a.type}" ${a.enabled ? '' : `disabled title="${esc(a.reason || '')}"`}>${esc(a.label)}</button>` : '');
  const cands = inf.candidates.map((c) => {
    const sel = inf.selected === c.key;
    return `<div class="cand ${sel ? 'sel' : ''} ${c.markingStatus === 'mismatch' ? 'mis' : ''}">
      <div><b>${esc(zl(w, c.zone))}</b> · ${esc(w.catalog[w.query.cat].label)}-shaped ${c.marking ? `· <span class="mono">${esc(c.marking)}</span>${c.qty != null ? ` ×${c.qty}` : ''}` : ''}</div>
      <div class="small faint mono">${esc(c.evidence.join(', '))}</div>
      <div class="comp">geometry ${c.components.geometry} · identifier ${c.components.marking} · ${c.components.freshness} · ${c.components.quality}${c.markingStatus === 'match' && w.id === 'warehouse' ? ' · SKU match, not unit identity' : ''}</div>
    </div>`;
  }).join('');
  const oc = inf.outcome;
  return `<div class="card">
    <h3>Evidence state</h3>
    <div class="state"><span class="badge ${stateClass(inf.state)}">${esc(inf.state)}</span>${inf.selected ? '<span class="pill" style="border-color:var(--green);color:oklch(0.38 0.12 155)">green = selected candidate, not proof</span>' : ''}</div>
    <p class="detail">${esc(inf.detail)}</p>
    ${inf.lastSeen ? `<p class="small faint">Last seen (record): ${esc(zl(w, inf.lastSeen.zone))}, ${E.fmtAge(inf.lastSeen.ageMin)} ago · <span class="mono">${inf.lastSeen.evidence}</span> · never moves after an unseen move</p>` : ''}
    <p class="small faint">Unknown / elsewhere stays possible.</p>
    ${cands ? `<div class="cands">${cands}</div>` : ''}
    ${oc.final ? `<div class="outcome ${oc.kind === 'confirmed' ? 'ok' : 'no'}">${esc(oc.label)}</div>` : ''}
    <div class="acts" style="margin-top:12px">${btn(g('record'))}${btn(g('confirm'), 'green')}${btn(g('flag'))}${btn(g('correct'))}${btn(g('relocalize'), 'primary')}</div>
  </div>`;
}
function zoneBar(id, w, inf) {
  const z = S.zone[id]; const s = S.runs[id].session;
  const acts = E.availableActions(w, s, inf).filter((a) => a.zone === z);
  return `<div class="zone-bar"><span class="zn">${esc(zl(w, z))}</span>
    ${acts.map((a) => `<button class="btn sm ${a.type === 'scan' ? 'ghost' : ''}" data-act="${a.type}" data-zone="${a.zone}" ${a.enabled ? '' : `disabled title="${esc(a.reason || '')}"`}>${esc(a.label)}${a.type === 'scan' ? ' <span class="faint">(toy cue)</span>' : ''}</button>`).join('')}
    <span class="spacer"></span><span class="small faint">Budget ${s.sensingUsed}/${s.cond.budget}</span></div>`;
}
function timeline(id, w) {
  const s = S.runs[id].session;
  if (!s.actions.length) return '<div class="card"><h3>Evidence timeline</h3><p class="muted small">Pick a zone on the map, then an action. Each action creates one observation with an ID, time, modality and parents.</p></div>';
  const items = s.actions.map((a) => {
    const o = a.obs ? s.observations.find((x) => x.id === a.obs) : null;
    const what = a.type === 'record' ? 'Check record' : a.type === 'tracking-lost' ? 'Tracking lost' : a.zone ? `${({ inspect: 'Look at', read: 'Read identifiers in', reveal: 'Open', scan: 'Synthetic cue scan of' })[a.type] || a.type} ${zl(w, a.zone)}` : ({ confirm: 'User confirmed', flag: 'Flagged unresolved', correct: 'Record corrected', relocalize: 'Re-localized' })[a.type] || a.type;
    let meta = '';
    if (o) {
      const n = o.descriptors.filter((d) => d.kind === 'object').length;
      const rg = o.descriptors.filter((d) => d.kind === 'region').length;
      meta = `${o.id} · ${o.modality} · ${o.result}${n ? ` · ${n} object${n > 1 ? 's' : ''}` : ''}${rg ? ` · ${rg} anonymous region${rg > 1 ? 's' : ''}` : ''}${o.parents.length ? ` · parent ${o.parents.join(',')}` : ''}`;
    }
    if (a.duplicate) meta += ' · same observation, no new evidence';
    const bad = o && ['blocked', 'unsupported', 'tracking-lost'].includes(o.result);
    return `<li class="${a.duplicate ? 'dup' : ''} ${bad ? 'bad' : ''}"><span class="n">#${a.n} · ${a.t.toFixed(1)}m</span><span>${esc(what)}</span>${meta ? `<span class="m">${esc(meta)}</span>` : ''}</li>`;
  }).reverse().join('');
  return `<div class="card"><h3>Evidence timeline</h3><ol class="tl">${items}</ol></div>`;
}

function contextPanel(w) {
  return `<div class="card"><h3>Published context</h3><div class="ctx">${w.context.map((c) => {
    const src = SOURCES[c.source];
    return `<div><div class="fig">${esc(c.figure)}</div><div class="small">${esc(c.text)}</div><div class="src">${esc(c.source)} · ${esc(src.type)} · ${esc(src.year)}</div></div>`;
  }).join('')}<p class="small faint" style="margin:0">Context only. Never copied into the calculator, never summed across industries.</p>
  <p class="small" style="margin:0"><b>Today’s alternative:</b> ${esc(w.alternative)}</p></div></div>`;
}
function runPanel(id, w, inf) {
  const s = S.runs[id].session;
  const dups = s.actions.filter((a) => a.duplicate).length;
  let dt = '';
  if (w.downtime) {
    const unresolved = inf.outcome.kind === 'unresolved';
    const search = Math.max(s.clock, 1);
    const tot = w.downtime.diagnosisMin + search + w.downtime.repairMin;
    const pct = (m) => `${(m / tot) * 100}%`;
    dt = `<div class="small muted" style="margin-top:12px">Synthetic downtime timeline · only the amber part can change</div>
      <div class="dt"><div class="fixed" style="width:${pct(w.downtime.diagnosisMin)}">diagnosis ${w.downtime.diagnosisMin}m</div><div class="search" style="width:${pct(search)}">search ${s.clock.toFixed(0)}m</div><div class="fixed" style="width:${pct(w.downtime.repairMin)}">repair ${w.downtime.repairMin}m</div>${unresolved ? '<div class="unk" style="width:22%">procurement · unknown</div>' : ''}</div>
      <div class="small faint">Diagnosis, repair and procurement times are fixed illustrative values. The demo cannot change them.</div>`;
  }
  return `<div class="card"><h3>This synthetic run</h3><dl class="kv">
    <dt>Actions</dt><dd>${s.actions.length}${dups ? ` (${dups} repeated, no new evidence)` : ''}</dd>
    <dt>Synthetic clock</dt><dd>${s.clock.toFixed(1)} min</dd>
    <dt>Sensing budget</dt><dd>${s.sensingUsed} / ${s.cond.budget}</dd>
    <dt>Outcome</dt><dd>${esc(inf.outcome.label)}</dd>
    <dt>Seed</dt><dd class="mono">${s.cond.seed} · ${s.scene}</dd></dl>${dt}
    <p class="small faint" style="margin:10px 0 0">Synthetic timing from assumed action effort. Not a measured search time.</p></div>`;
}

const LABOR_FIELDS = [
  ['events', (w) => `Eligible ${w.finance.unitLabel} per ${w.finance.periodLabel}`],
  ['periodsPerYear', (w) => `${w.finance.periodLabel}s per year`],
  ['alpha', () => 'Addressable fraction α (0–1)'],
  ['baselineMin', () => 'Baseline minutes per event'],
  ['assistedMin', () => 'Assisted minutes (scan + processing + inspection + confirm)'],
  ['staff', () => 'Staff per event'],
  ['hourly', () => 'Loaded hourly cost (CAD/h)'],
];
const DOWNTIME_FIELDS = [
  ['incidents', () => 'Eligible incidents per month'],
  ['alpha', () => 'Addressable fraction α (0–1)'],
  ['baselineH', () => 'Baseline search-related delay (h)'],
  ['assistedH', () => 'Assisted delay (h)'],
  ['lossPerHour', () => 'Attributable contribution loss (CAD/h)'],
];
const COST_FIELDS = [['upfront', 'Upfront hardware / setup (CAD)'], ['usefulLifeYears', 'Useful life (years)'], ['recurring', 'Recurring price (CAD/yr) · unknown'], ['other', 'Operator, training, support, data (CAD/yr)']];

function calcPanel(id, w) {
  const f = S.fin[id];
  const fields = w.finance.model === 'downtime' ? DOWNTIME_FIELDS : LABOR_FIELDS;
  const res = F.compute(w.finance.model, f.inputs, 'CAD');
  const net = res.ok ? F.netAndPayback(res.gross, f.costs) : null;
  const inp = (k, label, val, grp) => `<label>${esc(label)}<input inputmode="decimal" data-fin="${grp}" data-k="${k}" value="${val ?? ''}" class="${f.prov[k] === 'illustrative' && grp === 'inputs' ? 'ill' : ''}" placeholder="unknown"></label>`;
  let out;
  if (res.status === 'unknown') out = `<div class="muted small">Customer inputs unknown. Enter real figures or load illustrative assumptions.</div>`;
  else if (res.status === 'error') out = `<div class="err">${esc(res.errors.join(' · '))}</div>`;
  else out = `<div class="small muted">${esc(res.label)}</div><div class="big" style="color:${res.negative ? 'var(--red)' : 'inherit'}">${money(res.gross)} / yr</div><div class="formula">${esc(res.formula)}</div>`;
  let netOut = '';
  if (net) {
    if (net.error) netOut = `<div class="err">${esc(net.error)}</div>`;
    else netOut = `${net.netAvailable ? `<div>Net local opportunity: <b>${money(net.net)}</b> / yr · first-year cash ${money(net.firstYearCash)}</div>` : '<div class="muted small">Net opportunity / ROI unavailable.</div>'}${net.paybackAvailable ? `<div>Cash payback: <b>${net.paybackYears} years</b></div>` : ''}${net.notes.map((n) => `<div class="small faint">${esc(n)}</div>`).join('')}`;
  }
  const anyIll = Object.values(f.prov).includes('illustrative');
  const synth = w.finance.model === 'labor' && S.runs[id].session.actions.length ? `<div class="small faint" style="margin-top:8px">This run took ${S.runs[id].session.clock.toFixed(1)} synthetic minutes. <button class="btn sm ghost" data-usesynth="1">Use as assisted minutes (synthetic run extrapolation)</button></div>` : '';
  return `<div class="card calc"><h3>Editable local opportunity</h3>
    <div class="acts" style="margin-bottom:10px"><button class="btn sm" data-illus="1">Load illustrative assumptions</button><button class="btn sm ghost" data-clear="1">Clear</button>${anyIll ? '<span class="pill warn">amber fields = illustrative, not customer data</span>' : ''}</div>
    <div class="grid">${fields.map(([k, l]) => inp(k, l(w), f.inputs[k], 'inputs')).join('')}</div>
    ${synth}
    <div class="res">${out}${f.prov.assistedMin === 'synthetic' ? '<div class="small" style="color:var(--red)">Assisted minutes come from a synthetic run extrapolation, not customer data.</div>' : ''}</div>
    <details data-costs="1" ${S.costsOpen ? 'open' : ''}><summary>Costs, net and payback</summary>
      <div class="grid" style="margin-top:8px">${COST_FIELDS.map(([k, l]) => inp(k, l, f.costs[k], 'costs')).join('')}</div>
      <div class="res">${netOut || '<div class="muted small">Enter inputs above first.</div>'}</div></details>
    <p class="small faint" style="margin:10px 0 0">${esc(w.finance.note)} Low/base/high would be assumption ranges, not confidence intervals. No selling price, adoption rate or market share is validated.</p></div>`;
}
function loadIllustrative(id) {
  const w = WORLDS[id]; const ill = w.finance.illustrative; const f = S.fin[id];
  for (const k of Object.keys(f.inputs)) { f.inputs[k] = ill[k]; f.prov[k] = 'illustrative'; }
}

function explorePanel(id, w) {
  const r = S.runs[id]; const c = r.cond; const cz = w.coverZone ? E.zoneOf(w, w.coverZone) : null;
  const ev = S.evaluator ? E.evaluate(w, truthOf(id), inferOf(id)) : null;
  return `<div class="card explore"><h3>Explore synthetic conditions · not an operator ability</h3>
    <p class="small muted" style="margin:0 0 10px">These change the hidden scene. Changing them restarts this world's run with the same seed.</p>
    <div class="row">
      <label><input type="checkbox" data-cond="targetPresent" ${c.targetPresent ? 'checked' : ''}> Target present</label>
      <label><input type="checkbox" data-cond="unseenMove" ${c.unseenMove ? 'checked' : ''}> Unseen move after last record</label>
      <label>Lookalikes <select data-cond="lookalikes">${[0, 1, 2].map((n) => `<option ${c.lookalikes === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      ${cz ? `<label>${esc(cz.label)} barrier <select data-cond="barrier">${['permitted', 'unknown', 'metal'].map((b) => `<option ${c.barrier === b ? 'selected' : ''}>${b}</option>`).join('')}</select></label>` : ''}
      <label>Budget <input type="number" min="1" max="99" data-cond="budget" value="${c.budget}" style="width:70px"></label>
      <label>Seed <input type="number" data-cond="seed" value="${c.seed}" style="width:80px"></label>
      <button class="btn sm" data-act="lose-tracking" ${r.session.tracking === 'lost' ? 'disabled' : ''}>Simulate tracking loss</button>
      <label><input type="checkbox" data-eval="1" ${S.evaluator ? 'checked' : ''}> Evaluator overlay (ground truth, watermarked)</label>
    </div>
    ${ev ? `<div class="evalbox"><b>Evaluator:</b> ${esc(ev.verdict)} <button class="btn sm" data-export="truth" style="margin-left:8px">Export ground-truth evaluation</button></div>` : ''}
  </div>`;
}

function connectView() {
  const dev = MEDIA.find((m) => m.id === 'concept-device');
  const rows = ORDER.map((id) => {
    const w = WORLDS[id];
    return `<tr><td><b>${esc(w.tab)}</b><div class="small muted">${esc(w.buyer)}</div></td><td>${esc(w.workflow)}</td><td>${esc(w.alternative)}</td><td class="small">${esc(w.boundary)}</td></tr>`;
  }).join('');
  return `<div class="stack">
    <div class="card"><h3>One engine, one evidence flow</h3>
      <div class="flow"><div><b>Ask</b>reference + identifier</div><div><b>Record</b>last seen, historical</div><div><b>Observe</b>look, open, cue</div><div><b>Candidate</b>may be a lookalike</div><div class="v"><b>Verify or abstain</b>read identifier, or say unresolved</div><div><b>Local value</b>customer inputs only</div></div>
      <p class="small muted">The four worlds share the same engine and evidence states. Their industry figures have different scopes, years and units, so they are never added together.</p></div>
    <div class="card" style="overflow-x:auto"><h3>Four settings, same workflow</h3><table class="cmp"><thead><tr><th>Setting</th><th>Workflow</th><th>Today's alternative</th><th>Boundary</th></tr></thead><tbody>${rows}</tbody></table></div>
    <div class="card"><h3>Concept device</h3><div class="device">${dev && dev.file ? `<img src="${dev.file}" alt="Omniscia handheld CAD concept render">` : '<div class="muted">No device still loaded.</div>'}<div><p style="margin-top:0"><b>${esc(dev.note)}</b> Camera for visual memory, a radar module slot, compute. Component layout is provisional.</p><p class="small muted">Status today: research review, CAD concept, this synthetic demo. No validated sensing, customer pilots or measured savings.</p><p><b>Next validation milestone:</b> a controlled tabletop test with 10 objects, 3 lookalike pairs and 60 pre-registered queries, reporting correct retrievals, wrong matches and abstentions.</p></div></div></div>
  </div>`;
}

function drawer() {
  const assumptions = ORDER.map((id) => { const w = WORLDS[id]; const ill = w.finance.illustrative; return `<li><b>${esc(w.tab)}:</b> <span class="mono small">${esc(Object.entries(ill).map(([k, v]) => `${k}=${v}`).join(', '))}</span></li>`; }).join('');
  return `<div class="scrim" data-close="1"></div><aside class="drawer" role="dialog" aria-label="Sources and assumptions">
    <div class="top"><h2>Sources & assumptions</h2><span class="spacer"></span><button class="btn sm" data-close="1">Close</button></div>
    <p class="small muted">Each source supports only the claim written beside it. Red text says what it does not show.</p>
    ${Object.entries(SOURCES).map(([k, s]) => `<div class="src-item"><div class="id">${k} · ${esc(s.type)} · ${esc(s.year)}</div><div><a href="${s.url}" target="_blank" rel="noopener">${esc(s.title)}</a></div><div>${esc(s.claim)}</div><div class="not">${esc(s.notThis)}</div></div>`).join('')}
    <h3 style="margin-top:18px">Illustrative calculator assumptions</h3><ul class="small">${assumptions}</ul>
    <h3>Model assumptions</h3><ul class="small">
      <li>Action effort minutes (synthetic): ${esc(Object.entries(E.ACTION_MINUTES).map(([k, v]) => `${k} ${v}`).join(', '))}.</li>
      <li>Visibility is a declared 2D table: open zones are visible, covered zones are not until opened. No ray tracing.</li>
      <li>The synthetic cue is scripted: anonymous regions from all items and clutter in a zone, adjacent ones merge, a closed metal barrier gives no valid path, unknown barriers are unsupported. It is not a radio simulation, not MITO or mmNorm code, and shows no confidence percentage.</li>
      <li>Ranking components (geometry, identifier, freshness, quality) are shown separately. They are not calibrated probabilities. Ties are never broken by true identity.</li>
      <li>Confirmation requires a readable identifier that matches. User confirmation is not a sensor benchmark.</li>
    </ul></aside>`;
}

// ---------- exports ----------
// Inside the claude.ai artifact viewer, saving goes through the `downloads` capability.
// Opened as a local file, it falls back to a normal browser download.
let dlNS;
const dlReady = (window.claude && window.claude.use) ? window.claude.use('downloads').then((d) => { dlNS = d; }).catch(() => { dlNS = null; }) : Promise.resolve();
async function download(name, text, type) {
  await dlReady;
  if (dlNS) { try { await dlNS.save({ filename: name, data: text }); } catch (e) { /* viewer declined */ } return; }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name; document.body.appendChild(a); a.click(); a.remove();
}
function exportRun(kind) {
  const id = S.tab; if (!WORLDS[id]) return;
  const w = WORLDS[id]; const s = S.runs[id].session; const inf = inferOf(id); const f = S.fin[id];
  const base = {
    label: 'Synthetic concept · sensing unvalidated', app: APP_VERSION, engine: E.ENGINE_VERSION,
    scenario: id, scenarioVersion: w.version, seed: s.cond.seed, budget: s.cond.budget, sceneHash: s.scene,
    truthOverlayUsed: !!S.evaluatorUsed[id],
    actions: s.actions, observations: s.observations.map((o) => ({ id: o.id, t: o.t, modality: o.modality, zone: o.zone, result: o.result, parents: o.parents, status: o.status, version: o.version, uncertainty_m: o.uncertainty_m, descriptors: o.descriptors })),
    estimate: { state: inf.state, selected: inf.selected, outcome: inf.outcome.label },
    syntheticMinutes: s.clock,
    finance: { model: w.finance.model, currency: 'CAD', inputs: f.inputs, provenance: f.prov, costs: f.costs },
    sourceIds: w.context.map((c) => c.source),
  };
  if (kind === 'json') download(`omniscia-${id}-run.json`, JSON.stringify(base, null, 2), 'application/json');
  if (kind === 'csv') {
    const rows = [['scenario', 'version', 'seed', 'n', 'action', 'zone', 't_min', 'observation', 'modality', 'result', 'parents', 'duplicate', 'label']];
    for (const a of s.actions) { const o = s.observations.find((x) => x.id === a.obs) || {}; rows.push([id, w.version, s.cond.seed, a.n, a.type, a.zone || '', a.t, a.obs || '', o.modality || '', o.result || '', (o.parents || []).join(' '), a.duplicate, 'synthetic']); }
    download(`omniscia-${id}-run.csv`, rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n'), 'text/csv');
  }
  if (kind === 'truth') {
    const t = truthOf(id);
    download(`omniscia-${id}-GROUND-TRUTH-evaluation.json`, JSON.stringify({ label: 'GROUND-TRUTH EVALUATION · not available to inference · synthetic', scenario: id, conditions: S.runs[id].cond, truth: t, evaluation: E.evaluate(w, t, inf) }, null, 2), 'application/json');
  }
}

// ---------- render ----------
const root = document.getElementById('app');
function render() {
  const focusKey = document.activeElement && document.activeElement.dataset ? JSON.stringify(document.activeElement.dataset) : null;
  const isConnect = S.tab === 'connect';
  const w = WORLDS[S.tab];
  const inf = isConnect ? null : inferOf(S.tab);
  const st = ROUTE[S.step];
  root.innerHTML = `<div class="wrap">
    <header class="top">
      <div class="brand">${MARK}<span>Omniscia</span><span class="sub">concept simulator</span></div>
      <span class="spacer"></span>
      <div class="seg" role="group" aria-label="Mode"><button data-mode="guided" aria-pressed="${S.mode === 'guided'}">Guided pitch</button><button data-mode="explore" aria-pressed="${S.mode === 'explore'}">Explore</button></div>
      <button class="btn sm" data-reset="1">Reset</button>
      <button class="btn sm" data-drawer="1">Sources & assumptions</button>
    </header>
    <h1 class="hero">What if the physical world could answer a search?</h1>
    <p class="lede">Pick a setting. Each one runs the same search engine on a fictional facility: a record that may be stale, lookalikes, covers, and cases where the honest answer is “not found”. <span class="pill warn">Synthetic concept · sensing unvalidated</span></p>
    ${S.mode === 'guided' ? `<div class="guide" role="region" aria-label="Guided pitch"><span class="step">${S.step + 1} / ${ROUTE.length}</span><div class="cap" aria-live="polite"><b>${esc(st.title)}</b>${esc(st.caption)}</div><div class="nav"><button class="btn sm" data-g="-1" ${S.step === 0 ? 'disabled' : ''}>Back</button><button class="btn sm primary" data-g="1" ${S.step === ROUTE.length - 1 ? 'disabled' : ''}>Next</button></div></div>` : ''}
    <nav class="tabs" role="tablist">${[...ORDER, 'connect'].map((id) => `<button role="tab" data-tab="${id}" aria-selected="${S.tab === id}">${id === 'connect' ? 'How it connects' : esc(WORLDS[id].tab)}</button>`).join('')}</nav>
    ${S.restored && !isConnect ? `<p class="small faint" style="margin:-6px 0 10px">Restored this setting's saved run. Nothing carried over from ${esc(S.restored)}.</p>` : ''}
    ${isConnect ? connectView() : `
    <div class="main">
      <div class="card">
        <div class="scene-head"><span class="fac">${esc(w.facility)}</span><span class="acts"><button class="btn sm ghost" data-export="json">Export JSON</button><button class="btn sm ghost" data-export="csv">CSV</button></span></div>
        ${w.siteRacks ? `<div class="site" aria-hidden="true">${Array.from({ length: 36 }, (_, i) => `<i class="${i === 13 ? 'on' : ''}"></i>`).join('')}<span>exception area · 1 of many aisles (schematic)</span></div>` : ''}
        ${sceneSVG(S.tab, inf)}
        ${zoneBar(S.tab, w, inf)}
      </div>
      <div class="stack">${requestCard(w, inf)}${stateCard(S.tab, w, inf)}${timeline(S.tab, w)}</div>
    </div>
    <div class="panels">${contextPanel(w)}${runPanel(S.tab, w, inf)}${calcPanel(S.tab, w)}</div>
    ${S.mode === 'explore' || S.evaluator ? explorePanel(S.tab, w) : ''}`}
    <p class="foot">Fictional facilities, assets and identifiers. No real hospital, military unit, retailer or manufacturer is a customer. No live sensing, AI service, backend or upload. ${APP_VERSION} · ${E.ENGINE_VERSION} · seed ${S.runs.healthcare.cond.seed}</p>
  </div>
  ${S.drawer ? drawer() : ''}
  ${S.media ? `<div class="media"><video src="${S.media.file}" muted playsinline autoplay ${S.media.poster ? `poster="${S.media.poster}"` : ''}></video><button class="btn primary" data-skipmedia="1">Skip</button></div>` : ''}`;
  if (S.media) { const v = root.querySelector('.media video'); v.onended = v.onerror = () => { S.media = null; render(); }; }
  if (focusKey) { for (const el of root.querySelectorAll('button,[tabindex],input,select')) if (JSON.stringify(el.dataset) === focusKey) { el.focus({ preventScroll: true }); break; } }
}

function switchTab(id) {
  const from = S.tab; S.tab = id;
  S.restored = WORLDS[id] && from !== id && S.runs[id].session.actions.length ? (WORLDS[from] ? WORLDS[from].tab : 'the overview') : null;
  const m = MEDIA.find((x) => x.world === id && x.file && x.approved && x.id.endsWith('establish'));
  if (m && !S.mediaSeen[id] && S.mode === 'explore') { S.media = m; S.mediaSeen[id] = true; }
  render();
}

root.addEventListener('click', (e) => {
  const t = e.target.closest('button,[data-zone],[data-close]');
  if (!t) return;
  const d = t.dataset;
  if (d.mode) { S.mode = d.mode; if (d.mode === 'guided') applyRoute(0); render(); return; }
  if (d.g) { const k = Math.max(0, Math.min(ROUTE.length - 1, S.step + +d.g)); applyRoute(k); S.restored = null; render(); return; }
  if (d.reset) { resetAll(); S.step = 0; if (S.mode === 'guided') applyRoute(0); S.restored = null; render(); return; }
  if (d.drawer) { S.drawer = true; render(); return; }
  if (d.close) { S.drawer = false; render(); return; }
  if (d.skipmedia) { S.media = null; render(); return; }
  if (d.tab) { switchTab(d.tab); return; }
  if (d.export) { exportRun(d.export); return; }
  if (d.illus) { loadIllustrative(S.tab); render(); return; }
  if (d.clear) { S.fin[S.tab] = { inputs: F.emptyInputs(W().finance.model), prov: {}, costs: F.emptyCosts() }; render(); return; }
  if (d.usesynth) { const f = S.fin[S.tab]; f.inputs.assistedMin = +run().session.clock.toFixed(1); f.prov.assistedMin = 'synthetic'; render(); return; }
  if (d.act) { doAction({ type: d.act, zone: d.zone }); return; }
  if (t.matches('[data-zone]') && t.tagName !== 'BUTTON') { S.zone[S.tab] = d.zone; render(); }
});
root.addEventListener('toggle', (e) => { if (e.target.dataset && e.target.dataset.costs) S.costsOpen = e.target.open; }, true);
root.addEventListener('keydown', (e) => {
  const t = e.target;
  if (t.matches && t.matches('g[data-zone]') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); S.zone[S.tab] = t.dataset.zone; render(); }
  if (e.key === 'Escape' && S.drawer) { S.drawer = false; render(); }
  if (S.mode === 'guided' && !t.matches('input,select') && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
    const k = Math.max(0, Math.min(ROUTE.length - 1, S.step + (e.key === 'ArrowRight' ? 1 : -1))); applyRoute(k); render();
  }
});
root.addEventListener('change', (e) => {
  const t = e.target; const d = t.dataset;
  if (d.cond) {
    let v = t.type === 'checkbox' ? t.checked : t.value;
    if (['lookalikes', 'budget', 'seed'].includes(d.cond)) v = Math.max(d.cond === 'seed' ? 0 : d.cond === 'budget' ? 1 : 0, parseInt(v, 10) || 0);
    setCond({ [d.cond]: v }); return;
  }
  if (d.eval) { S.evaluator = t.checked; if (t.checked) S.evaluatorUsed[S.tab] = true; render(); return; }
  if (d.fin) {
    const f = S.fin[S.tab]; const raw = t.value.trim().replace(/,/g, '');
    const v = raw === '' ? null : Number.isFinite(+raw) ? +raw : raw;
    f[d.fin][d.k] = v; if (d.fin === 'inputs') f.prov[d.k] = 'user';
    render();
  }
});

render();
