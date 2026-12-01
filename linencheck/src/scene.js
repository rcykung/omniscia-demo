// LinenCheck 3D scene: a stylized inpatient unit cutaway with the hamper-lid scan station as the hero.
// The renderer may read truth (what is really in the bag). Return markers come from inference only.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const range = (v, a, b) => clamp((v - a) / (b - a));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const lerp = (a, b, t) => a + (b - a) * t;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function webglAvailable() {
  try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch { return false; }
}

// ---------- palette ----------
const C = {
  ink: '#07080b', bone: '#f4f4f6', amber: '#ffb547',
  floorRoom: '#3b3f49', floorCorr: '#2f323a', floorUtil: '#454a55', slab: '#1a1c22', ground: '#0c0e13',
  wall: '#c9cdd5', wallCap: '#f4f4f6', furn: '#c3c8d1', bed: '#e9ebef', sheet: '#c8d4e2', frame: '#7f8693', metal: '#a9b0bb',
  graphite: '#22252c', radome: '#cfd4dc', scrubs: '#7f97ad', evs: '#8d8f9a', skin: '#d9c3ad', patient: '#b9b2a8',
};
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.82, metalness: 0.02, ...o });

// ---------- layout (metres) ----------
export const HAMPER = { x: 4.0, z: 4.0, bottom: 0.14, rim: 0.92, ax: 0.6, az: 0.45 };
const BED_B = V(3.6, 0, -4.3); const BED_A = V(1.5, 0, -4.3);
const TRAY_POS = V(4.62, 0.9, -3.75);
const HEARING_POS = V(3.75, 0.66, -3.85);

