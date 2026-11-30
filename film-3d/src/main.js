// Omniscia 3D CAD film. One pinned stage, one rAF loop: Lenis advances, then the whole scene is a
// function of scroll progress p (0..1). Beats are written as windows below.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import Lenis from 'lenis';
import glbBytes from '../assets/omniscia_v1.glb';
import { LAYERS, BUILD, COPY, LINKS } from './content.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const range = (v, a, b) => clamp((v - a) / (b - a));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const easeOut = (t) => 1 - (1 - t) ** 3;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- beats (fractions of the pinned stage) ----------
// 0.00–0.10  hero: closed device turns on its turntable
// 0.11–0.22  the stack separates into six layers
// 0.22–0.46  a guided tour, one layer at a time
// 0.47–0.80  rebuild in the macro's order, camera orbits once
// 0.81–0.91  x-ray: shell ghosts, camera and radar light up
// 0.92–1.00  closed again, title
const W = { hero: [0, 0.1], explode: [0.11, 0.22], tour: [0.23, 0.46], buildIntro: [0.46, 0.5], build: [0.5, 0.8], xray: [0.81, 0.91], end: [0.92, 1] };

// Capture mode (#capture): captions fade by scroll position so a frame-by-frame render looks right.
const CAPTURE = location.hash === '#capture';
function capWindow(c) {
  const i = +c.dataset.i;
  if (c.classList.contains('hero')) return [-1, W.hero[1]];
  if (c.classList.contains('stack')) return [W.explode[0] + 0.01, W.tour[0]];
  if (c.classList.contains('tour')) { const l = (W.buildIntro[0] - W.tour[0]) / LAYERS.length; return [W.tour[0] + i * l, W.tour[0] + (i + 1) * l]; }
  if (c.classList.contains('bintro')) return [W.buildIntro[0], W.build[0]];
  if (c.classList.contains('build')) { const l = (W.build[1] - W.build[0]) / BUILD.length; return [W.build[0] + i * l, W.build[0] + (i + 1) * l]; }
  if (c.classList.contains('xray')) return W.xray;
  return [W.end[0], 2];
}

