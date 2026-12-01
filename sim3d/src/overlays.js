// Turns inference + observable session state into things to draw. Pure. Never receives what is really in the scene.
// Inputs: world config (layout, labels), the session's observations/actions/revealed covers, and infer() output.
import { STATES, fmtAge } from '../../simulator/src/engine.js';
import { slotTo3D, zoneBox } from './worlds3d.js';

const short = (label) => { const w = label.split(' ').pop(); return w[0].toUpperCase() + w.slice(1); };

export function overlays(world, session, inf) {
  const L = (z) => (world.zones.find((q) => q.id === z) || {}).label || z;
  const out = [];
  if (inf.lastSeen) out.push({ kind: 'lastSeen', zone: inf.lastSeen.zone, text: `Last seen ${L(inf.lastSeen.zone)} · ${fmtAge(inf.lastSeen.ageMin)} ago · history` });
  for (const z of inf.inspected) out.push({ kind: 'looked', zone: z, notFound: inf.notFound.includes(z) });
  for (const c of inf.candidates) {
    const p = slotTo3D(world, c.zone, c.slot);
    const confirmed = inf.state === STATES.CONFIRMED && inf.selected === c.key;
    const text = c.markingStatus === 'match' ? `${confirmed ? '✓ ' : ''}${world.query.markingLabel} ${c.marking}${confirmed ? ' · confirmed' : ' · matches'}`
      : c.markingStatus === 'mismatch' ? `${world.query.markingLabel} ${c.marking} · not this one`
        : `${world.catalog[world.query.cat].label} shape · tag unread`;
    out.push({ kind: 'candidate', zone: c.zone, slot: c.slot, at: p, status: c.markingStatus, confirmed, selected: inf.selected === c.key, text });
  }
  const regions = new Map();
  for (const o of session.observations) for (const d of o.descriptors) if (d.kind === 'region') regions.set(d.region, d);
  for (const r of inf.regions) {
    if (!r.compatible || inf.inspected.includes(r.zone)) continue;
    const d = regions.get(r.id); const [a, b] = d ? d.slots : [0, 0];
    const p = slotTo3D(world, r.zone, a); const q = slotTo3D(world, r.zone, b);
    out.push({ kind: 'region', zone: r.zone, at: { x: (p.x + q.x) / 2, y: 0, z: (p.z + q.z) / 2 }, text: `${r.size === 'merged' ? 'Object(s)' : `${short(world.catalog[world.query.cat].label)}-sized object`} under the ${(zoneBox(world, r.zone).cover || {}).type || 'cover'} · not an identity` });
  }
  for (const b of inf.blocked) out.push({ kind: 'blocked', zone: b.zone, text: b.kind === 'blocked' ? 'Scan blocked · closed metal' : 'Unsupported cover · no cue' });
  const last = session.actions[session.actions.length - 1];
  return {
    items: out,
    revealed: [...session.revealed],
    active: last && last.zone ? { zone: last.zone, type: last.type } : null,
    tracking: session.tracking,
    state: inf.state,
  };
}
