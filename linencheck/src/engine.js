// Omniscia LinenCheck engine. Synthetic concept. Sensing is unvalidated.
// A physics-inspired toy, not a radio simulator. All dB figures are synthetic model units.
//
// Layers are kept separate on purpose (same rule as ../simulator/src/engine.js):
//   truth      buildBag()        what is really in the bag (renderer + evaluator only)
//   observe    observeScan()     turns one scan into anonymous returns, using truth
//              observeManual()   a person opening the bag at one spot, using truth
//   inference  infer()           classifies returns from observations ONLY (never truth)
//   outcome    decisions         staff confirm and log; inference reads them as decisions
// Economics live in finance.js and never read anything from this file.

export const ENGINE_VERSION = 'linencheck-engine-1.0.0';
export const DEFAULT_SEED = 307;

// ---------- truth-side physics (observe() only) ----------
// baseDb: synthetic return strength at the surface of dry linen, mmWave band.
// sizeCm: [major, minor, height]. material: what the object is made of.
export const CATALOG = {
  denture: { label: 'Denture', material: 'dielectric', baseDb: 16, sizeCm: [6, 5, 3] },
  hearing: { label: 'Hearing aid', material: 'mixed', baseDb: 15, sizeCm: [3, 2, 1.5] },
  glasses: { label: 'Glasses', material: 'mixed', baseDb: 18, sizeCm: [14, 5, 4] },
  phone: { label: 'Phone', material: 'conductive', baseDb: 30, sizeCm: [15, 7, 1] },
  pump: { label: 'Syringe pump', material: 'conductive', baseDb: 38, sizeCm: [30, 15, 12] },
  needle: { label: 'Needle (sharp)', material: 'conductive', baseDb: 20, sizeCm: [10, 1, 1] },
};
export const ITEM_KINDS = Object.keys(CATALOG);

// Two-way loss per linen layer (dB) and resolution (cm) per band. Synthetic values.
export const BANDS = {
  mmwave: { label: 'mmWave (fine)', resCm: 4, loss: { dry: 0.5, damp: 2.0, wet: 4.5 }, smallPenaltyDb: 0 },
  lowband: { label: 'Low band (deeper, coarser)', resCm: 12, loss: { dry: 0.2, damp: 0.8, wet: 1.6 }, smallPenaltyDb: 4 },
};
export const LAYER_CM = 6;
export const APERTURE_CM = { x: 60, y: 45 };
const REF_DB = 45; // corner reflector built into the hamper base (truth side)

// ---------- design spec (what the station is built to do; inference may read this) ----------
// These are engineering targets for the concept, not measured performance.
export const SPEC = {
  detectDb: 6, // below this, nothing is reported
  clearDb: 12, // at or above this, a return is "clear"; between is "weak"
  refDb: REF_DB, // the designed reference reflector strength (known to the station)
  layerCm: LAYER_CM,
  smallTargetDb: { mmwave: 16, lowband: 12 }, // design target: a small acrylic object
  bands: { mmwave: { resCm: 4 }, lowband: { resCm: 12 } },
  aperture: APERTURE_CM,
};

export const STATES = {
  NONE: 'No scan yet',
  NOTHING: 'Nothing detected',
  NOTHING_LIMITED: 'Nothing detected, coverage limited',
  DETECTED: 'Objects detected',
  LOW: 'Low confidence: re-scan or inspect',
  BLOCKED: 'Signal too attenuated: inspect by hand',
};

// ---------- deterministic helpers ----------
export function hash(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}
const hex = (n) => n.toString(16).padStart(8, '0');
export function rng(seedStr) {
  let a = hash(seedStr) || 1;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function gauss(r, sd) { const u = Math.max(1e-9, r()); const v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v) * sd; }
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const r1 = (n) => Math.round(n * 10) / 10;

