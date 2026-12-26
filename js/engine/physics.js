// Walls you can't walk through, stairs you can climb, and small things you can kick.
import * as THREE from 'three';
export const world = { solids: [], floors: [], bodies: [], rooms: {} };

// Solid box, optionally rotated. y0..y1 is its height range.
export function addSolid(x, z, hx, hz, y0, y1, rot = 0, o = {}) { const s = { x, z, hx, hz, y0, y1, c: Math.cos(rot), s: Math.sin(rot), r: Math.hypot(hx, hz), on: true, color: o.color ?? 0x6a5a4c, see: o.see ?? false, tag: o.tag }; world.solids.push(s); return s; }
export function moveSolid(s, x, z, rot) { s.x = x; s.z = z; s.c = Math.cos(rot); s.s = Math.sin(rot); }

// Push a standing person (circle) out of anything solid
export function pushOut(p, r, y0, y1, skip) {
  for (let it = 0; it < 3; it++) { let hit = false;
    for (const s of world.solids) { if (!s.on || s === skip || s.y1 <= y0 || s.y0 >= y1) continue; const dx = p.x - s.x, dz = p.z - s.z; if (Math.abs(dx) > s.r + r || Math.abs(dz) > s.r + r) continue;
      const lx = dx * s.c - dz * s.s, lz = dx * s.s + dz * s.c, cx = Math.max(-s.hx, Math.min(s.hx, lx)), cz = Math.max(-s.hz, Math.min(s.hz, lz)); let nx = lx - cx, nz = lz - cz, d = Math.hypot(nx, nz), px, pz;
      if (d > r) continue; if (d < 1e-5) { const ex = s.hx - Math.abs(lx), ez = s.hz - Math.abs(lz); if (ex < ez) { px = Math.sign(lx || 1) * (ex + r); pz = 0; } else { px = 0; pz = Math.sign(lz || 1) * (ez + r); } } else { const k = (r - d) / d; px = nx * k; pz = nz * k; }
      p.x += px * s.c + pz * s.s; p.z += -px * s.s + pz * s.c; hit = true; }
    if (!hit) break; }
  return p;
}
// How high is the ground here? (stairs, balcony, porch)
export function groundY(x, z, y) { let best = -50; for (const f of world.floors) { if (x < f.x0 || x > f.x1 || z < f.z0 || z > f.z1) continue; const h = f.fn ? f.fn(x, z) : f.y; if (h <= y + .55 && h > best) best = h; } return best < -40 ? 0 : best; }
export function addFloor(x0, z0, x1, z1, y, fn) { world.floors.push({ x0, z0, x1, z1, y, fn }); }