// ---------- DOM ----------
const root = document.getElementById('app');
const tourItems = LAYERS.map((l, i) => `<div class="cap tour" data-i="${i}"><p class="k">${i + 1} of ${LAYERS.length}</p><h3>${esc(l.name)}</h3><p>${esc(l.what)}</p><p class="st">${esc(l.status)}</p></div>`).join('');
const buildItems = BUILD.map((b, i) => `<div class="cap build" data-i="${i}"><p class="k">Step ${i + 1} of ${BUILD.length}</p><h3>${esc(b.title)}</h3><p class="log mono">${esc(b.log)}</p></div>`).join('');
root.innerHTML = `
<nav class="nav"><a class="brand" href="#top"><svg viewBox="0 0 100 100" aria-hidden="true"><defs><mask id="mk"><rect x="-50" y="-50" width="200" height="200" fill="white"/><circle cx="74.04" cy="25.96" r="10" fill="black"/></mask></defs><circle cx="50" cy="50" r="34" fill="none" stroke="#f4f4f6" stroke-width="3.6" mask="url(#mk)"/><circle cx="74.04" cy="25.96" r="7" fill="#ffb547"/></svg><span>Omniscia</span></a><span class="sp"></span><a class="lnk" href="${LINKS.waitlist}">Join the waitlist</a></nav>
<section class="stage" id="top">
  <div class="pin">
    <canvas class="gl" aria-label="3D model of the Omniscia handheld concept"></canvas>
    <div class="labels" aria-hidden="true">${LAYERS.map((l) => `<span class="tag" data-id="${l.id}"><i></i>${esc(l.name.split(' ')[0])}</span>`).join('')}</div>
    <div class="copy">
      <div class="cap hero"><p class="eyebrow">${esc(COPY.heroEyebrow)}</p><h1>${esc(COPY.heroTitle[0])}<br>${esc(COPY.heroTitle[1])}<em>${esc(COPY.heroTitle[2])}</em>${esc(COPY.heroTitle[3])}</h1><p class="sub">${esc(COPY.heroSub)}</p><div class="ctas"><button class="pill primary" data-play>Play the film</button></div></div>
      <div class="cap stack"><h2>${esc(COPY.stackTitle)}</h2><p>${esc(COPY.stackSub)}</p></div>
      ${tourItems}
      <div class="cap bintro"><h2>${esc(COPY.buildTitle)}</h2><p>${esc(COPY.buildSub)}</p></div>
      ${buildItems}
      <div class="cap xray"><h2>${esc(COPY.xrayTitle)}</h2><p>${esc(COPY.xraySub)}</p></div>
      <div class="cap end"><h2>${esc(COPY.endTitle[0])}<em>${esc(COPY.endTitle[1])}</em>${esc(COPY.endTitle[2])}</h2><p>${esc(COPY.next)}</p></div>
    </div>
    <p class="chip">${esc(COPY.chip)}</p>
    <div class="dims mono" aria-hidden="true"></div>
  </div>
</section>
<section class="after">
  <h2>See where it goes next.</h2>
  <div class="ctas"><a class="pill primary" href="${LINKS.searchFilm}">Watch it search, in four settings</a><a class="pill" href="${LINKS.simulator}">Try the simulator</a><a class="pill" href="${LINKS.waitlist}">Join the waitlist</a></div>
  <p class="url mono">${esc(LINKS.waitlistLabel)}</p>
  <table class="spec"><thead><tr><th>Part</th><th>What it is</th><th>Status</th></tr></thead><tbody>${LAYERS.map((l) => `<tr><td>${esc(l.name)}</td><td>${esc(l.what)}</td><td>${esc(l.status)}</td></tr>`).join('')}<tr><td>OMN-07 Standoff ×8</td><td>M2.5 × 6 mm spacers between boards.</td><td>CAD geometry only.</td></tr></tbody></table>
  <p class="fine">Model: Omniscia Handheld v1 STEP assembly, exported from SolidWorks and shown here as-is, coloured to match the team's renders. CAD concept, not a tested sensing device. No sensing results are shown or implied.</p>
</section>
<div class="player" role="group" aria-label="Film controls"><button class="pp" data-play>Play</button><span class="now">Hardware concept</span><span class="pbar"><b></b></span></div>`;

const canvas = root.querySelector('.gl');
const caps = [...root.querySelectorAll('.cap')];
if (CAPTURE) document.documentElement.classList.add('capture');
const tags = Object.fromEntries([...root.querySelectorAll('.tag')].map((t) => [t.dataset.id, t]));
const dims = root.querySelector('.dims');
const stage = root.querySelector('.stage');

// ---------- three ----------
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#07080b');
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
const camera = new THREE.PerspectiveCamera(30, 1, 1, 5000);
const key = new THREE.DirectionalLight('#ffffff', 1.4); key.position.set(160, 260, 120); scene.add(key);
const rim = new THREE.DirectionalLight('#ffd9a0', 0.9); rim.position.set(-200, 120, -180); scene.add(rim);
scene.add(new THREE.HemisphereLight('#c9d2e0', '#0b0c10', 0.35));
// soft floor glow
const floor = new THREE.Mesh(new THREE.CircleGeometry(260, 64), new THREE.MeshBasicMaterial({ color: '#ffb547', transparent: true, opacity: 0.05, depthWrite: false }));
floor.rotation.x = -Math.PI / 2; floor.position.y = -0.5; floor.visible = false;

