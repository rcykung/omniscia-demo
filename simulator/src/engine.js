// Omniscia concept simulator: shared engine.
// Synthetic concept. Sensing is unvalidated. Nothing here is a radio simulator.
//
// Layers are kept separate on purpose:
//   truth       buildTruth()          what is really in the scene (renderer + evaluator only)
//   observe     observe()             turns one action into one observation, using truth
//   inference   infer()               ranks candidates from observations ONLY (never truth)
//   outcome     inside infer()        from user decisions (confirm / flag / correct)
// Economics live in finance.js and never read anything from this file.

export const ENGINE_VERSION = 'engine-1.0.0';
export const DEFAULT_SEED = 213;

export const STATES = {
  NONE: 'No evidence',
  LAST: 'Last seen',
  REGION: 'Possible region',
  AMBIG: 'Ambiguous',
  VISIBLE: 'Visible candidate',
  CONFIRMED: 'User confirmed',
  BLOCKED: 'Unsupported/blocked',
  LOST: 'Tracking lost',
  NOTFOUND: 'Not found in inspected region',
};

// Synthetic effort per action, in minutes on the scenario clock. Assumed, not measured.
export const ACTION_MINUTES = {
  record: 1, inspect: 2, read: 1, reveal: 2, scan: 3, relocalize: 1, confirm: 0.5, flag: 1, correct: 2,
};
const SENSING = new Set(['inspect', 'read', 'reveal', 'scan']);

// ---------- small deterministic helpers ----------
export function hash(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}
const hex = (n) => n.toString(16).padStart(8, '0');

// Scene hash uses only observable configuration (world, version, conditions), never hidden IDs.
export function sceneHash(world, cond) {
  const c = { ...cond }; delete c.seed;
  return hex(hash(`${world.id}|${world.version}|${JSON.stringify(c, Object.keys(c).sort())}`));
}

export function defaultConditions(world) {
  return {
    targetPresent: true,
    unseenMove: true,
    lookalikes: world.fixture.lookalikes.length,
    barrier: world.coverZone ? world.zones.find((z) => z.id === world.coverZone).cover.barrier : 'none',
    budget: 12,
    seed: DEFAULT_SEED,
  };
}

// ---------- truth ----------
export function buildTruth(world, cond) {
  const f = world.fixture;
  const inst = [];
  const taken = new Set();
  const put = (o) => {
    let slot = o.slot;
    while (taken.has(`${o.zone}:${slot}`)) slot += 1;
    taken.add(`${o.zone}:${slot}`);
    inst.push({ ...o, slot });
  };
  for (const o of f.others) put({ ...o, role: 'other' });
  if (cond.targetPresent) {
    const t = f.target;
    const zone = cond.unseenMove ? t.movedZone : world.record.zone;
    const slot = cond.unseenMove ? t.movedSlot : t.recordSlot;
    put({ tid: t.tid, cat: t.cat, marking: t.marking, count: t.count, zone, slot, role: 'target' });
  }
  f.lookalikes.slice(0, cond.lookalikes).forEach((l) => put({ ...l, role: 'lookalike' }));
  return {
    instances: inst,
    absent: !cond.targetPresent,
    unseenMove: !!(cond.targetPresent && cond.unseenMove),
  };
}

export function zoneOf(world, id) { return world.zones.find((z) => z.id === id); }

export function barrierFor(world, cond, zoneId) {
  const z = zoneOf(world, zoneId);
  if (!z.cover) return 'none';
  return zoneId === world.coverZone ? cond.barrier : z.cover.barrier;
}

export function slotPos(world, zoneId, slot) {
  const z = zoneOf(world, zoneId);
  const cols = Math.max(1, Math.floor((z.w - 2) / 8.5));
  const c = slot % cols; const r = Math.floor(slot / cols);
  return [z.x + 5.5 + c * 8.5, z.y + z.h * 0.58 + r * 8];
}

