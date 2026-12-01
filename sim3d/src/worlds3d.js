// 3D worlds. Reuses the shared simulator worlds (../../simulator/src/worlds) and engine unchanged.
// The hospital hero adds Bay B2 and a storage room with a metal cabinet, to match the deck's slide.
// Layout helpers here are pure geometry (map units → metres). They never read truth.
import healthcare from '../../simulator/src/worlds/healthcare.js';
import defense from '../../simulator/src/worlds/defense.js';
import warehouse from '../../simulator/src/worlds/warehouse.js';
import industrial from '../../simulator/src/worlds/industrial.js';
import { slotPos } from '../../simulator/src/engine.js';

const clone = (o) => JSON.parse(JSON.stringify(o));

// Hospital floor from the deck: Bay A1, A2, A3, B1, B2, Draped cart, Clean utility, Storage room.
export const hospital = (() => {
  const w = clone(healthcare);
  w.id = 'hospital'; w.version = 'hospital-3d-1.0.0'; w.tab = 'Hospital equipment';
  w.facility = 'Fictional hospital floor, equipment bays (no patients, no patient records)';
  const Z = Object.fromEntries(healthcare.zones.map((z) => [z.id, z]));
  w.zones = [
    { id: 'A1', label: 'Bay A1', x: 4, y: 8, w: 21, h: 20 },
    { id: 'A2', label: 'Bay A2', x: 27, y: 8, w: 21, h: 20 },
    { id: 'A3', label: 'Bay A3', x: 50, y: 8, w: 21, h: 20 },
    { id: 'STOR', label: 'Storage room', x: 73, y: 8, w: 23, h: 20, cover: { type: 'cabinet', barrier: 'metal', openLabel: 'Open metal cabinet (authorized)' } },
    { id: 'B1', label: 'Bay B1', x: 4, y: 36, w: 21, h: 20 },
    { id: 'B2', label: 'Bay B2', x: 27, y: 36, w: 21, h: 20 },
    { id: 'CART', label: 'Draped cart', x: 50, y: 36, w: 21, h: 20, cover: Z.CART.cover, clutter: Z.CART.clutter },
    { id: 'UTIL', label: 'Clean utility', x: 73, y: 36, w: 23, h: 20 },
  ];
  w.fixture.others = [...w.fixture.others, { tid: 'h-o5', cat: 'ivpole', marking: 'IV-233', zone: 'B2', slot: 0 }, { tid: 'h-o6', cat: 'chair', marking: 'WC-41', zone: 'B2', slot: 1 }];
  return w;
})();

// Same floor, but the pump was put away inside the closed metal cabinet (failure-mode scenario).
export const hospitalInCabinet = (() => { const w = clone(hospital); w.version = 'hospital-3d-cabinet-1.0.0'; w.fixture.target.movedZone = 'STOR'; w.fixture.target.movedSlot = 0; return w; })();

// Sandbox: put the real unit wherever the user chooses (only used when "unseen move" is on).
export function withTargetIn(world, zoneId) {
  const w = clone(world); w.version = `${world.version}+target@${zoneId}`;
  w.fixture.target.movedZone = zoneId; w.fixture.target.movedSlot = zoneId === world.record.zone ? w.fixture.target.recordSlot : 0;
  return w;
}

export const WORLDS = { hospital, defense, warehouse, industrial };
export const WORLD_TABS = [
  { id: 'hospital', label: 'Hospital equipment' },
  { id: 'defense', label: 'Defense logistics' },
  { id: 'warehouse', label: 'Warehouse' },
  { id: 'industrial', label: 'Plant storeroom' },
];
export const BASE_COND = { budget: 40 };

// ---------- layout: map units (100 × 64) → metres ----------
export const S = 0.24;
export const toM = (x, y) => [(x - 50) * S, (y - 32) * S];
export function zoneBox(world, id) {
  const z = world.zones.find((q) => q.id === id);
  const [x0, z0] = toM(z.x, z.y); const [x1, z1] = toM(z.x + z.w, z.y + z.h);
  const north = z.y < 32; // top row backs onto the north wall
  return { id, label: z.label, x0, x1, z0, z1, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, north, cover: z.cover || null };
}
// Where slot k of a zone sits in 3D. Covered zones pack slots inside their container.
export function slotTo3D(world, zoneId, slot) {
  const b = zoneBox(world, zoneId);
  if (b.cover) {
    const col = slot % 2; const row = Math.floor(slot / 2);
    const back = b.north ? b.z0 + 1.1 : b.z1 - 1.1;
    return { x: b.cx + (col - 0.5) * 0.5, y: 0, z: back + (b.north ? 1 : -1) * row * 0.05, row, inCover: true };
  }
  const [mx, my] = slotPos(world, zoneId, slot);
  const [x, z] = toM(mx, my);
  return { x, y: 0, z: b.north ? z : z - 0.4, row: 0, inCover: false };
}
// where a mounted unit hangs: high on the back wall, centred
export function unitMount(world, zoneId) {
  const b = zoneBox(world, zoneId);
  return { x: b.cx, y: 2.35, z: b.north ? b.z0 + 0.12 : b.z1 - 0.12, faceZ: b.north ? 1 : -1, aim: { x: b.cx, y: 0.4, z: b.cz } };
}
