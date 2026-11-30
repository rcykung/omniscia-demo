// Local, assumption-based opportunity calculator.
// Never imports sources or engine. Macro figures cannot flow in here.
// Every result is "gross capacity" or "gross opportunity" unless costs are entered.

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

function need(inputs, keys) {
  const missing = keys.filter((k) => inputs[k] === null || inputs[k] === undefined || inputs[k] === '');
  return missing;
}

function checkCurrency(inputs, currency) {
  const errs = [];
  for (const [k, v] of Object.entries(inputs)) {
    if (v && typeof v === 'object' && 'currency' in v && v.currency !== currency) errs.push(`${k} is in ${v.currency}, calculator is ${currency}`);
  }
  return errs;
}
const val = (v) => (v && typeof v === 'object' && 'value' in v ? v.value : v);

// General labor capacity:
// events/period × periods/year × α × (baselineMin − assistedMin)/60 × staff × hourly
export function laborCapacity(raw, currency = 'CAD') {
  const keys = ['events', 'periodsPerYear', 'alpha', 'baselineMin', 'assistedMin', 'staff', 'hourly'];
  const missing = need(raw, keys);
  if (missing.length) return { ok: false, status: 'unknown', missing };
  const cur = checkCurrency(raw, currency);
  if (cur.length) return { ok: false, status: 'error', errors: cur };
  const i = Object.fromEntries(keys.map((k) => [k, val(raw[k])]));
  const errors = [];
  for (const k of keys) if (!isNum(i[k])) errors.push(`${k} must be a number`);
  if (!errors.length) {
    if (i.events < 0) errors.push('events cannot be negative');
    if (i.periodsPerYear <= 0) errors.push('periods per year must be positive');
    if (i.alpha < 0 || i.alpha > 1) errors.push('addressable fraction α must be between 0 and 1');
    if (i.baselineMin < 0 || i.assistedMin < 0) errors.push('minutes cannot be negative');
    if (i.staff <= 0) errors.push('staff per event must be positive');
    if (i.hourly < 0) errors.push('hourly cost cannot be negative');
  }
  if (errors.length) return { ok: false, status: 'error', errors };
  const hoursPerYear = i.events * i.periodsPerYear * i.alpha * ((i.baselineMin - i.assistedMin) / 60) * i.staff;
  const gross = hoursPerYear * i.hourly;
  return {
    ok: true, status: 'ok', currency, gross: round2(gross), hoursPerYear: round2(hoursPerYear),
    negative: gross < 0,
    label: gross < 0 ? 'Negative: the assisted workflow takes longer than today' : 'Gross annual labor capacity (not cash saved)',
    formula: `${i.events} × ${i.periodsPerYear} × ${i.alpha} × (${i.baselineMin} − ${i.assistedMin})/60 × ${i.staff} × ${currency} ${i.hourly}`,
  };
}

// Downtime opportunity: incidents/month × 12 × α × (baselineH − assistedH) × attributable loss/hour
export function downtimeOpportunity(raw, currency = 'CAD') {
  const keys = ['incidents', 'alpha', 'baselineH', 'assistedH', 'lossPerHour'];
  const missing = need(raw, keys);
  if (missing.length) return { ok: false, status: 'unknown', missing };
  const cur = checkCurrency(raw, currency);
  if (cur.length) return { ok: false, status: 'error', errors: cur };
  const i = Object.fromEntries(keys.map((k) => [k, val(raw[k])]));
  const errors = [];
  for (const k of keys) if (!isNum(i[k])) errors.push(`${k} must be a number`);
  if (!errors.length) {
    if (i.incidents < 0) errors.push('incidents cannot be negative');
    if (i.alpha < 0 || i.alpha > 1) errors.push('addressable fraction α must be between 0 and 1');
    if (i.baselineH < 0 || i.assistedH < 0) errors.push('hours cannot be negative');
    if (i.lossPerHour < 0) errors.push('loss per hour cannot be negative');
  }
  if (errors.length) return { ok: false, status: 'error', errors };
  const gross = i.incidents * 12 * i.alpha * (i.baselineH - i.assistedH) * i.lossPerHour;
  return {
    ok: true, status: 'ok', currency, gross: round2(gross), negative: gross < 0,
    label: gross < 0 ? 'Negative: the assisted workflow takes longer than today' : 'Gross annual downtime opportunity (search segment only)',
    formula: `${i.incidents} × 12 × ${i.alpha} × (${i.baselineH} − ${i.assistedH}) h × ${currency} ${i.lossPerHour}/h`,
  };
}

// Net and payback. Unknown price → net unavailable (never assumed zero).
export function netAndPayback(gross, costs = {}) {
  const { upfront, usefulLifeYears, recurring, other } = costs;
  const out = { netAvailable: false, paybackAvailable: false, notes: [] };
  if (!isNum(gross)) { out.notes.push('Gross opportunity unknown.'); return out; }
  if (usefulLifeYears !== null && usefulLifeYears !== undefined && usefulLifeYears !== '' && !(isNum(usefulLifeYears) && usefulLifeYears > 0)) {
    out.error = 'Useful life must be a positive number of years.'; return out;
  }
  for (const [k, v] of Object.entries({ upfront, recurring, other })) {
    if (isNum(v) && v < 0) { out.error = `${k} cost cannot be negative.`; return out; }
  }
  if (!isNum(recurring)) out.notes.push('Recurring price unknown, so net opportunity and ROI are unavailable (not zero-cost).');
  if (!isNum(upfront)) out.notes.push('Upfront hardware/setup cost unknown.');
  if (isNum(upfront) && !isNum(usefulLifeYears)) out.notes.push('Useful life needed to annualize setup.');
  const otherV = isNum(other) ? other : 0;
  if (isNum(recurring) && isNum(upfront) && isNum(usefulLifeYears)) {
    out.annualizedSetup = round2(upfront / usefulLifeYears);
    out.net = round2(gross - out.annualizedSetup - recurring - otherV);
    out.netAvailable = true;
    out.firstYearCash = round2(upfront + recurring + otherV);
  }
  if (isNum(upfront) && isNum(recurring)) {
    const denom = gross - recurring - otherV;
    if (denom > 0) { out.paybackYears = round2(upfront / denom); out.paybackAvailable = true; }
    else out.notes.push('Payback unavailable: annual opportunity does not exceed recurring cost.');
  }
  return out;
}

export function emptyInputs(model) {
  return model === 'downtime'
    ? { incidents: null, alpha: null, baselineH: null, assistedH: null, lossPerHour: null }
    : { events: null, periodsPerYear: null, alpha: null, baselineMin: null, assistedMin: null, staff: null, hourly: null };
}
export function emptyCosts() { return { upfront: null, usefulLifeYears: null, recurring: null, other: null }; }

export function compute(model, inputs, currency = 'CAD') {
  return model === 'downtime' ? downtimeOpportunity(inputs, currency) : laborCapacity(inputs, currency);
}

function round2(n) { return Math.round(n * 100) / 100; }
