// Every word on the film page lives here. Facilities, assets and identifiers are fictional.
export const SIM_URL = 'https://claude.ai/artifact/TUcTP9bJbZqM7MdfZxrfad';

export const HERO = {
  eyebrow: 'Omniscia · concept film',
  title: ['What if the physical world', 'could answer a ', 'search', '?'],
  sub: 'Four settings. One search engine. Scroll to play it, or press Play and let it run like a video.',
  queries: ['infusion pump EQ-4471', 'SKU WH-5512 ×4', 'support kit SK-2093', 'coupling PN-7310'],
  note: 'Synthetic concept. Sensing unvalidated. Every step you see is a real run of the demo engine, not an animation of a result.',
};

// One chapter per world. Each beat is one engine action plus the caption shown while it plays.
export const CHAPTERS = [
  {
    world: 'healthcare', label: 'Healthcare equipment', cond: {},
    title: 'The pump is somewhere on this floor.',
    beats: [
      { a: null, cap: 'A nurse needs infusion pump EQ-4471 for a transfer.' },
      { a: { type: 'record' }, cap: 'The log says Bay A1, three hours ago. That is history, not a location.' },
      { a: { type: 'inspect', zone: 'A1' }, cap: 'There is a pump in A1. Same shape. It could still be the wrong one.' },
      { a: { type: 'read', zone: 'A1' }, cap: 'Tag EQ-4417. Wrong unit. The record was stale.' },
      { a: { type: 'scan', zone: 'CART' }, cap: 'A synthetic cue marks a pump-sized region under the drape. A place to check, not an answer.' },
      { a: { type: 'reveal', zone: 'CART' }, cap: 'Lift the drape. It is a permitted cloth cover.' },
      { a: { type: 'inspect', zone: 'CART' }, cap: 'One pump. Identity still unread.' },
      { a: { type: 'read', zone: 'CART' }, cap: 'Tag EQ-4471. It matches.' },
      { a: { type: 'confirm' }, cap: 'Confirmed by inspection. That says nothing about whether it is ready for clinical use.' },
    ],
  },
  {
    world: 'warehouse', label: 'Warehouse & inventory', cond: { targetPresent: false },
    title: 'Four cartons should be in Bin C-14.',
    beats: [
      { a: null, cap: 'A pick exception: 4 × SKU WH-5512 expected in Bin C-14.' },
      { a: { type: 'record' }, cap: 'The WMS says Bin C-14, ten hours ago.' },
      { a: { type: 'inspect', zone: 'C14' }, cap: 'Cartons that look right.' },
      { a: { type: 'read', zone: 'C14' }, cap: 'WH-5521 × 6. Lookalike packaging.' },
      { a: { type: 'reveal', zone: 'T7' }, cap: 'Check the closed tote next to it.' },
      { a: { type: 'inspect', zone: 'T7' }, cap: 'Nothing that fits.' },
      { a: { type: 'flag' }, cap: 'This stock never arrived. More scanning cannot create it. Record a short shipment and move on.' },
    ],
  },
  {
    world: 'defense', label: 'Defense logistics', cond: { targetPresent: false },
    title: 'The manifest says the kit is on the shelf.',
    beats: [
      { a: null, cap: 'An operator needs power support kit SK-2093. Non-weapon, fictional depot.' },
      { a: { type: 'record' }, cap: 'Manifest: available on Shelf 1-A, two days ago.' },
      { a: { type: 'inspect', zone: 'S1A' }, cap: 'A long case on Shelf 1-A.' },
      { a: { type: 'read', zone: 'S1A' }, cap: 'Case SK-2039. A lookalike.' },
      { a: { type: 'inspect', zone: 'S2B' }, cap: 'The neighbouring shelf has no kit-shaped case.' },
      { a: { type: 'correct' }, cap: 'The kit was issued and the record never changed. Correcting the record is admin work, not a recovered item.' },
    ],
  },
  {
    world: 'industrial', label: 'Industrial operations', cond: {},
    title: 'Pump P-2 is down until a part turns up.',
    beats: [
      { a: null, cap: 'The repair needs spare coupling PN-7310.' },
      { a: { type: 'record' }, cap: 'CMMS says one is in Bin B2, three days ago.' },
      { a: { type: 'inspect', zone: 'B2' }, cap: 'A coupling in B2.' },
      { a: { type: 'read', zone: 'B2' }, cap: 'PN-7301. Wrong part.' },
      { a: { type: 'scan', zone: 'MC1' }, cap: 'Scan through the closed metal cabinet: blocked. The demo does not pretend to see through metal.' },
      { a: { type: 'reveal', zone: 'MC1' }, cap: 'Authorized opening instead.' },
      { a: { type: 'inspect', zone: 'MC1' }, cap: 'A coupling inside, identity unread.' },
      { a: { type: 'read', zone: 'MC1' }, cap: 'PN-7310. It matches.' },
      { a: { type: 'confirm' }, cap: 'The repair continues. Only the search part of the downtime got shorter.' },
    ],
  },
];

export const CLOSE = {
  title: ['One evidence flow,', 'four ', 'settings', '.'],
  flow: [
    ['Ask', 'a reference and an identifier'],
    ['Record', 'last seen, always historical'],
    ['Observe', 'look, open, a cue'],
    ['Candidate', 'may still be a lookalike'],
    ['Verify or abstain', 'read the identifier, or say unresolved'],
  ],
  device: 'Handheld concept: a camera for visual memory, a radar module slot and compute. CAD concept, not a tested sensing device.',
  milestone: 'Next: a controlled tabletop test with 10 objects, 3 lookalike pairs and 60 pre-registered searches, scoring right answers, wrong matches and honest abstentions.',
  line: 'If this can be validated and deployed economically, the same evidence-to-retrieval approach could serve many physical environments.',
  sources: [
    ['NHS England, Princess Alexandra Hospital RTLS case study', 'Tagged tracking cut average device search from about an hour to about ten minutes. The existing alternative, not an Omniscia result.'],
    ['NRF National Retail Security Survey 2023', 'US$112.1B retail shrink in FY2022, mostly theft and process error. Context only.'],
    ['GAO-27-108713 (9 Nov 2026)', '~26M F-35 parts worth ~US$31B with incomplete records. The pool value, not a loss.'],
    ['Siemens, True Cost of Downtime 2024', '~US$1.4T a year in unplanned downtime for the 500 biggest companies, all causes. Vendor estimate, not our market.'],
  ],
};