// ---------- session ----------
export function createSession(world, cond = defaultConditions(world)) {
  return {
    worldId: world.id,
    worldVersion: world.version,
    engine: ENGINE_VERSION,
    cond: { ...cond },
    scene: sceneHash(world, cond),
    clock: 0,
    tracking: 'ok',
    revealed: [],
    actions: [],
    observations: [],
    decisions: [],
    sensingUsed: 0,
  };
}

function signatureOf(session, a) {
  const rev = a.zone && session.revealed.includes(a.zone) ? 'open' : 'closed';
  return `${a.type}:${a.zone || '-'}:${rev}`;
}

// Produce one observation for an action. This is the ONLY function that reads truth.
export function observe(world, truth, session, a) {
  const sig = signatureOf(session, a);
  const h = hash(`${session.cond.seed}|${session.scene}|${sig}`);
  const base = {
    id: `O-${hex(h).slice(0, 6)}`,
    t: session.clock,
    modality: a.type === 'record' ? 'record' : a.type === 'scan' ? 'synthetic-cue' : 'camera',
    zone: a.zone || null,
    pose: a.zone ? { frame: `${world.id}/map`, region: a.zone, view: a.type === 'read' ? 'close' : 'aisle' } : null,
    uncertainty_m: a.zone ? +(0.1 + (h % 50) / 1000).toFixed(3) : null,
    status: 'synthetic',
    parents: [],
    version: ENGINE_VERSION,
    signature: sig,
    result: 'ok',
    descriptors: [],
  };
  if (a.type === 'record') {
    base.modality = 'record';
    base.descriptors = [{ kind: 'record', zone: world.record.zone, ageMin: world.record.ageMin, text: world.record.text }];
    return base;
  }
  if (session.tracking === 'lost') { base.result = 'tracking-lost'; return base; }

  const z = zoneOf(world, a.zone);
  const barrier = barrierFor(world, session.cond, a.zone);
  const covered = !!z.cover && !session.revealed.includes(a.zone);
  const inZone = truth.instances.filter((i) => i.zone === a.zone);

  if (a.type === 'scan') {
    if (barrier === 'metal') { base.result = 'blocked'; base.note = 'Closed metal barrier: no valid path in the toy model.'; return base; }
    if (barrier === 'unknown') { base.result = 'unsupported'; base.note = 'Barrier type not in the permitted list. No cue produced.'; return base; }
    // Anonymous regions from ALL scatterers in the zone (items + declared clutter). No labels.
    const scat = [
      ...inZone.map((i) => ({ slot: i.slot, size: world.catalog[i.cat].size })),
      ...(z.clutter || []).map((c) => ({ slot: c.slot, size: c.size })),
    ].sort((p, q) => p.slot - q.slot);
    const regions = [];
    for (const s of scat) {
      const last = regions[regions.length - 1];
      if (last && s.slot - last.maxSlot <= 1) { last.maxSlot = s.slot; last.n += 1; last.size = last.size === s.size ? s.size : 'mixed'; }
      else regions.push({ minSlot: s.slot, maxSlot: s.slot, n: 1, size: s.size });
    }
    base.descriptors = regions.map((r, k) => ({
      kind: 'region', zone: a.zone, region: `${base.id}.r${k + 1}`,
      size: r.n > 1 ? 'merged' : r.size, slots: [r.minSlot, r.maxSlot],
    }));
    base.note = 'Scripted toy cue: anonymous regions only. Not a radio simulation.';
    return base;
  }
  if (a.type === 'reveal') {
    base.descriptors = [{ kind: 'opened', zone: a.zone, cover: z.cover.type }];
    return base;
  }
  // inspect / read: camera
  if (covered) { base.result = 'occluded'; base.descriptors = [{ kind: 'occluded', zone: a.zone, cover: z.cover.type }]; return base; }
  base.descriptors = inZone.map((i) => {
    const c = world.catalog[i.cat];
    const d = { kind: 'object', zone: a.zone, slot: i.slot, pos: slotPos(world, a.zone, i.slot), shape: c.shape, look: c.look };
    if (a.type === 'read') { d.marking = i.marking; if (i.count != null) d.qty = i.count; }
    return d;
  });
  if (a.type === 'read') {
    const rev = session.revealed.includes(a.zone) ? 'open' : 'closed';
    const parent = session.observations.find((o) => o.signature === `inspect:${a.zone}:${rev}`);
    if (parent) base.parents = [parent.id];
  }
  return base;
}