const parts = []; // { mesh, layer, baseY, mat }
const model = new THREE.Group(); scene.add(model);
const layerOf = (name, bb) => {
  if (name.includes('OMN-07')) return bb.min.y < 15 ? 'cpu' : 'dsp';
  return LAYERS.find((l) => l.match.some((m) => name.includes(m))).id;
};
new GLTFLoader().parse(glbBytes.buffer.slice(glbBytes.byteOffset, glbBytes.byteOffset + glbBytes.byteLength), '', (gltf) => {
  gltf.scene.updateMatrixWorld(true);
  const meshes = [];
  gltf.scene.traverse((o) => { if (o.isMesh) meshes.push(o); });
  for (const m of meshes) {
    const name = m.name || m.parent.name;
    m.geometry.applyMatrix4(m.matrixWorld);
    m.geometry.computeVertexNormals();
    m.geometry.computeBoundingBox();
    const bb = m.geometry.boundingBox;
    const layer = layerOf(name, bb);
    let mat;
    if (layer === 'lid') mat = new THREE.MeshPhysicalMaterial({ color: '#dfe8f2', roughness: 0.08, metalness: 0, transparent: true, opacity: 0.32, clearcoat: 1, depthWrite: false, side: THREE.DoubleSide });
    else if (layer === 'base') mat = new THREE.MeshPhysicalMaterial({ color: '#eef0f3', roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.3, transparent: true, opacity: 1 });
    else if (name.includes('OMN-07')) mat = new THREE.MeshStandardMaterial({ color: '#c49a45', metalness: 0.85, roughness: 0.32, transparent: true, opacity: 1 });
    else mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.15, transparent: true, opacity: 1, emissive: new THREE.Color('#ffb547'), emissiveIntensity: 0 });
    const mesh = new THREE.Mesh(m.geometry, mat);
    mesh.name = name;
    mesh.userData = { layer, vendor: /Raspberry|LD2410B/.test(name), baseOpacity: mat.opacity };
    model.add(mesh); parts.push(mesh);
  }
  model.position.y = 0;
  ready = true;
  resize(); render(currentP(), true);
}, (e) => { console.error(e); });
let ready = false;

// ---------- camera path ----------
const deg = (d) => (d * Math.PI) / 180;
function setCam(az, el, dist, ty) {
  const a = deg(az); const e = deg(el);
  const narrow = innerWidth < innerHeight;
  const d = dist * (narrow ? 2.35 : 1.28);
  camera.position.set(Math.sin(a) * Math.cos(e) * d, ty + Math.sin(e) * d, Math.cos(a) * Math.cos(e) * d);
  const side = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)).multiplyScalar(narrow ? 0 : -0.2 * d);
  camera.lookAt(side.x, ty - (narrow ? d * 0.085 : 0), side.z);
}
const lift = Object.fromEntries(LAYERS.map((l) => [l.id, l.lift]));
const layerIdx = Object.fromEntries(LAYERS.map((l, i) => [l.id, i]));

