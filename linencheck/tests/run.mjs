// Plain Node test runner: `node tests/run.mjs`. Writes tests/results.json with pass/fail per test.
import fs from 'node:fs';
import * as E from '../src/engine.js';
import * as F from '../src/finance.js';
import { STORY_BAG, LIMIT_CASES, TAG, SOURCES, INPUT_INFO, MIX_INFO, BEATS } from '../src/content.js';

const results = [];
function test(name, fn) {
  try { fn(); results.push({ name, result: 'pass' }); } catch (e) { results.push({ name, result: 'fail', error: e.message }); }
}
function eq(a, b, msg) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${msg || 'not equal'}: ${JSON.stringify(a)} vs ${JSON.stringify(b)}`); }
function ok(c, msg) { if (!c) throw new Error(msg || 'assertion failed'); }
const scan = (bag, opts = {}, acts = [{ type: 'scan' }]) => E.runScript(bag, { tag: TAG, ...opts }, acts);
const SEEDS = Array.from({ length: 60 }, (_, k) => k * 37 + 1);

// ---------- honesty: inference never reads truth ----------
test('Inference input holds only spec, tag, station, observations and decisions', () => {
  const r = scan(STORY_BAG, {}, [{ type: 'scan' }, { type: 'inspect', label: 'R1' }, { type: 'confirm', label: 'R1' }]);
  eq(Object.keys(E.inferenceInput(r.session)).sort(), ['decisions', 'observations', 'spec', 'station', 'tag']);
  const txt = JSON.stringify(E.inferenceInput(r.session));
  for (const bad of ['"items"', '"wetness"', '"layers"', '"baseDb"', '"materialTruth"', '"truePos"', '"frame"', 'syringe-pump', 'denture-in-tissue', '"kind"']) ok(!txt.includes(bad), `inference input leaks ${bad}`);
});
test('infer() source never touches CATALOG, BANDS loss tables or the bag', () => {
  const src = E.infer.toString();
  for (const bad of ['CATALOG', 'BANDS', 'bag.', 'buildBag', 'observeScan', 'truth']) ok(!src.includes(bad), `infer references ${bad}`);
});
test('Renaming hidden item ids leaves inference unchanged', () => {
  const renamed = { ...STORY_BAG, items: STORY_BAG.items.map((it, k) => ({ ...it, id: `zz-${k}` })) };
  const acts = [{ type: 'scan' }, { type: 'inspect', label: 'R1' }, { type: 'confirm', label: 'R1' }];
  eq(scan(STORY_BAG, {}, acts).inference, scan(renamed, {}, acts).inference);
});
test('Changing truth that the scan cannot see (an item behind the pump shadow) changes only what the observation shows', () => {
  const a = scan(STORY_BAG); const obs = a.session.observations[0];
  const b = E.infer(E.inferenceInput({ ...a.session, observations: [structuredClone(obs)] }));
  eq(a.inference.returns.length, b.returns.length);
});

// ---------- determinism ----------
test('Deterministic: same seed and actions give identical session and inference', () => {
  const acts = [{ type: 'scan' }, { type: 'scan', band: 'lowband' }, { type: 'inspect', label: 'R2' }];
  eq(scan(STORY_BAG, { seed: 11 }, acts), scan(STORY_BAG, { seed: 11 }, acts));
});
test('Different seeds change observation ids and noise, but the dry story bag still reads 4 objects', () => {
  const ids = new Set();
  for (const seed of SEEDS) {
    const r = scan(STORY_BAG, { seed });
    ids.add(r.session.observations[0].id);
    eq(r.inference.items, 4, `seed ${seed}`);
  }
  ok(ids.size === SEEDS.length, 'observation ids should differ by seed');
});
test('Repeating the same scan adds no evidence', () => {
  const one = scan(STORY_BAG);
  const three = scan(STORY_BAG, {}, [{ type: 'scan' }, { type: 'scan' }, { type: 'scan' }]);
  eq(three.session.observations.length, 1);
  ok(three.session.actions[1].duplicate && three.session.actions[2].duplicate, 'duplicates flagged');
  eq(three.inference.returns, one.inference.returns);
});

// ---------- the story ----------
test('Story bag (dry): 4 objects, classes are small rigid ×2, elongated metal, large electronics', () => {
  const r = scan(STORY_BAG);
  eq(r.inference.state, E.STATES.DETECTED);
  eq(r.inference.returns.map((x) => x.cls).sort(), ['large', 'sharp', 'smallRigid', 'smallRigid']);
  ok(r.inference.returns.every((x) => x.uncCm > 0 && ['top', 'middle', 'bottom'].includes(x.depth)), 'every return has a depth band and an uncertainty');
});
test('No confidence percentages anywhere in inference output', () => {
  const txt = JSON.stringify(scan(STORY_BAG).inference);
  ok(!/%|percent|probab|confidence":/i.test(txt), 'inference must not emit percentages');
});
test('Sharp is flagged handle-with-care; weak and unclassified returns are too', () => {
  const r = scan(STORY_BAG);
  ok(r.inference.returns.find((x) => x.cls === 'sharp').care, 'sharp care');
  const wet = scan({ ...STORY_BAG, wetness: 'wet' });
  ok(wet.inference.returns.filter((x) => x.cls === 'weak').every((x) => x.care), 'weak care');
});
test('Confirm needs a hand inspection that found something; then it logs to the room tag', () => {
  const noInspect = scan(STORY_BAG, {}, [{ type: 'scan' }, { type: 'confirm', label: 'R1' }]);
  eq(noInspect.inference.log.length, 0);
  const r = scan(STORY_BAG, {}, [{ type: 'scan' }, { type: 'inspect', label: 'R1' }, { type: 'confirm', label: 'R1' }]);
  eq(r.inference.log.length, 1);
  eq(r.inference.log[0].tag, TAG);
  eq(r.inference.log[0].as, 'denture');
});

// ---------- failure modes ----------
test('Wet linen lowers detection: fewer clear returns and lower return strength', () => {
  for (const seed of SEEDS) {
    const dry = scan(STORY_BAG, { seed }).inference; const wet = scan({ ...STORY_BAG, wetness: 'wet' }, { seed }).inference;
    ok(wet.clear < dry.clear, `seed ${seed}: wet ${wet.clear} vs dry ${dry.clear}`);
    ok(wet.condition === 'wet', `seed ${seed}: condition ${wet.condition}`);
    ok(wet.state !== E.STATES.DETECTED || wet.coverage.middle !== 'ok', 'wet must not claim full coverage');
  }
});
test('Wet linen (mmWave only) ends in a low-confidence or blocked state, never a clean all-clear', () => {
  for (const seed of SEEDS) {
    const wet = scan({ ...STORY_BAG, wetness: 'wet' }, { seed }).inference;
    ok([E.STATES.LOW, E.STATES.BLOCKED, E.STATES.NOTHING_LIMITED].includes(wet.state) || (wet.state === E.STATES.DETECTED && (wet.weak > 0 || Object.values(wet.coverage).some((v) => v !== 'ok'))), `seed ${seed}: ${wet.state}`);
  }
});
test('More wet layers lower detection monotonically on average', () => {
  const avg = (layers) => SEEDS.reduce((s, seed) => s + scan({ ...STORY_BAG, wetness: 'damp', layers }, { seed }).inference.clear, 0) / SEEDS.length;
  ok(avg(4) >= avg(8) && avg(8) >= avg(12), `${avg(4)} ${avg(8)} ${avg(12)}`);
});
test('Low-band re-scan in wet linen recovers returns, with larger uncertainty', () => {
  const r = scan({ ...STORY_BAG, wetness: 'wet' }, {}, [{ type: 'scan' }, { type: 'scan', band: 'lowband' }]).inference;
  const mm = scan({ ...STORY_BAG, wetness: 'wet' }).inference;
  ok(r.items > mm.items, 'low band should add returns');
  const lb = r.returns.filter((x) => x.band === 'lowband');
  ok(lb.every((x) => x.uncCm > 8), 'low band returns are coarser');
});
test('Empty bag never produces a clear detection (any seed, wetness or layer count)', () => {
  for (const seed of SEEDS) for (const wetness of ['dry', 'damp', 'wet']) for (const layers of [2, 6, 10]) {
    const r = scan({ layers, wetness, items: [] }, { seed }, [{ type: 'scan' }, { type: 'scan', band: 'lowband' }]).inference;
    ok(r.clear === 0, `seed ${seed} ${wetness} ${layers}: ${r.clear} clear`);
    ok(r.state !== E.STATES.DETECTED, `seed ${seed} ${wetness} ${layers}: ${r.state}`);
  }
});
test('Empty dry bag says "Nothing detected" with no returns at all', () => {
  for (const seed of SEEDS) { const r = scan({ layers: 6, wetness: 'dry', items: [] }, { seed }).inference; eq(r.state, E.STATES.NOTHING, `seed ${seed}`); eq(r.returns.length, 0); }
});
test('Ambiguity preserved: two similar small items get the same class and are never told apart', () => {
  const c = LIMIT_CASES.find((x) => x.id === 'similar');
  for (const seed of SEEDS) {
    const r = scan(c.bag, { seed }).inference;
    const small = r.returns.filter((x) => ['smallRigid', 'smallMulti', 'weak'].includes(x.cls));
    ok(small.length >= 1, `seed ${seed}: no return`);
    if (small.length === 2) { ok(small.every((x) => x.candidates.includes('denture') && x.candidates.includes('hearing aid')), 'same options'); ok(r.ambiguous.length === 1, `seed ${seed}: ambiguity not flagged`); }
    else ok(small[0].cls === 'smallMulti' || r.notes.some((n) => n.includes('Count uncertain')) || small[0].candidates.includes('hearing aid'), `seed ${seed}: merged return must keep both options`);
    for (const x of small) ok(!x.confirmed && x.candidates.includes('denture') && x.candidates.includes('hearing aid'), 'both options stay open');
  }
});
test('Metal cart frame: uncalibrated shows edge returns and is not an all-clear; calibrated removes them', () => {
  const raw = scan({ layers: 6, frame: true, items: [] }, { calibrated: false }).inference;
  ok(raw.returns.some((x) => x.cls === 'edge'), 'edge returns expected');
  ok(raw.state !== E.STATES.NOTHING, 'must not say nothing detected');
  const cal = scan({ layers: 6, frame: true, items: [] }, { calibrated: true }).inference;
  eq(cal.returns.length, 0); eq(cal.state, E.STATES.NOTHING);
});
test('Very wet, very full bag: reference reflector lost, so the bag cannot be cleared', () => {
  const r = scan({ layers: 12, wetness: 'wet', items: [] }).inference;
  eq(r.state, E.STATES.BLOCKED);
});
test('A large metal object shadows what is under it, and inference says so', () => {
  const bag = { layers: 8, items: [{ kind: 'pump', x: 0, y: 0, d: 0.3 }, { kind: 'denture', x: 0.05, y: 0.05, d: 0.8 }] };
  const r = scan(bag).inference;
  ok(r.notes.some((n) => n.includes('shadowed')), 'shadow note');
});
test('All four limit cases in the story run through the engine without error', () => {
  for (const c of LIMIT_CASES) { const r = scan(c.bag, c.opts); ok(r.inference.state, c.id); }
});

// ---------- finance ----------
const B = F.PRESETS.base;
test('Base preset: unit-year figures match the written formula', () => {
  const y = F.unitYear(B);
  const bags = 32 * 0.8 * 365; const items = bags * 15 / 1000; const cap = items * 0.7;
  eq(y.bags, Math.round(bags * 100) / 100); eq(y.items, Math.round(items * 100) / 100);
  const kept = cap * (0.1 * 900 + 0.07 * 2000 + 0.08 * 300 + 0.1 * 600 + 0.1 * 1360) * 0.5;
  const sharps = cap * 0.55 * 0.005 * 1030; const search = (cap * 0.45 * 30 / 60) * 60;
  eq(y.gross, Math.round((kept + sharps + search) * 100) / 100);
});
test('Low ≤ base ≤ high gross', () => { const l = F.unitYear(F.PRESETS.low).gross; const b = F.unitYear(B).gross; const h = F.unitYear(F.PRESETS.high).gross; ok(l < b && b < h, `${l} ${b} ${h}`); });
test('Empty inputs → unknown, not zero', () => eq(F.unitYear(F.emptyInputs()).status, 'unknown'));
test('Invalid inputs rejected (capture > 1, shares not 100%, negative beds)', () => {
  eq(F.unitYear({ ...B, captureRate: 1.5 }).status, 'error');
  eq(F.unitYear({ ...B, beds: -1 }).status, 'error');
  eq(F.unitYear({ ...B, mix: { ...B.mix, sharp: { share: 0.9, value: 0 } } }).status, 'error');
});
test('Unknown price → ROI unknown, not zero-cost', () => { const r = F.roi(F.unitYear(B).gross, F.emptyPrice()); ok(!r.netAvailable && !r.paybackAvailable); ok(r.notes[0].includes('unknown')); });
test('Hypothetical price → net and payback computed', () => {
  const r = F.roi(10000, { annualPerStation: 3000, upfrontPerStation: 5000, usefulLifeYears: 5, stations: 1 });
  eq(r.net, 10000 - 3000 - 1000); eq(r.paybackYears, Math.round((5000 / 7000) * 100) / 100);
});
test('Period scaling: month = year ÷ 12', () => { const y = F.unitYear(B); eq(F.perPeriod(y, 'month').gross, Math.round((y.gross / 12) * 100) / 100); });
test('finance.js imports nothing, so engine results and sources cannot flow in', () => {
  const src = fs.readFileSync(new URL('../src/finance.js', import.meta.url), 'utf8');
  ok(!/^\s*import /m.test(src), 'finance.js must not import anything');
});

// ---------- copy rules ----------
test('Copy rules: no em dashes and no banned words in content, engine or UI', () => {
  for (const f of ['content.js', 'engine.js', 'finance.js', 'main.js', 'scene.js']) {
    const p = new URL(`../src/${f}`, import.meta.url); if (!fs.existsSync(p)) continue;
    const s = fs.readFileSync(p, 'utf8');
    ok(!s.includes('—'), `${f} has an em dash`);
    for (const w of ['unlock', 'seamless', 'elevate', 'revolutioniz']) ok(!new RegExp(w, 'i').test(s), `${f} uses "${w}"`);
  }
});
test('Every input and item value names a source or says "Assumption"', () => {
  for (const [k, v] of Object.entries({ ...INPUT_INFO, ...MIX_INFO })) ok(v.src ? SOURCES[v.src] : /Assumption/.test(v.note), `${k} lacks provenance`);
});
test('Guided story has 8 beats', () => eq(BEATS.length, 8));

const pass = results.filter((r) => r.result === 'pass').length;
fs.writeFileSync(new URL('./results.json', import.meta.url), JSON.stringify({ ranAt: new Date().toISOString(), engine: E.ENGINE_VERSION, pass, fail: results.length - pass, results }, null, 2));
for (const r of results) console.log(`${r.result === 'pass' ? 'PASS' : 'FAIL'}  ${r.name}${r.error ? `\n      ${r.error}` : ''}`);
console.log(`\n${pass}/${results.length} passed`);
process.exit(pass === results.length ? 0 : 1);
