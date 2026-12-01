// Every word in the 3D simulator. Matched to the team's final deck. No invented numbers, customers or results.
import { SOURCES as BASE } from '../../simulator/src/worlds/sources.js';

export const LINKS = { waitlist: 'https://omniscia-waitlist.vercel.app/?src=sim3d', waitlistLabel: 'omniscia-waitlist.vercel.app' };
export const CHIP = 'Synthetic concept · sensing unvalidated';
export const VISION = 'Product vision. Each step is something we are testing, not proven yet.';
export const IDEA = [
  { k: 'Ask', t: 'Type what you need.' },
  { k: 'Remember', t: 'Where it was last seen.' },
  { k: 'Sense', t: 'Look past what\'s in the way.' },
  { k: 'Verify', t: 'Point you to the right spot.' },
];

// Source register: the shared one (simulator/src/worlds/sources.js), with the deck's exact wording added where the deck is more specific.
export const SOURCES = {
  ...BASE,
  H1: { ...BASE.H1, claim: `${BASE.H1.claim} Tagging 298 devices took 4 people 2 weeks.` },
  I1b: { ...BASE.I1b, claim: 'More than 75% of 201 maintenance leaders report 10 to 30% extra downtime tied to missing or wrong parts and information.', notThis: `${BASE.I1b.notThis} Vendor-sponsored survey.` },
};

export const QUERY_TEXT = 'Where\'s pump EQ-4471?';

// ---------- guided story: 8 beats ----------
// title: [before, italic word, after]. say: what Rachel says (also in README).
export const BEATS = [
  {
    id: 'need', short: 'The need', eyebrow: '1 · Hospital floor · a transfer is waiting',
    title: ['A nurse needs pump ', 'EQ-4471', '.'],
    body: 'A patient transfer needs infusion pump EQ-4471. The equipment log says it was returned to Bay A1, three hours ago.',
    say: 'This is a hospital floor. A nurse needs infusion pump EQ-4471 for a transfer. The log says it went back to Bay A1, three hours ago.',
  },
  {
    id: 'without', short: 'Today', eyebrow: '2 · Today, without Omniscia',
    title: ['Walk, look, walk ', 'back', '.'],
    body: 'Not in A1. So you walk the bays and check the same places twice. Tags help, but they only find what you tagged.',
    say: 'Today you walk. A1, A2, A3, back to A1 in case you missed it. Before one NHS hospital tagged its equipment, the average search was about an hour. Tags cut that, but tagging 298 devices took 4 people 2 weeks, and tags only find what you tagged.',
  },
  {
    id: 'ask', short: 'Ask', eyebrow: '3 · Omniscia · Ask',
    title: ['Ask ', 'once', '.'],
    body: 'One question to the units already mounted in each bay and storage room. No tags on the pump.',
    say: 'With Omniscia, small units are mounted in each bay and storage room: a camera and a radar module in one box, our CAD. You ask once: where\'s pump EQ-4471?',
  },
  {
    id: 'remember', short: 'Remember', eyebrow: '4 · Remember · where it was last seen',
    title: ['Last seen is ', 'history', '.'],
    body: 'The A1 camera remembers a pump there 3 hours ago. There is still a pump in A1, but the same shape is not the same unit. Its tag reads EQ-4417.',
    say: 'First it remembers. The A1 camera saw a pump there three hours ago. But that\'s history, not now. There is a pump in A1, and it looks identical, so it stays ambiguous until the tag is read. The tag says EQ-4417. Not ours. Someone moved our pump without updating the log.',
  },
  {
    id: 'sense', short: 'Sense', eyebrow: '5 · Sense · look past what\'s in the way',
    title: ['Something pump-sized under the ', 'drape', '.'],
    body: 'The unit over the draped cart senses through the cloth: an object the size of a pump. An anonymous return, not an identity. No percentage.',
    say: 'Then it senses. The radar unit over the draped cart looks through the cloth and reports a pump-sized object underneath. It doesn\'t say it\'s our pump, and it doesn\'t make up a confidence score. It\'s a place to check.',
  },
  {
    id: 'verify', short: 'Verify', eyebrow: '6 · Verify · point to the right spot',
    title: ['Ask once. Check ', 'one', ' spot.'],
    body: '1 possible match at the draped cart. Lift the drape, read tag EQ-4471, confirm. Found the right unit. That says nothing about whether it is ready for clinical use.',
    say: 'Then it verifies. One possible match, at the draped cart. Lift the drape, read the tag, EQ-4471, confirmed. Ask once. Check one spot.',
  },
  {
    id: 'limits', short: 'Limits', eyebrow: '7 · Where it says "I don\'t know"',
    title: ['Honest when it ', 'can\'t', ' see.'],
    body: 'Radar passes soft covers like cloth and cardboard. Closed metal blocks it today, so it says blocked, not empty. Metal is next on our roadmap. An absent pump stays unresolved. Two identical pumps need the tag.',
    say: 'And it\'s honest about limits. Today a closed metal cabinet blocks the radar, so it says blocked instead of guessing. Metal is next on our roadmap. If the pump isn\'t on the floor at all, it stays unresolved; it never forces a match. And two identical pumps stay ambiguous until a tag is read.',
  },
  {
    id: 'expand', short: 'Expansion', eyebrow: '8 · Same units, other buildings',
    title: ['From one room to the ', 'world', '.'],
    body: 'The same mounted units in a defense depot, a warehouse and a plant storeroom. Now one room. Next whole buildings. Later a search layer for the world.',
    say: 'The same mounted units work anywhere things drift from their records: a defense depot with non-weapon kits and parts, a warehouse where stock is "in stock" but not found, a plant storeroom where a missing part holds up a repair. Hospitals first. Now one room, next whole buildings, later a search layer for the world.',
  },
];