// ---------- the frame: everything is a function of p ----------
function render(p) {
  if (!ready) return;
  // explode amount per layer (staggered: top layers leave first)
  const ex = range(p, ...W.explode);
  const rebuild = range(p, ...W.buildIntro) > 0;
  let az; let el; let dist; let ty;
  // camera
  if (p < W.explode[0]) { const t = smooth(range(p, ...W.hero)); az = lerp(28, 62, t); el = lerp(30, 22, t); dist = lerp(240, 205, t); ty = 15; }
  else if (p < W.tour[0]) { const t = smooth(ex); az = lerp(62, 40, t); el = lerp(22, 16, t); dist = lerp(205, 360, t); ty = lerp(15, 70, t); }
  else if (p < W.buildIntro[0]) {
    const tp = range(p, ...W.tour) * LAYERS.length; const k = Math.min(LAYERS.length - 1, Math.floor(tp)); const f = tp - k;
    const yk = lift[LAYERS[k].id] + 15; const yPrev = k ? lift[LAYERS[k - 1].id] + 15 : 62;
    const t = smooth(clamp(f / 0.4));
    az = 40 + Math.sin((k + t) * 0.9) * 14; el = 14; dist = k === 0 && f < 0.4 ? lerp(360, 230, t) : 230; ty = lerp(k ? yPrev : 70, yk, t);
  } else if (p < W.xray[0]) {
    const t = range(p, W.buildIntro[0], W.build[1]);
    az = 40 + smooth(t) * 360; el = lerp(16, 26, smooth(range(p, ...W.buildIntro))); dist = lerp(200, 250, smooth(range(p, ...W.buildIntro))); ty = lerp(30, 20, t);
  } else if (p < W.end[0]) { const t = smooth(range(p, ...W.xray)); az = lerp(40, 70, t); el = lerp(26, 38, t); dist = lerp(250, 175, t); ty = 15; }
  else { const t = smooth(range(p, ...W.end)); az = lerp(70, 34, t); el = lerp(38, 24, t); dist = lerp(175, 265, t); ty = 15; }
  setCam(az, el, dist, ty);

  // parts
  const tp = range(p, ...W.tour) * LAYERS.length; const tourK = p >= W.tour[0] && p < W.buildIntro[0] ? Math.min(LAYERS.length - 1, Math.floor(tp)) : -1;
  const bp = range(p, ...W.build) * BUILD.length; const buildK = Math.min(BUILD.length - 1, Math.floor(bp)); const bf = bp - buildK;
  const xr = smooth(range(p, W.xray[0], W.xray[0] + 0.03)) * (1 - smooth(range(p, W.end[0], W.end[0] + 0.03)));
  for (const m of parts) {
    const L = m.userData.layer; const li = layerIdx[L];
    let y = 0; let op = m.userData.baseOpacity; let glow = 0;
    if (!rebuild) {
      const stagger = clamp(ex * 1.6 - (li / LAYERS.length) * 0.6);
      y = lift[L] * easeOut(stagger);
      if (tourK >= 0 && L !== LAYERS[tourK].id) op *= 0.28;
    } else if (p < W.xray[0]) {
      // which build step brings this layer in
      const si = BUILD.findIndex((b) => b.layers.includes(L));
      const appearT = range(p, W.build[0] + (si / BUILD.length) * (W.build[1] - W.build[0]), W.build[0] + ((si + 0.55) / BUILD.length) * (W.build[1] - W.build[0]));
      const introFade = 1 - smooth(range(p, ...W.buildIntro));
      if (p < W.build[0]) { y = lift[L] * introFade; if (L !== 'base') op *= introFade; }
      else if (si === 0) { y = 0; }
      else { y = (1 - easeOut(appearT)) * 70; op *= appearT; }
      if (si === buildK && m.userData.vendor && bf > 0.3) glow = 0.35;
    } else {
      if (L === 'base' || L === 'lid') op *= lerp(1, 0.12, xr);
      if (m.userData.vendor) glow = 0.9 * xr * (0.75 + 0.25 * Math.sin(performance.now() / 300));
    }
    m.position.y = y;
    m.material.opacity = op;
    m.visible = op > 0.01;
    m.material.depthWrite = op > 0.95 && L !== 'lid';
    if ('emissiveIntensity' in m.material) m.material.emissiveIntensity = glow;
  }
  // captions
  let active = null;
  if (p < W.hero[1]) active = root.querySelector('.cap.hero');
  else if (p >= W.explode[0] + 0.01 && p < W.tour[0]) active = root.querySelector('.cap.stack');
  else if (tourK >= 0) active = root.querySelector(`.cap.tour[data-i="${tourK}"]`);
  else if (p >= W.buildIntro[0] && p < W.build[0]) active = root.querySelector('.cap.bintro');
  else if (p >= W.build[0] && p < W.build[1]) active = root.querySelector(`.cap.build[data-i="${buildK}"]`);
  else if (p >= W.xray[0] && p < W.xray[1]) active = root.querySelector('.cap.xray');
  else if (p >= W.end[0]) active = root.querySelector('.cap.end');
  if (CAPTURE) {
    for (const c of caps) {
      const [a, b] = capWindow(c);
      const o = smooth(range(p, a, a + 0.008)) * (1 - smooth(range(p, b - 0.008, b)));
      c.style.transition = 'none'; c.style.opacity = String(o); c.style.transform = `translateY(${-50 + (1 - o) * 6}%)`;
    }
  } else for (const c of caps) c.classList.toggle('on', c === active);
  // tags follow their layer while exploded
  const showTags = p >= W.explode[0] + 0.05 && p < W.buildIntro[0];
  for (const l of LAYERS) {
    const t = tags[l.id];
    if (!showTags) { t.style.opacity = '0'; continue; }
    const v = new THREE.Vector3(52, lift[l.id] * easeOut(clamp(ex * 1.6 - (layerIdx[l.id] / LAYERS.length) * 0.6)) + (l.id === 'base' ? 15 : 4), 33).project(camera);
    const x = (v.x * 0.5 + 0.5) * canvas.clientWidth; const yy = (-v.y * 0.5 + 0.5) * canvas.clientHeight;
    t.style.transform = `translate3d(${x.toFixed(1)}px, ${yy.toFixed(1)}px, 0)`;
    t.style.opacity = String(tourK < 0 ? 0.75 : l.id === LAYERS[tourK].id ? 1 : 0.3);
    t.classList.toggle('hot', tourK >= 0 && l.id === LAYERS[tourK].id);
  }
  dims.textContent = p < W.explode[0] ? '100 × 66 × 33 mm' : p < W.buildIntro[0] ? `stack · ${(ex * 112 + 33).toFixed(0)} mm tall` : p < W.build[1] ? `build step ${buildK + 1}/${BUILD.length}` : '100 × 66 × 33 mm';
  renderer.render(scene, camera);
}

