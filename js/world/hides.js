// Places to hide when you can't turn around fast enough: wardrobes with slats you can see through, and under things.
import * as THREE from 'three';
import { M } from './materials.js';
import { Builder } from './builder.js';
import { addSolid } from '../engine/physics.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const hides = []; // aim: spots you can look at to get in. spot(p): where your eyes end up, and which way they face
const SLAT = new THREE.BoxGeometry(.352, .007, .032), o = new THREE.Object3D();

export function wardrobe(G, room, x, z, deg) { // front faces +z before it is turned
  const g = new THREE.Group(), B = new Builder(), out = {}; B.room = 'w'; const b = (m, ...a) => B.box(m, ...a, { bevel: .008 }); b('trimV', -.49, 0, -.29, -.455, 2.02, .27); b('trimV', .455, 0, -.29, .49, 2.02, .27); b('trimV', -.455, .10, -.29, .455, 1.98, -.265); b('trim', -.455, .06, -.27, .455, .10, .27); b('trim', -.455, 1.945, -.27, .455, 1.985, .27); b('trim', -.49, 0, .25, .49, .095, .285); b('trim', -.525, 2.02, -.30, .525, 2.065, .325); b('trim', -.505, 1.99, -.295, .505, 2.02, .305); B.finish(out); g.add(out.w);
  const doors = [-1, 1].map(s => { const d = new THREE.Group(), C = new Builder(), q = {}, W = .452, c = (m, x0, y0, z0, x1, y1, z1, e = .005) => { const [a, f] = s < 0 ? [x0, x1] : [-x1, -x0]; C.box(m, a, y0, z0, f, y1, z1, { bevel: e }); }; C.room = 'd'; c('trimV', 0, .10, -.012, .05, 1.94, .012); c('trimV', W - .05, .10, -.012, W, 1.94, .012); for (const [y0, y1] of [[.10, .20], [.90, 1.0], [1.85, 1.94]]) c('trim', .05, y0, -.012, W - .05, y1, .012); c('trimV', .05, .20, -.006, W - .05, .90, .006); c('trimV', .09, .25, -.010, W - .09, .85, .010, .004); C.finish(q); d.add(q.d);
    const n = 17, im = new THREE.InstancedMesh(SLAT, M.trim, n); for (let i = 0; i < n; i++) { o.position.set(-s * W / 2, 1.026 + i * .0497, 0); o.rotation.set(.62, 0, 0); o.updateMatrix(); im.setMatrixAt(i, o.matrix); } im.castShadow = im.receiveShadow = true; d.add(im); const k = new THREE.Mesh(new THREE.SphereGeometry(.014, 14, 10), M.brass); k.position.set(-s * (W - .026), .95, .026); k.castShadow = true; d.add(k); d.position.set(s * .455, 0, .272); g.add(d); return d; });
  g.position.set(x, 0, z); g.rotation.y = deg * Math.PI / 180; G(room).add(g); const a = g.rotation.y, c = Math.cos(a), n = Math.sin(a), at = (lx, y, lz) => V(x + lx * c + lz * n, y, z - lx * n + lz * c); addSolid(x, z, .49, .29, 0, 2.05, a, { color: 0x3a261c });
  hides.push({ id: 'wardrobe', room, label: 'Hide inside', aim: [at(0, 1.35, .28), at(0, .8, .28)], spot: () => ({ eye: at(.20, 1.50, -.13), yaw: a + Math.PI + .10, span: .55, up: .22 }), swing: k => { doors[0].rotation.y = -k * 1.5; doors[1].rotation.y = k * 1.5; }, wood: true });
}
export function buildHides(G) {
  wardrobe(G, 'foyer', -6.66, .32, 90); wardrobe(G, 'parlor', -7.36, 8.55, 270); wardrobe(G, 'hall', -2.2, -2.47, 180); wardrobe(G, 'servant', 5.0, -5.45, 180);
  // under the long dining table. You face whichever side you crawled in from
  hides.push({ id: 'table', room: 'dining', label: 'Hide under the table', aim: [-1, 1].flatMap(s => [3.1, 3.9, 4.7, 5.5, 6.3, 7.2].map(z => V(12 + s * .62, .5, z))), spot: p => { const s = p.x < 12 ? -1 : 1; return { eye: V(12 - s * .12, .40, clamp(p.z, 3.3, 7.1)), yaw: s < 0 ? Math.PI / 2 : -Math.PI / 2, span: 1.1, up: .25 }; } });
  hides.push({ id: 'table', room: 'kitchen', label: 'Hide under the table', aim: [-1, 1].flatMap(s => [-7.0, -6.2, -5.4].map(z => V(12 + s * .45, .55, z))), spot: p => { const s = p.x < 12 ? -1 : 1; return { eye: V(12 - s * .10, .46, clamp(p.z, -6.9, -5.5)), yaw: s < 0 ? Math.PI / 2 : -Math.PI / 2, span: 1.1, up: .25 }; } });
  hides.push({ id: 'bed', room: 'nursery', label: 'Hide under the bed', aim: [-11.0, -10.3, -9.6].map(z => V(-1.45, .32, z)).concat(V(-1, .32, -9.3)), spot: () => ({ eye: V(-1.12, .20, -10.1), yaw: Math.PI / 2, span: .95, up: .16 }) });
  hides.push({ id: 'desk', room: 'library', label: 'Hide under the desk', aim: [V(-12, .45, -9.9), V(-12, .45, -10.8)], spot: () => ({ eye: V(-12, .42, -10.45), yaw: Math.PI, span: .8, up: .2 }) });
}