export function createScene({ canvas, labelLayer, onPick }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(C.ink);
  scene.fog = new THREE.Fog(C.ink, 60, 420);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;

  const camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.05, 1200);
  camera.position.set(14, 16, 20);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = 0.08;
  controls.minDistance = 0.6; controls.maxDistance = 420; controls.maxPolarAngle = Math.PI * 0.49;
  controls.target.set(0, 0, 0);

  const key = new THREE.DirectionalLight('#ffffff', 1.5);
  key.position.set(12, 22, 14); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 70 });
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
  scene.add(key);
  const rim = new THREE.DirectionalLight('#ffd9a0', 0.55); rim.position.set(-14, 10, -12); scene.add(rim);
  scene.add(new THREE.HemisphereLight('#cdd5e3', '#0b0c10', 0.5));

  const unit = new THREE.Group(); scene.add(unit);
  const pickables = [];
  const info = (obj, title, text, focus) => { obj.traverse((o) => { if (o.isMesh) { o.userData.info = { title, text, focus }; pickables.push(o); } }); };
  const add = (geo, m, x, y, z, parent = unit, shadow = true) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.castShadow = shadow; me.receiveShadow = true; parent.add(me); return me; };
  const box = (w, h, d, color, x, y, z, parent, o) => add(new THREE.BoxGeometry(w, h, d), typeof color === 'string' ? mat(color, o) : color, x, y + h / 2, z, parent);
  const rbox = (w, h, d, r, color, x, y, z, parent, o) => add(new RoundedBoxGeometry(w, h, d, 3, r), typeof color === 'string' ? mat(color, o) : color, x, y + h / 2, z, parent);

  // ---------- ground, slab, floors ----------
  const ground = add(new THREE.PlaneGeometry(900, 900), mat(C.ground, { roughness: 1 }), 0, -0.32, 0, scene, false); ground.rotation.x = -Math.PI / 2;
  box(22.6, 0.3, 12.6, C.slab, 0, -0.3, 0);
  const floorTile = (x0, x1, z0, z1, color) => { const m = add(new THREE.PlaneGeometry(x1 - x0, z1 - z0), mat(color, { roughness: 0.95 }), (x0 + x1) / 2, 0.002, (z0 + z1) / 2, unit, false); m.rotation.x = -Math.PI / 2; return m; };
  for (let k = 0; k < 4; k++) floorTile(-11 + k * 5.5, -11 + (k + 1) * 5.5, -6, -1.1, C.floorRoom);
  floorTile(-11, 11, -1.1, 1.1, C.floorCorr);
  floorTile(-11, -3.5, 1.1, 6, C.floorRoom);
  floorTile(-3.5, 1.5, 1.1, 6, C.floorRoom);
  const soiledFloor = floorTile(1.5, 6.5, 1.1, 6, C.floorUtil);
  floorTile(6.5, 11, 1.1, 6, C.floorRoom);
  info(soiledFloor, 'Soiled utility room', 'Where the linen hamper lives. LinenCheck is a fixed station here: the scanner is built into the hamper lid.', 'hamper');
  // dock + road
  const dock = add(new THREE.PlaneGeometry(8, 3), mat('#15171d', { roughness: 1 }), 4, -0.31, 7.8, scene, false); dock.rotation.x = -Math.PI / 2;
  const road = add(new THREE.PlaneGeometry(240, 6), mat('#12141a', { roughness: 1 }), 100, -0.315, 9.4, scene, false); road.rotation.x = -Math.PI / 2;
  for (let i = 0; i < 30; i++) { const d = add(new THREE.PlaneGeometry(2, 0.12), new THREE.MeshBasicMaterial({ color: '#3a3d45' }), -12 + i * 7, -0.31, 11.6, scene, false); d.rotation.x = -Math.PI / 2; }

  // ---------- walls (cutaway height) ----------
  const wallM = mat(C.wall, { roughness: 0.9 }); const capM = new THREE.MeshBasicMaterial({ color: C.wallCap });
  const wall = (x0, z0, x1, z1, h = 0.62) => {
    const len = Math.hypot(x1 - x0, z1 - z0); const t = 0.12;
    const w = add(new THREE.BoxGeometry(x1 === x0 ? t : len, h, z1 === z0 ? t : len), wallM, (x0 + x1) / 2, h / 2, (z0 + z1) / 2);
    const c = add(new THREE.BoxGeometry(x1 === x0 ? t + 0.01 : len, 0.012, z1 === z0 ? t + 0.01 : len), capM, (x0 + x1) / 2, h + 0.006, (z0 + z1) / 2, unit, false);
    return [w, c];
  };
  const wallGaps = (x0, x1, z, gaps, h) => { let a = x0; for (const [g0, g1] of gaps) { if (g0 > a) wall(a, z, g0, z, h); a = g1; } if (a < x1) wall(a, z, x1, z, h); };
  const wallGapsZ = (z0, z1, x, gaps, h) => { let a = z0; for (const [g0, g1] of gaps) { if (g0 > a) wall(x, a, x, g0, h); a = g1; } if (a < z1) wall(x, a, x, z1, h); };
  wall(-11, -6, 11, -6, 1.5);
  wallGaps(-11, 11, -1.1, [[-7.2, -6.1], [-1.7, -0.6], [3.8, 4.9], [9.3, 10.4]]);
  for (const x of [-5.5, 0, 5.5]) wall(x, -6, x, -1.1);
  wallGapsZ(-6, 6, -11, []);
  wallGapsZ(-6, 6, 11, [[-1.1, 1.1]]);
  wallGaps(-3.5, 11, 1.1, [[-1.6, -0.5], [3.3, 4.6], [7.6, 9.6]]);
  for (const x of [-3.5, 1.5, 6.5]) wall(x, 1.1, x, 6);
  wallGaps(-11, 11, 6, [[2.9, 4.6]]);

  // ---------- furniture ----------
  const furn = new THREE.Group(); unit.add(furn);
  function bed(pos, { withSheets = true, patient = false } = {}) {
    const g = new THREE.Group(); g.position.copy(pos); furn.add(g);
    box(1.0, 0.36, 2.1, C.frame, 0, 0.12, 0, g, { metalness: 0.4, roughness: 0.5 });
    for (const [dx, dz] of [[-0.42, -0.95], [0.42, -0.95], [-0.42, 0.95], [0.42, 0.95]]) box(0.06, 0.12, 0.06, '#555b66', dx, 0, dz, g);
    rbox(0.94, 0.14, 2.0, 0.05, C.bed, 0, 0.48, 0, g);
    box(1.04, 0.62, 0.06, C.furn, 0, 0.2, -1.06, g);
    rbox(0.6, 0.1, 0.32, 0.04, '#ffffff', 0, 0.62, -0.78, g);
    for (const s of [-1, 1]) box(0.03, 0.14, 0.9, C.metal, s * 0.5, 0.62, -0.2, g, { metalness: 0.6, roughness: 0.35 });
    let sheet = null;
    if (withSheets) { sheet = rbox(0.98, 0.05, 1.5, 0.025, C.sheet, 0, 0.6, 0.22, g); }
    if (patient) { const p = person(C.patient, true); p.position.set(0, 0.66, 0.05); p.rotation.x = -Math.PI / 2; p.position.y = 0.72; g.add(p); }
    return { g, sheet };
  }
  function person(color, lying = false) {
    const g = new THREE.Group(); const m = mat(color, { roughness: 0.7 });
    const legs = add(new THREE.CapsuleGeometry(0.11, 0.62, 4, 10), m, 0, 0.42, 0, g); legs.scale.x = 1.35;
    const body = add(new THREE.CapsuleGeometry(0.17, 0.42, 4, 12), m, 0, 1.12, 0, g);
    const head = add(new THREE.SphereGeometry(0.11, 18, 14), mat(C.skin, { roughness: 0.6 }), 0, 1.6, 0, g);
    void body; void head; if (lying) g.scale.setScalar(0.92);
    return g;
  }
  function chair(x, z, rot = 0) { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot; furn.add(g); rbox(0.55, 0.12, 0.55, 0.04, '#6b7280', 0, 0.42, 0, g); rbox(0.55, 0.55, 0.1, 0.04, '#6b7280', 0, 0.5, -0.24, g); for (const s of [-1, 1]) box(0.06, 0.42, 0.5, '#4b505b', s * 0.25, 0, 0, g); return g; }
  function bedside(x, z) { const g = new THREE.Group(); g.position.set(x, 0, z); furn.add(g); rbox(0.45, 0.72, 0.45, 0.03, C.furn, 0, 0, 0, g); return g; }
  function overbed(x, z) { const g = new THREE.Group(); g.position.set(x, 0, z); furn.add(g); box(0.05, 0.84, 0.05, C.metal, 0.3, 0, 0, g, { metalness: 0.6 }); box(0.5, 0.04, 0.55, '#59606b', 0.3, 0, 0, g); rbox(0.38, 0.03, 0.8, 0.012, C.furn, 0, 0.84, 0, g); return g; }
  function tray(parent, x, y, z) {
    const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g);
    rbox(0.34, 0.02, 0.44, 0.008, '#d9d2c3', 0, 0, 0, g);
    add(new THREE.CylinderGeometry(0.1, 0.085, 0.02, 28), mat('#ffffff'), 0.04, 0.03, 0.06, g);
    add(new THREE.CylinderGeometry(0.035, 0.03, 0.08, 18), mat('#e9ebef'), -0.1, 0.06, -0.13, g);
    return g;
  }

  // rooms 1, 2, 4 (one or two beds each)
  for (const [x, p] of [[-9.3, true], [-7.2, false], [-3.8, true], [7.2, true], [9.4, false]]) { bed(V(x, 0, -4.3), { patient: p }); bedside(x - 0.8, -5.55); }
  // room 2: IV pole with a syringe pump (the one that ends up in the linen)
  const ivPole = new THREE.Group(); ivPole.position.set(-2.6, 0, -3.2); furn.add(ivPole);
  add(new THREE.CylinderGeometry(0.015, 0.015, 1.9, 10), mat(C.metal, { metalness: 0.7, roughness: 0.3 }), 0, 0.95, 0, ivPole);
  add(new THREE.CylinderGeometry(0.28, 0.28, 0.03, 5), mat('#4b505b'), 0, 0.03, 0, ivPole);
  const poleSlot = rbox(0.28, 0.12, 0.14, 0.02, '#e3e6eb', 0.12, 1.05, 0, ivPole);
  info(ivPole, 'Room 2 · IV pole', 'Syringe pumps clip onto poles and beds. In one month in Saskatchewan, 6 syringe pumps reached the laundry plant in linen (S1).');
  // room 3: the story room
  const bedA = bed(BED_A, { patient: true }); bedside(0.7, -5.55);
  const bedB = bed(BED_B, { withSheets: true }); bedside(2.75, -5.55);
  info(bedA.g, 'Room 3 · Bed A', 'Another patient. Bags often hold linen from more than one bed, which is why the bag is tagged at closing.');
  info(bedB.g, 'Room 3 · Bed B', 'The story bed. Stripped at shift change; the denture and hearing aid go with the sheets.', 'room3');
  const ob = overbed(4.32, -3.75);
  const mealTray = tray(ob, 0.0, 0.88, 0.0);
  info(ob, 'Meal tray, Bed B', 'Dentures wrapped in tissue on meal trays are one of the most common ways they get lost (S5).', 'room3');
  const patientB = person(C.patient); patientB.position.set(4.9, 0, -2.2); patientB.rotation.y = -2.3; furn.add(patientB); chair(4.9, -2.2, -2.3);
  patientB.position.y = 0.0; patientB.scale.setScalar(0.94);
  info(patientB, 'Patient, Bed B', 'Sitting up while the bed is changed. Their denture is in a tissue on the tray.');
  // nurse station
  rbox(4.2, 1.0, 0.7, 0.05, '#cfd3da', -7.2, 0, 2.2, furn); rbox(0.7, 1.0, 2.2, 0.05, '#cfd3da', -5.0, 0, 3.0, furn);
  for (const [x, z] of [[-8.2, 3.2], [-6.6, 3.3]]) chair(x, z, Math.PI);
  info(furn.children[furn.children.length - 1], 'Nurse station', 'Where a missing-belongings complaint lands today.');
  // clean supply shelves
  for (let k = 0; k < 3; k++) rbox(1.2, 1.6, 0.45, 0.02, '#aeb4be', -2.8 + k * 1.4, 0, 5.6, furn);
  // service elevator doors
  rbox(1.6, 2.2, 0.12, 0.02, '#8d939e', 8.6, 0, 5.9, furn, { metalness: 0.5, roughness: 0.4 });

  // ---------- people (story) ----------
  const evs = person(C.evs); evs.position.set(2.7, 0, -3.7); evs.rotation.y = 1.2; furn.add(evs);
  info(evs, 'Environmental services', 'Strips the bed and bags the linen. Moving fast is part of the job, which is how small things go with the sheets.');
  const nurses = [person(C.scrubs), person(C.scrubs)]; nurses[0].position.set(2.3, 0, -3.0); nurses[1].position.set(4.7, 0, -4.9);
  for (const n of nurses) { furn.add(n); n.visible = false; }
  const staffH = person(C.evs); staffH.position.set(HAMPER.x - 0.8, 0, HAMPER.z - 0.15); staffH.rotation.y = 1.4; furn.add(staffH); staffH.visible = false;

  // ---------- story items: denture in tissue, hearing aid ----------
  function makeDenture() {
    const g = new THREE.Group();
    const gum = add(new THREE.TorusGeometry(0.026, 0.009, 10, 24, Math.PI * 1.15), mat('#d98f8f', { roughness: 0.45 }), 0, 0, 0, g, false);
    gum.rotation.x = Math.PI / 2; gum.rotation.z = -Math.PI * 0.075 - Math.PI / 2 + Math.PI;
    for (let i = 0; i < 9; i++) { const a = Math.PI * (0.43 + 0.14 * (i - 4) / 1.12) + Math.PI / 2; const t = add(new THREE.BoxGeometry(0.008, 0.01, 0.006), mat('#f7f4ec', { roughness: 0.3 }), Math.cos(a) * 0.026, 0.008, Math.sin(a) * 0.026, g, false); t.rotation.y = -a; }
    g.rotation.y = Math.PI;
    return g;
  }
  function makeTissue() {
    const geo = new THREE.SphereGeometry(0.05, 24, 16); const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const v = V(p.getX(i), p.getY(i), p.getZ(i)); const n = 0.85 + 0.12 * Math.sin(v.x * 140) * Math.cos(v.z * 120) + 0.08 * Math.sin(v.y * 200 + v.x * 90); v.multiplyScalar(n); p.setXYZ(i, v.x, v.y * 0.55, v.z); }
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95, transparent: true, opacity: 0.7, depthWrite: false }));
  }
  function makeHearing() {
    const g = new THREE.Group();
    const b = add(new THREE.CapsuleGeometry(0.006, 0.02, 4, 10), mat('#cdb79c', { roughness: 0.4 }), 0, 0, 0, g, false); b.rotation.z = 0.5;
    const tube = add(new THREE.TorusGeometry(0.012, 0.0018, 6, 16, Math.PI), mat('#e6e1d8', { roughness: 0.3, transparent: true, opacity: 0.85 }), 0.008, 0.016, 0, g, false); tube.rotation.z = -0.3;
    return g;
  }
  function makeNeedle() {
    const g = new THREE.Group();
    const body = add(new THREE.CylinderGeometry(0.0065, 0.0065, 0.06, 12), mat('#e9eef3', { transparent: true, opacity: 0.85, roughness: 0.2 }), 0, 0, 0, g, false); void body;
    add(new THREE.CylinderGeometry(0.0045, 0.006, 0.01, 10), mat('#f2c14e'), 0, -0.034, 0, g, false);
    add(new THREE.CylinderGeometry(0.0009, 0.0009, 0.035, 6), mat('#c9d0d8', { metalness: 0.9, roughness: 0.2 }), 0, -0.056, 0, g, false);
    g.rotation.z = Math.PI / 2;
    return g;
  }
  function makePump() {
    const g = new THREE.Group();
    rbox(0.3, 0.12, 0.15, 0.015, '#e3e6eb', 0, -0.06, 0, g);
    add(new THREE.CylinderGeometry(0.014, 0.014, 0.2, 16), mat('#f4f6f8', { transparent: true, opacity: 0.8 }), -0.02, 0.07, 0, g, false).rotation.z = Math.PI / 2;
    add(new THREE.PlaneGeometry(0.07, 0.04), new THREE.MeshBasicMaterial({ color: '#2b3a4a' }), 0.09, 0.0, 0.0765, g, false);
    return g;
  }
  function makePhone() { const g = new THREE.Group(); rbox(0.075, 0.009, 0.15, 0.006, '#1d2026', 0, -0.0045, 0, g, { metalness: 0.4, roughness: 0.3 }); return g; }
  function makeGlasses() {
    const g = new THREE.Group(); const m = mat('#2c2f36', { metalness: 0.5, roughness: 0.4 });
    for (const s of [-1, 1]) { const r = add(new THREE.TorusGeometry(0.024, 0.0025, 6, 24), m, s * 0.032, 0, 0, g, false); r.rotation.x = Math.PI / 2; const arm = add(new THREE.BoxGeometry(0.003, 0.003, 0.13), m, s * 0.058, 0, -0.065, g, false); void arm; }
    add(new THREE.BoxGeometry(0.016, 0.003, 0.003), m, 0, 0, 0, g, false);
    return g;
  }
  const MAKERS = { denture: makeDenture, hearing: makeHearing, needle: makeNeedle, pump: makePump, phone: makePhone, glasses: makeGlasses };

  const trayDenture = makeDenture(); trayDenture.scale.setScalar(1.6); const trayTissue = makeTissue(); trayTissue.scale.setScalar(1.3);
  trayTissue.position.set(0.05, 0.015, 0.03); trayDenture.position.set(-0.02, 0.012, -0.02);
  const trayStuff = new THREE.Group(); trayStuff.add(trayDenture, trayTissue); trayStuff.position.set(-0.07, 0.03, 0.1); mealTray.add(trayStuff);
  const bedHearing = makeHearing(); bedHearing.scale.setScalar(1.6); bedHearing.position.copy(HEARING_POS); furn.add(bedHearing);
  pumpOnPoleVisible(true);
  function pumpOnPoleVisible(v) { poleSlot.visible = v; }

  // bundle of linen that travels from Bed B to the hamper (and the tied bag that goes to the truck)
  const bundle = new THREE.Mesh((() => { const geo = new THREE.SphereGeometry(0.3, 32, 20); const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const v = V(p.getX(i), p.getY(i), p.getZ(i)); v.multiplyScalar(0.88 + 0.1 * Math.sin(v.x * 22) * Math.cos(v.z * 19) + 0.06 * Math.sin(v.y * 30 + v.z * 12)); p.setXYZ(i, v.x, v.y * 0.72, v.z); } geo.computeVertexNormals(); return geo; })(), mat('#dfe5ee', { roughness: 0.95 }));
  bundle.castShadow = true; bundle.visible = false; unit.add(bundle);
  const sack = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 0.5, 6, 16), mat('#e8e9ec', { roughness: 0.9 })); sack.castShadow = true; sack.visible = false; unit.add(sack);
  const pathPts = (pts) => new THREE.CatmullRomCurve3(pts.map((p) => V(...p)), false, 'catmullrom', 0.2);
  const BUNDLE_PATH = pathPts([[3.6, 0.9, -3.6], [3.9, 1.0, -2.0], [4.35, 1.0, -0.6], [4.2, 1.0, 0.6], [4.0, 1.1, 2.4], [HAMPER.x, 1.25, HAMPER.z], [HAMPER.x, 0.7, HAMPER.z]]);
  const TRUCK_PATH = pathPts([[HAMPER.x, 0.6, HAMPER.z], [3.75, 0.6, 5.4], [3.75, 0.5, 6.6], [3.6, 0.6, 8.0], [3.5, 1.2, 9.4]]);
  const dash = new THREE.Line(new THREE.BufferGeometry().setFromPoints(TRUCK_PATH.getPoints(80)), new THREE.LineDashedMaterial({ color: '#9aa1ad', dashSize: 0.25, gapSize: 0.18 }));
  dash.computeLineDistances(); dash.position.y = -0.45; dash.visible = false; unit.add(dash);

  // ---------- the truck ----------
  const truck = new THREE.Group(); truck.position.set(0.9, -0.32, 9.4); truck.rotation.y = Math.PI; scene.add(truck);
  rbox(6, 2.6, 2.4, 0.06, '#e4e6ea', 0, 0.55, 0, truck);
  rbox(1.8, 2.0, 2.3, 0.12, '#cfd3da', 3.95, 0.55, 0, truck);
  add(new THREE.PlaneGeometry(1.1, 0.7), new THREE.MeshStandardMaterial({ color: '#1b2230', roughness: 0.1, metalness: 0.4 }), 4.86, 1.95, 0, truck).rotation.y = Math.PI / 2;
  box(6.02, 0.2, 2.42, '#59606b', 0, 1.3, 0, truck);
  for (const [x, z] of [[-1.8, 1.1], [-1.8, -1.1], [3.8, 1.1], [3.8, -1.1], [-0.6, 1.1], [-0.6, -1.1]]) add(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 24), mat('#15171c'), x, 0.42, z, truck).rotation.x = Math.PI / 2;
  info(truck, 'Truck to the K-Bro laundry plant', 'Soiled linen leaves the unit in tied bags. Today, what is inside is found at the plant days later, or never (S1). K-Bro is named in the 3sHealth campaign; it is not an Omniscia partner.');

  // ---------- THE STATION: hamper + arch + lid scanner ----------
  const station = new THREE.Group(); station.position.set(HAMPER.x, 0, HAMPER.z); unit.add(station);
  const steel = mat('#b8bec8', { metalness: 0.75, roughness: 0.32 });
  const W = 0.68; const D = 0.53; const H = HAMPER.rim;
  // frame tubes
  const tube = (x0, y0, z0, x1, y1, z1, r = 0.012) => { const a = V(x0, y0, z0); const b = V(x1, y1, z1); const len = a.distanceTo(b); const m = add(new THREE.CylinderGeometry(r, r, len, 10), steel, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, station); m.lookAt(station.localToWorld(b.clone())); m.rotateX(Math.PI / 2); return m; };
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) tube(sx * W / 2, 0.08, sz * D / 2, sx * W / 2, H, sz * D / 2);
  for (const y of [0.1, H]) { tube(-W / 2, y, -D / 2, W / 2, y, -D / 2); tube(-W / 2, y, D / 2, W / 2, y, D / 2); tube(-W / 2, y, -D / 2, -W / 2, y, D / 2); tube(W / 2, y, -D / 2, W / 2, y, D / 2); }
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 16), mat('#202329'), sx * (W / 2 - 0.02), 0.04, sz * (D / 2 - 0.02), station).rotation.x = Math.PI / 2;
  // arch: two rear posts and a top beam carrying the hinge, the brain and the status bar
  const archM = mat(C.graphite, { roughness: 0.45, metalness: 0.3 });
  for (const s of [-1, 1]) rbox(0.05, 1.42, 0.07, 0.02, archM, s * (W / 2 + 0.03), 0, -D / 2 - 0.03, station);
  rbox(W + 0.11, 0.09, 0.09, 0.03, archM, 0, 1.36, -D / 2 - 0.03, station);
  const archLight = add(new THREE.BoxGeometry(W - 0.06, 0.012, 0.01), new THREE.MeshBasicMaterial({ color: C.amber }), 0, 1.405, -D / 2 + 0.017, station, false);
  // bag (translucent so the cutaway can show inside)
  const bagM = new THREE.MeshPhysicalMaterial({ color: '#eef2f7', roughness: 0.6, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false });
  const bagH = H - HAMPER.bottom;
  const bagG = new THREE.Group(); station.add(bagG);
  const bagSides = new THREE.Mesh(new THREE.BoxGeometry(HAMPER.ax, bagH, HAMPER.az, 1, 1, 1), bagM); bagSides.position.y = HAMPER.bottom + bagH / 2; bagG.add(bagSides);
  const bagEdges = new THREE.LineSegments(new THREE.EdgesGeometry(bagSides.geometry), new THREE.LineBasicMaterial({ color: '#c7ccd6', transparent: true, opacity: 0.35 })); bagEdges.position.copy(bagSides.position); bagG.add(bagEdges);
  // reference reflector in the base
  add(new THREE.ConeGeometry(0.035, 0.03, 3), mat('#c49a45', { metalness: 0.9, roughness: 0.25 }), 0, HAMPER.bottom - 0.03, 0, station, false).rotation.x = Math.PI;
  // linen layers
  const linenG = new THREE.Group(); bagG.add(linenG);
  const linenMats = [];
  // contents (truth items) and return markers (inference)
  const contents = new THREE.Group(); station.add(contents);
  const markers = new THREE.Group(); station.add(markers);
  // the lid: graphite slab, radome underside, status bar, small screen
  const lidPivot = new THREE.Group(); lidPivot.position.set(0, H + 0.035, -D / 2 - 0.02); station.add(lidPivot);
  const lid = new THREE.Group(); lid.position.set(0, 0, D / 2 + 0.02); lidPivot.add(lid);
  const lidMat = mat(C.graphite, { roughness: 0.4, metalness: 0.25, transparent: true, opacity: 1 });
  const lidBody = rbox(W + 0.06, 0.055, D + 0.06, 0.022, lidMat, 0, -0.0275, 0, lid);
  const radomeTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#cfd4dc'; g.fillRect(0, 0, 256, 256); g.strokeStyle = 'rgba(40,44,52,.08)'; for (let i = 8; i < 256; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.moveTo(0, i); g.lineTo(256, i); g.stroke(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const radome = add(new THREE.PlaneGeometry(HAMPER.ax - 0.02, HAMPER.az - 0.02), new THREE.MeshStandardMaterial({ map: radomeTex, roughness: 0.7, side: THREE.DoubleSide, transparent: true, opacity: 1 }), 0, -0.057, 0, lid, false); radome.rotation.x = Math.PI / 2;
  const statusBar = add(new THREE.BoxGeometry(W - 0.1, 0.008, 0.008), new THREE.MeshBasicMaterial({ color: C.amber }), 0, -0.02, D / 2 + 0.031, lid, false);
  const screenCanvas = document.createElement('canvas'); screenCanvas.width = 512; screenCanvas.height = 256;
  const screenTex = new THREE.CanvasTexture(screenCanvas); screenTex.colorSpace = THREE.SRGBColorSpace;
  const screen = add(new THREE.PlaneGeometry(0.2, 0.1), new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false }), 0.16, 0.002, 0.17, lid, false); screen.rotation.x = -Math.PI / 2;
  const logoTex = (() => { const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d'); g.fillStyle = 'rgba(244,244,246,.85)'; g.font = '600 64px Inter, system-ui, sans-serif'; g.fillText('Omniscia', 70, 84); g.strokeStyle = 'rgba(244,244,246,.85)'; g.lineWidth = 7; g.beginPath(); g.arc(36, 62, 22, 0, Math.PI * 1.6); g.stroke(); g.fillStyle = '#ffb547'; g.beginPath(); g.arc(52, 44, 8, 0, 7); g.fill(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const logo = add(new THREE.PlaneGeometry(0.2, 0.05), new THREE.MeshBasicMaterial({ map: logoTex, transparent: true, toneMapped: false }), -0.17, 0.002, 0.15, lid, false); logo.rotation.x = -Math.PI / 2;
  info(station, 'LinenCheck station', 'A fixed scan station built into the hamper lid and arch. Radome on the underside, status light on the front, a small screen on top. Non-ionizing mmWave, about the size of the hamper opening (60 × 45 cm). Concept only: sensing is unvalidated.', 'hamper');
  function drawScreen(line1, line2 = '', hot = false) {
    const g = screenCanvas.getContext('2d'); g.fillStyle = '#0c0e12'; g.fillRect(0, 0, 512, 256);
    g.fillStyle = hot ? C.amber : '#f4f4f6'; g.font = '600 64px "JetBrains Mono", ui-monospace, monospace'; g.fillText(line1, 28, 110);
    g.fillStyle = 'rgba(244,244,246,.6)'; g.font = '500 40px "JetBrains Mono", ui-monospace, monospace'; g.fillText(line2, 28, 190);
    screenTex.needsUpdate = true;
  }
  drawScreen('READY', 'Rm 3 · Bed B');
  // scan beam
  const beamTex = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d'); const gr = g.createRadialGradient(128, 128, 10, 128, 128, 150); gr.addColorStop(0, 'rgba(255,181,71,.75)'); gr.addColorStop(0.6, 'rgba(255,181,71,.28)'); gr.addColorStop(1, 'rgba(255,181,71,.05)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 256; i += 12) { g.fillStyle = 'rgba(255,220,160,.18)'; g.fillRect(0, i, 256, 2); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const beam = new THREE.Group(); station.add(beam); beam.visible = false;
  const beamPlane = add(new THREE.PlaneGeometry(HAMPER.ax, HAMPER.az), new THREE.MeshBasicMaterial({ map: beamTex, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }), 0, 0, 0, beam, false); beamPlane.rotation.x = -Math.PI / 2;
  const beamEdge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(HAMPER.ax, 0.001, HAMPER.az)), new THREE.LineBasicMaterial({ color: C.amber, transparent: true, opacity: 0.9, toneMapped: false })); beam.add(beamEdge);
  const glow = add(new THREE.PlaneGeometry(1.6, 1.6), new THREE.MeshBasicMaterial({ map: beamTex, transparent: true, opacity: 0.0, depthWrite: false, toneMapped: false }), 0, 0.01, 0, station, false); glow.rotation.x = -Math.PI / 2;

  // ---------- expansion world (beat 8): stationary placements ----------
  const world = new THREE.Group(); scene.add(world); world.visible = false;
  const ghost = (w, h, d, x, y, z, op = 0.16) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: C.bone, transparent: true, opacity: op, depthWrite: false })); m.position.set(x, y + h / 2, z); const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), new THREE.LineBasicMaterial({ color: C.bone, transparent: true, opacity: 0.55 })); m.add(e); return m; };
  const dot = (x, y, z, s = 1.6) => { const m = new THREE.Mesh(new THREE.SphereGeometry(s, 16, 12), new THREE.MeshBasicMaterial({ color: C.amber, toneMapped: false })); m.position.set(x, y, z); m.userData.dot = true; return m; };
  const worldSteps = [];
  const step = (k, label, objs, anchor) => { const g = new THREE.Group(); objs.forEach((o) => g.add(o)); world.add(g); worldSteps.push({ k, g, label, anchor }); };
  // one hospital: our floor inside a tower
  const tower = []; for (let f = -2; f <= 5; f++) if (f !== 0) tower.push(ghost(23, 3.6, 13, 0, f * 4 - 0.3, 0, 0.05));
  for (let f = -2; f <= 5; f++) if (f !== 0) tower.push(dot(4, f * 4 + 1, 4, 0.9));
  step(1, 'One hospital', tower, V(0, 26, 0));
  // health authority: more hospitals
  const ha = []; for (const [x, z] of [[-55, -40], [-72, 22], [30, -58]]) { ha.push(ghost(20, 24, 14, x, -0.3, z, 0.08), dot(x, 26, z)); }
  step(2, 'Health authority', ha, V(-55, 30, -40));
  // LTC homes
  const ltc = []; for (const [x, z] of [[-36, 50], [-18, 62], [-52, 66]]) { ltc.push(ghost(14, 5, 10, x, -0.3, z, 0.1), dot(x, 7, z, 1.3)); }
  step(3, 'Long-term care laundry room', ltc, V(-36, 10, 58));
  // hotels
  const ho = []; for (const [x, z] of [[34, 40], [48, 26]]) { ho.push(ghost(10, 34, 10, x, -0.3, z, 0.08), dot(x, 36, z, 1.4)); }
  step(4, 'Hotel housekeeping carts', ho, V(38, 40, 34));
  // laundry plant intake
  const lp = [ghost(30, 8, 18, 44, -0.3, -34, 0.1), dot(31, 9, -34, 1.8)];
  step(5, 'Laundry-plant intake', lp, V(40, 14, -34));
  // storerooms and staging
  const sr = []; for (const [x, z] of [[-8, -70], [16, -82]]) { sr.push(ghost(26, 7, 12, x, -0.3, z, 0.08), dot(x - 9, 8, z, 1.2)); }
  step(6, 'Storerooms and staging', sr, V(4, 12, -76));

  // ---------- labels ----------
  const labels = new Map();
  function label(id, getPos, text, cls = '') {
    let L = labels.get(id);
    if (!L) { const el = document.createElement('div'); el.className = `tag ${cls}`; el.innerHTML = '<i></i><span></span>'; labelLayer.appendChild(el); L = { el, getPos, on: false }; labels.set(id, L); }
    L.getPos = getPos; L.el.className = `tag ${cls}`; L.el.querySelector('span').textContent = text; L.w = 0;
    return L;
  }
  function showLabels(ids) { for (const [id, L] of labels) { L.on = ids.includes(id); if (!L.on) L.el.classList.remove('on'); } }
  const wp = (o) => () => o.getWorldPosition(V(0, 0, 0));
  const fixed = (x, y, z) => () => V(x, y, z);
  label('room1', fixed(-8.25, 1.3, -3.4), 'Room 1', 'room'); label('room2', fixed(-2.75, 1.3, -3.4), 'Room 2', 'room');
  label('room3', fixed(2.75, 1.5, -1.9), 'Room 3', 'room hot'); label('room4', fixed(8.25, 1.3, -3.4), 'Room 4', 'room');
  label('soiled', fixed(4.0, 1.9, 2.0), 'Soiled utility', 'room'); label('nurse', fixed(-7.2, 1.3, 2.0), 'Nurse station', 'room');
  label('bedB', fixed(3.6, 0.95, -4.9), 'Bed B', ''); label('bedA', fixed(1.5, 0.95, -4.9), 'Bed A', '');
  label('denture', wp(trayStuff), 'Denture, wrapped in tissue', 'hot'); label('hearing', wp(bedHearing), 'Hearing aid, in the sheets', 'hot');
  label('station', () => station.localToWorld(V(-W / 2 - 0.05, 1.45, -D / 2)), 'LinenCheck station', 'hot');
  label('truck', () => truck.localToWorld(V(0, 3.4, 0)), 'Truck to the K-Bro laundry plant', '');
  label('nurses', () => nurses[0].localToWorld(V(0, 1.9, 0)), 'Two nurses search, 30 to 60 min', 'warn');
  label('pump2', () => ivPole.localToWorld(V(0, 1.6, 0)), 'Pump from Room 2: in the same load', 'warn');
  label('bag', wp(sack), 'Tied bag, contents unknown', '');
  for (const s of worldSteps) label(`w${s.k}`, () => s.anchor.clone(), s.label, 'world');
  label('w0', fixed(4, 3, 4), 'One unit', 'world hot');
  label('w7', fixed(-45, 45, -100), 'Search the physical world', 'world big');

  // ---------- bag contents from truth ----------
  let bagState = { fillCm: 48, layers: 8, wet: 'dry', items: [] };
  const itemObjs = [];
  const toWorldLocal = (cmPos, fillCm) => V(cmPos.x / 100, HAMPER.bottom + (fillCm - cmPos.z) / 100, cmPos.y / 100);
  function setBag({ layers, wetness, items, fillCm }) {
    bagState = { layers, wet: wetness, items, fillCm };
    linenG.clear(); linenMats.length = 0;
    const wetCol = wetness === 'wet' ? '#7f97b3' : wetness === 'damp' ? '#a9b9cc' : '#f4f6fa';
    for (let k = 0; k < layers; k++) {
      const geo = new THREE.PlaneGeometry(HAMPER.ax - 0.02, HAMPER.az - 0.02, 14, 10); const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 18 + k * 1.7) * 0.008 + Math.cos(p.getY(i) * 22 + k) * 0.006);
      geo.computeVertexNormals();
      const m = new THREE.MeshStandardMaterial({ color: wetCol, roughness: 0.95, transparent: true, opacity: wetness === 'wet' ? 0.2 : 0.11, side: THREE.DoubleSide, depthWrite: false });
      linenMats.push(m);
      const me = new THREE.Mesh(geo, m); me.rotation.x = -Math.PI / 2; me.position.y = HAMPER.bottom + ((k + 0.5) / layers) * (fillCm / 100); me.renderOrder = 1; linenG.add(me);
    }
    contents.clear(); itemObjs.length = 0;
    for (const it of items) {
      const o = MAKERS[it.kind](); const s = it.kind === 'pump' ? 1 : 1.25; o.scale.setScalar(s);
      o.position.copy(toWorldLocal(it.cm, fillCm)); o.rotation.y += (it.cm.x * 0.07); o.userData = { kind: it.kind, home: o.position.clone() };
      contents.add(o); itemObjs.push(o);
    }
  }
  function setContentsVisible(v) { contents.visible = v; }

  // ---------- return markers from inference ----------
  let markerList = [];
  function setMarkers(inf, mode = 'class') {
    markers.clear(); markerList = [];
    for (const [id, L] of labels) if (id.startsWith('ret-')) { L.el.remove(); labels.delete(id); }
    if (!inf || !inf.returns) return;
    for (const r of inf.returns) {
      const pos = toWorldLocal(r.pos, inf.fillCm);
      const care = r.care && mode !== 'anon';
      const col = mode === 'anon' ? '#ffffff' : care ? C.amber : r.cls === 'edge' ? '#8a909c' : C.bone;
      const core = new THREE.Mesh(new THREE.SphereGeometry(r.evidence === 'weak' ? 0.011 : 0.015, 16, 12), new THREE.MeshBasicMaterial({ color: col, toneMapped: false, transparent: true, opacity: r.evidence === 'weak' ? 0.65 : 1 }));
      core.position.copy(pos); markers.add(core);
      const unc = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: mode === 'anon' ? 0.07 : r.evidence === 'weak' ? 0.07 : 0.12, depthWrite: false, toneMapped: false }));
      unc.scale.setScalar(Math.min(0.25, r.uncCm / 100)); unc.position.copy(pos); markers.add(unc);
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.022, 0.026, 32), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.9, side: THREE.DoubleSide, toneMapped: false, depthWrite: false }));
      ring.position.copy(pos); markers.add(ring);
      const m = { r, core, unc, ring, pos, shown: 0, mode };
      markerList.push(m);
      const txt = mode === 'anon' ? `${r.label} · return` : r.confirmed ? `${r.label} ✓ ${r.confirmed.as}` : `${r.label} · ${r.classText.toLowerCase()}`;
      label(`ret-${r.label}`, () => station.localToWorld(pos.clone()), txt, `rt ${care ? 'hot' : ''} ${r.evidence === 'weak' ? 'weak' : ''}`);
    }
  }
  function markerLabelIds() { return markerList.map((m) => `ret-${m.r.label}`); }

  // ---------- camera shots ----------
  const H0 = V(HAMPER.x, 0, HAMPER.z);
  const SHOTS = {
    overview: { pos: V(13, 15, 19), target: V(1, 0, 0.5) },
    unit: { pos: V(10, 17, 19), target: V(1.5, 0, 0.3) },
    room3: { pos: V(2.7, 2.9, -1.0), target: V(4.1, 0.75, -3.95) },
    room3wide: { pos: V(11, 8.5, 8.5), target: V(3.6, 0.3, -0.4) },
    truck: { pos: V(4.5, 24, 24), target: V(3.2, 0, 2.6) },
    hamper: { pos: H0.clone().add(V(1.55, 1.75, 2.75)), target: H0.clone().add(V(0, 0.66, 0)) },
    hamperClose: { pos: H0.clone().add(V(0.95, 1.3, 1.95)), target: H0.clone().add(V(0, 0.55, 0)) },
    hamperStaff: { pos: H0.clone().add(V(1.2, 1.65, 2.55)), target: H0.clone().add(V(0, 0.78, 0)) },
    hamperWet: { pos: H0.clone().add(V(-0.95, 1.3, 1.95)), target: H0.clone().add(V(0, 0.55, 0)) },
    world: { pos: V(80, 205, 255), target: V(8, 0, -6) },
  };
  let tween = null;
  function flyTo(shot, dur = 1.6) {
    const s = typeof shot === 'string' ? SHOTS[shot] : shot; if (!s) return;
    if (reduced) dur = 0.01;
    tween = { fromPos: camera.position.clone(), fromT: controls.target.clone(), toPos: s.pos.clone(), toT: s.target.clone(), t0: now(), dur };
    controls.enabled = false;
  }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let speed = 1; let clockBase = 0; let realBase = 0;
  const now = () => clockBase + (performance.now() / 1000 - realBase) * speed;
  function setSpeed(v) { clockBase = now(); realBase = performance.now() / 1000; speed = v; }

  // ---------- view offset so the subject sits between the side panels ----------
  let insets = { left: 0, right: 0 };
  function setInsets(left, right) { insets = { left, right }; resize(); }
  function resize() {
    const w = canvas.clientWidth; const h = canvas.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    const shift = (insets.left - insets.right) / 2;
    if (shift) camera.setViewOffset(w, h, -shift, 0, w, h); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);

  // ---------- beat choreography ----------
  let beat = { id: null, t0: 0, data: {} };
  let scanAnim = null; // { t0, dur, onDone }
  let lidOpen = 1; let lidTarget = 1; let lidGhost = 0; let lidFrom = 1; let lidT0 = 0; let lidPrevTarget = 1;
  let stationOn = true;
  function setStationOn(v) {
    stationOn = v; statusBar.visible = v; archLight.visible = v; screen.visible = v; logo.visible = v;
    radome.material.color.set(v ? '#ffffff' : '#9aa1ab');
  }
  function snapLid(v) { lidOpen = lidTarget = lidFrom = lidPrevTarget = v; }
  function resetStory() {
    bundle.visible = false; sack.visible = false; dash.visible = false;
    for (const n of nurses) n.visible = false; staffH.visible = false; evs.visible = true;
    truck.position.x = 0.9; truck.visible = true;
    trayStuff.visible = true; bedHearing.visible = true; if (bedB.sheet) bedB.sheet.visible = true;
    pumpOnPoleVisible(true); world.visible = false; unit.visible = true; linenG.visible = true; beam.visible = false; glow.material.opacity = 0;
    setStationOn(true); lidTarget = 1; lidGhost = 0; scanAnim = null;
    bagG.visible = true; contents.visible = true; markers.visible = true; setMarkers(null);
    for (const o of itemObjs) { o.position.copy(o.userData.home); o.visible = true; }
    scene.fog.near = 60; scene.fog.far = 420;
  }
  // data: { bag: {layers, wetness, items:[{kind, cm}], fillCm}, inf, infAnon }
  function playBeat(id, data = {}) {
    resetStory();
    beat = { id, t0: now(), data, shotDone: {} };
    if (data.bag) setBag(data.bag);
    const L = [];
    switch (id) {
      case 'strip':
        flyTo('room3'); bagG.visible = true; contents.visible = false; snapLid(1);
        drawScreen('READY', 'waiting for bag');
        L.push('room3', 'bedB', 'denture', 'hearing', 'station'); break;
      case 'without':
        flyTo('truck', 1.8); setStationOn(false); contents.visible = false; linenG.visible = false; trayStuff.visible = false; bedHearing.visible = false; if (bedB.sheet) bedB.sheet.visible = false;
        dash.visible = true; sack.visible = true; pumpOnPoleVisible(false); for (const n of nurses) n.visible = true; evs.visible = false;
        L.push('truck', 'nurses', 'pump2', 'bag', 'room3', 'soiled'); break;
      case 'scan':
        flyTo('hamper'); trayStuff.visible = false; bedHearing.visible = false; if (bedB.sheet) bedB.sheet.visible = false; pumpOnPoleVisible(false);
        snapLid(1); setMarkers(data.inf, 'anon'); for (const m of markerList) m.shown = 0;
        drawScreen('CLOSE LID', 'Rm 3 · Bed B');
        L.push('station'); break;
      case 'infer':
        flyTo('hamperClose'); hideStoryItems(); snapLid(0); lidGhost = 1; setMarkers(data.inf, 'class'); for (const m of markerList) m.shown = 1;
        drawScreen(`${data.inf.items} OBJECTS`, 'look where lit', true);
        L.push(...markerLabelIds()); break;
      case 'retrieve':
        flyTo('hamperStaff'); hideStoryItems(); staffH.visible = true; snapLid(0); lidTarget = 1; setMarkers(data.inf, 'class'); for (const m of markerList) m.shown = 1;
        drawScreen('LOGGED', 'Rm 3 · Bed B', true);
        L.push(...markerLabelIds()); break;
      case 'limits':
        flyTo('hamperWet'); hideStoryItems(); snapLid(0); lidGhost = 1; setMarkers(data.inf, 'class'); for (const m of markerList) m.shown = 0;
        scanAnim = { t0: now() + 0.6, dur: 2.4 };
        drawScreen('LOW CONF.', 're-scan / inspect', true);
        L.push(...markerLabelIds()); break;
      case 'dashboard':
        flyTo('unit', 1.8); hideStoryItems(); truck.visible = false; snapLid(0); contents.visible = false; markers.visible = false; glow.material.opacity = 0.5;
        drawScreen('THIS MONTH', 'illustrative', true);
        L.push('room1', 'room2', 'room3', 'room4', 'soiled', 'nurse', 'station'); break;
      case 'expand':
        hideStoryItems(); snapLid(0); contents.visible = false; markers.visible = false; world.visible = true; glow.material.opacity = 0.9;
        for (const s of worldSteps) { s.g.visible = false; }
        flyTo({ pos: V(30, 34, 46), target: V(2, 0, 0) }, 1.4);
        scene.fog.near = 200; scene.fog.far = 900;
        L.push('w0'); break;
      case 'sandbox':
        flyTo('hamperClose'); hideStoryItems(); snapLid(1); setMarkers(data.inf, 'class');
        drawScreen('SANDBOX', 'drop items in');
        break;
      default: break;
    }
    beat.labels = L; showLabels(L);
  }
  function hideStoryItems() { trayStuff.visible = false; bedHearing.visible = false; if (bedB.sheet) bedB.sheet.visible = false; pumpOnPoleVisible(false); }

  // sandbox / story scan: close lid, sweep, reveal markers
  function runScan(inf, onDone) {
    setMarkers(inf, 'class'); for (const m of markerList) m.shown = 0;
    lidTarget = 0; lidGhost = 1; drawScreen('SCANNING', '');
    scanAnim = { t0: now() + 0.8, dur: 2.0, onDone, inf };
    showLabels([]);
  }

  function updateBeat(t) {
    const id = beat.id;
    if (id === 'strip') {
      if (t > 3.0 && !beat.shotDone.wide) { beat.shotDone.wide = true; flyTo('room3wide', 2.2); }
      if (t > 3.2) { trayStuff.visible = false; bedHearing.visible = false; if (bedB.sheet) bedB.sheet.visible = false; }
      const u = range(t, 3.3, 7.3);
      bundle.visible = u > 0 && u < 1;
      if (bundle.visible) { bundle.position.copy(BUNDLE_PATH.getPoint(ease(u))); bundle.rotation.y = u * 4; }
      if (u >= 1) { contents.visible = true; contents.traverse(() => {}); }
      const showL = t < 3.2 ? ['room3', 'bedB', 'denture', 'hearing'] : ['room3', 'station', 'soiled'];
      if (beat.labels.join() !== showL.join()) { beat.labels = showL; showLabels(showL); }
      evs.position.x = 2.7 + Math.sin(t * 2) * 0.05;
    } else if (id === 'without') {
      const u = range(t, 0.4, 3.4);
      sack.position.copy(TRUCK_PATH.getPoint(ease(u))); sack.visible = u < 1;
      truck.position.x = 0.9 - ease(range(t, 3.8, 7.5)) * 6;
      for (const [k, n] of nurses.entries()) { n.position.x = (k ? 4.7 : 2.3) + Math.sin(t * 1.3 + k * 2) * 0.35; n.rotation.y = Math.sin(t * 0.9 + k) * 1.2; }
      const showL = t < 3.4 ? ['bag', 'truck', 'nurses', 'pump2', 'room3'] : ['truck', 'nurses', 'pump2', 'room3', 'soiled'];
      if (beat.labels.join() !== showL.join()) { beat.labels = showL; showLabels(showL); }
    } else if (id === 'scan') {
      if (t > 1.6 && lidTarget === 1) { lidTarget = 0; lidGhost = 1; drawScreen('SCANNING', ''); }
      if (t > 2.4 && !scanAnim && !beat.shotDone.scan) { beat.shotDone.scan = true; scanAnim = { t0: now(), dur: 2.6, onDone: () => { drawScreen(`${beat.data.inf.items} RETURNS`, 'classifying', true); showLabels(['station', ...markerLabelIds()]); } }; }
    } else if (id === 'retrieve') {
      const seq = (beat.data.inf.returns || []).filter((r) => r.confirmed);
      seq.forEach((r, k) => {
        const m = markerList.find((x) => x.r.label === r.label); const obj = nearestItem(m.pos);
        if (!obj) return; const u = ease(range(t, 1.3 + k * 1.4, 2.4 + k * 1.4));
        const lift = obj.userData.kind === 'pump' ? V(0.62, 0.55, 0.28) : obj.userData.kind === 'needle' ? V(0.42, 1.08, 0.25) : V(-0.12 + k * 0.2, 1.12, 0.3);
        obj.position.lerpVectors(obj.userData.home, lift, u);
        obj.scale.setScalar((obj.userData.kind === 'pump' ? 1 : 1.25) * (1 + u * (obj.userData.kind === 'pump' ? 0.1 : 0.9)));
      });
      staffH.rotation.y = 1.1 + Math.sin(t * 1.6) * 0.1;
    } else if (id === 'expand') {
      if (t > 1.6 && !beat.shotDone.out) { beat.shotDone.out = true; flyTo('world', 4.2); }
      const shown = ['w0'];
      for (const s of worldSteps) { const on = t > 2.0 + s.k * 0.6; s.g.visible = on; if (on) shown.push(`w${s.k}`); }
      if (t > 2.0 + 7 * 0.6) shown.push('w7');
      if (beat.labels.join() !== shown.join()) { beat.labels = shown; showLabels(shown); }
    }
  }
  function nearestItem(p) { let best = null; let bd = 1e9; for (const o of itemObjs) { const d = o.userData.home.distanceTo(p); if (d < bd) { bd = d; best = o; } } return bd < 0.25 ? best : null; }

  // ---------- picking ----------
  const ray = new THREE.Raycaster(); let down = null;
  canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; });
  canvas.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) return;
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera({ x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -((e.clientY - r.top) / r.height) * 2 + 1 }, camera);
    const hit = ray.intersectObjects(pickables, false).find((h) => h.object.visible && isVisibleChain(h.object));
    onPick && onPick(hit ? hit.object.userData.info : null, { x: e.clientX, y: e.clientY });
  });
  const isVisibleChain = (o) => { while (o) { if (!o.visible) return false; o = o.parent; } return true; };
  controls.addEventListener('start', () => { tween = null; controls.enabled = true; });

  // ---------- loop ----------
  let last = now();
  function frame() {
    const tn = now(); const dt = Math.min(0.05, tn - last); last = tn;
    if (tween) {
      const u = ease(clamp((tn - tween.t0) / tween.dur));
      camera.position.lerpVectors(tween.fromPos, tween.toPos, u); controls.target.lerpVectors(tween.fromT, tween.toT, u);
      if (u >= 1) { tween = null; controls.enabled = true; }
    }
    controls.update();
    if (beat.id) updateBeat(tn - beat.t0);
    // lid
    if (lidTarget !== lidPrevTarget) { lidFrom = lidOpen; lidT0 = tn; lidPrevTarget = lidTarget; }
    lidOpen = lerp(lidFrom, lidTarget, ease(clamp((tn - lidT0) / 0.9)));
    lidPivot.rotation.x = -lidOpen * 1.62;
    const ghostNow = lidGhost && lidOpen < 0.05;
    lidMat.opacity = ghostNow ? 0.35 : 1; lidMat.depthWrite = !ghostNow; radome.material.opacity = ghostNow ? 0.25 : 1;
    // scan sweep
    if (scanAnim) {
      const u = (tn - scanAnim.t0) / scanAnim.dur;
      if (u >= 0) {
        beam.visible = u < 1; const y = lerp(H - 0.02, HAMPER.bottom, clamp(u));
        beam.position.y = y; beamPlane.material.opacity = 0.85 * Math.sin(Math.PI * clamp(u)) + 0.15;
        for (const m of markerList) if (m.pos.y >= y - 0.005) m.shown = Math.max(m.shown, 0.001);
        if (u >= 1) { const d = scanAnim.onDone; const inf = scanAnim.inf; scanAnim = null; beam.visible = false; if (inf) { drawScreen(inf.headline.toUpperCase().slice(0, 14), inf.state.split(':')[0].slice(0, 18), inf.items > 0); showLabels(markerLabelIds()); } d && d(); }
      }
    }
    // markers
    for (const m of markerList) {
      if (m.shown > 0 && m.shown < 1) m.shown = Math.min(1, m.shown + dt * 2.5);
      const s = m.shown; const pulse = 1 + 0.25 * Math.sin(tn * 4 + m.pos.x * 30);
      m.core.visible = m.unc.visible = m.ring.visible = s > 0;
      m.core.scale.setScalar(s * (m.mode === 'anon' ? pulse : 1));
      m.unc.material.opacity = (m.mode === 'anon' ? 0.06 : m.r.evidence === 'weak' ? 0.07 : 0.13) * s;
      m.ring.lookAt(camera.position); m.ring.scale.setScalar(s * (1 + ((tn * 0.8 + m.pos.y) % 1) * 1.2)); m.ring.material.opacity = 0.8 * (1 - ((tn * 0.8 + m.pos.y) % 1)) * s;
    }
    // light bars pulse when on
    const pulse = 0.55 + 0.45 * Math.sin(tn * 3);
    statusBar.material.color.set(C.amber).multiplyScalar(stationOn ? (scanAnim ? 1 : 0.6 + 0.4 * pulse) : 0.2);
    archLight.material.color.set(C.amber).multiplyScalar(stationOn ? 0.7 + 0.3 * pulse : 0.15);
    glow.material.opacity = beat.id === 'dashboard' || beat.id === 'expand' ? 0.35 + 0.35 * pulse : 0;
    for (const s of worldSteps) s.g.children.forEach((o) => { if (o.userData.dot) o.scale.setScalar(0.8 + 0.4 * pulse); });
    renderer.render(scene, camera);
    placeLabels();
    requestAnimationFrame(frame);
  }
  const tmp = new THREE.Vector3();
  function placeLabels() {
    const w = canvas.clientWidth; const h = canvas.clientHeight;
    const placed = [];
    for (const [, L] of labels) {
      if (!L.on) continue;
      tmp.copy(L.getPos()).project(camera);
      const vis = tmp.z < 1 && tmp.x > -1.1 && tmp.x < 1.1 && tmp.y > -1.1 && tmp.y < 1.1;
      L.el.classList.toggle('on', vis);
      if (vis) { if (!L.w) L.w = L.el.offsetWidth || 160; placed.push({ L, x: (tmp.x * 0.5 + 0.5) * w, y: (-tmp.y * 0.5 + 0.5) * h }); }
    }
    placed.sort((a, b) => a.y - b.y);
    const gap = Math.max(28, h * 0.03);
    for (let i = 0; i < placed.length; i++) {
      const p = placed[i];
      for (let j = 0; j < i; j++) { const q = placed[j]; if (p.x < q.x + q.L.w && q.x < p.x + p.L.w && p.y - q.y < gap) p.y = q.y + gap; }
      p.L.el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0)`;
    }
  }
  resize();
  requestAnimationFrame(frame);

  return { setSpeed, playBeat, runScan, setBag, setMarkers, setContentsVisible, flyTo, setInsets, resize, showLabels, SHOTS, drawScreen, setLid: (v) => { lidTarget = v ? 1 : 0; if (v) lidGhost = 0; else lidGhost = 1; } };
}