// ---------- truth ----------
// items: [{ id, kind, x, y, d }]; x,y in -1..1 across the aperture (y>0 = front, facing staff), d in 0..1 from top of linen.
export function buildBag({ items = [], layers = 8, wetness = 'dry', frame = false } = {}) {
  for (const it of items) if (!CATALOG[it.kind]) throw new Error(`unknown item kind ${it.kind}`);
  return {
    items: items.map((it, k) => ({ id: it.id || `item-${k}`, kind: it.kind, x: clamp(+it.x || 0, -0.95, 0.95), y: clamp(+it.y || 0, -0.95, 0.95), d: clamp(it.d ?? 0.5, 0.02, 0.98) })),
    layers: clamp(Math.round(layers), 1, 12),
    wetness,
    frame: !!frame,
  };
}
const fillCm = (bag) => bag.layers * LAYER_CM;
const toCm = (bag, it) => ({ x: it.x * APERTURE_CM.x / 2, y: it.y * APERTURE_CM.y / 2, z: it.d * fillCm(bag) });

// ---------- session ----------
// station: { calibrated } is observable configuration. tag: room/bed typed by staff when the bag is closed.
export function createSession({ seed = DEFAULT_SEED, tag = null, calibrated = true } = {}) {
  return { engine: ENGINE_VERSION, seed, tag, station: { calibrated }, clock: 0, observations: [], decisions: [], actions: [] };
}

// The cart frame (truth) as seen by an empty-hamper baseline scan at install. Returned as an observation.
function frameReturns(band) {
  const res = BANDS[band].resCm;
  return [[-1.05, -1.05], [1.05, -1.05], [-1.05, 1.05], [1.05, 1.05]].map(([x, y]) => ({
    pos: { x: x * APERTURE_CM.x / 2, y: y * APERTURE_CM.y / 2, z: 30 }, snr: 34, extentCm: 70, minorCm: Math.max(2, res / 2), materialTruth: 'conductive',
  }));
}