// Which actions are allowed right now (observable state only).
export function availableActions(world, session, inf) {
  const out = [];
  const budgetLeft = session.cond.budget - session.sensingUsed;
  const lost = session.tracking === 'lost';
  const closed = !!(inf && inf.outcome.final);
  out.push({ type: 'record', label: 'Check record / history', enabled: !closed });
  for (const z of world.zones) {
    const covered = !!z.cover && !session.revealed.includes(z.id);
    const inspected = session.observations.some((o) => o.zone === z.id && o.signature === `inspect:${z.id}:${session.revealed.includes(z.id) ? 'open' : 'closed'}` && o.result === 'ok');
    const why = closed ? 'Run closed' : lost ? 'Tracking lost' : budgetLeft <= 0 ? 'Observation budget used' : '';
    out.push({ type: 'inspect', zone: z.id, label: 'Look', enabled: !why, reason: why });
    out.push({ type: 'read', zone: z.id, label: 'Read identifiers', enabled: !why && inspected, reason: why || (inspected ? '' : 'Look first') });
    if (z.cover) out.push({ type: 'reveal', zone: z.id, label: z.cover.openLabel, enabled: !why && covered && z.openable !== false, reason: why || (covered ? '' : 'Already open') });
    out.push({ type: 'scan', zone: z.id, label: 'Synthetic cue scan', enabled: !why, reason: why });
  }
  if (lost) out.push({ type: 'relocalize', label: 'Re-localize device', enabled: true });
  const sel = inf && inf.candidates.find((c) => c.key === inf.selected);
  out.push({ type: 'confirm', label: 'Confirm by inspection', enabled: !closed && !lost && !!sel && sel.markingStatus === 'match', reason: 'Needs a readable identifier that matches' });
  out.push({ type: 'flag', label: world.flagLabel, enabled: !closed });
  if (world.allowsCorrection) out.push({ type: 'correct', label: world.correctLabel, enabled: !closed });
  return out;
}

// Apply an action to a session. Returns a NEW session (pure).
export function act(world, truth, session, a) {
  const s = structuredClone(session);
  const entry = { n: s.actions.length + 1, type: a.type, zone: a.zone || null, t: s.clock, duplicate: false };
  s.clock = +(s.clock + (ACTION_MINUTES[a.type] || 1)).toFixed(2);
  if (SENSING.has(a.type)) s.sensingUsed += 1;

  if (a.type === 'relocalize') { s.tracking = 'ok'; s.actions.push(entry); return s; }
  if (a.type === 'lose-tracking') { s.tracking = 'lost'; entry.type = 'tracking-lost'; s.actions.push(entry); return s; }
  if (['confirm', 'flag', 'correct'].includes(a.type)) {
    s.decisions.push({ type: a.type, key: a.key || null, t: s.clock, by: 'user' });
    s.actions.push(entry); return s;
  }
  const obs = observe(world, truth, session, a);
  const existing = s.observations.find((o) => o.id === obs.id);
  if (existing) { entry.duplicate = true; entry.obs = existing.id; }
  else { s.observations.push(obs); entry.obs = obs.id; }
  if (a.type === 'reveal' && obs.result === 'ok' && !s.revealed.includes(a.zone)) s.revealed.push(a.zone);
  s.actions.push(entry);
  return s;
}

