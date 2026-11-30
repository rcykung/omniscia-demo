// Optional media slots. The simulator is fully functional with every slot empty.
// To add a clip: put the approved file in /assets, set `file` and fill in provenance, then set approved: true.
// Media is atmosphere only: it never changes evidence, model parameters or finances.
export const MEDIA = [
  { id: 'healthcare-establish', world: 'healthcare', role: 'establishing clip (3–5 s)', file: null, poster: null, origin: 'missing', prompt: null, model: null, approved: false },
  { id: 'depot-establish', world: 'defense', role: 'establishing clip (3–5 s)', file: null, poster: null, origin: 'missing', prompt: null, model: null, approved: false },
  { id: 'warehouse-establish', world: 'warehouse', role: 'establishing clip (3–5 s)', file: null, poster: null, origin: 'missing', prompt: null, model: null, approved: false },
  { id: 'industrial-establish', world: 'industrial', role: 'establishing clip (3–5 s)', file: null, poster: null, origin: 'missing', prompt: null, model: null, approved: false },
  { id: 'concept-device', world: 'connect', role: 'assembled device still', file: 'assets/concept-device.png', poster: null, origin: 'supplied (SolidWorks render)', prompt: null, model: null, approved: true, note: 'CAD concept, not a tested sensing device.' },
];
