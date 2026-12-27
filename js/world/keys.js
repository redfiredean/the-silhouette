// The keys to the house, and the piano that is hiding one of them.
import * as THREE from 'three';
import { M, canvas } from './materials.js';
import * as ART from './art.js';
import { NOTES } from './tune.js';

export const KEYS = { // which doors each key opens
  kitchen: { name: 'Kitchen key', doors: ['kitS', 'kitW'], metal: 0x6f6a64, tag: 'KITCHEN' },
  nursery: { name: 'Nursery key', doors: ['nurs'], metal: 0xc9974a, tag: 'NURSERY' },
  library: { name: 'Library key', doors: ['libS', 'libE'], metal: 0xa87a3a, tag: 'LIBRARY' },
};
export const keyFor = door => Object.keys(KEYS).find(k => KEYS[k].doors.includes(door));

const std = (color, roughness, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness, envMapIntensity: 3 });
let glint; const glow = () => glint ??= canvas(64, 64, g => { const d = g.createRadialGradient(32, 32, 0, 32, 32, 32); d.addColorStop(0, 'rgba(255,220,150,1)'); d.addColorStop(.25, 'rgba(255,180,80,.35)'); d.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = d; g.fillRect(0, 0, 64, 64); }, { clamp: true });
// An old iron key, about as long as your finger. It lies along z: the ring at the back, the teeth at the front, hanging down
export function keyMesh(id) {
  const K = KEYS[id], g = new THREE.Group(), m = std(K.metal, .38, .85), add = (geo, x, y, z, rx = 0, ry = 0, rz = 0, mt = m) => { const q = new THREE.Mesh(geo, mt); q.position.set(x, y, z); q.rotation.set(rx, ry, rz); q.castShadow = q.receiveShadow = true; g.add(q); return q; }, ring = (r, y, z, t = .0026) => add(new THREE.TorusGeometry(r, t, 8, 26), 0, y, z, 0, Math.PI / 2);
  add(new THREE.CylinderGeometry(.0034, .0034, .068, 12), 0, 0, .014, Math.PI / 2); for (const z of [-.017, -.011]) add(new THREE.CylinderGeometry(.0058, .0058, .0032, 14), 0, 0, z, Math.PI / 2); add(new THREE.SphereGeometry(.0036, 10, 8), 0, 0, .048);
  if (id === 'kitchen') ring(.0135, 0, -.034, .0030); else if (id === 'nursery') { ring(.0085, .0078, -.031); ring(.0085, -.0078, -.031); add(new THREE.SphereGeometry(.0042, 10, 8), 0, 0, -.041); } else { ring(.0080, 0, -.042); ring(.0080, .0100, -.030); ring(.0080, -.0100, -.030); }
  const teeth = { kitchen: [[.026, .0052, .013], [.034, .0052, .010], [.042, .0052, .014]], nursery: [[.034, .0042, .010], [.043, .0042, .012]], library: [[.028, .0036, .015], [.0345, .0036, .009], [.041, .0036, .013], [.0465, .0030, .015]] }[id]; for (const [z, d, h] of teeth) add(new THREE.BoxGeometry(.0030, h, d), 0, -h / 2, z);
  const tag = add(new THREE.PlaneGeometry(.021, .036), .0065, -.026, -.050, 0, Math.PI / 2, 0, new THREE.MeshStandardMaterial({ roughness: .9, side: THREE.DoubleSide, map: canvas(128, 220, (c, w, h) => { c.fillStyle = '#cdbd95'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(70,40,14,.35)'; for (let i = 0; i < 26; i++) c.fillRect((i * 53) % w, (i * 97) % h, 9 + i % 13, 3); c.fillStyle = '#2a1c12'; c.beginPath(); c.arc(w / 2, 18, 8, 0, 7); c.fill(); c.save(); c.translate(w / 2 + 14, h / 2 + 12); c.rotate(-Math.PI / 2); c.font = '40px Handwriting'; c.textAlign = 'center'; c.fillStyle = '#1d1a2a'; c.fillText(K.tag, 0, 0); c.restore(); }, { clamp: true }) })); tag.name = 'tag'; add(new THREE.CylinderGeometry(.0005, .0005, .016, 4), .0045, -.004, -.0485, .3, 0, 0, M.linen);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); s.scale.setScalar(.16); s.position.y = .012; s.renderOrder = 8; g.add(s); g.userData.glint = s; g.userData.id = id; return g;
}

// ---------- the piano's secret ----------
const KEY0 = 16; // which ivory key the first letter sits on
export function rigPiano(g) { // scratched letters on seven keys, two halves of a song on the stand, and a little lid on top that nobody would notice
  const W = g.userData.keys, base = []; for (let i = 0; i < 7; i++) { const m = new THREE.Matrix4(); W.getMatrixAt(KEY0 + i, m); base.push(m); }
  const ink = new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: .6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, map: canvas(7 * 64, 80, (c, w, h) => { c.font = '60px Typewriter'; c.textAlign = 'center'; c.fillStyle = '#4a0f0c'; [...NOTES].forEach((l, i) => { for (let k = 0; k < 3; k++) c.fillText(l, 32 + i * 64 + k * .8, 60 + k * .5); }); }, { clamp: true }) });
  const letters = base.map((m, i) => { const geo = new THREE.PlaneGeometry(.021, .026), u = geo.attributes.uv; for (let k = 0; k < 4; k++) u.setX(k, (i + u.getX(k)) / 7); const q = new THREE.Mesh(geo, ink); q.rotation.x = -Math.PI / 2; q.position.setFromMatrixPosition(m); q.position.y += .0104; q.position.z += .052; q.receiveShadow = true; g.add(q); return q; });
  const halves = [0, 1].map(i => { const q = new THREE.Mesh(new THREE.PlaneGeometry(.25, .219, 8, 1), new THREE.MeshStandardMaterial({ map: ART.song(i), roughness: .9, side: THREE.DoubleSide, transparent: true, alphaTest: .5 })), p = q.geometry.attributes.position; for (let k = 0; k < p.count; k++) p.setZ(k, .10 * p.getX(k) ** 2); q.position.set((i ? 1 : -1) * .119, .998, -.052); q.rotation.set(-.18, 0, i ? -.012 : .014); q.castShadow = q.receiveShadow = true; q.visible = false; g.add(q); return q; }); g.userData.sheet.visible = false;
  const lid = new THREE.Group(); lid.position.set(.015, 1.267, -.245); const top = new THREE.Mesh(new THREE.BoxGeometry(.23, .012, .19), M.trim); top.position.set(0, .006, .095); top.castShadow = top.receiveShadow = true; lid.add(top); const hole = new THREE.Mesh(new THREE.PlaneGeometry(.20, .16), M.black); hole.rotation.x = -Math.PI / 2; hole.position.set(.015, 1.2665, -.15); hole.visible = false; g.add(lid, hole);
  const d = new THREE.Matrix4(), rig = { g, halves, lid, hole, down: base.map(() => 0), want: base.map(() => 0),
    set(i, v) { rig.want[i] = v; },
    step(dt) { let moved = false; for (let i = 0; i < 7; i++) { const o = rig.down[i], v = o + (rig.want[i] - o) * Math.min(1, dt * 26); if (Math.abs(v - o) < 1e-4) continue; rig.down[i] = v; d.makeTranslation(0, -v * .009, 0); W.setMatrixAt(KEY0 + i, d.multiply(base[i])); letters[i].position.y = base[i].elements[13] + .0104 - v * .009; moved = true; } if (moved) W.instanceMatrix.needsUpdate = true; } };
  return rig;
}