// ---------- inference: observations only ----------
// Inputs: query (reference descriptor), catalog features, observations, session flags.
// It never receives truth, hidden IDs, target coordinates or success flags.
export function inferenceInput(world, session) {
  return {
    query: world.query,
    catalog: world.catalog,
    observations: session.observations,
    tracking: session.tracking,
    revealed: session.revealed,
    decisions: session.decisions,
    clock: session.clock,
    coveredZones: world.zones.filter((z) => z.cover).map((z) => z.id),
    zoneLabels: Object.fromEntries(world.zones.map((z) => [z.id, z.label])),
  };
}

export function infer(input) {
  const { query, catalog, observations, tracking, revealed, decisions, clock, coveredZones } = input;
  const L = (z) => (input.zoneLabels && input.zoneLabels[z]) || z;
  const ref = catalog[query.cat];
  const cands = new Map();
  const regions = [];
  const blocked = [];
  let lastSeen = null;
  const inspected = new Set();

  for (const o of observations) {
    if (o.modality === 'record') {
      const d = o.descriptors[0];
      if (!lastSeen) lastSeen = { zone: d.zone, ageMin: d.ageMin + (clock - o.t), evidence: o.id, text: d.text };
      continue;
    }
    if (o.result === 'blocked' || o.result === 'unsupported') { blocked.push({ zone: o.zone, reason: o.note, evidence: o.id, kind: o.result }); continue; }
    if (o.result !== 'ok') continue;
    for (const d of o.descriptors) {
      if (d.kind === 'region') {
        const compatible = d.size === ref.size || d.size === 'merged';
        regions.push({ zone: d.zone, id: d.region, size: d.size, compatible, evidence: o.id });
      }
      if (d.kind === 'object') {
        const key = `${d.zone}:${d.slot}`;
        const c = cands.get(key) || { key, zone: d.zone, slot: d.slot, pos: d.pos, shape: d.shape, look: d.look, evidence: [], marking: null, qty: null, seenAt: o.t };
        if (!c.evidence.includes(o.id)) c.evidence.push(o.id);
        if (d.marking) { c.marking = d.marking; if (d.qty != null) c.qty = d.qty; }
        c.seenAt = Math.max(c.seenAt, o.t);
        cands.set(key, c);
      }
    }
    if (o.signature.startsWith('inspect:') || o.signature.startsWith('read:')) {
      const open = !coveredZones.includes(o.zone) || o.signature.endsWith(':open');
      if (open) inspected.add(o.zone);
    }
  }

  const list = [...cands.values()].map((c) => {
    const geometry = c.shape === ref.shape ? 'compatible' : 'incompatible';
    const markingStatus = c.marking == null ? 'unread' : c.marking === query.marking ? 'match' : 'mismatch';
    return {
      ...c, geometry, markingStatus,
      ageMin: +(clock - c.seenAt).toFixed(1),
      components: { geometry, marking: markingStatus, freshness: `${+(clock - c.seenAt).toFixed(1)} min old`, quality: c.marking == null ? 'aisle view' : 'close view' },
    };
  }).filter((c) => c.geometry === 'compatible')
    .sort((a, b) => (a.markingStatus === 'match' ? 0 : a.markingStatus === 'unread' ? 1 : 2) - (b.markingStatus === 'match' ? 0 : b.markingStatus === 'unread' ? 1 : 2) || a.key.localeCompare(b.key));

  const live = list.filter((c) => c.markingStatus !== 'mismatch');
  const matches = live.filter((c) => c.markingStatus === 'match');
  const unread = live.filter((c) => c.markingStatus === 'unread');
  const liveRegions = regions.filter((r) => r.compatible && !inspected.has(r.zone));
  const notFound = [...inspected].filter((z) => !live.some((c) => c.zone === z));

  // outcome from user decisions
  const confirmedKey = decisions.filter((d) => d.type === 'confirm').map((d) => d.key).pop();
  const conf = confirmedKey && list.find((c) => c.key === confirmedKey && c.markingStatus === 'match');
  let outcome = { final: false, label: 'In progress' };
  if (conf) outcome = { final: true, kind: 'confirmed', label: 'Identity confirmed by inspection' };
  else if (decisions.some((d) => d.type === 'correct')) outcome = { final: true, kind: 'corrected', label: 'Record corrected. Administrative change, no physical recovery.' };
  else if (decisions.some((d) => d.type === 'flag')) outcome = { final: true, kind: 'unresolved', label: 'Unresolved. Discrepancy flagged for follow-up.' };

  let state; let selected = null; let detail = '';
  if (tracking === 'lost') { state = STATES.LOST; detail = 'Spatial anchors suspended until the device re-localizes.'; }
  else if (conf) { state = STATES.CONFIRMED; selected = conf.key; detail = `Identifier ${conf.marking} read at ${L(conf.zone)}.`; }
  else if (matches.length === 1) { state = STATES.VISIBLE; selected = matches[0].key; detail = `Identifier matches at ${L(matches[0].zone)}. Waiting for user confirmation.`; }
  else if (matches.length > 1) { state = STATES.AMBIG; detail = 'Several items show the same identifier. Inspect further.'; }
  else if (unread.length === 1) { state = STATES.VISIBLE; selected = unread[0].key; detail = `Shape fits at ${L(unread[0].zone)}. Identifier not read yet, so it could be a lookalike.`; }
  else if (unread.length > 1) { state = STATES.AMBIG; detail = `${unread.length} items look the same. No tie-breaking without an identifier.`; }
  else if (liveRegions.length) { state = STATES.REGION; detail = `Anonymous cue in ${[...new Set(liveRegions.map((r) => L(r.zone)))].join(', ')}. Not an identity.`; }
  else if (blocked.length && !notFound.length) { state = STATES.BLOCKED; detail = blocked[blocked.length - 1].reason; }
  else if (notFound.length) { state = STATES.NOTFOUND; detail = `Not detected in ${notFound.map(L).join(', ')}. That is not the same as absent. It may be elsewhere.`; }
  else if (lastSeen) { state = STATES.LAST; detail = `Record says ${L(lastSeen.zone)}, ${fmtAge(lastSeen.ageMin)} ago. Historical, not current.`; }
  else { state = STATES.NONE; detail = 'No observations yet.'; }

  return {
    state, detail, selected,
    candidates: list,
    regions, blocked, lastSeen,
    inspected: [...inspected],
    notFound,
    elsewhere: true, // unknown/elsewhere always remains a possibility
    outcome,
  };
}

