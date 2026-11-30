// Plain Node test runner: `node tests/run.mjs`. Writes tests/results.json with pass/fail per test.
import fs from 'node:fs';
import * as E from '../src/engine.js';
import * as F from '../src/finance.js';
import healthcare from '../src/worlds/healthcare.js';
import defense from '../src/worlds/defense.js';
import warehouse from '../src/worlds/warehouse.js';
import industrial from '../src/worlds/industrial.js';

const WORLDS = { healthcare, defense, warehouse, industrial };
const results = [];
function test(name, fn) {
  try { fn(); results.push({ name, result: 'pass' }); }
  catch (e) { results.push({ name, result: 'fail', error: e.message }); }
}
function eq(a, b, msg) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${msg || 'not equal'}: ${JSON.stringify(a)} vs ${JSON.stringify(b)}`); }
function ok(c, msg) { if (!c) throw new Error(msg || 'assertion failed'); }
const cond = (w, o = {}) => ({ ...E.defaultConditions(w), ...o });

const H_HAPPY = [
  { type: 'record' }, { type: 'inspect', zone: 'A1' }, { type: 'read', zone: 'A1' },
  { type: 'scan', zone: 'CART' }, { type: 'reveal', zone: 'CART' }, { type: 'inspect', zone: 'CART' }, { type: 'read', zone: 'CART' },
  { type: 'confirm' },
];

test('Deterministic replay: same seed + actions give identical session and inference', () => {
  const a = E.runScript(healthcare, cond(healthcare), H_HAPPY);
  const b = E.runScript(healthcare, cond(healthcare), H_HAPPY);
  eq(a.session, b.session); eq(a.inference, b.inference);
});

test('Different seed changes observation IDs but not the evidence state', () => {
  const a = E.runScript(healthcare, cond(healthcare), H_HAPPY);
  const b = E.runScript(healthcare, cond(healthcare, { seed: 7 }), H_HAPPY);
  ok(a.session.observations[0].id !== b.session.observations[0].id, 'ids should differ by seed');
  eq(a.inference.state, b.inference.state);
});

test('Inference input contains no truth fields', () => {
  for (const w of Object.values(WORLDS)) {
    const { session } = E.runScript(w, cond(w), [{ type: 'record' }, { type: 'inspect', zone: w.zones[0].id }, { type: 'read', zone: w.zones[0].id }]);
    const txt = JSON.stringify(E.inferenceInput(w, session));
    for (const bad of ['"tid"', '"role"', 'target', 'lookalike', '"absent"', '"unseenMove"', '"instances"']) ok(!txt.includes(bad), `${w.id}: inference input leaks ${bad}`);
  }
});

test('Renaming hidden IDs while keeping observations does not change inference', () => {
  const renamed = structuredClone(healthcare);
  renamed.fixture.target.tid = 'zzz-renamed';
  renamed.fixture.lookalikes.forEach((l, k) => { l.tid = `renamed-${k}`; });
  const a = E.runScript(healthcare, cond(healthcare), H_HAPPY);
  const b = E.runScript(renamed, cond(renamed), H_HAPPY);
  eq(a.inference, b.inference);
});

test('Healthcare happy path ends in "Identity confirmed by inspection" and evaluator agrees', () => {
  const r = E.runScript(healthcare, cond(healthcare), H_HAPPY);
  eq(r.inference.state, E.STATES.CONFIRMED);
  eq(r.inference.outcome.label, 'Identity confirmed by inspection');
  ok(E.evaluate(healthcare, r.truth, r.inference).verdict.startsWith('Selected candidate is the true target'));
});

test('A lookalike without a read identifier stays a candidate that may be wrong', () => {
  const r = E.runScript(healthcare, cond(healthcare), [{ type: 'inspect', zone: 'A1' }]);
  eq(r.inference.state, E.STATES.VISIBLE);
  ok(E.evaluate(healthcare, r.truth, r.inference).verdict.includes('NOT the target'), 'evaluator should flag lookalike');
});

test('Exact lookalikes with identical observations remain ambiguous (no tie-break)', () => {
  const r = E.runScript(healthcare, cond(healthcare, { unseenMove: false }), [{ type: 'inspect', zone: 'A1' }]);
  eq(r.inference.state, E.STATES.AMBIG); eq(r.inference.selected, null);
});

test('Last-seen record never updates after an unseen move', () => {
  const r = E.runScript(healthcare, cond(healthcare), H_HAPPY);
  eq(r.inference.lastSeen.zone, 'A1');
});

test('Metal barrier scan is blocked and abstains', () => {
  const r = E.runScript(industrial, cond(industrial), [{ type: 'scan', zone: 'MC1' }]);
  eq(r.inference.state, E.STATES.BLOCKED); eq(r.inference.candidates.length, 0); eq(r.inference.selected, null);
});

test('Unknown barrier scan is unsupported and abstains', () => {
  const r = E.runScript(healthcare, cond(healthcare, { barrier: 'unknown' }), [{ type: 'scan', zone: 'CART' }]);
  eq(r.inference.state, E.STATES.BLOCKED); eq(r.inference.regions.length, 0);
});

test('Absent target never forces a match, even after inspecting everything twice', () => {
  for (const w of Object.values(WORLDS)) {
    const acts = [];
    for (const z of w.zones) { if (z.cover) acts.push({ type: 'reveal', zone: z.id }); acts.push({ type: 'inspect', zone: z.id }, { type: 'read', zone: z.id }, { type: 'scan', zone: z.id }); }
    const r = E.runScript(w, cond(w, { targetPresent: false, budget: 99 }), [...acts, ...acts]);
    ok(![E.STATES.CONFIRMED, E.STATES.VISIBLE].includes(r.inference.state), `${w.id} state ${r.inference.state}`);
    eq(r.inference.selected, null, `${w.id} selected`);
    ok(r.inference.elsewhere, 'unknown/elsewhere must remain');
  }
});

test('Repeated scans return the same observation and do not inflate evidence', () => {
  const one = E.runScript(healthcare, cond(healthcare), [{ type: 'scan', zone: 'CART' }]);
  const three = E.runScript(healthcare, cond(healthcare), [{ type: 'scan', zone: 'CART' }, { type: 'scan', zone: 'CART' }, { type: 'scan', zone: 'CART' }]);
  eq(three.session.observations.length, 1);
  eq(three.inference.regions.length, one.inference.regions.length);
  ok(three.session.actions[1].duplicate && three.session.actions[2].duplicate, 'duplicates flagged');
});

test('Tracking loss suspends anchors; re-localize restores them', () => {
  const w = healthcare; const t = E.buildTruth(w, cond(w));
  let s = E.createSession(w, cond(w));
  s = E.act(w, t, s, { type: 'inspect', zone: 'A1' });
  s = E.act(w, t, s, { type: 'lose-tracking' });
  let inf = E.infer(E.inferenceInput(w, s));
  eq(inf.state, E.STATES.LOST); eq(inf.selected, null);
  s = E.act(w, t, s, { type: 'inspect', zone: 'A2' });
  eq(s.observations[s.observations.length - 1].result, 'tracking-lost');
  s = E.act(w, t, s, { type: 'relocalize' });
  inf = E.infer(E.inferenceInput(w, s));
  eq(inf.state, E.STATES.VISIBLE);
});

test('Confirm is disabled unless a read identifier matches', () => {
  const r = E.runScript(healthcare, cond(healthcare), [{ type: 'inspect', zone: 'A1' }]);
  const c = E.availableActions(healthcare, r.session, r.inference).find((x) => x.type === 'confirm');
  ok(!c.enabled);
});

test('Each world has an unresolved branch (absent → flag)', () => {
  for (const w of Object.values(WORLDS)) {
    const r = E.runScript(w, cond(w, { targetPresent: false }), [{ type: 'record' }, { type: 'inspect', zone: w.record.zone }, { type: 'read', zone: w.record.zone }, { type: 'flag' }]);
    eq(r.inference.outcome.kind, 'unresolved', w.id);
  }
});

test('Defense record correction does not recover an item', () => {
  const r = E.runScript(defense, cond(defense, { targetPresent: false }), [{ type: 'record' }, { type: 'inspect', zone: 'S1A' }, { type: 'read', zone: 'S1A' }, { type: 'correct' }]);
  eq(r.inference.outcome.kind, 'corrected');
  ok(r.inference.outcome.label.includes('no physical recovery'));
  eq(r.inference.selected, null);
});

test('Industrial: scan through metal blocked, authorized opening then read finds the part', () => {
  const r = E.runScript(industrial, cond(industrial), [{ type: 'record' }, { type: 'inspect', zone: 'B2' }, { type: 'read', zone: 'B2' }, { type: 'scan', zone: 'MC1' }, { type: 'reveal', zone: 'MC1' }, { type: 'inspect', zone: 'MC1' }, { type: 'read', zone: 'MC1' }, { type: 'confirm' }]);
  eq(r.inference.outcome.kind, 'confirmed');
  ok(r.inference.blocked.length === 1);
});

test('Warehouse: SKU match carries quantity but no unit identity', () => {
  const r = E.runScript(warehouse, cond(warehouse), [{ type: 'reveal', zone: 'T7' }, { type: 'inspect', zone: 'T7' }, { type: 'read', zone: 'T7' }]);
  const c = r.inference.candidates.find((x) => x.markingStatus === 'match');
  eq(c.qty, 4);
});

test('Observation budget disables sensing actions when used up', () => {
  const r = E.runScript(healthcare, cond(healthcare, { budget: 1 }), [{ type: 'inspect', zone: 'A2' }]);
  const a = E.availableActions(healthcare, r.session, r.inference).find((x) => x.type === 'inspect');
  ok(!a.enabled);
});

// ---------- finance ----------
const H = healthcare.finance.illustrative; const D = defense.finance.illustrative; const W = warehouse.finance.illustrative; const I = industrial.finance.illustrative;
test('Example: healthcare = CAD 11,700', () => eq(F.laborCapacity(H).gross, 11700));
test('Example: defense = CAD 14,400', () => eq(F.laborCapacity(D).gross, 14400));
test('Example: warehouse = CAD 6,720', () => eq(F.laborCapacity(W).gross, 6720));
test('Example: industrial = CAD 24,000', () => eq(F.downtimeOpportunity(I).gross, 24000));
test('Missing inputs → unknown, not zero', () => eq(F.laborCapacity(F.emptyInputs('labor')).status, 'unknown'));
test('Invalid inputs rejected (α > 1, zero periods, negative events)', () => {
  eq(F.laborCapacity({ ...H, alpha: 1.5 }).status, 'error');
  eq(F.laborCapacity({ ...H, periodsPerYear: 0 }).status, 'error');
  eq(F.laborCapacity({ ...H, events: -1 }).status, 'error');
  eq(F.laborCapacity({ ...H, hourly: 'abc' }).status, 'error');
});
test('Currency mismatch rejected', () => eq(F.laborCapacity({ ...H, hourly: { value: 45, currency: 'USD' } }, 'CAD').status, 'error'));
test('Negative time benefit allowed and labelled', () => { const r = F.laborCapacity({ ...H, assistedMin: 25 }); ok(r.gross < 0 && r.negative); });
test('Unknown price → net unavailable, not zero-cost', () => { const n = F.netAndPayback(11700, { upfront: 5000, usefulLifeYears: 3, recurring: null }); ok(!n.netAvailable); });
test('Net and payback with full costs', () => {
  const n = F.netAndPayback(11700, { upfront: 5000, usefulLifeYears: 4, recurring: 3000, other: 700 });
  eq(n.net, 11700 - 1250 - 3000 - 700); eq(n.paybackYears, Math.round((5000 / 8000) * 100) / 100); eq(n.firstYearCash, 8700);
});
test('Payback unavailable when recurring cost exceeds opportunity', () => ok(!F.netAndPayback(1000, { upfront: 5000, usefulLifeYears: 3, recurring: 2000 }).paybackAvailable));
test('Useful life must be positive', () => ok(F.netAndPayback(1000, { upfront: 5000, usefulLifeYears: 0, recurring: 10 }).error));
test('Macro sources cannot flow into finance (finance.js imports nothing)', () => {
  const src = fs.readFileSync(new URL('../src/finance.js', import.meta.url), 'utf8');
  ok(!/^\s*import /m.test(src), 'finance.js must not import anything');
});
test('No world calculator default is pre-filled (starts unknown)', () => {
  for (const w of Object.values(WORLDS)) eq(F.compute(w.finance.model, F.emptyInputs(w.finance.model)).status, 'unknown');
});

const pass = results.filter((r) => r.result === 'pass').length;
fs.writeFileSync(new URL('./results.json', import.meta.url), JSON.stringify({ ranAt: new Date().toISOString(), pass, fail: results.length - pass, results }, null, 2));
for (const r of results) console.log(`${r.result === 'pass' ? 'PASS' : 'FAIL'}  ${r.name}${r.error ? `\n      ${r.error}` : ''}`);
console.log(`\n${pass}/${results.length} passed`);
process.exit(pass === results.length ? 0 : 1);