// Straight line test. Used for light bouncing, the monster's eyesight, and aiming.
const _n = new THREE.Vector3();
export function raycast(o, d, max = 30, seeThrough = true) {
  let t = max, col = null, nx = 0, ny = 0, nz = 0, solid = null;
  for (const s of world.solids) { if (!s.on || (seeThrough && s.see)) continue; const ox = o.x - s.x, oz = o.z - s.z; const lx = ox * s.c - oz * s.s, lz = ox * s.s + oz * s.c, dx = d.x * s.c - d.z * s.s, dz = d.x * s.s + d.z * s.c;
    let t0 = 0, t1 = t, ax = -1; const slab = (p, v, lo, hi, i) => { if (Math.abs(v) < 1e-7) return p >= lo && p <= hi; let a = (lo - p) / v, b = (hi - p) / v; if (a > b) [a, b] = [b, a]; if (a > t0) { t0 = a; ax = i; } if (b < t1) t1 = b; return t0 <= t1; };
    if (!slab(lx, dx, -s.hx, s.hx, 0) || !slab(lz, dz, -s.hz, s.hz, 1) || !slab(o.y, d.y, s.y0, s.y1, 2) || ax < 0) continue;
    t = t0; col = s.color; solid = s; if (ax === 0) { const g = -Math.sign(dx); nx = g * s.c; nz = -g * s.s; ny = 0; } else if (ax === 1) { const g = -Math.sign(dz); nx = g * s.s; nz = g * s.c; ny = 0; } else { nx = nz = 0; ny = -Math.sign(d.y); } }
  if (d.y < -1e-4) { const g = groundY(o.x + d.x * Math.min(t, -o.y / d.y), o.z + d.z * Math.min(t, -o.y / d.y), o.y), k = (g - o.y) / d.y; if (k > 0 && k < t) { t = k; nx = nz = 0; ny = 1; col = roomAt(o.x + d.x * k, o.z + d.z * k)?.floorColor ?? 0x4a3a30; solid = null; } }
  if (d.y > 1e-4) { const R = roomAt(o.x, o.z); if (R) { const k = (R.h - o.y) / d.y; if (k > 0 && k < t) { t = k; nx = nz = 0; ny = -1; col = 0x8a8274; solid = null; } } }
  return col === null ? null : { t, n: _n.set(nx, ny, nz).clone(), color: col, solid };
}
export function lineClear(a, b, skipSee = true) { const d = new THREE.Vector3().subVectors(b, a), l = d.length(); if (l < .01) return true; d.divideScalar(l); const h = raycast(a, d, l, skipSee); return !h || h.t >= l - .05; }
export function roomAt(x, z) { for (const k in world.rooms) { const r = world.rooms[k]; if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) return r; } return null; }