export function fmtAge(min) {
  if (min < 90) return `${Math.round(min)} min`;
  if (min < 60 * 36) return `${Math.round(min / 60)} h`;
  return `${Math.round(min / 1440)} days`;
}

// ---------- evaluator (truth vs. inference). Off by default in the UI. ----------
export function evaluate(world, truth, inf) {
  const target = truth.instances.find((i) => i.role === 'target');
  const sel = inf.candidates.find((c) => c.key === inf.selected);
  let verdict;
  if (!target) verdict = sel ? 'Selected an item, but the target is absent from the scene.' : 'Target absent from the scene. No forced match.';
  else if (!sel) verdict = `Target is in ${target.zone}. Nothing selected yet.`;
  else if (sel.zone === target.zone && sel.slot === target.slot) verdict = 'Selected candidate is the true target.';
  else verdict = `Selected candidate is NOT the target (a lookalike). Target is in ${target.zone}.`;
  return { verdict, targetZone: target ? target.zone : null, absent: truth.absent, instances: truth.instances };
}

export function runScript(world, cond, actions) {
  const truth = buildTruth(world, cond);
  let s = createSession(world, cond);
  for (const a of actions) {
    let aa = a;
    if (a.type === 'confirm' && !a.key) aa = { ...a, key: infer(inferenceInput(world, s)).selected };
    s = act(world, truth, s, aa);
  }
  return { truth, session: s, inference: infer(inferenceInput(world, s)) };
}