// ---------- observation: the ONLY scan function that reads truth ----------
export function observeScan(bag, session, band = 'mmwave') {
  const B = BANDS[band];
  const sig = `scan:${band}:${session.station.calibrated ? 'cal' : 'raw'}`;
  const h = hash(`${session.seed}|${session.tag || '-'}|${sig}`);
  const id = `O-${hex(h).slice(0, 6)}`;
  const per = B.loss[bag.wetness] ?? B.loss.dry;
  const R = rng(`${session.seed}|${sig}|global`);
  const fill = fillCm(bag);
  const fillObs = r1(fill + gauss(R, 0.8));
  const refObs = r1(REF_DB - per * bag.layers + gauss(R, 0.5));

  // raw per-item returns (positions in cm, strength in synthetic dB)
  const raw = [];
  const items = bag.items.map((it) => ({ it, c: CATALOG[it.kind], p: toCm(bag, it) }));
  for (const { it, c, p } of items) {
    const nr = rng(`${session.seed}|${sig}|${it.kind}|${it.x.toFixed(3)}|${it.y.toFixed(3)}|${it.d.toFixed(3)}`);
    let snr = c.baseDb - per * (it.d * bag.layers);
    if (c.sizeCm[0] < 8) snr -= B.smallPenaltyDb; // small objects reflect less at longer wavelengths
    // shadowing: a large metal object above blocks what is under it
    for (const o of items) {
      if (o.it === it || o.c.material !== 'conductive' || o.c.sizeCm[0] < 20) continue;
      if (o.p.z < p.z - 3 && Math.hypot(o.p.x - p.x, o.p.y - p.y) < 14) snr -= 15;
    }
    snr += clamp(gauss(nr, 1.5), -4, 4);
    const posSd = B.resCm * (0.25 + 3 / Math.max(3, snr));
    raw.push({
      pos: { x: p.x + gauss(nr, posSd), y: p.y + gauss(nr, posSd), z: p.z + gauss(nr, posSd) },
      snr, extentCm: Math.max(c.sizeCm[0], B.resCm) * (1 + gauss(nr, 0.05)), minorCm: Math.max(c.sizeCm[1], B.resCm / 2), materialTruth: c.material, truePos: p,
    });
  }
  // linen folds and damp pockets: weak clutter, never strong
  const nClutter = Math.floor(R() * 4);
  for (let k = 0; k < nClutter; k++) {
    const wetBoost = bag.wetness === 'wet' ? 1.5 : bag.wetness === 'damp' ? 0.7 : 0;
    raw.push({
      pos: { x: (R() * 2 - 1) * 26, y: (R() * 2 - 1) * 19, z: R() * fill }, snr: 1 + R() * 4.5 + wetBoost, extentCm: 15 + R() * 15, minorCm: 10, materialTruth: 'dielectric',
    });
  }
  // the metal cart frame, unless a calibration baseline removes it
  if (bag.frame && !session.station.calibrated) raw.push(...frameReturns(band));

  // detect, then merge anything closer than the resolution
  const det = raw.filter((r) => r.snr >= SPEC.detectDb);
  const clusters = [];
  for (const r of det) {
    const c = clusters.find((q) => q.some((m) => Math.hypot(m.pos.x - r.pos.x, m.pos.y - r.pos.y, m.pos.z - r.pos.z) < B.resCm * 1.25 + 2));
    if (c) c.push(r); else clusters.push([r]);
  }
  const returns = clusters.map((c) => {
    const pw = c.reduce((s, m) => s + 10 ** (m.snr / 10), 0);
    const snr = 10 * Math.log10(pw);
    const w = c.map((m) => 10 ** (m.snr / 10) / pw);
    const pos = ['x', 'y', 'z'].reduce((o, k) => ({ ...o, [k]: c.reduce((s, m, i) => s + m.pos[k] * w[i], 0) }), {});
    const spanTrue = c.length > 1 ? Math.max(...c.flatMap((a) => c.map((b) => Math.hypot(a.pos.x - b.pos.x, a.pos.y - b.pos.y, a.pos.z - b.pos.z)))) : 0;
    const extent = Math.max(...c.map((m) => m.extentCm)) + spanTrue;
    const minor = c.length > 1 ? Math.max(...c.map((m) => m.minorCm)) + spanTrue * 0.5 : c[0].minorCm;
    const mats = new Set(c.map((m) => m.materialTruth));
    const mat = mats.has('conductive') ? 'metal-like' : mats.has('mixed') ? 'mixed' : 'dielectric-like';
    // multi-band material signature needs a big enough, strong enough return
    const material = Math.max(...c.map((m) => m.extentCm)) >= 8 && snr >= 10 ? mat : 'unclear';
    const unc = B.resCm * (0.6 + 6 / Math.max(3, snr));
    return {
      pos: { x: r1(pos.x), y: r1(pos.y), z: r1(clamp(pos.z, 0, fillObs + 20)) },
      snrDb: r1(snr), extentCm: r1(extent), elongation: r1(extent / Math.max(minor, B.resCm / 2)), material, uncCm: r1(unc),
    };
  }).sort((a, b) => a.pos.z - b.pos.z || a.pos.x - b.pos.x)
    .map((r, k) => ({ id: `${id}.r${k + 1}`, ...r }));

  return {
    id, modality: 'mmwave-scan', band, status: 'synthetic', signature: sig, t: session.clock, version: ENGINE_VERSION,
    fillCm: fillObs, refDb: refObs >= SPEC.detectDb ? refObs : null, resCm: B.resCm, returns,
    note: 'Synthetic physics-inspired model. Not a radio simulation and not a measured result.',
  };
}

