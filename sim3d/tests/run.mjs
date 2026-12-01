// Plain Node test runner: `node tests/run.mjs`. Writes tests/results.json.
// The engine itself is tested in ../simulator (33 tests). These tests cover the 3D layer, the story and the honesty rules here.
import fs from 'node:fs';
import * as E from '../../simulator/src/engine.js';
import * as F from '../../simulator/src/finance.js';
import { hospital, hospitalInCabinet, withTargetIn, WORLDS, BASE_COND, slotTo3D, zoneBox, unitMount } from '../src/worlds3d.js';
import { overlays } from '../src/overlays.js';
import { BEATS, SOURCES, QUERY_TEXT } from '../src/content.js';

const results = [];
function test(name, fn) { try { fn(); results.push({ name, result: 'pass' }); } catch (e) { results.push({ name, result: 'fail', error: e.message }); } }
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m || 'not equal'}: ${JSON.stringify(a)} vs ${JSON.stringify(b)}`); };
const ok = (c, m) => { if (!c) throw new Error(m || 'assertion failed'); };
const cond = (w, o = {}) => ({ ...E.defaultConditions(w), ...BASE_COND, ...o });
const run = (w, o, acts) => E.runScript(w, cond(w, o), acts);
const REM = [{ type: 'record' }, { type: 'inspect', zone: 'A1' }, { type: 'read', zone: 'A1' }];
const SENSE = [...REM, { type: 'scan', zone: 'CART' }];
const VERIFY = [...SENSE, { type: 'reveal', zone: 'CART' }, { type: 'inspect', zone: 'CART' }, { type: 'read', zone: 'CART' }, { type: 'confirm' }];
const SEEDS = Array.from({ length: 25 }, (_, k) => k * 41 + 3);

// ---------- the deck's floor ----------
test('Hospital floor has exactly the deck zones', () => eq(hospital.zones.map((z) => z.label), ['Bay A1', 'Bay A2', 'Bay A3', 'Storage room', 'Bay B1', 'Bay B2', 'Draped cart', 'Clean utility']));
test('Hero query is EQ-4471, log says Bay A1, lookalikes EQ-4417 and EQ-4741 (same as simulator world)', () => {
  eq(hospital.query.marking, 'EQ-4471'); eq(hospital.record.zone, 'A1'); eq(hospital.fixture.lookalikes.map((l) => l.marking), ['EQ-4417', 'EQ-4741']);
  ok(QUERY_TEXT.includes('EQ-4471'));
});
import healthcare from '../../simulator/src/worlds/healthcare.js';
test('Shared simulator world is not modified by the 3D derivation', () => { eq(healthcare.zones.length, 6); eq(healthcare.version, 'healthcare-1.0.0'); ok(!healthcare.zones.some((z) => z.id === 'STOR')); });

// ---------- the story, through the real engine ----------
test('Remember: record is history, A1 pump is ambiguous until read, then a mismatch (EQ-4417)', () => {
  eq(run(hospital, {}, [{ type: 'record' }]).inference.state, E.STATES.LAST);
  eq(run(hospital, {}, REM.slice(0, 2)).inference.state, E.STATES.VISIBLE);
  const r = run(hospital, {}, REM).inference;
  eq(r.state, E.STATES.NOTFOUND); ok(r.candidates.some((c) => c.marking === 'EQ-4417' && c.markingStatus === 'mismatch'));
});
test('Sense: the draped cart gives an anonymous pump-sized region, not an identity', () => {
  const r = run(hospital, {}, SENSE).inference;
  eq(r.state, E.STATES.REGION); ok(r.regions.some((g) => g.zone === 'CART' && g.compatible)); eq(r.selected, null);
});
test('Verify: lift the drape, read EQ-4471, confirmed', () => {
  const r = run(hospital, {}, VERIFY).inference; eq(r.state, E.STATES.CONFIRMED); eq(r.outcome.kind, 'confirmed');
  ok(r.candidates.find((c) => c.key === r.selected).zone === 'CART');
});
test('Story outcome is the same for every seed (state), only observation ids change', () => {
  for (const seed of SEEDS) eq(run(hospital, { seed }, VERIFY).inference.state, E.STATES.CONFIRMED, `seed ${seed}`);
});
test('Limits: closed metal cabinet blocks the scan and nothing is selected', () => {
  const r = run(hospitalInCabinet, {}, [{ type: 'record' }, { type: 'scan', zone: 'CART' }, { type: 'scan', zone: 'STOR' }]).inference;
  eq(r.state, E.STATES.BLOCKED); eq(r.selected, null); ok(r.blocked.some((b) => b.zone === 'STOR'));
});
test('Limits: absent pump never forces a match and ends unresolved', () => {
  const r = run(hospital, { targetPresent: false }, [...SENSE, { type: 'reveal', zone: 'CART' }, { type: 'inspect', zone: 'CART' }, { type: 'read', zone: 'CART' }, { type: 'flag' }]).inference;
  eq(r.selected, null); eq(r.outcome.kind, 'unresolved');
  const all = []; for (const z of hospital.zones) { if (z.cover) all.push({ type: 'reveal', zone: z.id }); all.push({ type: 'inspect', zone: z.id }, { type: 'read', zone: z.id }, { type: 'scan', zone: z.id }); }
  const r2 = run(hospital, { targetPresent: false }, all).inference; ok(![E.STATES.CONFIRMED, E.STATES.VISIBLE].includes(r2.state), r2.state);
});
test('Limits: two identical pumps are ambiguous until the tag is read', () => {
  eq(run(hospital, { unseenMove: false }, [{ type: 'inspect', zone: 'A1' }]).inference.state, E.STATES.AMBIG);
  eq(run(hospital, { unseenMove: false }, [{ type: 'inspect', zone: 'A1' }, { type: 'read', zone: 'A1' }]).inference.state, E.STATES.VISIBLE);
});
test('Drape is a permitted soft cover; metal barrier on the cart blocks', () => {
  eq(E.barrierFor(hospital, cond(hospital), 'CART'), 'permitted');
  eq(run(hospital, { barrier: 'metal' }, [{ type: 'scan', zone: 'CART' }]).inference.state, E.STATES.BLOCKED);
});

// ---------- honesty: overlays only see inference ----------
test('Inference input holds no truth fields (hospital and variants)', () => {
  for (const w of [hospital, hospitalInCabinet, withTargetIn(hospital, 'B2')]) {
    const txt = JSON.stringify(E.inferenceInput(w, run(w, {}, VERIFY).session));
    for (const bad of ['"tid"', '"role"', 'target', 'lookalike', '"absent"', '"unseenMove"', '"instances"']) ok(!txt.includes(bad), `${w.version} leaks ${bad}`);
  }
});
test('overlays() source never touches truth', () => {
  const s = fs.readFileSync(new URL('../src/overlays.js', import.meta.url), 'utf8');
  for (const bad of ['buildTruth', 'truth', 'fixture', 'instances', 'evaluate']) ok(!s.includes(bad), `overlays.js mentions ${bad}`);
});
test('Renaming hidden ids leaves overlays unchanged', () => {
  const ren = JSON.parse(JSON.stringify(hospital)); ren.fixture.target.tid = 'zz'; ren.fixture.lookalikes.forEach((l, k) => { l.tid = `q${k}`; });
  const a = run(hospital, {}, VERIFY); const b = run(ren, {}, VERIFY);
  eq(overlays(hospital, a.session, a.inference), overlays(ren, b.session, b.inference));
});
test('Overlays contain no percentages or confidence numbers', () => {
  for (const acts of [REM, SENSE, VERIFY]) { const r = run(hospital, {}, acts); ok(!/%|confiden|probab/i.test(JSON.stringify(overlays(hospital, r.session, r.inference)))); }
});
test('Sense overlay is an anonymous region at the cart, with no tag text', () => {
  const r = run(hospital, {}, SENSE); const ov = overlays(hospital, r.session, r.inference);
  const reg = ov.items.find((i) => i.kind === 'region'); ok(reg && reg.zone === 'CART'); ok(!reg.text.includes('EQ-'), 'region must not name a tag');
});
test('Revealed covers come from the session (observable), not truth', () => {
  const r = run(hospital, {}, VERIFY); eq(overlays(hospital, r.session, r.inference).revealed, ['CART']);
});

// ---------- 3D layout ----------
test('Every zone in every world has a box, a wall mount and in-bounds slots', () => {
  for (const w of Object.values(WORLDS)) for (const z of w.zones) {
    const b = zoneBox(w, z.id); const m = unitMount(w, z.id); ok(b.w > 2 && b.d > 2, `${w.id}/${z.id} size`); ok(m.y > 2, 'mounted high');
    for (let k = 0; k < 4; k++) { const p = slotTo3D(w, z.id, k); ok(p.x >= b.x0 - 0.01 && p.x <= b.x1 + 0.01 && p.z >= b.z0 - 0.01 && p.z <= b.z1 + 0.01, `${w.id}/${z.id} slot ${k} out of zone`); }
  }
});
test('Sandbox placement: target can be put in any hospital zone and the run stays honest', () => {
  for (const z of hospital.zones) {
    const w = withTargetIn(hospital, z.id); const t = E.buildTruth(w, cond(w)); ok(t.instances.some((i) => i.role === 'target' && i.zone === z.id), z.id);
    const r = run(w, {}, [{ type: 'record' }, { type: 'scan', zone: z.id }]).inference; ok(r.selected === null, 'a scan alone never selects');
  }
});
test('Other worlds keep their simulator semantics (defense correct ≠ recover, industrial metal blocks)', () => {
  eq(run(WORLDS.defense, { targetPresent: false }, [{ type: 'correct' }]).inference.outcome.kind, 'corrected');
  eq(run(WORLDS.industrial, {}, [{ type: 'scan', zone: 'MC1' }]).inference.state, E.STATES.BLOCKED);
});

// ---------- economics (deck) ----------
test('Deck storeroom example = CAD 24,000 (8 × 12 × 0.5 × 0.5 h × CAD 1,000)', () => eq(F.downtimeOpportunity(WORLDS.industrial.finance.illustrative).gross, 24000));
test('Hospital labour example = CAD 11,700', () => eq(F.laborCapacity(WORLDS.hospital.finance.illustrative).gross, 11700));
test('Unknown price → ROI unknown, not zero', () => ok(!F.netAndPayback(24000, F.emptyCosts()).netAvailable));

// ---------- copy and sources ----------
test('Copy rules: no em dashes, no banned words', () => {
  for (const f of ['content.js', 'main.js', 'scene.js', 'overlays.js', 'worlds3d.js']) {
    const s = fs.readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
    ok(!s.includes('—'), `${f} em dash`); for (const w of ['unlock', 'seamless', 'elevate', 'revolutioniz']) ok(!new RegExp(w, 'i').test(s), `${f} uses ${w}`);
  }
});
test('Every source says what it is NOT', () => { for (const [id, s] of Object.entries(SOURCES)) ok(s.notThis && s.notThis.length > 10, id); });
test('Guided story has 8 beats in deck order', () => eq(BEATS.map((b) => b.id), ['need', 'without', 'ask', 'remember', 'sense', 'verify', 'limits', 'expand']));

const pass = results.filter((r) => r.result === 'pass').length;
fs.writeFileSync(new URL('./results.json', import.meta.url), JSON.stringify({ ranAt: new Date().toISOString(), engine: E.ENGINE_VERSION, pass, fail: results.length - pass, results }, null, 2));
for (const r of results) console.log(`${r.result === 'pass' ? 'PASS' : 'FAIL'}  ${r.name}${r.error ? `\n      ${r.error}` : ''}`);
console.log(`\n${pass}/${results.length} passed`);
process.exit(pass === results.length ? 0 : 1);