// ---- Loose objects: each is 8 corner points held in a box shape, so they tumble properly ----
const _c = new THREE.Vector3(), _q = new THREE.Quaternion(), _a = new THREE.Matrix3(), _m = new THREE.Matrix4();
export class Body {
  constructor(mesh, half, o = {}) { this.mesh = mesh; this.half = half; this.mass = o.mass ?? 1; this.bounce = o.bounce ?? .25; this.fr = o.friction ?? .6; this.sound = o.sound ?? 'wood'; this.round = o.round ?? 0; this.sleep = o.awake ? 0 : 99; this.off = o.offset ?? new THREE.Vector3(); this.p = []; this.v = []; this.q = mesh.quaternion.clone(); this.r0 = [];
    mesh.updateMatrixWorld(); const c = this.off.clone().applyQuaternion(this.q).add(mesh.position); for (let i = 0; i < 8; i++) { const l = new THREE.Vector3((i & 1 ? 1 : -1) * half.x, (i & 2 ? 1 : -1) * half.y, (i & 4 ? 1 : -1) * half.z); this.r0.push(l); this.p.push(l.clone().applyQuaternion(this.q).add(c)); this.v.push(new THREE.Vector3()); } this.c = c; this.rad = half.length(); world.bodies.push(this); }
  impulse(v, at) { this.sleep = 0; for (let i = 0; i < 8; i++) { const w = at ? Math.max(.15, 1.3 - this.p[i].distanceTo(at) / (this.rad * 1.4)) : 1; this.v[i].addScaledVector(v, w); } }
}
export let onImpact = null; export const setImpact = f => onImpact = f;
export function stepBodies(dt, player) {
  const sub = 2, h = Math.min(dt, .033) / sub;
  for (const b of world.bodies) {
    const pd = player ? Math.hypot(b.c.x - player.pos.x, b.c.z - player.pos.z) : 99;
    if (player && pd < b.rad * .75 + .36 && Math.abs(b.c.y - player.pos.y - .5) < .9 && player.speed > .4) { const k = Math.min(3.2, .8 + player.speed * .55) / Math.max(.6, b.mass); const v = new THREE.Vector3((b.c.x - player.pos.x) / (pd + .01) * k, .5 * k, (b.c.z - player.pos.z) / (pd + .01) * k); if (b.sleep > .15 || b.sleep === 99) { b.impulse(v, new THREE.Vector3(player.pos.x, b.c.y - b.half.y, player.pos.z)); onImpact?.(b, Math.min(1, k * .3)); } }
    if (b.sleep > .8) continue; let imp = 0;
    for (let s = 0; s < sub; s++) {
      const old = b.p.map(p => p.clone()); for (let i = 0; i < 8; i++) { b.v[i].y -= 9.8 * h; b.p[i].addScaledVector(b.v[i], h); }
      for (let i = 0; i < 8; i++) { const p = b.p[i]; const g = groundY(p.x, p.z, p.y + .3); if (p.y < g) { imp = Math.max(imp, -b.v[i].y); p.y = g + (b.bounce > .3 ? (g - p.y) * b.bounce : 0); p.x += (old[i].x - p.x) * b.fr; p.z += (old[i].z - p.z) * b.fr; }
        for (const o of world.solids) { if (!o.on || p.y < o.y0 || p.y > o.y1) continue; const dx = p.x - o.x, dz = p.z - o.z; if (Math.abs(dx) > o.r || Math.abs(dz) > o.r) continue; const lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c, ex = o.hx - Math.abs(lx), ez = o.hz - Math.abs(lz); if (ex <= 0 || ez <= 0) continue; const ey = o.y1 - p.y; let px = 0, pz = 0; if (ey < ex && ey < ez && b.v[i].y <= 0) { p.y = o.y1; continue; } if (ex < ez) px = Math.sign(lx) * ex; else pz = Math.sign(lz) * ez; p.x += px * o.c + pz * o.s; p.z += -px * o.s + pz * o.c; } }
      // pull the corners back into a rigid box
      const c = _c.set(0, 0, 0); for (const p of b.p) c.addScaledVector(p, .125); const A = new Float64Array(9); for (let i = 0; i < 8; i++) { const r = b.r0[i], x = b.p[i].x - c.x, y = b.p[i].y - c.y, z = b.p[i].z - c.z; A[0] += x * r.x; A[1] += y * r.x; A[2] += z * r.x; A[3] += x * r.y; A[4] += y * r.y; A[5] += z * r.y; A[6] += x * r.z; A[7] += y * r.z; A[8] += z * r.z; } const hx = b.half.x * b.half.x * 8, hy = b.half.y * b.half.y * 8, hz = b.half.z * b.half.z * 8; for (let i = 0; i < 3; i++) { A[i] /= hx; A[3 + i] /= hy; A[6 + i] /= hz; }
      polar(A, b.q); for (let i = 0; i < 8; i++) { const t = b.r0[i].clone().applyQuaternion(b.q).add(c); b.p[i].copy(t); b.v[i].subVectors(t, old[i]).divideScalar(h).multiplyScalar(.995); if (b.v[i].lengthSq() > 200) b.v[i].setLength(14); } b.c.copy(c);
    }
    let e = 0; for (const v of b.v) e = Math.max(e, v.lengthSq()); b.sleep = e < .035 ? b.sleep + dt : 0; if (imp > 1.1) onImpact?.(b, Math.min(1, imp / 6));
    b.mesh.quaternion.copy(b.q); b.mesh.position.copy(b.c).sub(_c.copy(b.off).applyQuaternion(b.q));
  }
}
function polar(A, q) { // extract the rotation hidden in a squashed box
  const e = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], a = [new THREE.Vector3(A[0], A[1], A[2]), new THREE.Vector3(A[3], A[4], A[5]), new THREE.Vector3(A[6], A[7], A[8])], w = new THREE.Vector3(), dq = new THREE.Quaternion();
  for (let i = 0; i < 6; i++) { e[0].set(1, 0, 0).applyQuaternion(q); e[1].set(0, 1, 0).applyQuaternion(q); e[2].set(0, 0, 1).applyQuaternion(q); w.set(0, 0, 0); let d = 1e-9; for (let k = 0; k < 3; k++) { w.add(new THREE.Vector3().crossVectors(e[k], a[k])); d += e[k].dot(a[k]); } w.divideScalar(Math.abs(d)); const l = w.length(); if (l < 1e-6) break; dq.setFromAxisAngle(w.divideScalar(l), l); q.premultiply(dq).normalize(); }
}