// A person opens the bag at one return and looks. Reads truth, like any observation.
export function observeManual(bag, session, returnId) {
  const o = session.observations.find((x) => x.modality === 'mmwave-scan' && x.returns.some((r) => r.id === returnId));
  const id = `M-${hex(hash(`${session.seed}|manual|${returnId}`)).slice(0, 6)}`;
  if (!o) return { id, modality: 'manual', returnId, found: [], result: 'no-such-return' };
  const r = o.returns.find((x) => x.id === returnId);
  const radius = Math.max(10, r.uncCm * 1.6 + r.extentCm / 2);
  const found = bag.items.filter((it) => { const p = toCm(bag, it); return Math.hypot(p.x - r.pos.x, p.y - r.pos.y, p.z - r.pos.z) <= radius; })
    .map((it) => it.kind).sort();
  return { id, modality: 'manual', returnId, found, result: found.length ? 'found' : 'nothing-found', t: session.clock };
}

// ---------- actions (pure: return a new session) ----------
const MIN = { scan: 0.2, inspect: 2, confirm: 0.3 };
export function act(bag, session, a) {
  const s = structuredClone(session);
  const entry = { n: s.actions.length + 1, type: a.type, t: s.clock, duplicate: false };
  s.clock = r1(s.clock + (MIN[a.type] || 0.5));
  if (a.type === 'scan') {
    const obs = observeScan(bag, session, a.band || 'mmwave');
    if (s.observations.some((o) => o.id === obs.id)) entry.duplicate = true; else s.observations.push(obs);
    entry.obs = obs.id;
  } else if (a.type === 'inspect') {
    const obs = observeManual(bag, session, a.returnId);
    if (s.observations.some((o) => o.id === obs.id)) entry.duplicate = true; else s.observations.push(obs);
    entry.obs = obs.id;
  } else if (a.type === 'confirm') {
    s.decisions.push({ type: 'confirm', returnId: a.returnId, as: a.as || null, by: 'staff', t: s.clock });
  }
  s.actions.push(entry);
  return s;
}

// ---------- inference: observations only ----------
export function inferenceInput(session) {
  return {
    spec: SPEC,
    tag: session.tag,
    station: session.station,
    observations: session.observations,
    decisions: session.decisions,
  };
}

const CLASSES = {
  weak: { text: 'Weak return', detail: 'Small object or a linen fold', candidates: ['small object', 'linen fold'], care: true },
  edge: { text: 'Edge structure', detail: 'Likely the cart frame. Calibrate before trusting this bag', candidates: ['cart frame'], care: false },
  large: { text: 'Large electronics-size object', detail: 'Possible syringe pump or monitor', candidates: ['syringe pump', 'SpO2 monitor', 'tablet'], care: false },
  sharp: { text: 'Elongated metal', detail: 'Possible sharp. Handle with care', candidates: ['needle', 'sharp', 'pen'], care: true },
  metalUnclear: { text: 'Metal object, shape unclear', detail: 'Coarse band cannot see shape. Treat as a possible sharp', candidates: ['needle', 'phone', 'clip'], care: true },
  medium: { text: 'Electronics-size object', detail: 'Possible phone or telemetry pack', candidates: ['phone', 'telemetry pack', 'SpO2 probe unit'], care: false },
  smallMetal: { text: 'Small metal object', detail: 'Possible ring, battery or needle cap', candidates: ['ring', 'battery', 'needle cap'], care: true },
  smallRigid: { text: 'Small rigid object', detail: 'Possible denture or hearing aid', candidates: ['denture', 'hearing aid'], care: false },
  smallMulti: { text: 'Small rigid object(s)', detail: 'Possible denture or hearing aid, maybe more than one', candidates: ['denture', 'hearing aid', 'two small items'], care: false },
  thin: { text: 'Thin mixed object', detail: 'Possible glasses', candidates: ['glasses', 'hearing aid case'], care: false },
  unknown: { text: 'Unclassified object', detail: 'Inspect. Handle with care', candidates: [], care: true },
};
export const CLASS_KEYS = Object.keys(CLASSES);

