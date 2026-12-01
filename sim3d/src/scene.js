// Omniscia 3D search scene: a hospital floor (or depot, warehouse, plant storeroom) built from the shared
// world configs, with the team's CAD unit mounted in each zone. The renderer may read truth (what is really
// there). Everything Omniscia "knows" is drawn from overlays(), which only sees inference and observations.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import glbBytes from '../../film-3d/assets/omniscia_v1.glb';
import { zoneBox, slotTo3D, unitMount, toM } from './worlds3d.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const range = (v, a, b) => clamp((v - a) / (b - a));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function webglAvailable() {
  try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch { return false; }
}

const C = {
  ink: '#07080b', bone: '#f4f4f6', amber: '#ffb547',
  floor: '#3d424c', floorCover: '#474d59', corridor: '#2c2f37', slab: '#17191e', ground: '#0b0d11',
  wall: '#c9cdd5', low: '#b9bec8', metal: '#a7aeb9', steel: '#8e96a2', drape: '#9fb6cc', card: '#b8915f', olive: '#5d6450',
  scrubs: '#7f97ad', skin: '#d9c3ad',
};
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0.03, ...o });

export function createScene({ canvas, labelLayer, onPick }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(C.ink); scene.fog = new THREE.Fog(C.ink, 70, 380);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.55;
  const camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.05, 1500); camera.position.set(6, 17, 19);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = 0.08; controls.minDistance = 0.8; controls.maxDistance = 400; controls.maxPolarAngle = Math.PI * 0.49;
  const key = new THREE.DirectionalLight('#ffffff', 1.5); key.position.set(10, 24, 16); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 80 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
  scene.add(key);
  const rim = new THREE.DirectionalLight('#ffd9a0', 0.5); rim.position.set(-14, 10, -12); scene.add(rim);
  scene.add(new THREE.HemisphereLight('#cdd5e3', '#0b0c10', 0.5));
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), mat(C.ground, { roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.32; ground.receiveShadow = true; scene.add(ground);

  const pickables = [];
  const info = (obj, title, text, focus) => obj.traverse((o) => { if (o.isMesh) { o.userData.info = { title, text, focus }; pickables.push(o); } });
  const add = (geo, m, x, y, z, parent, shadow = true) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.castShadow = shadow; me.receiveShadow = true; parent.add(me); return me; };
  const box = (w, h, d, color, x, y, z, parent, o) => add(new THREE.BoxGeometry(w, h, d), typeof color === 'string' ? mat(color, o) : color, x, y + h / 2, z, parent);
  const rbox = (w, h, d, r, color, x, y, z, parent, o) => add(new RoundedBoxGeometry(w, h, d, 3, r), typeof color === 'string' ? mat(color, o) : color, x, y + h / 2, z, parent);

  // ---------- the mounted unit (team CAD: shell + radome lid only) ----------
  const unitHolders = [];
  let unitTemplate = null;
  const fallbackUnit = () => { const g = new THREE.Group(); rbox(0.35, 0.1, 0.23, 0.03, '#eef0f3', 0, -0.05, 0, g, { roughness: 0.4 }); rbox(0.32, 0.02, 0.2, 0.01, '#2a2e36', 0, 0.05, 0, g, { roughness: 0.3 }); return g; };
  try {
    new GLTFLoader().parse(glbBytes.buffer.slice(glbBytes.byteOffset, glbBytes.byteOffset + glbBytes.byteLength), '', (gltf) => {
      gltf.scene.updateMatrixWorld(true);
      const g = new THREE.Group();
      gltf.scene.traverse((m) => {
        if (!m.isMesh) return; const name = m.name || (m.parent && m.parent.name) || '';
        const isLid = name.includes('OMN-01'); const isBase = name.includes('OMN-06'); if (!isLid && !isBase) return;
        const geo = m.geometry.clone(); geo.applyMatrix4(m.matrixWorld); geo.computeVertexNormals();
        const me = new THREE.Mesh(geo, isLid ? mat('#2b2f37', { roughness: 0.25, metalness: 0.1 }) : new THREE.MeshPhysicalMaterial({ color: '#eef0f3', roughness: 0.42, clearcoat: 0.6 }));
        me.castShadow = true; g.add(me);
      });
      if (!g.children.length) return;
      g.position.y = -15; // centre the 0..33 mm stack
      const wrap = new THREE.Group(); wrap.add(g); wrap.scale.setScalar(0.0035); // drawn larger than life so it reads on a projector
      unitTemplate = wrap;
      for (const h of unitHolders) { h.clear(); h.add(unitTemplate.clone()); }
    }, (e) => console.warn('unit model', e));
  } catch (e) { console.warn('unit model', e); }

  // ---------- people ----------
  function person(color) {
    const g = new THREE.Group(); const m = mat(color, { roughness: 0.7 });
    add(new THREE.CapsuleGeometry(0.11, 0.62, 4, 10), m, 0, 0.42, 0, g).scale.x = 1.35;
    add(new THREE.CapsuleGeometry(0.17, 0.42, 4, 12), m, 0, 1.12, 0, g);
    add(new THREE.SphereGeometry(0.11, 18, 14), mat(C.skin, { roughness: 0.6 }), 0, 1.6, 0, g);
    return g;
  }

  // ---------- object models by catalog shape ----------
  const tagPlate = (g, x, y, z, ry = 0) => { const p = add(new THREE.PlaneGeometry(0.06, 0.025), new THREE.MeshBasicMaterial({ color: '#f4f4f6', side: THREE.DoubleSide }), x, y, z, g, false); p.rotation.y = ry; };
  function pumpBox(g, y) { rbox(0.2, 0.24, 0.14, 0.02, '#e3e6eb', 0, y, 0, g); add(new THREE.PlaneGeometry(0.09, 0.06), new THREE.MeshBasicMaterial({ color: '#25364a' }), 0.03, y + 0.16, 0.0705, g, false); tagPlate(g, -0.06, y + 0.05, 0.0705); }
  function pole(g) { add(new THREE.CylinderGeometry(0.014, 0.014, 1.8, 10), mat(C.metal, { metalness: 0.7, roughness: 0.3 }), 0, 0.9, 0, g); add(new THREE.CylinderGeometry(0.26, 0.26, 0.03, 5), mat('#4b505b'), 0, 0.03, 0, g); }
  const SHAPES = {
    pump: (g, onShelf) => { if (!onShelf) pole(g); pumpBox(g, onShelf ? 0 : 0.95); },
    pole: (g) => { pole(g); add(new THREE.TorusGeometry(0.06, 0.008, 6, 16), mat(C.metal), 0, 1.78, 0, g); },
    cart: (g) => { rbox(0.55, 0.06, 0.45, 0.02, '#c4c9d2', 0, 0.75, 0, g); box(0.04, 0.75, 0.04, C.metal, 0, 0, 0, g); rbox(0.36, 0.28, 0.05, 0.02, '#2b2f37', 0, 0.85, 0, g); },
    chair: (g) => { rbox(0.46, 0.06, 0.46, 0.02, '#5b6270', 0, 0.48, 0, g); rbox(0.46, 0.45, 0.05, 0.02, '#5b6270', 0, 0.5, -0.22, g); for (const s of [-1, 1]) add(new THREE.TorusGeometry(0.28, 0.02, 8, 24), mat('#2b2f37'), s * 0.26, 0.3, 0, g).rotation.y = Math.PI / 2; },
    'case-long': (g) => { rbox(0.9, 0.32, 0.4, 0.04, C.olive, 0, 0, 0, g, { roughness: 0.6 }); tagPlate(g, 0.3, 0.2, 0.201); },
    'case-square': (g) => { rbox(0.45, 0.4, 0.4, 0.04, '#3f4550', 0, 0, 0, g); tagPlate(g, 0, 0.25, 0.201); },
    drum: (g) => { const d = add(new THREE.CylinderGeometry(0.4, 0.4, 0.06, 28), mat('#6b4f35'), -0.22, 0.4, 0, g); d.rotation.z = Math.PI / 2; const e = d.clone(); e.position.x = 0.22; g.add(e); const c = add(new THREE.CylinderGeometry(0.26, 0.26, 0.42, 24), mat('#2c2f36'), 0, 0.4, 0, g); c.rotation.z = Math.PI / 2; },
    'carton-s': (g) => { box(0.3, 0.3, 0.3, C.card, 0, 0, 0, g); tagPlate(g, 0, 0.18, 0.151); },
    'carton-w': (g) => { box(0.55, 0.25, 0.35, C.card, 0, 0, 0, g); tagPlate(g, 0.1, 0.15, 0.176); },
    'tall-box': (g) => { box(0.24, 0.6, 0.24, '#c9a678', 0, 0, 0, g); tagPlate(g, 0, 0.4, 0.121); },
    coupling: (g) => { for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.06, 0.06, 0.08, 20), mat(C.steel, { metalness: 0.8, roughness: 0.3 }), s * 0.05, 0.06, 0, g).rotation.z = Math.PI / 2; },
    ring: (g) => { add(new THREE.TorusGeometry(0.06, 0.022, 10, 24), mat(C.steel, { metalness: 0.8, roughness: 0.3 }), 0, 0.03, 0, g).rotation.x = Math.PI / 2; },
    motor: (g) => { const c = add(new THREE.CylinderGeometry(0.2, 0.2, 0.5, 24), mat('#3d5a73', { metalness: 0.4 }), 0, 0.28, 0, g); c.rotation.z = Math.PI / 2; box(0.5, 0.08, 0.36, '#2c2f36', 0, 0, 0, g); },
  };

  // ---------- sites ----------
  const sites = new Map();
  function disposeSite(key) {
    const s = sites.get(key); if (!s) return;
    scene.remove(s.group);
    s.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    for (let i = pickables.length - 1; i >= 0; i--) { let o = pickables[i]; while (o && o !== s.group) o = o.parent; if (o === s.group) pickables.splice(i, 1); }
    for (const h of s.holders) { const i = unitHolders.indexOf(h); if (i >= 0) unitHolders.splice(i, 1); }
    for (const [id, Lb] of labels) if (id.startsWith(`${key}:`)) { Lb.el.remove(); labels.delete(id); }
    sites.delete(key);
  }
  function buildSite(key, world, truth, origin = V(0, 0, 0)) {
    disposeSite(key);
    const group = new THREE.Group(); group.position.copy(origin); scene.add(group);
    const s = { key, world, group, zones: {}, holders: [], ov: new THREE.Group(), covers: {}, objects: [], origin: origin.clone() };
    group.add(s.ov);
    const [mx0, mz0] = toM(0, 0); const [mx1, mz1] = toM(100, 64);
    box(mx1 - mx0 + 0.6, 0.3, mz1 - mz0 + 0.6, C.slab, 0, -0.3, 0, group);
    const corr = add(new THREE.PlaneGeometry(mx1 - mx0, mz1 - mz0), mat(C.corridor, { roughness: 0.95 }), 0, 0.001, 0, group, false); corr.rotation.x = -Math.PI / 2;
    const wallM = mat(C.wall, { roughness: 0.9 }); const lowM = mat(C.low, { roughness: 0.9 });
    const isHospital = world.id === 'hospital';
    for (const z of world.zones) {
      const b = zoneBox(world, z.id);
      const fl = add(new THREE.PlaneGeometry(b.w, b.d), mat(b.cover ? C.floorCover : C.floor, { roughness: 0.95 }), b.cx, 0.003, b.cz, group, false); fl.rotation.x = -Math.PI / 2;
      info(fl, b.label, `${z.cover ? `Covered by a ${z.cover.type}. ` : ''}One Omniscia unit is mounted on the back wall here.`, z.id);
      const backZ = b.north ? b.z0 : b.z1;
      box(b.w, b.north ? 2.7 : 0.55, 0.12, b.north ? wallM : lowM, b.cx, 0, backZ, group);
      for (const x of [b.x0, b.x1]) box(0.08, 0.75, b.d, lowM, x, 0, b.cz, group);
      // furniture
      if (z.cover) s.covers[z.id] = buildCover(group, world, b, z.cover.type);
      else if (!isHospital) { // racks against the back wall
        const rz = backZ + (b.north ? 0.45 : -0.45);
        for (const y of [0.45, 0.95]) box(b.w - 0.6, 0.04, 0.7, '#6f7682', b.cx, y, rz, group, { metalness: 0.4 });
        for (const x of [b.x0 + 0.35, b.x1 - 0.35]) box(0.05, 1.3, 0.7, '#5a606b', x, 0, rz, group);
      } else if (z.id === 'UTIL') { for (let k = 0; k < 3; k++) rbox(1.1, 1.6, 0.45, 0.02, '#aeb4be', b.x0 + 0.9 + k * 1.3, 0, backZ - 0.35, group); }
      // mounted unit with a sensing cone
      const mnt = unitMount(world, z.id);
      const holder = new THREE.Group(); holder.position.set(mnt.x, mnt.y, mnt.z);
      holder.rotation.set(mnt.faceZ * (Math.PI / 2 + 0.55), 0, 0);
      holder.add(unitTemplate ? unitTemplate.clone() : fallbackUnit());
      group.add(holder); unitHolders.push(holder); s.holders.push(holder);
      if (b.north) box(0.08, 0.06, 0.12, '#30343c', mnt.x, mnt.y + 0.06, mnt.z - mnt.faceZ * 0.02, group);
      else box(0.025, 0.75, 0.025, '#30343c', mnt.x, mnt.y + 0.05, mnt.z, group); // ceiling drop rod (ceiling not drawn)
      const led = add(new THREE.SphereGeometry(0.018, 12, 8), new THREE.MeshBasicMaterial({ color: C.amber, toneMapped: false }), mnt.x + 0.1, mnt.y + 0.07, mnt.z + mnt.faceZ * 0.04, group, false);
      const from = V(mnt.x, mnt.y, mnt.z); const to = V(mnt.aim.x, 0.02, mnt.aim.z); const len = from.distanceTo(to);
      const coneGeo = new THREE.ConeGeometry(Math.min(b.w, b.d) * 0.42, len, 40, 1, true); coneGeo.translate(0, -len / 2, 0);
      const coneM = new THREE.MeshBasicMaterial({ color: C.amber, transparent: true, opacity: 0.02, side: THREE.FrontSide, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
      const cone = new THREE.Mesh(coneGeo, coneM); cone.position.copy(from); cone.quaternion.setFromUnitVectors(V(0, -1, 0), to.clone().sub(from).normalize()); group.add(cone);
      const outline = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([V(b.x0 + 0.05, 0.02, b.z0 + 0.05), V(b.x1 - 0.05, 0.02, b.z0 + 0.05), V(b.x1 - 0.05, 0.02, b.z1 - 0.05), V(b.x0 + 0.05, 0.02, b.z1 - 0.05)]), new THREE.LineBasicMaterial({ color: C.bone, transparent: true, opacity: 0 }));
      group.add(outline);
      info(holder, `Omniscia unit · ${b.label}`, 'The team\'s CAD enclosure (camera + radar module), mounted in place. The camera keeps last-seen memory of what it could see; the radar looks through soft covers, not metal. CAD concept, not a tested sensing device.', z.id);
      s.zones[z.id] = { b, cone, led, outline, mnt: { ...mnt, x: mnt.x + origin.x, z: mnt.z + origin.z } };
      label(`${key}:zone:${z.id}`, () => group.localToWorld(V(b.cx, 2.95, backZ)), b.label, 'room');
    }
    // objects (truth: what is physically there)
    for (const inst of truth.instances) {
      const cat = world.catalog[inst.cat]; const p = slotTo3D(world, inst.zone, inst.slot);
      const g = new THREE.Group(); const b = zoneBox(world, inst.zone);
      let y = 0;
      if (p.inCover) { const c = s.covers[inst.zone]; y = c ? c.shelfY(p.row) : 0; }
      else if (!isHospital) y = cat.size === 'small' ? 0.99 : cat.size === 'medium' ? 0.49 : 0;
      const rz = !p.inCover && !isHospital ? (b.north ? b.z0 + 0.5 : b.z1 - 0.5) : p.z;
      (SHAPES[cat.shape] || SHAPES['carton-s'])(g, p.inCover || (!isHospital && y > 0));
      g.position.set(p.x, y, rz); if (!b.north) g.rotation.y = Math.PI;
      group.add(g); s.objects.push(g);
      info(g, cat.label, 'What is physically here. Omniscia only knows it through what a unit has seen or sensed, and a tag only counts once it is read.');
    }
    s.ov.renderOrder = 5;
    sites.set(key, s);
    return s;
  }
  function buildCover(group, world, b, type) {
    const back = b.north ? b.z0 + 1.1 : b.z1 - 1.1; const g = new THREE.Group(); g.position.set(b.cx, 0, back); group.add(g);
    const c = { type, g, open: 0, target: 0, shelfY: () => 0, parts: [] };
    if (type === 'drape') {
      rbox(1.3, 0.05, 0.75, 0.02, '#c4c9d2', 0, 0.62, 0, g); for (const [x, z] of [[-0.6, -0.33], [0.6, -0.33], [-0.6, 0.33], [0.6, 0.33]]) box(0.04, 0.62, 0.04, C.metal, x, 0, z, g);
      box(1.2, 0.03, 0.68, '#9aa2ad', 0, 0.12, 0, g);
      const geo = new THREE.BoxGeometry(1.42, 0.72, 0.88, 18, 8, 12); const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i); const y = p.getY(i); const z = p.getZ(i); const sag = y > 0.3 ? 0 : 0.03 * Math.sin(x * 14) * Math.cos(z * 11); p.setXYZ(i, x * (1 + (0.36 - y) * 0.05) + sag, y + 0.012 * Math.sin(x * 23 + z * 9), z * (1 + (0.36 - y) * 0.05) + sag); }
      geo.computeVertexNormals();
      const drape = add(geo, mat(C.drape, { roughness: 1, side: THREE.DoubleSide, transparent: true, opacity: 1 }), 0, 0.72 + 0.03 - 0.36 + 0.36, 0, g);
      drape.position.y = 0.44; c.parts.push(drape);
      c.shelfY = () => 0.155;
      c.apply = (u) => { const a = Math.sin(Math.PI * u) * 0.35; drape.position.y = 0.44 + a - u * 0.38; drape.position.x = u * 1.15; drape.scale.set(1 - u * 0.25, 1 - u * 0.88, 1 - u * 0.1); };
      info(g, 'Draped cart', 'A cloth drape over an equipment cart. Cloth is a soft cover: the radar is meant to look through it, the camera cannot.', b.id);
    } else if (type === 'cabinet') {
      const W = 1.3; const H = 1.9; const D = 0.6; const steel = mat('#9aa1ac', { metalness: 0.75, roughness: 0.35 });
      box(W, 0.04, D, steel, 0, 0, 0, g); box(W, 0.04, D, steel, 0, H - 0.04, 0, g); box(0.04, H, D, steel, -W / 2, 0, 0, g); box(0.04, H, D, steel, W / 2, 0, 0, g); box(W, H, 0.03, steel, 0, 0, -D / 2, g);
      for (const y of [0.55, 1.15]) box(W - 0.06, 0.03, D - 0.04, '#7c8490', 0, y, 0, g, { metalness: 0.6 });
      const doors = [-1, 1].map((s) => { const pv = new THREE.Group(); pv.position.set(s * W / 2, 0, D / 2); g.add(pv); box(W / 2 - 0.01, H, 0.025, steel, -s * W / 4, 0, 0, pv); box(0.02, 0.22, 0.03, '#30343c', -s * (W / 2 - 0.07), 0.95, 0.02, pv); return { pv, s }; });
      c.shelfY = (row) => (row ? 1.17 : 0.57);
      c.apply = (u) => { for (const d of doors) d.pv.rotation.y = d.s * u * 1.9; };
      info(g, 'Metal cabinet', 'Closed metal blocks mmWave. The scan says "blocked", not "empty". Opening it is an authorized, physical step.', b.id);
    } else if (type === 'lid') {
      box(0.7, 0.42, 0.5, '#3f6f8f', 0, 0, 0, g, { roughness: 0.6 }); const lid = box(0.74, 0.05, 0.54, '#2f566f', 0, 0.42, 0, g); c.shelfY = () => 0.08;
      const tote = g.children[0]; tote.material.transparent = true; tote.material.opacity = 0.9;
      c.apply = (u) => { lid.position.y = 0.445 + u * 0.5; lid.rotation.x = -u * 0.8; tote.material.opacity = 0.9 - u * 0.5; };
      info(g, 'Tote with lid', 'A plastic lid is a soft cover in this model.', b.id);
    } else if (type === 'wrap') {
      box(1.2, 0.14, 1.0, '#8a6a46', 0, 0, 0, g); const wrap = box(1.22, 1.1, 1.02, new THREE.MeshPhysicalMaterial({ color: '#e7edf3', roughness: 0.25, transparent: true, opacity: 0.55, depthWrite: false }), 0, 0.14, 0, g);
      c.shelfY = (row) => 0.16 + row * 0.42;
      c.apply = (u) => { wrap.material.opacity = 0.55 * (1 - u); wrap.visible = u < 0.98; };
      info(g, 'Wrapped pallet', 'Stretch wrap is a soft cover in this model.', b.id);
    } else { c.apply = () => {}; }
    c.apply(0);
    return c;
  }

  // ---------- labels (with simple collision avoidance) ----------
  const labels = new Map();
  function label(id, getPos, text, cls = '') {
    let Lb = labels.get(id);
    if (!Lb) { const el = document.createElement('div'); el.innerHTML = '<i></i><span></span>'; labelLayer.appendChild(el); Lb = { el, on: false }; labels.set(id, Lb); }
    Lb.getPos = getPos; Lb.el.className = `tag ${cls}`; Lb.el.querySelector('span').textContent = text; Lb.w = 0;
    return Lb;
  }
  let shown = [];
  function showLabels(ids) { shown = ids; for (const [id, Lb] of labels) { Lb.on = ids.includes(id); if (!Lb.on) Lb.el.classList.remove('on'); } }

  // ---------- overlays (from inference only) ----------
  const ovLabelIds = (key) => [...labels.keys()].filter((id) => id.startsWith(`${key}:ov:`));
  function applyOverlays(key, ov) {
    const s = sites.get(key); if (!s) return [];
    s.ov.clear();
    for (const id of ovLabelIds(key)) { labels.get(id).el.remove(); labels.delete(id); }
    for (const [zid, c] of Object.entries(s.covers)) c.target = ov.revealed.includes(zid) ? 1 : 0;
    for (const [zid, z] of Object.entries(s.zones)) { z.outline.material.opacity = 0; z.state = 'idle'; void zid; }
    const ids = [];
    ov.items.forEach((it, i) => {
      const zone = s.zones[it.zone]; if (!zone) return;
      const b = zone.b; const id = `${key}:ov:${i}`;
      if (it.kind === 'looked') { zone.outline.material.opacity = 0.75; zone.outline.material.color.set(it.notFound ? '#8a909c' : C.bone); if (it.notFound) { label(id, () => s.group.localToWorld(V(b.cx + 0.6, 0.9, b.north ? b.z0 + 1.4 : b.z1 - 1.4)), 'Looked here · not found', 'dim'); ids.push(id); } return; }
      if (it.kind === 'lastSeen') {
        label(id, () => s.group.localToWorld(V(b.cx - 1.6, 2.0, b.north ? b.z0 + 0.8 : b.z1 - 0.8)), it.text, 'mem'); ids.push(id); return;
      }
      if (it.kind === 'candidate') {
        const col = it.status === 'match' ? C.amber : it.status === 'mismatch' ? '#7c828e' : C.bone;
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.38, 40), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }));
        ring.rotation.x = -Math.PI / 2; ring.position.set(it.at.x, 0.04, it.at.z); ring.userData.pulse = it.status !== 'mismatch'; s.ov.add(ring);
        if (it.confirmed) { add(new THREE.CylinderGeometry(0.012, 0.012, 0.5, 8), new THREE.MeshBasicMaterial({ color: C.amber, toneMapped: false }), it.at.x + 0.45, 1.05, it.at.z, s.ov, false); add(new THREE.SphereGeometry(0.06, 16, 12), new THREE.MeshBasicMaterial({ color: C.amber, toneMapped: false }), it.at.x + 0.45, 1.32, it.at.z, s.ov, false); }
        label(id, () => s.group.localToWorld(V(it.at.x + (it.confirmed ? 0.5 : 0), it.confirmed ? 1.4 : 1.35, it.at.z)), it.text, it.status === 'match' ? 'hot rt' : it.status === 'mismatch' ? 'dim rt' : 'rt'); ids.push(id); return;
      }
      if (it.kind === 'region') {
        const dome = new THREE.Mesh(new THREE.SphereGeometry(0.62, 28, 18), new THREE.MeshBasicMaterial({ color: C.amber, transparent: true, opacity: 0.18, depthWrite: false, depthTest: false, toneMapped: false }));
        dome.scale.set(1.0, 0.55, 0.75); dome.position.set(it.at.x, 0.4, it.at.z); dome.renderOrder = 10; dome.userData.pulse = true; s.ov.add(dome);
        label(id, () => s.group.localToWorld(V(it.at.x - 1.5, 1.25, it.at.z)), it.text, 'hot rt'); ids.push(id); zone.state = 'sense'; return;
      }
      if (it.kind === 'blocked') {
        const tex = hatchTex(); const plane = add(new THREE.PlaneGeometry(1.4, 1.95), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }), b.cx, 0.98, (b.north ? b.z0 + 1.1 : b.z1 - 1.1) + (b.north ? 0.33 : -0.33), s.ov, false);
        void plane; label(id, () => s.group.localToWorld(V(b.cx, 2.1, b.north ? b.z0 + 1.4 : b.z1 - 1.4)), it.text, 'warn rt'); ids.push(id); zone.state = 'blocked';
      }
    });
    if (ov.active && s.zones[ov.active.zone]) s.zones[ov.active.zone].state = ['scan'].includes(ov.active.type) ? 'sense' : ['inspect', 'read', 'reveal'].includes(ov.active.type) ? 'look' : s.zones[ov.active.zone].state;
    s.lostTracking = ov.tracking === 'lost';
    return ids;
  }
  let hatch = null;
  function hatchTex() { if (hatch) return hatch; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.strokeStyle = 'rgba(255,181,71,.75)'; g.lineWidth = 6; for (let i = -128; i < 256; i += 22) { g.beginPath(); g.moveTo(i, 128); g.lineTo(i + 128, 0); g.stroke(); } hatch = new THREE.CanvasTexture(c); hatch.wrapS = hatch.wrapT = THREE.RepeatWrapping; hatch.repeat.set(3, 4); return hatch; }
  function setZoneStates(key, states) { const s = sites.get(key); if (!s) return; for (const [zid, st] of Object.entries(states)) if (s.zones[zid]) s.zones[zid].state = st; }

  // ---------- camera ----------
  let tween = null;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let speed = 1; let clockBase = 0; let realBase = 0;
  const now = () => clockBase + (performance.now() / 1000 - realBase) * speed;
  function setSpeed(v) { clockBase = now(); realBase = performance.now() / 1000; speed = v; }
  function flyTo(shot, dur = 1.6) {
    if (!shot) return; if (reduced) dur = 0.01;
    tween = { fromPos: camera.position.clone(), fromT: controls.target.clone(), toPos: shot.pos.clone(), toT: shot.target.clone(), t0: now(), dur }; controls.enabled = false;
  }
  function zoneShot(key, zid, dist = 1) {
    const s = sites.get(key); const b = s.zones[zid].b; const o = s.origin; const side = b.north ? 1 : -1;
    return { pos: V(o.x + b.cx + 1.4 * dist, 3.1 * dist, o.z + b.cz + side * 4.4 * dist), target: V(o.x + b.cx, 0.7, o.z + b.cz - side * 0.3) };
  }
  const SHOTS = { overview: { pos: V(3, 17, 19), target: V(-1.2, 0, 0.8) }, world: { pos: V(40, 120, 150), target: V(0, 0, -20) } };
  controls.addEventListener('start', () => { tween = null; controls.enabled = true; });

  // ---------- view offset (panels) ----------
  let insets = { left: 0, right: 0 };
  function setInsets(left, right) { insets = { left, right }; resize(); }
  function resize() {
    const w = canvas.clientWidth; const h = canvas.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    const shift = (insets.left - insets.right) / 2; if (shift) camera.setViewOffset(w, h, -shift, 0, w, h); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);

  // ---------- nurse ----------
  const nurse = person(C.scrubs); nurse.visible = false; scene.add(nurse);
  let walk = null; // { pts, t0, dur }
  function setNurse(at, rotY = 0) { nurse.visible = !!at; walk = null; if (at) { nurse.position.copy(at); nurse.rotation.y = rotY; } }
  function walkNurse(pts, dur) { nurse.visible = true; walk = { curve: new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.1), t0: now(), dur }; }

  // ---------- picking ----------
  const ray = new THREE.Raycaster(); let down = null;
  canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; });
  canvas.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) return;
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera({ x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -((e.clientY - r.top) / r.height) * 2 + 1 }, camera);
    const vis = (o) => { while (o) { if (!o.visible) return false; o = o.parent; } return true; };
    const hit = ray.intersectObjects(pickables, false).find((h) => vis(h.object));
    onPick && onPick(hit ? hit.object.userData.info : null, { x: e.clientX, y: e.clientY });
  });

  // ---------- loop ----------
  let last = now();
  const tmp = new THREE.Vector3();
  function frame() {
    const tn = now(); const dt = Math.min(0.05, Math.max(0, tn - last)); last = tn;
    if (tween) { const u = ease(clamp((tn - tween.t0) / tween.dur)); camera.position.lerpVectors(tween.fromPos, tween.toPos, u); controls.target.lerpVectors(tween.fromT, tween.toT, u); if (u >= 1) { tween = null; controls.enabled = true; } }
    controls.update();
    if (walk) { const u = clamp((tn - walk.t0) / walk.dur); const p = walk.curve.getPoint(u); const q = walk.curve.getPoint(Math.min(1, u + 0.01)); nurse.position.copy(p); if (q.distanceTo(p) > 1e-4) nurse.rotation.y = Math.atan2(q.x - p.x, q.z - p.z); nurse.position.y = Math.abs(Math.sin(tn * 9)) * 0.03; if (u >= 1) walk.t0 = tn; }
    const pulse = 0.5 + 0.5 * Math.sin(tn * 3.2);
    for (const s of sites.values()) {
      for (const c of Object.values(s.covers)) { c.open += (c.target - c.open) * Math.min(1, dt * 2.5); c.apply(ease(clamp(c.open))); }
      for (const z of Object.values(s.zones)) {
        const st = s.lostTracking ? 'lost' : z.state;
        const o = st === 'sense' ? 0.03 + 0.03 * pulse : st === 'look' ? 0.028 : st === 'blocked' ? 0.025 : st === 'glow' ? 0.025 + 0.025 * pulse : st === 'lost' ? 0.0 : 0.018;
        z.cone.material.opacity = o; z.cone.material.color.set(st === 'look' ? '#cfd6e2' : C.amber);
        z.led.material.color.set(st === 'lost' ? '#555a63' : C.amber).multiplyScalar(st === 'idle' ? 0.55 + 0.25 * pulse : 1);
      }
      s.ov.children.forEach((m) => { if (m.userData.pulse) m.material.opacity = (m.geometry.type === 'SphereGeometry' ? 0.1 : 0.6) + (m.geometry.type === 'SphereGeometry' ? 0.1 : 0.35) * pulse; });
    }
    renderer.render(scene, camera);
    // labels
    const w = canvas.clientWidth; const h = canvas.clientHeight; const placed = [];
    for (const [, Lb] of labels) {
      if (!Lb.on) continue;
      tmp.copy(Lb.getPos()).project(camera);
      const vis = tmp.z < 1 && tmp.x > -1.1 && tmp.x < 1.1 && tmp.y > -1.1 && tmp.y < 1.1;
      Lb.el.classList.toggle('on', vis);
      if (vis) { if (!Lb.w) Lb.w = Lb.el.offsetWidth || 160; placed.push({ Lb, x: (tmp.x * 0.5 + 0.5) * w, y: (-tmp.y * 0.5 + 0.5) * h }); }
    }
    placed.sort((a, b) => a.y - b.y); const gap = Math.max(26, h * 0.028);
    for (let i = 0; i < placed.length; i++) { const p = placed[i]; for (let j = 0; j < i; j++) { const q = placed[j]; if (p.x < q.x + q.Lb.w && q.x < p.x + p.Lb.w && p.y - q.y < gap) p.y = q.y + gap; } p.Lb.el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0)`; }
    requestAnimationFrame(frame);
  }
  resize(); requestAnimationFrame(frame);

  return {
    buildSite, disposeSite, applyOverlays, setZoneStates, flyTo, zoneShot, SHOTS, setInsets, resize, showLabels, label, setNurse, walkNurse, setSpeed, now,
    sites, zoneLabelIds: (key) => [...labels.keys()].filter((id) => id.startsWith(`${key}:zone:`)), V,
  };
}
