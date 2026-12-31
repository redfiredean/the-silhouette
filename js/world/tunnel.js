// Where the lift lands: an old stone tunnel with tree roots coming through the walls. The first bit of chapter three.
// It has its own dice (R), so building it never changes where things are in the house
import * as THREE from 'three';
import { M } from './materials.js';
import { A, clone } from '../engine/assets.js';
import { groups } from './mansion.js';
import { ROOMS3 } from './layout.js';
import { makeLantern } from './lantern.js';
import { liftCar } from './upstairs.js';
import { world, addFloor } from '../engine/physics.js';

export const deep = {};
let seed = 41; const R = () => (seed = seed * 16807 % 2147483647) / 2147483647, rr = (a, b) => a + (b - a) * R();
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), lump = (x, y, z) => Math.sin(x * 1.3 + Math.sin(z * 2.1)) * .5 + Math.sin(y * 2.3 + x * .9) * .3 + Math.sin(z * 3.1 + x * 2.7 + y) * .2;
const mesh = (P, U, I, mat) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; groups[into].add(m); return m; };
let into = 'tunnel'; // which room gets what is being built
const grid = (nu, nv, at, mat, skip) => { const P = [], U = [], I = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const [p, u] = at(i / nu, j / nv); P.push(...p); U.push(...u); } for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; if (skip && skip(...[0, 1, 2].map(k => (P[a * 3 + k] + P[b * 3 + 3 + k]) / 2))) continue; I.push(a, b, a + 1, b, b + 1, a + 1); } return mesh(P, U, I, mat); };
// once round the arch: up one wall, over the top, down the other. k goes 0 to 1
const arch = (k, w, h) => { const side = h - w * .62, top = Math.PI / 2 * (w + w * .62) / 2 * 1.02, L = side * 2 + top * 2, d = k * L; if (d < side) return [-w, d, d]; if (d > L - side) return [w, L - d, d]; const a = (d - side) / (top * 2) * Math.PI; return [-Math.cos(a) * w, side + Math.sin(a) * w * .62, d]; };
function tunnel(x0, x1, z, w, h, skip) { // skip: which bits of the wall are missing
  const n = Math.round((x1 - x0) * (A.small ? 3 : 6)); grid(n, A.small ? 22 : 44, (i, j) => { const x = x0 + (x1 - x0) * i, [c, y, d] = arch(j, w, h), q = .10 * lump(x, y, c * 2) * Math.min(1, i * 8, (1 - i) * 8 + .2); return [[x, y * (1 + q * .4), z + c * (1 + q)], [x, d]]; }, M.stone, skip);
  grid(n, 12, (i, j) => { const x = x0 + (x1 - x0) * i, c = (1 - j * 2) * (w * 1.1 + .12); /* the walls bulge out by a tenth, so the floor has to reach that far */ return [[x, .05 * lump(x * 1.7, 0, c * 2) - .02, z + c], [x, c]]; }, M.mud);
}
// a tunnel that follows a winding line instead of a straight one. Gives back the line: at(d) is the spot d metres in, near(x, z) is how far in you are
function winding(pts, w, h, w0 = .85, h0 = 2.35) { // w0, h0: how big the way in is
  const c = new THREE.CatmullRomCurve3(pts.map(([x, z]) => V(x, 0, z)), false, 'centripetal'), L = c.getLength(), at = d => { const u = Math.max(0, Math.min(1, d / L)), p = c.getPointAt(u), t = c.getTangentAt(u); return { x: p.x, z: p.z, tx: t.x, tz: t.z }; }, n = Math.round(L * (A.small ? 3 : 6)), S = Array.from({ length: n + 1 }, (_, i) => at(i / n * L)), W = d => w0 + (w - w0) * Math.min(1, d / 4), H = d => h0 + (h - h0) * Math.min(1, d / 4);
  grid(n, A.small ? 22 : 44, (i, j) => { const d = i * L, s = S[Math.round(i * n)], [e, y, k] = arch(j, W(d), H(d)), q = .10 * lump(d, y, e * 2) * Math.min(1, d * 1.2), o = e * (1 + q); return [[s.x - s.tz * o, j === 0 || j === 1 ? -.14 : y * (1 + q * .4), s.z + s.tx * o], [d, k]]; }, M.stone);
  grid(n, 12, (i, j) => { const d = i * L, s = S[Math.round(i * n)], e = (1 - j * 2) * (W(d) * 1.1 + .12); return [[s.x - s.tz * e, .05 * lump(d * 1.7, 0, e * 2) - .02, s.z + s.tx * e], [d, e]]; }, M.mud);
  return { L, at, near: (x, z) => { let b = 0, m = 1e9; S.forEach((s, i) => { const q = (s.x - x) ** 2 + (s.z - z) ** 2; if (q < m) { m = q; b = i; } }); return b / n * L; }, w: W };
}
function endWall(x, w, h, holes, face, z = 50) { // the wall at the end, with holes to walk through
  const out = (c, a, b, back) => { const s = back ? new THREE.Path() : new THREE.Shape(); for (let i = 0; i <= 40; i++) { const [p, y] = arch(i / 40, a, b); s[i ? 'lineTo' : 'moveTo']((c + p) * -face, i === 0 || i === 40 ? -.1 : y); } s.closePath(); return s; }; const s = out(0, w * 1.2, h * 1.15); for (const [c, a, b, sq] of holes) s.holes.push(sq ? square(c, a, b, face) : out(c, a, b, true)); const g = new THREE.ExtrudeGeometry(s, { depth: .3, bevelEnabled: false }), m = new THREE.Mesh(g, M.stone); m.position.set(x, 0, z); m.rotation.y = face * Math.PI / 2; m.castShadow = m.receiveShadow = true; groups[into].add(m);
}
const square = (c, a, b, face) => { const p = new THREE.Path(); [[-a, -.1], [a, -.1], [a, b], [-a, b]].forEach(([x, y], i) => p[i ? 'lineTo' : 'moveTo']((c + x) * -face, y)); p.closePath(); return p; };
// a round cave. hole(x, y, z): where the wall is missing
function cave(cx, cz, rx, rz, h, hole) { const n = A.small ? 26 : 52; grid(n, A.small ? 9 : 18, (i, j) => { const a = i * Math.PI * 2, v = j * Math.PI / 2, x = Math.sin(a), z = -Math.cos(a), q = 1 + .13 * lump(x * 4 + 2, j * 5, z * 4) * Math.min(1, 1.15 - j), r = Math.pow(Math.cos(v), .55) * q; return [[cx + x * rx * r, j ? h * Math.sin(v) * (1 + (q - 1) * .5) : -.16, cz + z * rz * r], [i * 26, j * 5]]; }, M.stone, hole); grid(14, 14, (i, j) => { const x = cx + (i * 2 - 1) * rx * 1.15, z = cz + (1 - j * 2) * rz * 1.15; return [[x, .06 * lump(x * 1.7, 0, z * 2) - .02, z], [x, z]]; }, M.mud); }
export const dig = { tunnel, endWall, winding, cave, into: v => { into = v; } };
function roots() { // they push in through the stone, wander, split, and hang
  const P = [], U = [], I = [], grow = (p, d, len, r, deepness = 0) => { const n = Math.max(5, Math.round(len * 9)), pts = [p.clone()]; let q = p.clone(), v = d.clone(); for (let i = 0; i < n; i++) { v.add(V(rr(-.34, .34), rr(-.34, .26) - .05, rr(-.34, .34))).normalize(); q = q.clone().addScaledVector(v, len / n); const side = 1.92 - q.y * .04; q.z = Math.max(50 - side, Math.min(50 + side, q.z)); q.y = Math.max(.02, Math.min(3.05, q.y)); if (Math.abs(q.z - 50) < .95 && q.y > .12 && q.y < 2.5) q.z = 50 + Math.sign(p.z - 50) * .95; /* leave room to walk, and to see the fork */ pts.push(q); if (deepness < 2 && R() < .16 && r > .012) grow(q, v.clone().add(V(rr(-.9, .9), rr(-.7, .3), rr(-.9, .9))).normalize(), len * rr(.3, .55), r * .55, deepness + 1); }
    const c = new THREE.CatmullRomCurve3(pts), m = n * 2, k = r > .03 ? 9 : 6, F = c.computeFrenetFrames(m), b = P.length / 3; for (let i = 0; i <= m; i++) { const t = i / m, w = c.getPoint(t), e = r * (1 - t * .88) * (1 + .22 * Math.sin(t * 40 + r * 900)); for (let j = 0; j <= k; j++) { const a = j / k * Math.PI * 2; P.push(w.x + (F.normals[i].x * Math.cos(a) + F.binormals[i].x * Math.sin(a)) * e, w.y + (F.normals[i].y * Math.cos(a) + F.binormals[i].y * Math.sin(a)) * e, w.z + (F.normals[i].z * Math.cos(a) + F.binormals[i].z * Math.sin(a)) * e); U.push(a * r, t * len); } } for (let i = 0; i < m; i++) for (let j = 0; j < k; j++) { const a = b + i * (k + 1) + j, d2 = a + k + 1; I.push(a, a + 1, d2, d2, a + 1, d2 + 1); } };
  const n = A.small ? 26 : 58; for (let i = 0; i < n; i++) { const x = rr(66.6, 78.4), s = R() < .5 ? -1 : 1, up = R(); if (up < .42) grow(V(x, 3.15, 50 + s * rr(.65, 1.5)), V(rr(-.4, .4), -1, rr(-.3, .3)).normalize(), rr(.5, 1.9), rr(.012, .035)); else if (up < .8) grow(V(x, rr(1.4, 2.6), 50 + s * 1.98), V(rr(-1, 1), rr(-.8, .2), -s * .35).normalize(), rr(1.4, 3.8), rr(.03, .085)); else grow(V(x, rr(.2, .9), 50 + s * 1.98), V(rr(-1, 1), -.35, -s * .8).normalize(), rr(1.2, 2.8), rr(.035, .075)); }
  mesh(P, U, I, M.bark);
}
export function buildTunnel(scene) {
  const G = groups.tunnel = new THREE.Group(); const r = ROOMS3.tunnel; world.rooms.tunnel = r; r.name = 'tunnel'; addFloor(r.x0, r.z0, r.x1, r.z1, 0);
  tunnel(65.9, 79.5, 50, 2, 3.2); tunnel(58, 66.1, 51.05, .85, 2.35); endWall(65.85, 2, 3.2, [[1.05, .80, 2.28], [-1.05, .80, 2.28]], 1); roots();
  // the dark way: right at the fork, round a corner, and a long way in
  { const D = groups.dark = new THREE.Group(), q = ROOMS3.dark; world.rooms.dark = q; q.name = 'dark'; addFloor(q.x0, q.z0, q.x1, q.z1, 0); scene.add(D); into = 'dark'; deep.path = winding([[66.1, 48.95], [64.4, 48.95], [62.6, 48.5], [61.3, 47.0], [60.9, 44.8], [60.8, 41.5], [60.2, 37], [61.0, 32.5], [62.6, 29.0], [65.6, 26.7], [69.4, 26.1], [73.4, 26.8], [77, 26.3], [80.6, 26.7], [83.4, 28.8], [83.8, 32.2], [81.2, 34.5], [77.2, 33.9], [73.2, 32.2], [69.2, 32.2], [66.4, 34.8], [66.2, 38.4], [68.8, 41.0], [72.6, 41.2], [76.4, 39.6], [80.0, 39.6], [83.0, 41.2]], 1.0, 2.42); into = 'tunnel'; }
  { const q = new THREE.Mesh(new THREE.BoxGeometry(68, 9, 71), new THREE.MeshBasicMaterial({ color: 0, side: THREE.BackSide })); q.position.set(52, 2, 56.8); G.add(q); } /* nothing but dark behind the cracks */
  // what is left of the lift
  const car = deep.car = liftCar(); car.position.set(80.62, -.03, 50); car.rotation.set(.07, .05, -.09); G.add(car); { const s = new THREE.Shape(); s.moveTo(-2.6, -.3); s.lineTo(2.6, -.3); s.lineTo(2.6, 3.7); s.lineTo(-2.6, 3.7); s.closePath(); const h = new THREE.Path(), e = [[-1.16, -.2], [1.12, -.2], [1.2, .9], [1.08, 1.6], [1.22, 2.46], [.4, 2.62], [-.3, 2.5], [-1.1, 2.6], [-1.22, 1.7], [-1.1, .8]]; e.forEach((p, i) => h[i ? 'lineTo' : 'moveTo'](...p)); h.closePath(); s.holes.push(h); const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: .3, bevelEnabled: false }), M.stone); m.position.set(79.35, 0, 50); m.rotation.y = -Math.PI / 2; m.castShadow = m.receiveShadow = true; G.add(m); }
  const iron = M.iron, bar = (a, b, w = .012) => { const c = new THREE.CatmullRomCurve3([a, a.clone().lerp(b, .5).add(V(rr(-.18, .18), rr(-.08, .08), rr(-.18, .18))), b]), q = new THREE.Mesh(new THREE.TubeGeometry(c, 14, w, 6), iron); q.castShadow = true; G.add(q); }; for (let i = 0; i < 9; i++) bar(V(rr(78.3, 79.3), .04, 50 + rr(-1.5, 1.5)), V(rr(77.4, 79.2), rr(.03, .5), 50 + rr(-1.6, 1.6)));
  for (let i = 0; i < 3; i++) { const z0 = [48.8, 49.05, 51.1][i], p = [V(79.2 + i * .1, 2.7, z0)]; for (let k = 1; k < 9; k++) p.push(V(79.0 - k * .16 + rr(-.2, .2), Math.max(.03, 2.7 - k * k * .10), z0 + Math.sin(k * 1.4 + i) * .2)); const q = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 70, .018, 7), iron); q.castShadow = true; G.add(q); }
  for (let i = 0; i < 46; i++) { const s = rr(.03, i < 8 ? .22 : .10), q = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), M.stone), side = i % 2 ? 1 : -1; q.position.set(rr(76.6, 79.2), s * .35, 50 + side * rr(.55, 1.8)); q.rotation.set(rr(0, 6), rr(0, 6), 0); q.scale.y = .65; q.castShadow = q.receiveShadow = true; G.add(q); } for (let i = 0; i < 6; i++) { const q = new THREE.Mesh(new THREE.BoxGeometry(.14, .025, rr(.6, 1.5)), M.oldwood); q.position.set(rr(77, 79), rr(.03, .14), 50 + (i % 2 ? 1 : -1) * rr(.7, 1.5)); q.rotation.set(rr(-.12, .12), rr(0, 3), rr(-.2, .2)); q.castShadow = q.receiveShadow = true; G.add(q); }
  // there is no light down here at all, until Mr. Buttons falls over this
  deep.lantern = makeLantern('tunnel'); deep.lantern.g.visible = false; G.add(deep.lantern.g);
  scene.add(G); G.updateMatrixWorld(true);
}