function bandOf(pos, fill) {
  const f = pos.z / Math.max(1, fill);
  return f < 1 / 3 ? 'top' : f < 2 / 3 ? 'middle' : 'bottom';
}
function quadOf(pos, ap) {
  const nx = pos.x / (ap.x / 2); const ny = pos.y / (ap.y / 2);
  const fb = ny > 0.3 ? 'front' : ny < -0.3 ? 'back' : '';
  const lr = nx > 0.3 ? 'right' : nx < -0.3 ? 'left' : '';
  return fb && lr ? `${fb}-${lr}` : fb || lr || 'centre';
}

function classify(r, comp, resCm, ap) {
  const nx = Math.abs(r.pos.x) / (ap.x / 2); const ny = Math.abs(r.pos.y) / (ap.y / 2);
  if ((nx >= 0.95 || ny >= 0.95) && r.extentCm >= 30) return 'edge';
  if (r.snrDb < SPEC.clearDb) return 'weak';
  if (resCm >= 10 && r.material === 'metal-like') return comp >= 30 && r.extentCm >= 22 ? 'large' : 'metalUnclear';
  if (r.extentCm >= 22 && (r.material === 'metal-like' || r.material === 'mixed')) return 'large';
  if (r.material === 'metal-like' && r.elongation >= 3.5) return 'sharp';
  if (r.material === 'metal-like' && r.extentCm >= 11) return 'medium';
  if (r.extentCm < 8) return comp >= 26 ? 'smallMetal' : 'smallRigid';
  if ((r.material === 'dielectric-like' || r.material === 'unclear') && r.extentCm < 16) return 'smallMulti';
  if (r.material === 'mixed' && r.extentCm < 18) return 'thin';
  return 'unknown';
}