// Beat 2: the walk (illustrative clock; the benchmark is sourced)
export const WALK = ['Bay A1', 'Bay A2', 'Bay A3', 'Bay B1', 'Bay B2', 'Bay A1 again', 'Clean utility'];

export const MARKETS = [
  { k: 'Hospitals and care', t: 'B2B, first. Mobile equipment that drifts from the log.', src: 'H1', first: true },
  { k: 'Defense logistics', t: 'Non-weapon kits and parts whose records drift.', src: 'D1' },
  { k: 'Warehouses and plants', t: 'Stock and spare parts "in stock" but not found.', src: 'W1b' },
  { k: 'Personal belongings', t: 'Later, B2C.' },
];
export const LADDER = [
  { k: 'Now', t: 'One room' },
  { k: 'Next', t: 'Whole buildings' },
  { k: 'Later', t: 'A search layer for the world' },
];
export const NEXT_STEP = 'Proposed next: a controlled tabletop test with lookalike pairs, soft covers and a metal cabinet, pre-registered. No customer pilot yet.';

// Limits (beat 7), each a live engine run
export const LIMIT_TEXT = {
  metal: { title: 'Closed metal cabinet', say: 'Radar can\'t see through metal. It says blocked, not empty.' },
  absent: { title: 'Pump not on the floor', say: 'Checked the log spot and the cart. Never forces a match. Flagged for follow-up.' },
  twins: { title: 'Two identical pumps', say: 'Same shape, same bay. Ambiguous until a tag is read, then one matches.' },
};

// Economics (deck): illustrative, labelled
export const ECON = {
  storeroom: { title: 'One storeroom (deck example)', text: '8 delays a month × 30 min saved × CAD 1,000/h downtime, half avoidable ≈ CAD 24,000 a year.', src: 'I1b' },
  hospital: { title: 'Hospital search labour', text: 'Equipment searches per week × minutes saved × staff cost. The NHS benchmark is the tagged alternative, not our result.', src: 'H1' },
};

export const TOUR_ZONES = { hospital: 'Hospital floor', defense: 'Defense depot', warehouse: 'Warehouse', industrial: 'Plant storeroom' };
