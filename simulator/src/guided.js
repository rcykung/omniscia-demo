// 90-second guided pitch route. Every step runs real engine actions; nothing is a canned video.
// A step's `actions` are appended to that world's run. `cond` (only on a world's first step) resets that world.
export const ROUTE = [
  { world: 'healthcare', cond: {}, actions: [], title: 'Intro',
    caption: 'This is a synthetic concept showing one search workflow in four high-consequence settings. Sensing is unvalidated.' },
  { world: 'healthcare', actions: [{ type: 'record' }], title: 'Healthcare · the record',
    caption: 'A nurse needs infusion pump EQ-4471. The log says Bay A1, three hours ago. That is history, not where it is now.' },
  { world: 'healthcare', actions: [{ type: 'inspect', zone: 'A1' }, { type: 'read', zone: 'A1' }], title: 'Healthcare · a lookalike',
    caption: 'There is a pump in A1, but its tag reads EQ-4417. Same shape, wrong unit. The record was stale.' },
  { world: 'healthcare', actions: [{ type: 'scan', zone: 'CART' }], title: 'Healthcare · a cue, not an answer',
    caption: 'A synthetic cue shows a pump-sized region under the cloth drape. It is anonymous, so it is only a place to check.' },
  { world: 'healthcare', actions: [{ type: 'reveal', zone: 'CART' }, { type: 'inspect', zone: 'CART' }, { type: 'read', zone: 'CART' }, { type: 'confirm' }], title: 'Healthcare · verified',
    caption: 'Lift the drape, read tag EQ-4471, confirm. The right unit was found. That says nothing about whether it is ready for clinical use.' },

  { world: 'warehouse', cond: { targetPresent: false }, actions: [{ type: 'record' }, { type: 'inspect', zone: 'C14' }, { type: 'read', zone: 'C14' }], title: 'Warehouse · pick exception',
    caption: 'WMS says 4 × WH-5512 in Bin C-14. The cartons there read WH-5521: lookalike packaging.' },
  { world: 'warehouse', actions: [{ type: 'reveal', zone: 'T7' }, { type: 'inspect', zone: 'T7' }, { type: 'read', zone: 'T7' }, { type: 'flag' }], title: 'Warehouse · honest unresolved',
    caption: 'Not in the tote either. This fixture is a true short shipment, so more scanning cannot create stock that never arrived. Record it and move on.' },

  { world: 'defense', cond: { targetPresent: false }, actions: [{ type: 'record' }, { type: 'inspect', zone: 'S1A' }, { type: 'read', zone: 'S1A' }], title: 'Defense logistics · discrepancy',
    caption: 'The manifest says support kit SK-2093 is on Shelf 1-A. The case there reads SK-2039.' },
  { world: 'defense', actions: [{ type: 'correct' }], title: 'Defense logistics · record vs recovery',
    caption: 'The kit was issued without the record changing. Correcting the record is admin work. It is not a recovered item.' },

  { world: 'industrial', cond: {}, actions: [{ type: 'record' }, { type: 'inspect', zone: 'B2' }, { type: 'read', zone: 'B2' }], title: 'Industrial · repair waiting',
    caption: 'Pump P-2 is down. CMMS says coupling PN-7310 is in Bin B2. The one there is PN-7301.' },
  { world: 'industrial', actions: [{ type: 'scan', zone: 'MC1' }], title: 'Industrial · blocked path',
    caption: 'Scanning through a closed metal cabinet is blocked. The demo does not pretend to see through metal.' },
  { world: 'industrial', actions: [{ type: 'reveal', zone: 'MC1' }, { type: 'inspect', zone: 'MC1' }, { type: 'read', zone: 'MC1' }, { type: 'confirm' }], loadAssumptions: true, title: 'Industrial · only the search shrinks',
    caption: 'Authorized opening, PN-7310 confirmed. Only the search segment of downtime changes. Diagnosis and repair are untouched. Assumptions are open below.' },

  { world: 'connect', actions: [], title: 'One evidence flow',
    caption: 'If this capability can be validated and deployed economically, the same evidence-to-retrieval approach could serve many physical environments.' },
];
