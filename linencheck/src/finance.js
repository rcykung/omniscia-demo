// LinenCheck value calculator. Local, assumption-based, illustrative.
// Imports nothing, so engine results and source figures cannot flow in by accident.
// Every input is typed by a person or loaded from a labelled preset. Unknown price → ROI unknown, never zero.

export const ITEM_TYPES = ['denture', 'hearing', 'glasses', 'phone', 'equipment', 'sharp'];
export const ITEM_LABEL = { denture: 'Dentures', hearing: 'Hearing aids', glasses: 'Glasses', phone: 'Phones', equipment: 'Pumps and monitors', sharp: 'Sharps' };

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const round2 = (n) => Math.round(n * 100) / 100;

export const SCALAR_KEYS = ['beds', 'bagsPerBedDay', 'itemsPer1000Bags', 'captureRate', 'neverBackShare', 'searchMinPerItem', 'staffHourly', 'sharpInjuryChance', 'sharpInjuryCost'];

export function emptyInputs() {
  const o = Object.fromEntries(SCALAR_KEYS.map((k) => [k, null]));
  o.mix = Object.fromEntries(ITEM_TYPES.map((t) => [t, { share: null, value: t === 'sharp' ? 0 : null }]));
  return o;
}
export function emptyPrice() { return { annualPerStation: null, upfrontPerStation: null, usefulLifeYears: null, stations: 1 }; }

function validate(i) {
  const missing = []; const errors = [];
  for (const k of SCALAR_KEYS) if (i[k] === null || i[k] === undefined || i[k] === '') missing.push(k);
  for (const t of ITEM_TYPES) {
    const m = i.mix && i.mix[t];
    if (!m || m.share === null || m.share === undefined || m.share === '') missing.push(`mix.${t}.share`);
    if (t !== 'sharp' && (!m || m.value === null || m.value === undefined || m.value === '')) missing.push(`mix.${t}.value`);
  }
  if (missing.length) return { missing, errors };
  for (const k of SCALAR_KEYS) if (!isNum(i[k])) errors.push(`${k} must be a number`);
  for (const t of ITEM_TYPES) { if (!isNum(i.mix[t].share)) errors.push(`${t} share must be a number`); if (t !== 'sharp' && !isNum(i.mix[t].value)) errors.push(`${t} value must be a number`); }
  if (errors.length) return { missing, errors };
  if (i.beds <= 0) errors.push('beds must be positive');
  if (i.bagsPerBedDay < 0) errors.push('bags per bed-day cannot be negative');
  if (i.itemsPer1000Bags < 0) errors.push('items per 1,000 bags cannot be negative');
  for (const k of ['captureRate', 'neverBackShare', 'sharpInjuryChance']) if (i[k] < 0 || i[k] > 1) errors.push(`${k} must be between 0 and 1`);
  if (i.searchMinPerItem < 0 || i.staffHourly < 0 || i.sharpInjuryCost < 0) errors.push('minutes and costs cannot be negative');
  const sum = ITEM_TYPES.reduce((s, t) => s + i.mix[t].share, 0);
  if (ITEM_TYPES.some((t) => i.mix[t].share < 0)) errors.push('shares cannot be negative');
  else if (Math.abs(sum - 1) > 0.011) errors.push(`item mix shares add to ${Math.round(sum * 100)}%, they must add to 100%`);
  if (ITEM_TYPES.some((t) => t !== 'sharp' && i.mix[t].value < 0)) errors.push('values cannot be negative');
  return { missing, errors };
}

// Per unit, per year:
//   bags      = beds × bags per bed-day × 365
//   items     = bags × items per 1,000 bags ÷ 1,000
//   caught_t  = items × share_t × capture rate
//   belongings & equipment value kept = Σ caught_t × value_t × share that never comes back once it leaves
//   sharps injury cost avoided         = caught_sharp × injury chance per sharp × cost per injury
//   search time avoided                = Σ caught_t (not sharps) × minutes per item ÷ 60 × staff hourly cost
export function unitYear(raw) {
  const { missing, errors } = validate(raw);
  if (missing.length) return { ok: false, status: 'unknown', missing };
  if (errors.length) return { ok: false, status: 'error', errors };
  const i = raw;
  const bags = i.beds * i.bagsPerBedDay * 365;
  const items = (bags * i.itemsPer1000Bags) / 1000;
  const caught = Object.fromEntries(ITEM_TYPES.map((t) => [t, items * i.mix[t].share * i.captureRate]));
  const valueKept = ITEM_TYPES.filter((t) => t !== 'sharp').reduce((s, t) => s + caught[t] * i.mix[t].value * i.neverBackShare, 0);
  const sharpsAvoided = caught.sharp * i.sharpInjuryChance * i.sharpInjuryCost;
  const searchMin = ITEM_TYPES.filter((t) => t !== 'sharp').reduce((s, t) => s + caught[t] * i.searchMinPerItem, 0);
  const searchValue = (searchMin / 60) * i.staffHourly;
  const gross = valueKept + sharpsAvoided + searchValue;
  return {
    ok: true, status: 'ok', currency: 'CAD',
    bags: round2(bags), items: round2(items), caught: Object.fromEntries(ITEM_TYPES.map((t) => [t, round2(caught[t])])),
    caughtTotal: round2(items * i.captureRate),
    valueKept: round2(valueKept), sharpsFlagged: round2(caught.sharp), sharpsAvoided: round2(sharpsAvoided),
    searchMin: round2(searchMin), searchValue: round2(searchValue), gross: round2(gross),
    label: 'Gross value per unit per year (illustrative, not cash saved)',
    formula: [
      `bags/yr = ${i.beds} beds × ${i.bagsPerBedDay} × 365 = ${Math.round(bags).toLocaleString('en-CA')}`,
      `items/yr = bags × ${i.itemsPer1000Bags} ÷ 1,000 = ${round2(items)}`,
      `caught = items × share × ${i.captureRate} capture`,
      `kept = Σ caught × value × ${i.neverBackShare} never back`,
      `sharps = caught sharps × ${i.sharpInjuryChance} × CAD ${i.sharpInjuryCost}`,
      `search = Σ caught (no sharps) × ${i.searchMinPerItem} min ÷ 60 × CAD ${i.staffHourly}`,
    ],
  };
}