function resize() {
  const w = canvas.clientWidth; const h = canvas.clientHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', () => { resize(); render(currentP()); });

// ---------- scroll, loop and player ----------
const lenis = reduced ? null : new Lenis({ lerp: 0.09, smoothWheel: true, wheelMultiplier: 0.9 });
const sy = () => (lenis ? lenis.scroll : scrollY);
function currentP() { const r = stage.getBoundingClientRect(); return clamp(-r.top / Math.max(1, r.height - innerHeight)); }
const maxScroll = () => document.documentElement.scrollHeight - innerHeight;
const pp = root.querySelector('.pp'); const now = root.querySelector('.now'); const pbar = root.querySelector('.pbar b');
const FILM_SECONDS = 60;
let playing = false; let lastT = 0; let lastP = -1;
function setPlaying(v) { playing = v; pp.textContent = v ? 'Pause' : 'Play'; document.documentElement.classList.toggle('playing', v); }
function play() { if (sy() >= stage.offsetHeight - innerHeight - 4) { lenis ? lenis.scrollTo(0, { immediate: true }) : scrollTo(0, 0); } setPlaying(true); }
root.querySelectorAll('[data-play]').forEach((b) => b.addEventListener('click', () => (playing ? setPlaying(false) : play())));
const stop = () => playing && setPlaying(false);
addEventListener('wheel', stop, { passive: true }); addEventListener('touchstart', stop, { passive: true });
addEventListener('keydown', (e) => {
  if (e.code === 'Space') { e.preventDefault(); playing ? setPlaying(false) : play(); }
  else if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End'].includes(e.key)) stop();
});
root.querySelector('.brand').addEventListener('click', (e) => { e.preventDefault(); lenis ? lenis.scrollTo(0) : scrollTo(0, 0); });
const LABELS = [[W.explode[0], 'Hardware concept'], [W.buildIntro[0], 'Exploded view'], [W.xray[0], 'How it was built'], [W.end[0], 'What searches'], [1.01, 'Closed']];
function frame(time) {
  const dt = lastT ? Math.min(0.05, (time - lastT) / 1000) : 0; lastT = time;
  if (playing) {
    const end = stage.offsetHeight - innerHeight;
    const next = sy() + (end / FILM_SECONDS) * dt;
    if (next >= end) setPlaying(false);
    lenis ? lenis.scrollTo(Math.min(next, end), { immediate: true }) : scrollTo(0, Math.min(next, end));
  }
  lenis?.raf(time);
  const p = currentP();
  const xrayLive = p >= W.xray[0] && p < W.end[0] + 0.03;
  if (Math.abs(p - lastP) > 0.00002 || xrayLive) { lastP = p; render(p); }
  now.textContent = LABELS.find(([t]) => p < t)[1];
  pbar.style.transform = `scaleX(${p})`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