export function infer(input) {
  const { spec, observations, decisions, tag, station } = input;
  const scans = observations.filter((o) => o.modality === 'mmwave-scan');
  const manual = observations.filter((o) => o.modality === 'manual');
  if (!scans.length) return { state: STATES.NONE, headline: 'No scan yet', detail: 'Close the lid to scan.', returns: [], coverage: null, condition: null, ambiguous: [], notes: [], log: [], tag, care: false };

  // latest scan per band; fine band is primary, coarse band adds what fine missed
  const latest = {};
  for (const o of scans) latest[o.band] = o;
  const primary = latest.mmwave || latest.lowband;
  const fill = primary.fillCm;
  const layersEst = Math.max(1, fill / spec.layerCm);
  const notes = [];

  // medium condition from the reference reflector (observable)
  let lossEst = null; let condition = 'unknown';
  if (primary.refDb != null) {
    lossEst = Math.max(0, (spec.refDb - primary.refDb) / layersEst);
    const dryRef = primary.band === 'mmwave' ? 1 : 0.4; const wetRef = primary.band === 'mmwave' ? 3 : 1.2;
    condition = lossEst < dryRef ? 'dry' : lossEst < wetRef ? 'damp' : 'wet';
  }

  const pool = primary.returns.map((r) => ({ ...r, band: primary.band, resCm: primary.resCm }));
  const other = primary === latest.mmwave ? latest.lowband : null;
  if (other) {
    const base = [...pool];
    for (const r of other.returns) {
      const dup = base.some((p) => Math.hypot(p.pos.x - r.pos.x, p.pos.y - r.pos.y, p.pos.z - r.pos.z) < r.uncCm + p.uncCm + 4);
      if (!dup) pool.push({ ...r, band: other.band, resCm: other.resCm, addedBy: 'low band re-scan' });
    }
  }
  // frame subtraction happens at the station when a calibration baseline exists (observable flag)
  const bandLoss = (band) => { const o = latest[band]; return o && o.refDb != null ? Math.max(0, (spec.refDb - o.refDb) / layersEst) : null; };
  const returns = pool.map((r, k) => {
    const layersAbove = (r.pos.z / Math.max(1, fill)) * layersEst;
    const le = bandLoss(r.band);
    const comp = le == null ? r.snrDb : r.snrDb + le * layersAbove;
    const cls = classify(r, comp, r.resCm, spec.aperture);
    const C = CLASSES[cls];
    const evidence = r.snrDb >= spec.clearDb ? 'clear' : 'weak';
    const m = manual.filter((x) => x.returnId === r.id).pop();
    const dec = decisions.filter((d) => d.type === 'confirm' && d.returnId === r.id).pop();
    return {
      id: r.id, label: `R${k + 1}`, band: r.band, addedBy: r.addedBy || null,
      pos: r.pos, uncCm: r.uncCm, depth: bandOf(r.pos, fill), quadrant: quadOf(r.pos, spec.aperture),
      evidence, snrDb: r.snrDb, extentCm: r.extentCm, elongation: r.elongation, material: r.material,
      cls, classText: C.text, classDetail: cls === 'weak' && r.extentCm < 16 ? 'Small object (possible denture or hearing aid) or a linen fold' : C.detail,
      candidates: cls === 'weak' && r.extentCm < 16 ? ['denture', 'hearing aid', 'linen fold'] : C.candidates, care: C.care || cls === 'unknown',
      inspected: m ? { result: m.result, found: m.found, obs: m.id } : null,
      confirmed: dec && m && m.result === 'found' ? { as: dec.as || m.found.join(' + '), tag: tag || 'no room tag', t: dec.t } : null,
    };
  });

  // ambiguity: several returns that look the same cannot be told apart
  const ambiguous = [];
  const family = (r) => (['smallRigid', 'smallMulti'].includes(r.cls) || (r.cls === 'weak' && r.extentCm < 16) ? 'small' : r.cls);
  for (const key of ['small', 'weak', 'medium', 'large']) {
    const g = returns.filter((r) => family(r) === key && !r.inspected);
    if (g.length > 1) ambiguous.push({ cls: key, ids: g.map((r) => r.label), text: `${g.map((r) => r.label).join(' and ')} look alike. The scan can't say which is which. Check each.` });
  }
  for (const r of returns) if (r.cls === 'smallMulti' && !r.inspected) notes.push(`${r.label} is larger than one small object. It may be two items touching. Count uncertain.`);

  // coverage: could a small acrylic object be seen at each depth? (from the design target and the reference)
  let coverage = null;
  if (lossEst != null) {
    // each band is judged with its own reference loss; the best band wins per depth
    const bandCov = (band, b) => {
      const o = latest[band]; if (!o || o.refDb == null) return 'blind';
      const le = Math.max(0, (spec.refDb - o.refDb) / layersEst);
      const at = { top: 1 / 6, middle: 1 / 2, bottom: 5 / 6 }[b] * layersEst;
      const s = spec.smallTargetDb[band] - le * at;
      return s >= spec.detectDb + 5 ? 'ok' : s >= spec.detectDb ? 'weak' : 'blind';
    };
    const rank = { ok: 2, weak: 1, blind: 0 };
    coverage = {};
    for (const b of ['top', 'middle', 'bottom']) {
      const opts = ['mmwave', 'lowband'].filter((k) => latest[k]).map((k) => bandCov(k, b));
      coverage[b] = opts.sort((p, q) => rank[q] - rank[p])[0];
    }
  }
  // shadow below large metal
  for (const r of returns) if (r.cls === 'large' && r.depth !== 'bottom') notes.push(`The space under ${r.label} is shadowed by a large metal object. It can't be cleared from above.`);
  if (!station.calibrated && returns.some((r) => r.cls === 'edge')) notes.push('Strong returns at the bag edge look like the cart frame. Run the empty-hamper calibration.');

  const items = returns.filter((r) => r.cls !== 'edge');
  const clear = items.filter((r) => r.evidence === 'clear');
  const weak = items.filter((r) => r.evidence === 'weak');
  const limited = coverage && Object.values(coverage).some((v) => v !== 'ok');
  const bb = coverage ? Object.entries(coverage).filter(([, v]) => v !== 'ok').map(([k]) => k) : [];
  const where = bb.length === 3 ? 'whole bag' : bb.length === 2 ? `${bb[0]} and ${bb[1]}` : bb[0];
  let state; let headline; let detail;
  if (primary.refDb == null && !items.length) {
    state = STATES.BLOCKED; headline = 'Too much attenuation';
    detail = 'The reference reflector under the bag is not visible. Very wet or very full. This bag cannot be cleared by the scan. Inspect by hand.';
  } else if (!items.length && returns.length) {
    state = STATES.LOW; headline = 'Frame not calibrated';
    detail = 'Only edge returns that look like the metal cart frame. Calibrate with an empty hamper, then re-scan.';
  } else if (!items.length) {
    state = limited ? STATES.NOTHING_LIMITED : STATES.NOTHING;
    headline = 'Nothing detected';
    detail = limited
      ? `Nothing above threshold, but the ${where}${bb.length === 3 ? '' : ' of the bag'} can't be cleared for small items (${condition} linen). Re-scan in low band or inspect.`
      : 'Nothing above threshold. Not the same as proof the bag is empty.';
  } else if (!clear.length) {
    state = STATES.LOW; headline = `${weak.length} weak return${weak.length > 1 ? 's' : ''}`;
    detail = `Low confidence${condition !== 'dry' && condition !== 'unknown' ? ` (${condition} linen)` : ''}. Re-scan in low band or inspect by hand.`;
  } else {
    state = STATES.DETECTED;
    headline = `${items.length} object${items.length > 1 ? 's' : ''} detected`;
    detail = weak.length ? `${clear.length} clear, ${weak.length} weak.` : 'All clear returns.';
    if (limited) detail += ` Small items could still hide in the ${where}.`;
  }
  if (primary.refDb == null && items.length) notes.push('Reference reflector not visible: the bottom of the bag is not covered.');

  const log = returns.filter((r) => r.confirmed).map((r) => ({ label: r.label, as: r.confirmed.as, tag: r.confirmed.tag, care: r.care, evidence: r.inspected.obs }));
  return {
    state, headline, detail, returns, items: items.length, clear: clear.length, weak: weak.length,
    condition, lossEst: lossEst == null ? null : r1(lossEst), fillCm: fill, coverage, ambiguous, notes, log, tag,
    care: items.some((r) => r.care), bands: Object.keys(latest),
  };
}

