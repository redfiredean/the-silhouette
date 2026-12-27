// Where the lift lands: an old stone tunnel with tree roots coming through the walls. The first bit of chapter three.
// It has its own dice (R), so building it never changes where things are in the house
import * as THREE from 'three';
import { M } from './materials.js';
import { A, clone } from '../engine/assets.js';
import { groups } from './mansion.js';
import { ROOMS3 } from './layout.js';
import { practicals } from './props.js';
import { flame } from './fire.js';
import { liftCar } from './upstairs.js';
import { world, addFloor } from '../engine/physics.js';

export const deep = {};
let seed = 41; const R = () => (seed = seed * 16807 % 2147483647) / 2147483647, rr = (a, b) => a + (b - a) * R();
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), lump = (x, y, z) => Math.sin(x * 1.3 + Math.sin(z * 2.1)) * .5 + Math.sin(y * 2.3 + x * .9) * .3 + Math.sin(z * 3.1 + x * 2.7 + y) * .2;
const mesh = (P, U, I, mat) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; groups.tunnel.add(m); return m; };
const grid = (nu, nv, at, mat) => { const P = [], U = [], I = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const [p, u] = at(i / nu, j / nv); P.push(...p); U.push(...u); } for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; I.push(a, b, a + 1, b, b + 1, a + 1); } return mesh(P, U, I, mat); };
// once round the arch: up one wall, over the top, down the other. k goes 0 to 1
const arch = (k, w, h) => { const side = h - w * .62, top = Math.PI / 2 * (w + w * .62) / 2 * 1.02, L = side * 2 + top * 2, d = k * L; if (d < side) return [-w, d, d]; if (d > L - side) return [w, L - d, d]; const a = (d - side) / (top * 2) * Math.PI; return [-Math.cos(a) * w, side + Math.sin(a) * w * .62, d]; };
function tunnel(x0, x1, z, w, h) {
  const n = Math.round((x1 - x0) * (A.small ? 3 : 6)); grid(n, A.small ? 22 : 44, (i, j) => { const x = x0 + (x1 - x0) * i, [c, y, d] = arch(j, w, h), q = .10 * lump(x, y, c * 2) * Math.min(1, i * 8, (1 - i) * 8 + .2); return [[x, y * (1 + q * .4), z + c * (1 + q)], [x, d]]; }, M.stone);
  grid(n, 12, (i, j) => { const x = x0 + (x1 - x0) * i, c = (1 - j * 2) * (w + .15); return [[x, .05 * lump(x * 1.7, 0, c * 2) - .02, z + c], [x, c]]; }, M.mud);
}
function endWall(x, w, h, holes, face, z = 50) { // the wall at the end, with holes to walk through
  const out = (c, a, b, back) => { const s = back ? new THREE.Path() : new THREE.Shape(); for (let i = 0; i <= 40; i++) { const [p, y] = arch(i / 40, a, b); s[i ? 'lineTo' : 'moveTo']((c + p) * -face, i === 0 || i === 40 ? -.1 : y); } s.closePath(); return s; }; const s = out(0, w * 1.2, h * 1.15); for (const [c, a, b] of holes) s.holes.push(out(c, a, b, true)); const g = new THREE.ExtrudeGeometry(s, { depth: .3, bevelEnabled: false }), m = new THREE.Mesh(g, M.stone); m.position.set(x, 0, z); m.rotation.y = face * Math.PI / 2; m.castShadow = m.receiveShadow = true; groups.tunnel.add(m);
}
function roots() { // they push in through the stone, wander, split, and hang
  const P = [], U = [], I = [], grow = (p, d, len, r, deepness = 0) => { const n = Math.max(5, Math.round(len * 9)), pts = [p.clone()]; let q = p.clone(), v = d.clone(); for (let i = 0; i < n; i++) { v.add(V(rr(-.34, .34), rr(-.34, .26) - .05, rr(-.34, .34))).normalize(); q = q.clone().addScaledVector(v, len / n); const side = 1.92 - q.y * .04; q.z = Math.max(50 - side, Math.min(50 + side, q.z)); q.y = Math.max(.02, Math.min(3.05, q.y)); if (Math.abs(q.z - 50) < .95 && q.y > .12 && q.y < 2.5) q.z = 50 + Math.sign(p.z - 50) * .95; /* leave room to walk, and to see the fork */ pts.push(q); if (deepness < 2 && R() < .16 && r > .012) grow(q, v.clone().add(V(rr(-.9, .9), rr(-.7, .3), rr(-.9, .9))).normalize(), len * rr(.3, .55), r * .55, deepness + 1); }
    const c = new THREE.CatmullRomCurve3(pts), m = n * 2, k = r > .03 ? 9 : 6, F = c.computeFrenetFrames(m), b = P.length / 3; for (let i = 0; i <= m; i++) { const t = i / m, w = c.getPoint(t), e = r * (1 - t * .88) * (1 + .22 * Math.sin(t * 40 + r * 900)); for (let j = 0; j <= k; j++) { const a = j / k * Math.PI * 2; P.push(w.x + (F.normals[i].x * Math.cos(a) + F.binormals[i].x * Math.sin(a)) * e, w.y + (F.normals[i].y * Math.cos(a) + F.binormals[i].y * Math.sin(a)) * e, w.z + (F.normals[i].z * Math.cos(a) + F.binormals[i].z * Math.sin(a)) * e); U.push(a * r, t * len); } } for (let i = 0; i < m; i++) for (let j = 0; j < k; j++) { const a = b + i * (k + 1) + j, d2 = a + k + 1; I.push(a, a + 1, d2, d2, a + 1, d2 + 1); } };
  const n = A.small ? 26 : 58; for (let i = 0; i < n; i++) { const x = rr(66.6, 78.4), s = R() < .5 ? -1 : 1, up = R(); if (up < .42) grow(V(x, 3.15, 50 + s * rr(.65, 1.5)), V(rr(-.4, .4), -1, rr(-.3, .3)).normalize(), rr(.5, 1.9), rr(.012, .035)); else if (up < .8) grow(V(x, rr(1.4, 2.6), 50 + s * 1.98), V(rr(-1, 1), rr(-.8, .2), -s * .35).normalize(), rr(1.4, 3.8), rr(.03, .085)); else grow(V(x, rr(.2, .9), 50 + s * 1.98), V(rr(-1, 1), -.35, -s * .8).normalize(), rr(1.2, 2.8), rr(.035, .075)); }
  mesh(P, U, I, M.bark);
}
export function buildTunnel(scene) {
  const G = groups.tunnel = new THREE.Group(); const r = ROOMS3.tunnel; world.rooms.tunnel = r; r.name = 'tunnel'; addFloor(r.x0, r.z0, r.x1, r.z1, 0);
  tunnel(65.9, 79.5, 50, 2, 3.2); tunnel(58, 66.1, 51.05, .85, 2.35); tunnel(58, 66.1, 48.95, .85, 2.35); endWall(65.85, 2, 3.2, [[1.05, .80, 2.28], [-1.05, .80, 2.28]], 1); roots();
  const black = new THREE.MeshBasicMaterial({ color: 0 }); for (const z of [51.05, 48.95]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3), black); q.position.set(58.1, 1.2, z); q.rotation.y = Math.PI / 2; G.add(q); }
  { const q = new THREE.Mesh(new THREE.BoxGeometry(27, 7, 11), new THREE.MeshBasicMaterial({ color: 0, side: THREE.BackSide })); q.position.set(70.2, 2, 50); G.add(q); } /* nothing but dark behind the cracks */
  // what is left of the lift
  const car = deep.car = liftCar(); car.position.set(80.62, -.03, 50); car.rotation.set(.07, .05, -.09); G.add(car); { const s = new THREE.Shape(); s.moveTo(-2.6, -.3); s.lineTo(2.6, -.3); s.lineTo(2.6, 3.7); s.lineTo(-2.6, 3.7); s.closePath(); const h = new THREE.Path(), e = [[-1.16, -.2], [1.12, -.2], [1.2, .9], [1.08, 1.6], [1.22, 2.46], [.4, 2.62], [-.3, 2.5], [-1.1, 2.6], [-1.22, 1.7], [-1.1, .8]]; e.forEach((p, i) => h[i ? 'lineTo' : 'moveTo'](...p)); h.closePath(); s.holes.push(h); const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: .3, bevelEnabled: false }), M.stone); m.position.set(79.35, 0, 50); m.rotation.y = -Math.PI / 2; m.castShadow = m.receiveShadow = true; G.add(m); }
  const iron = M.iron, bar = (a, b, w = .012) => { const c = new THREE.CatmullRomCurve3([a, a.clone().lerp(b, .5).add(V(rr(-.18, .18), rr(-.08, .08), rr(-.18, .18))), b]), q = new THREE.Mesh(new THREE.TubeGeometry(c, 14, w, 6), iron); q.castShadow = true; G.add(q); }; for (let i = 0; i < 9; i++) bar(V(rr(78.3, 79.3), .04, 50 + rr(-1.5, 1.5)), V(rr(77.4, 79.2), rr(.03, .5), 50 + rr(-1.6, 1.6)));
  for (let i = 0; i < 3; i++) { const z0 = [48.8, 49.05, 51.1][i], p = [V(79.2 + i * .1, 2.7, z0)]; for (let k = 1; k < 9; k++) p.push(V(79.0 - k * .16 + rr(-.2, .2), Math.max(.03, 2.7 - k * k * .10), z0 + Math.sin(k * 1.4 + i) * .2)); const q = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 70, .018, 7), iron); q.castShadow = true; G.add(q); }
  for (let i = 0; i < 46; i++) { const s = rr(.03, i < 8 ? .22 : .10), q = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), M.stone), side = i % 2 ? 1 : -1; q.position.set(rr(76.6, 79.2), s * .35, 50 + side * rr(.55, 1.8)); q.rotation.set(rr(0, 6), rr(0, 6), 0); q.scale.y = .65; q.castShadow = q.receiveShadow = true; G.add(q); } for (let i = 0; i < 6; i++) { const q = new THREE.Mesh(new THREE.BoxGeometry(.14, .025, rr(.6, 1.5)), M.oldwood); q.position.set(rr(77, 79), rr(.03, .14), 50 + (i % 2 ? 1 : -1) * rr(.7, 1.5)); q.rotation.set(rr(-.12, .12), rr(0, 3), rr(-.2, .2)); q.castShadow = q.receiveShadow = true; G.add(q); }
  // somebody left a lamp burning in the tunnel on the left
  const lamp = clone('vintage_oil_lamp'); lamp.position.set(63.9, .02, 51.5); G.add(lamp); const lit = (x, y, z, o) => { const l = { pos: V(x, y, z), color: new THREE.Color(o.color), power: o.power, range: o.range, flicker: o.flicker, room: 'tunnel', on: true, kind: o.kind, cast: o.cast || 0, seed: x }; practicals.push(l); return l; }; deep.lamp = lit(63.9, .55, 51.35, { color: 0xff9440, power: 5, range: 8, flicker: .4, kind: 'candle', cast: 1 }); for (const [x, k] of [[77, 1.5], [71, 1.7], [66.9, 1.5]]) lit(x, 2.3, 50, { color: 0x86a0c8, power: k, range: 7, flicker: .1, kind: 'lantern' }); deep.sparks = lit(80.4, 2.1, 50.5, { color: 0x9cc4ff, power: 0, range: 5, flicker: 0, kind: 'lantern', cast: .5 });
  scene.add(G); G.updateMatrixWorld(true);
}
