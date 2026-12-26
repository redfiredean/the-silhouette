// Poses the player's gloved hands and saves them for the game to load.
// Takes a plain open hand (tools/src/hand.glb), curls the fingers round a handle, puffs it out into a glove, adds a coat sleeve.
//   node tools/hand.mjs
import fs from 'fs';
import * as THREE from '../lib/three.core.js';
const at = p => new URL(p, import.meta.url).pathname, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const buf = fs.readFileSync(at('src/hand.glb')), jl = buf.readUInt32LE(12), J = JSON.parse(buf.subarray(20, 20 + jl)), bin = buf.subarray(28 + jl);
const acc = i => { const a = J.accessors[i], v = J.bufferViews[a.bufferView], T = { 5126: Float32Array, 5123: Uint16Array, 5121: Uint8Array, 5125: Uint32Array }[a.componentType], n = a.count * { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[a.type], o = (v.byteOffset || 0) + (a.byteOffset || 0); return new T(bin.buffer.slice(bin.byteOffset + o, bin.byteOffset + o + n * T.BYTES_PER_ELEMENT)); };
const pr = J.meshes[0].primitives[0], P0 = acc(pr.attributes.POSITION), JN = acc(pr.attributes.JOINTS_0), WT = acc(pr.attributes.WEIGHTS_0), IX = acc(pr.indices), skin = J.skins[0], IB = acc(skin.inverseBindMatrices);

// handle: a line through `c` along `axis` (pointing to the thumb side) with radius `R`
function pose({ R, c, axis, thumb }) {
  const N = J.nodes.map(n => { const o = new THREE.Object3D(); o.name = n.name; if (n.matrix) new THREE.Matrix4().fromArray(n.matrix).decompose(o.position, o.quaternion, o.scale); if (n.translation) o.position.fromArray(n.translation); if (n.rotation) o.quaternion.fromArray(n.rotation); if (n.scale) o.scale.fromArray(n.scale); return o; });
  J.nodes.forEach((n, i) => (n.children || []).forEach(k => N[i].add(N[k]))); const root = new THREE.Group(); J.scenes[0].nodes.forEach(i => root.add(N[i])); root.updateMatrixWorld(true);
  const B = n => N.find(o => o.name === n), wp = o => o.getWorldPosition(V()), ax = axis.clone().normalize();
  const dist = p => { const d = p.clone().sub(c); return d.addScaledVector(ax, -d.dot(ax)).length(); };
  const turn = (b, a, k) => { const pq = b.parent.getWorldQuaternion(new THREE.Quaternion()), l = a.clone().applyQuaternion(pq.invert()); b.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(l, k)); b.updateMatrixWorld(true); };
  // the model keeps its joints side by side, so link them up: each one hangs off the one before
  for (const f of ['index-finger', 'middle-finger', 'ring-finger', 'pinky-finger', 'thumb']) { const ch = ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'].map(s => B(`${f}-${s}`)).filter(Boolean); for (let i = 1; i < ch.length; i++) if (ch[i].parent !== ch[i - 1]) ch[i - 1].attach(ch[i]); } root.updateMatrixWorld(true);
  const curl = ax.clone(); // turning about this brings the fingers from straight down round towards the palm
  const thick = { index: .0092, middle: .0094, ring: .0088, pinky: .0080 };
  for (const f of ['index', 'middle', 'ring', 'pinky']) { const ch = ['phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'].map(s => B(`${f}-finger-${s}`)); const lim = [1.75, 1.95, 1.3];
    for (let i = 0; i < 3; i++) { let a = 0; const step = .015; while (a < lim[i]) { turn(ch[i], curl, step); a += step; const p = wp(ch[i]), q = wp(ch[i + 1]); let m = 9; for (const t of [.35, .6, .85, 1]) m = Math.min(m, dist(p.clone().lerp(q, t))); if (m < R + thick[f] * (i === 2 ? .92 : 1)) { turn(ch[i], curl, -step); break; } } } }
  // lay the thumb on the handle: [how far forward, how far round, how much padding] for its middle joint and its tip
  { const m = B('thumb-phalanx-proximal'), d = B('thumb-phalanx-distal'), t = B('thumb-tip'), p = wp(m), al = p.clone().sub(c).dot(ax), side = p.clone().sub(c).addScaledVector(ax, -al).normalize(); const spot = ([f, a, pad]) => c.clone().addScaledVector(ax, al + f).addScaledVector(side.clone().applyAxisAngle(ax, a), R + pad);
    const aim = (b, k, to) => { const o = wp(b), q = new THREE.Quaternion().setFromUnitVectors(wp(k).sub(o).normalize(), to.sub(o).normalize()), pq = b.parent.getWorldQuaternion(new THREE.Quaternion()); b.quaternion.premultiply(pq.clone().invert().multiply(q).multiply(pq)); b.updateMatrixWorld(true); }; aim(m, d, spot(thumb[0])); aim(d, t, spot(thumb[1])); }
  const js = skin.joints.map((k, i) => new THREE.Matrix4().multiplyMatrices(N[k].matrixWorld, new THREE.Matrix4().fromArray(IB, i * 16))), n = P0.length / 3, out = new Float32Array(n * 3), v = V(), s = V();
  for (let i = 0; i < n; i++) { s.set(0, 0, 0); let w = 0; for (let k = 0; k < 4; k++) { const q = WT[i * 4 + k]; if (!q) continue; w += q; v.fromArray(P0, i * 3).applyMatrix4(js[JN[i * 4 + k]]); s.addScaledVector(v, q); } s.divideScalar(w || 1).toArray(out, i * 3); }
  return out;
}
// weld, then split every triangle in four and relax, so it stops looking like a low-poly hand
function smooth(pos, idx, rounds) {
  const key = new Map(), map = [], P = []; for (let i = 0; i < pos.length / 3; i++) { const k = [0, 1, 2].map(a => Math.round(P0[i * 3 + a] * 2e4)).join(); if (!key.has(k)) { key.set(k, P.length); P.push([pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]); } map.push(key.get(k)); }
  let I = []; for (let i = 0; i < idx.length; i += 3) { const t = [map[idx[i]], map[idx[i + 1]], map[idx[i + 2]]]; if (new Set(t).size === 3) I.push(t); } let Q = P;
  for (let r = 0; r < rounds; r++) { const E = new Map(), nb = Q.map(() => new Set()), old = Q, nw = [], ek = (a, b) => a < b ? a + '_' + b : b + '_' + a; for (const t of I) for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3], o = t[(k + 2) % 3], e = ek(a, b); nb[a].add(b); nb[b].add(a); (E.get(e) || E.set(e, { a, b, o: [] }).get(e)).o.push(o); }
    const edge = Q.map(() => []); for (const e of E.values()) if (e.o.length === 1) { edge[e.a].push(e.b); edge[e.b].push(e.a); }
    old.forEach((p, i) => { if (edge[i].length === 2) { const [a, b] = edge[i]; nw.push(p.map((v, k) => v * .75 + (old[a][k] + old[b][k]) * .125)); return; } const n = nb[i].size, b = n === 3 ? 3 / 16 : 3 / (8 * n); nw.push(p.map((v, k) => { let s = 0; for (const j of nb[i]) s += old[j][k]; return v * (1 - n * b) + s * b; })); });
    for (const e of E.values()) { e.i = nw.length; nw.push([0, 1, 2].map(k => e.o.length === 2 ? (old[e.a][k] + old[e.b][k]) * .375 + (old[e.o[0]][k] + old[e.o[1]][k]) * .125 : (old[e.a][k] + old[e.b][k]) / 2)); }
    I = I.flatMap(([a, b, c]) => { const x = E.get(ek(a, b)).i, y = E.get(ek(b, c)).i, z = E.get(ek(c, a)).i; return [[a, x, z], [x, b, y], [z, y, c], [x, y, z]]; }); Q = nw; }
  return { P: Q, I };
}
const normals = ({ P, I }) => { const N = P.map(() => [0, 0, 0]); for (const [a, b, c] of I) { const u = [0, 1, 2].map(k => P[b][k] - P[a][k]), v = [0, 1, 2].map(k => P[c][k] - P[a][k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; for (const q of [a, b, c]) for (let k = 0; k < 3; k++) N[q][k] += n[k]; } return N.map(n => { const l = Math.hypot(...n) || 1; return n.map(v => v / l); }); };
// a coat sleeve: a tube from the wrist down the forearm, with folds and a turned cuff
function sleeve(w, dir, up) { const d = dir.clone().normalize(), x = up.clone().addScaledVector(d, -up.dot(d)).normalize(), y = d.clone().cross(x), P = [], I = [], n = 72, m = 90, L = .46; for (let j = 0; j <= m; j++) { const t = j / m, s = t * t * .75 + t * .25; let r0 = .0375 + s * .024; const l = s * L; if (j < 3) r0 -= [.0085, .0035, .0008][j]; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; const fold = Math.sin(l * 95 + Math.sin(a * 2 + 1) * 1.7 + Math.sin(a * 3 + l * 20) * .8) * .0026 * Math.min(1, l * 14) * (1 + .5 * Math.sin(a + 2)) + Math.sin(l * 41 + a * 2.2) * .0022 * Math.min(1, l * 9); const cuff = l > .036 && l < .040 ? -.0016 : 0; const r = r0 + fold + cuff; const p = w.clone().addScaledVector(d, l).addScaledVector(x, Math.cos(a) * r).addScaledVector(y, Math.sin(a) * r * .9); P.push(p.toArray()); if (j < m) { const q = j * n + i, k = j * n + (i + 1) % n; I.push([q, k, q + n], [k, k + n, q + n]); } } } return { P, I }; }
// how boxed-in each spot is (fingers against fingers, sleeve over wrist)
function shade(list) { const T = []; for (const g of list) for (const [a, b, c] of g.I) T.push([g.P[a], g.P[b], g.P[c]]); const cell = .012, H = new Map(), k3 = p => p.map(v => Math.floor(v / cell)).join(); for (const t of T) { const c = [0, 1, 2].map(k => (t[0][k] + t[1][k] + t[2][k]) / 3), k = k3(c); (H.get(k) || H.set(k, []).get(k)).push(c); }
  const dirs = Array.from({ length: 40 }, (_, i) => { const z = 1 - (i + .5) / 40 * 2, a = i * 2.39996, r = Math.sqrt(1 - z * z); return [Math.cos(a) * r, Math.sin(a) * r, z]; }); for (const g of list) { g.N = normals(g); g.ao = g.P.map((p, i) => { const n = g.N[i]; let o = 0, w = 0; for (const d of dirs) { const c = d[0] * n[0] + d[1] * n[1] + d[2] * n[2]; if (c < .1) continue; w += c; for (let s = 1; s <= 4; s++) { const q = [0, 1, 2].map(k => p[k] + n[k] * .003 + d[k] * s * .0075), h = H.get(k3(q)); if (h && h.some(c => Math.hypot(c[0] - q[0], c[1] - q[1], c[2] - q[2]) < .0052)) { o += c * (1.15 - s * .2); break; } } } return Math.max(0, 1 - o / w); }); } }
const rot = (list, m) => { for (const g of list) g.P = g.P.map(p => V(...p).applyMatrix4(m).toArray()); };
export function build({ R, c, tilt, thumb, bend, puff = .0011 }) {
  const axis = V(0, -Math.sin(tilt), -Math.cos(tilt)); const raw = pose({ R, c, axis, thumb }), glove = smooth(raw, IX, 2); { const n = normals(glove); glove.P = glove.P.map((p, i) => p.map((v, k) => v + n[i][k] * puff)); }
  const sl = sleeve(V(.041, .040, .010), V(...bend), V(1, 0, 0)); const list = [glove, sl];
  // put the handle on the origin, pointing along -Z
  const q = new THREE.Quaternion().setFromUnitVectors(axis.clone().normalize(), V(0, 0, -1)); rot(list, new THREE.Matrix4().makeRotationFromQuaternion(q).multiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z))); shade(list); return { glove, sleeve: sl };
}
export const POSES = {
  // round a flashlight: thumb lying forward along the barrel
  torch: { R: .0205, c: V(-.0045, -.030, .008), tilt: .42, bend: [.08, .80, .62], thumb: [[.028, -.30, .0115], [.048, -.55, .0095]] },
  // a tight fist round a thin hammer handle
  fist: { R: .0125, c: V(.0045, -.030, .008), tilt: .22, bend: [.05, .95, .3], thumb: [[.020, -.9, .0110], [.020, -2.1, .0100]] },
};
if (process.argv[1] === new URL(import.meta.url).pathname) for (const [name, o] of Object.entries(POSES)) { const G = build(o), groups = {}, parts = []; let off = 0; const put = a => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), pad = (4 - b.length % 4) % 4, r = { o: off, n: a.length }; parts.push(b, Buffer.alloc(pad)); off += b.length + pad; return r; };
  for (const k in G) { const g = G[k]; groups[k] = { pos: put(new Float32Array(g.P.flat())), nor: put(new Int16Array(g.N.flat().map(v => Math.round(v * 32767)))), ao: put(new Uint8Array(g.ao.map(v => Math.round(v * 255)))), tag: null, idx: put(new Uint32Array(g.I.flat())), si: null, sw: null }; }
  fs.writeFileSync(at(`../assets/data/hand_${name}.json`), JSON.stringify({ groups })); fs.writeFileSync(at(`../assets/data/hand_${name}.bin`), Buffer.concat(parts)); console.log(name, G.glove.P.length, G.sleeve.P.length, off); }
