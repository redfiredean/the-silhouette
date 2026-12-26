// Lays bricks. Collects thousands of flat pieces per room and material, then welds them into a few big meshes.
import * as THREE from 'three';
import { M } from './materials.js';
export class Builder {
  constructor() { this.g = new Map(); this.room = 'x'; }
  _b(mat) { const k = this.room + '|' + mat; let b = this.g.get(k); if (!b) this.g.set(k, b = { mat, room: this.room, p: [], n: [], u: [], i: [] }); return b; }
  // four corners + which way it faces
  quad(mat, a, b, c, d, n, uv) {
    const o = this._b(mat), s = o.p.length / 3; const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], x = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; if (!n) { const l = Math.hypot(...x) || 1; n = x.map(v => v / l); }
    const flip = x[0] * n[0] + x[1] * n[1] + x[2] * n[2] < 0; const ax = Math.abs(n[0]), ay = Math.abs(n[1]), az = Math.abs(n[2]);
    [a, b, c, d].forEach((q, i) => { o.p.push(...q); o.n.push(...n); if (uv) o.u.push(...uv[i]); else if (ay > .7) o.u.push(q[0], q[2]); else if (ax > az) o.u.push(q[2], q[1]); else o.u.push(q[0], q[1]); });
    flip ? o.i.push(s, s + 2, s + 1, s, s + 3, s + 2) : o.i.push(s, s + 1, s + 2, s, s + 2, s + 3);
  }
  // box with softened edges so lights catch on the corners
  box(mat, x0, y0, z0, x1, y1, z1, o = {}) {
    const b = Math.min(o.bevel ?? .006, (x1 - x0) / 3, (y1 - y0) / 3, (z1 - z0) / 3), sk = o.skip || ''; const X = [x0, x1], Y = [y0, y1], Z = [z0, z1]; const L = [x1 - x0, y1 - y0, z1 - z0], long = L.indexOf(Math.max(...L));
    const uvOf = (q, ax) => { const t = o.grain === false ? null : long, c = [0, 1, 2].filter(i => i !== ax); if (t === null || ax === long) return [q[c[0]] + x0 * .37, q[c[1]] + z0 * .53]; const other = c.find(i => i !== long); return [q[long] + (x0 + z0) * .73, q[other] + (y0 + x0 * 3) * .91]; };
    const f = (ax, side) => { const n = [0, 0, 0]; n[ax] = side ? 1 : -1; const P = [X, Y, Z], u = (ax + 1) % 3, v = (ax + 2) % 3, q = []; for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const c = [0, 0, 0]; c[ax] = P[ax][side]; c[u] = P[u][i] + (i ? -b : b); c[v] = P[v][j] + (j ? -b : b); q.push(c); } this.quad(mat, ...q, n, q.map(c => uvOf(c, ax))); };
    const names = ['x', 'y', 'z']; for (let a = 0; a < 3; a++) for (let s = 0; s < 2; s++) if (!sk.includes((s ? '+' : '-') + names[a])) f(a, s);
    if (b > .001) for (let a = 0; a < 3; a++) { const u = (a + 1) % 3, v = (a + 2) % 3, P = [X, Y, Z]; for (const i of [0, 1]) for (const j of [0, 1]) { const su = i ? 1 : -1, sv = j ? 1 : -1; if (sk.includes((i ? '+' : '-') + names[u]) || sk.includes((j ? '+' : '-') + names[v])) continue; const n = [0, 0, 0]; n[u] = su * .7071; n[v] = sv * .7071; const mk = (e, k) => { const c = [0, 0, 0]; c[a] = P[a][e] + (e ? -b : b); c[u] = P[u][i] - (k ? su * b : 0); c[v] = P[v][j] - (k ? 0 : sv * b); return c; }; const q = [mk(0, 0), mk(1, 0), mk(1, 1), mk(0, 1)]; this.quad(mat, ...q, n, q.map(c => uvOf(c, v))); } }
  }
  // run a carved profile along a wall: profile points are [out from wall, height]
  strip(mat, prof, a, b, out) { let d = 0; const l = Math.hypot(b[0] - a[0], b[2] - a[2], b[1] - a[1]), off = (a[0] + a[2]) * .7;
    for (let i = 0; i < prof.length - 1; i++) { const [o0, h0] = prof[i], [o1, h1] = prof[i + 1], s = Math.hypot(o1 - o0, h1 - h0); if (s < 1e-5) continue; const nx = (h1 - h0) / s, ny = -(o1 - o0) / s; const at = (p, o, h) => [p[0] + out[0] * o, p[1] + h, p[2] + out[2] * o]; this.quad(mat, at(a, o0, h0), at(b, o0, h0), at(b, o1, h1), at(a, o1, h1), [out[0] * nx, ny, out[2] * nx], [[off, d], [off + l, d], [off + l, d + s], [off, d + s]]); d += s; } }
  finish(groups) { const all = []; for (const o of this.g.values()) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(o.u, 2)); g.setIndex(o.i); if (!M[o.mat]) throw new Error('no material ' + o.mat); const m = new THREE.Mesh(g, M[o.mat]); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; m.name = o.room + ':' + o.mat; (groups[o.room] ??= new THREE.Group()).add(m); all.push(m); } this.g.clear(); return all; }
}
// smooth spun shapes (table legs, balusters, vases)
export function lathe(points, seg = 14) { return new THREE.LatheGeometry(points.map(p => new THREE.Vector2(p[0], p[1])), seg); }
export const PROFILE = {
  base: [[.0, 0], [.028, 0], [.028, .15], [.022, .165], [.026, .18], [.014, .20], [.0, .215]],
  rail: [[0, 0], [.018, .004], [.03, .022], [.03, .04], [.05, .052], [.05, .072], [.0, .08]],
  crown: [[0, -.26], [.018, -.255], [.018, -.225], [.03, -.21], [.045, -.17], [.085, -.12], [.13, -.095], [.13, -.075], [.155, -.06], [.17, -.035], [.17, 0]],
  crownBig: [[0, -.44], [.03, -.43], [.03, -.37], [.05, -.35], [.075, -.28], [.14, -.19], [.21, -.15], [.21, -.115], [.25, -.09], [.27, -.05], [.27, 0]],
};