// Scale a yearly result to a period (week = /52, month = /12).
export function perPeriod(y, period) {
  const f = period === 'week' ? 1 / 52 : period === 'month' ? 1 / 12 : 1;
  if (!y.ok) return y;
  return {
    ...y, period,
    caught: Object.fromEntries(Object.entries(y.caught).map(([k, v]) => [k, round2(v * f)])),
    caughtTotal: round2(y.caughtTotal * f), valueKept: round2(y.valueKept * f), sharpsFlagged: round2(y.sharpsFlagged * f),
    sharpsAvoided: round2(y.sharpsAvoided * f), searchMin: round2(y.searchMin * f), searchValue: round2(y.searchValue * f), gross: round2(y.gross * f),
  };
}

// Net and payback per unit. Unknown price → unavailable (never assumed zero).
export function roi(gross, price = {}) {
  const out = { netAvailable: false, paybackAvailable: false, notes: [] };
  if (!isNum(gross)) { out.notes.push('Gross value unknown.'); return out; }
  const { annualPerStation: a, upfrontPerStation: u, usefulLifeYears: life } = price;
  const stations = isNum(price.stations) && price.stations > 0 ? price.stations : 1;
  for (const [k, v] of Object.entries({ annualPerStation: a, upfrontPerStation: u })) if (isNum(v) && v < 0) { out.error = `${k} cannot be negative.`; return out; }
  if (life !== null && life !== undefined && life !== '' && !(isNum(life) && life > 0)) { out.error = 'Useful life must be a positive number of years.'; return out; }
  if (!isNum(a)) out.notes.push('Price unknown, so ROI is unknown (not zero-cost). Type a hypothetical price to explore.');
  if (!isNum(u)) out.notes.push('Hardware cost unknown.');
  if (isNum(u) && !isNum(life)) out.notes.push('Useful life needed to spread the hardware cost.');
  if (isNum(a) && isNum(u) && isNum(life)) {
    const cost = stations * (a + u / life);
    out.annualCost = round2(cost);
    out.net = round2(gross - cost);
    out.ratio = cost > 0 ? round2(gross / cost) : null;
    out.netAvailable = true;
  }
  if (isNum(a) && isNum(u)) {
    const denom = gross - stations * a;
    if (denom > 0) { out.paybackYears = round2((stations * u) / denom); out.paybackAvailable = true; }
    else out.notes.push('Payback unavailable: yearly value does not exceed the yearly price.');
  }
  return out;
}

// Low / base / high presets. Every value is an ILLUSTRATIVE assumption; content.js says where each comes from.
const MIX = { denture: 0.1, hearing: 0.07, glasses: 0.08, phone: 0.1, equipment: 0.1, sharp: 0.55 };
const VAL = { denture: 900, hearing: 2000, glasses: 300, phone: 600, equipment: 1360, sharp: 0 };
const mix = (vals = VAL) => Object.fromEntries(Object.keys(MIX).map((t) => [t, { share: MIX[t], value: vals[t] }]));
export const PRESETS = {
  low: { beds: 24, bagsPerBedDay: 0.6, itemsPer1000Bags: 5, captureRate: 0.5, neverBackShare: 0.3, searchMinPerItem: 20, staffHourly: 55, sharpInjuryChance: 0.002, sharpInjuryCost: 1030, mix: mix({ ...VAL, denture: 700, hearing: 1500 }) },
  base: { beds: 32, bagsPerBedDay: 0.8, itemsPer1000Bags: 15, captureRate: 0.7, neverBackShare: 0.5, searchMinPerItem: 30, staffHourly: 60, sharpInjuryChance: 0.005, sharpInjuryCost: 1030, mix: mix() },
  high: { beds: 40, bagsPerBedDay: 1.2, itemsPer1000Bags: 40, captureRate: 0.85, neverBackShare: 0.7, searchMinPerItem: 60, staffHourly: 65, sharpInjuryChance: 0.01, sharpInjuryCost: 1030, mix: mix({ ...VAL, hearing: 3000 }) },
};