// ---------- evaluator (truth vs inference). For the sandbox "show truth" view only. ----------
export function evaluate(bag, inf) {
  const hits = []; const misses = []; const used = new Set();
  for (const it of bag.items) {
    const p = toCm(bag, it);
    const r = inf.returns.filter((x) => x.cls !== 'edge' && Math.hypot(x.pos.x - p.x, x.pos.y - p.y, x.pos.z - p.z) <= Math.max(10, x.uncCm * 2 + x.extentCm / 2))
      .sort((a, b) => Math.hypot(a.pos.x - p.x, a.pos.y - p.y, a.pos.z - p.z) - Math.hypot(b.pos.x - p.x, b.pos.y - p.y, b.pos.z - p.z))[0];
    if (r) { hits.push({ kind: it.kind, by: r.label }); used.add(r.label); } else misses.push({ kind: it.kind });
  }
  const extra = inf.returns.filter((r) => r.cls !== 'edge' && !used.has(r.label)).map((r) => r.label);
  return { hits, misses, extra };
}

// ---------- convenience ----------
export function runScript(bagSpec, opts, actions) {
  const bag = buildBag(bagSpec);
  let s = createSession(opts);
  for (const a of actions) {
    let aa = a;
    if ((a.type === 'inspect' || a.type === 'confirm') && a.label) {
      const r = infer(inferenceInput(s)).returns.find((x) => x.label === a.label);
      aa = { ...a, returnId: r ? r.id : 'none' };
    }
    s = act(bag, s, aa);
  }
  return { bag, session: s, inference: infer(inferenceInput(s)) };
}

// bag coordinates (cm) for the renderer: same mapping observe() uses
export function itemCm(bag, it) { return toCm(bag, it); }
export function fillHeightCm(bag) { return fillCm(bag); }
