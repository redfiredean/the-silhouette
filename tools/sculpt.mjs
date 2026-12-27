// Sculpts The Silhouette and Mr. Buttons out of maths, then saves
// them as mesh files the game loads. Only needed if you want to CHANGE the shapes:
//   node tools/sculpt.mjs monster   |   node tools/sculpt.mjs plush   |   node tools/sculpt.mjs bones   |   node tools/sculpt.mjs officer   |   node tools/sculpt.mjs spare
import fs from 'fs';
const OUT = new URL('../assets/data/', import.meta.url).pathname;

// ---------- vector + distance helpers ----------
const V = (x, y, z) => [x, y, z];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = a => Math.hypot(a[0], a[1], a[2]);
const norm = a => { const l = len(a) || 1; return mul(a, 1 / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mix = (a, b, t) => a + (b - a) * t;
const mixv = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const smax = (a, b, k) => -smin(-a, -b, k);
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

const capsule = (p, a, b, ra, rb = ra) => {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = p[0] - a[0], py = p[1] - a[1], pz = p[2] - a[2];
  const t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz));
  return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - (ra + (rb - ra) * t);
};
const sphere = (p, c, r) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) - r;
const ellip = (p, c, r) => {
  const x = p[0] - c[0], y = p[1] - c[1], z = p[2] - c[2];
  const k0 = Math.hypot(x / r[0], y / r[1], z / r[2]);
  const k1 = Math.hypot(x / (r[0] * r[0]), y / (r[1] * r[1]), z / (r[2] * r[2]));
  return k1 < 1e-9 ? -Math.min(...r) : k0 * (k0 - 1) / k1;
};
const box = (p, c, h, r) => {
  const x = Math.abs(p[0] - c[0]) - h[0] + r, y = Math.abs(p[1] - c[1]) - h[1] + r, z = Math.abs(p[2] - c[2]) - h[2] + r;
  return Math.hypot(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) + Math.min(Math.max(x, y, z), 0) - r;
};
const noise = (x, y, z) => Math.sin(x * 1.7 + Math.sin(y * 2.3)) * Math.sin(y * 1.9 + Math.sin(z * 2.1)) * Math.sin(z * 1.8 + Math.sin(x * 2.7));

// ---------- surface nets: turn a distance function into a smooth mesh ----------
function mesh(sdf, lo, hi, h) {
  const n = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / h) + 1), [nx, ny, nz] = n, sx = nx, sxy = nx * ny;
  const g = new Float32Array(nx * ny * nz).fill(1);
  // coarse pass first so empty space is skipped
  const B = 6, p = [0, 0, 0];
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    p[0] = lo[0] + (i + B / 2) * h; p[1] = lo[1] + (j + B / 2) * h; p[2] = lo[2] + (k + B / 2) * h;
    const d = sdf(p), far = Math.abs(d) > h * B * 1.6 + 0.02;
    for (let c = k; c < Math.min(k + B, nz); c++) for (let b = j; b < Math.min(j + B, ny); b++) for (let a = i; a < Math.min(i + B, nx); a++) {
      if (far) g[a + b * sx + c * sxy] = d; else { p[0] = lo[0] + a * h; p[1] = lo[1] + b * h; p[2] = lo[2] + c * h; g[a + b * sx + c * sxy] = sdf(p); }
    }
  }
  const idx = new Int32Array(nx * ny * nz).fill(-1), pos = [], tri = [];
  const C = [0, 1, sx, sx + 1, sxy, sxy + 1, sxy + sx, sxy + sx + 1];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const o = i + j * sx + k * sxy; let m = 0;
    for (let c = 0; c < 8; c++) if (g[o + C[c]] < 0) m |= 1 << c;
    if (m === 0 || m === 255) continue;
    let x = 0, y = 0, z = 0, w = 0;
    for (const [a, b] of E) {
      if (((m >> a) & 1) === ((m >> b) & 1)) continue;
      const va = g[o + C[a]], vb = g[o + C[b]], t = va / (va - vb);
      x += mix(a & 1, b & 1, t); y += mix((a >> 1) & 1, (b >> 1) & 1, t); z += mix((a >> 2) & 1, (b >> 2) & 1, t); w++;
    }
    idx[o] = pos.length / 3; pos.push(lo[0] + (i + x / w) * h, lo[1] + (j + y / w) * h, lo[2] + (k + z / w) * h);
  }
  const quad = (a, b, c, d, f) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; f ? tri.push(a, b, c, a, c, d) : tri.push(a, c, b, a, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const o = i + j * sx + k * sxy, s = g[o] < 0;
    if (s !== g[o + 1] < 0) quad(idx[o - sx - sxy], idx[o - sxy], idx[o], idx[o - sx], s);
    if (s !== g[o + sx] < 0) quad(idx[o - 1 - sxy], idx[o - 1], idx[o], idx[o - sxy], s);
    if (s !== g[o + sxy] < 0) quad(idx[o - 1 - sx], idx[o - sx], idx[o], idx[o - 1], s);
  }
  // snap to the true surface, smooth normals, baked crevice darkness
  const N = pos.length / 3, nor = new Float32Array(pos.length), ao = new Float32Array(N), e = h * 0.6;
  const grad = q => norm([sdf([q[0] + e, q[1], q[2]]) - sdf([q[0] - e, q[1], q[2]]), sdf([q[0], q[1] + e, q[2]]) - sdf([q[0], q[1] - e, q[2]]), sdf([q[0], q[1], q[2] + e]) - sdf([q[0], q[1], q[2] - e])]);
  for (let v = 0; v < N; v++) {
    let q = [pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]], gr = grad(q);
    const d = clamp(sdf(q), -h * 0.5, h * 0.5); q = sub(q, mul(gr, d)); gr = grad(q);
    pos[v * 3] = q[0]; pos[v * 3 + 1] = q[1]; pos[v * 3 + 2] = q[2]; nor.set(gr, v * 3);
    let o = 0; for (let s = 1; s <= 4; s++) { const r = s * s * 0.007 + 0.004; o += Math.max(0, r - sdf(add(q, mul(gr, r)))) / r / s; }
    ao[v] = clamp(1 - o * 0.62);
  }
  return { pos, nor: Array.from(nor), ao: Array.from(ao), idx: tri };
}
// curved cone (teeth, claws)
function cone(a, dir, bend, L, r, seg = 7, rings = 6, flat = 1) {
  const pos = [], nor = [], idx = [], d = norm(dir), b = norm(bend), s = norm(cross(d, b));
  for (let i = 0; i <= rings; i++) {
    const t = i / rings, rr = r * Math.pow(1 - t, 0.75) + 0.0004, c = add(add(a, mul(d, L * t * (1 - 0.15 * t))), mul(b, L * 0.32 * t * t));
    for (let j = 0; j < seg; j++) { const an = j / seg * Math.PI * 2, o = add(mul(s, Math.cos(an) * flat), mul(b, Math.sin(an))); pos.push(...add(c, mul(o, rr))); nor.push(...norm(add(o, mul(d, r / L)))); }
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) { const p = i * seg + j, q = i * seg + (j + 1) % seg; idx.push(p, p + seg, q, q, p + seg, q + seg); }
  return { pos, nor, ao: pos.filter((_, i) => i % 3 === 0).map((_, i) => 0.45 + 0.55 * Math.min(1, Math.floor(i / seg) / 2)), idx };
}
function merge(list) { const o = { pos: [], nor: [], ao: [], idx: [], si: [], sw: [], tag: [] }; for (const m of list) { const b = o.pos.length / 3; for (const x of m.pos) o.pos.push(x); for (const x of m.nor) o.nor.push(x); for (const x of m.ao) o.ao.push(x); for (const x of m.idx) o.idx.push(x + b); for (const x of m.si || []) o.si.push(x); for (const x of m.sw || []) o.sw.push(x); for (const x of m.tag || []) o.tag.push(x); } return o; }
function save(name, meta, groups) {
  const chunks = []; let off = 0; const put = (arr, T) => { const b = Buffer.from(new T(arr).buffer); const r = { o: off, n: arr.length }; chunks.push(b); off += b.length; const pad = (4 - off % 4) % 4; if (pad) { chunks.push(Buffer.alloc(pad)); off += pad; } return r; };
  meta.groups = {};
  for (const [k, g] of Object.entries(groups)) {
    meta.groups[k] = { pos: put(g.pos, Float32Array), nor: put(g.nor.map(x => Math.round(clamp(x, -1, 1) * 32767)), Int16Array), ao: put(g.ao.map(x => Math.round(clamp(x) * 255)), Uint8Array), tag: g.tag?.length ? put(g.tag.map(x => Math.round(clamp(x) * 255)), Uint8Array) : null, idx: put(g.idx, Uint32Array), si: g.si?.length ? put(g.si, Uint8Array) : null, sw: g.sw?.length ? put(g.sw.map(x => Math.round(x * 65535)), Uint16Array) : null };
    console.log(name, k, 'verts', g.pos.length / 3, 'tris', g.idx.length / 3);
  }
  fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(OUT + name + '.bin', Buffer.concat(chunks)); fs.writeFileSync(OUT + name + '.json', JSON.stringify(meta));
}

// =====================================================================
//  THE SILHOUETTE – 10 feet tall, starving, all ribs and claws
// =====================================================================
function monster() {
  const bones = {}; const order = [];
  const B = (name, parent, p) => { bones[name] = { name, parent, p, i: order.length }; order.push(name); };
  B('hips', null, V(0, 1.55, 0)); B('spine1', 'hips', V(0, 1.72, -0.03)); B('spine2', 'spine1', V(0, 1.90, -0.06)); B('chest', 'spine2', V(0, 2.08, -0.07));
  B('neck', 'chest', V(0, 2.42, -0.06)); B('neck2', 'neck', V(0, 2.55, -0.02)); B('head', 'neck2', V(0, 2.68, 0.0)); B('jaw', 'head', V(0, 2.735, 0.0));
  const ud = norm(V(0.64, -0.77, 0)), fd = norm(V(0.5, -0.86, 0.06)), hd = norm(V(0.42, -0.9, 0.06));
  const S = V(0.235, 2.33, -0.05), E = add(S, mul(ud, 0.74)), W = add(E, mul(fd, 0.80));
  const fingers = [];
  for (const [s, sg] of [['L', 1], ['R', -1]]) {
    const m = p => V(p[0] * sg, p[1], p[2]);
    B('clav' + s, 'chest', m(V(0.05, 2.36, -0.03))); B('arm' + s, 'clav' + s, m(S)); B('fore' + s, 'arm' + s, m(E)); B('hand' + s, 'fore' + s, m(W));
    for (let f = 0; f < 5; f++) {
      const thumb = f === 4, z = thumb ? 0.055 : 0.045 - f * 0.032;
      const base = thumb ? add(W, V(-0.01, -0.04, 0.03)) : add(add(W, mul(hd, 0.15)), V(0, 0, z));
      const dir = thumb ? norm(V(0.05, -0.75, 0.65)) : norm(add(hd, V(0, 0, z * 2.4)));
      const l1 = thumb ? 0.10 : [0.155, 0.175, 0.165, 0.135][f], l2 = thumb ? 0.09 : l1 * 0.9;
      const mid = add(base, mul(dir, l1)), d2 = norm(add(dir, V(-0.10, 0, 0))), tip = add(mid, mul(d2, l2));
      B('f' + f + 'a' + s, 'hand' + s, m(base)); B('f' + f + 'b' + s, 'f' + f + 'a' + s, m(mid));
      if (sg === 1) fingers.push({ f, base, mid, tip, d2, thumb });
    }
    B('thigh' + s, 'hips', m(V(0.115, 1.50, 0))); B('shin' + s, 'thigh' + s, m(V(0.16, 0.80, 0.045))); B('foot' + s, 'shin' + s, m(V(0.17, 0.10, -0.045))); B('toe' + s, 'foot' + s, m(V(0.18, 0.035, 0.13)));
  }
  const K = V(0.16, 0.80, 0.045), A = V(0.17, 0.10, -0.045), H = V(0.115, 1.50, 0);
  const vert = []; for (let i = 0; i < 17; i++) { const t = i / 16, y = mix(1.60, 2.52, t); vert.push(V(0, y, -0.105 - 0.065 * Math.sin(t * Math.PI * 0.95) + (t > .85 ? (t - .85) * .3 : 0))); }

  const body = p0 => {
    const p = [Math.abs(p0[0]), p0[1], p0[2]], [x, y, z] = p; let d = 1e3;
    if (y > 1.3 && x < 0.55 && y < 2.8) {
      // ribcage: tall narrow barrel, with each rib pushed out and the skin sucked in between
      let c = ellip(p, V(0, 2.13, -0.035), V(0.185, 0.30, 0.135));
      const rm = ss(1.80, 1.88, y) * (1 - ss(2.30, 2.38, y)), side = ss(0.018, 0.05, x), an = Math.atan2(x, z + 0.035);
      const ph = (y - 1.80 + 0.055 * Math.cos(an) + 0.01 * Math.cos(an * 2)) / 0.054, rib = Math.pow(0.5 + 0.5 * Math.cos(ph * Math.PI * 2), 0.8);
      c += rm * side * (0.017 - 0.026 * rib);
      c += 0.010 * Math.exp(-(x * x) / 0.0006) * ss(1.95, 2.05, y) * ss(0, 0.05, z) * (1 - ss(2.28, 2.36, y)) * (0.6 + 0.4 * Math.sin(y * 90));
      d = c;
      const w = capsule(p, V(0, 1.58, -0.055), V(0, 1.95, -0.085), 0.075, 0.085); d = smin(d, w, 0.07);
      d = smax(d, -ellip(p, V(0, 1.81, 0.105), V(0.125, 0.155, 0.10)), 0.055);     // caved-in stomach
      let pel = ellip(p, V(0.085, 1.60, 0.005), V(0.065, 0.10, 0.075)); pel = smax(pel, -sphere(p, V(0.07, 1.66, 0.085), 0.062), 0.03);
      pel = smin(pel, ellip(p, V(0, 1.55, -0.045), V(0.10, 0.09, 0.07)), 0.05); d = smin(d, pel, 0.05);
      for (const q of vert) if (Math.abs(q[1] - y) < 0.09) d = smin(d, ellip(p, q, V(0.020, 0.018, 0.026)), 0.022);
      const sc = ellip([x * 0.9 + (y - 2.2) * 0.25, y, z], V(0.115, 2.20, -0.165), V(0.062, 0.115, 0.022)); d = smin(d, sc, 0.03);
      d = smin(d, capsule(p, V(0.02, 2.37, 0.055), V(0.225, 2.375, -0.03), 0.0145, 0.018), 0.028);   // collarbone
      d = smin(d, capsule(p, V(0.02, 2.36, -0.08), V(0.22, 2.35, -0.06), 0.05, 0.03), 0.06);
      // neck: cords and windpipe
      let nk = capsule(p, V(0, 2.36, -0.07), V(0, 2.70, 0.0), 0.047, 0.043); nk = smin(nk, capsule(p, V(0.016, 2.37, 0.045), V(0.055, 2.71, -0.005), 0.012, 0.014), 0.018);
      nk = smin(nk, ellip(p, V(0, 2.53, 0.045), V(0.017, 0.03, 0.02)), 0.02); nk += 0.0025 * Math.sin(y * 210) * ss(0.0, 0.04, z) * Math.exp(-x * x / 0.0004); d = smin(d, nk, 0.045);
    }
    if (x > 0.12 && y > 0.4) {
      let a = sphere(p, S, 0.052); a = smin(a, capsule(p, S, mixv(S, E, 0.45), 0.034, 0.031), 0.03); a = smin(a, capsule(p, mixv(S, E, 0.4), E, 0.031, 0.024), 0.03);
      a = smin(a, sphere(p, add(E, V(0.004, 0, -0.012)), 0.037), 0.03);
      const o = V(0, 0, 0.018), m1 = mixv(E, W, 0.35);
      a = smin(a, capsule(p, add(E, o), add(W, mul(o, 0.6)), 0.0205, 0.0165), 0.014); a = smin(a, capsule(p, sub(E, o), sub(W, mul(o, 0.6)), 0.0195, 0.0155), 0.014);
      a = smin(a, ellip(p, m1, V(0.034, 0.12, 0.03)), 0.03); a = smin(a, sphere(p, W, 0.026), 0.016);
      a += 0.0025 * noise(x * 60, y * 22, z * 60); d = smin(d, a, 0.05);
      if (y < W[1] + 0.12) {
        let h = 1e3;
        for (const g of fingers) {
          const w0 = add(W, V(0, 0, (g.base[2] - W[2]) * 0.45)); h = smin(h, capsule(p, w0, g.base, 0.017, 0.0145), 0.016);
          h = smin(h, sphere(p, g.base, 0.0195), 0.010); h = smin(h, capsule(p, g.base, g.mid, 0.0125, 0.0105), 0.008); h = smin(h, sphere(p, g.mid, 0.0158), 0.009); h = smin(h, capsule(p, g.mid, g.tip, 0.0108, 0.0085), 0.008);
        }
        d = smin(d, h, 0.02);
      }
    }
    if (y < 1.62 && x < 0.45) {
      let l = sphere(p, H, 0.066); l = smin(l, capsule(p, H, K, 0.050, 0.033), 0.05); l = smin(l, capsule(p, add(H, V(0, 0, 0.03)), add(K, V(0, 0.05, 0.012)), 0.022, 0.015), 0.022);
      l = smin(l, ellip(p, add(K, V(0, 0, 0.012)), V(0.046, 0.052, 0.045)), 0.03); l = smin(l, capsule(p, K, A, 0.030, 0.021), 0.03);
      l = smin(l, ellip(p, V(0.165, 0.60, -0.025), V(0.030, 0.14, 0.034)), 0.04); l = smin(l, capsule(p, add(K, V(0, -0.05, 0.02)), add(A, V(0, 0.05, 0.02)), 0.012, 0.010), 0.014);
      l = smin(l, sphere(p, A, 0.034), 0.02); l = smin(l, capsule(p, A, V(0.17, 0.028, -0.10), 0.026, 0.024), 0.03);
      for (let i = 0; i < 4; i++) { const o = (i - 1.5) * 0.026, b = V(0.178 + o * 0.9, 0.045, 0.10), t = V(0.182 + o * 1.7, 0.018, 0.225 - Math.abs(i - 1) * 0.018); l = smin(l, capsule(p, V(0.17 + o * 0.4, 0.075, -0.02), b, 0.017, 0.0135), 0.014); l = smin(l, capsule(p, b, t, 0.0135, 0.010), 0.010); }
      l += 0.002 * noise(x * 50, y * 18, z * 50); d = smin(d, l, 0.055);
    }
    return d + 0.0012 * noise(p0[0] * 95, y * 95, z * 95);
  };
  const eye = V(0.047, 2.862, 0.098);
  const head = p0 => {
    const p = [Math.abs(p0[0]), p0[1], p0[2]], [x, y, z] = p;
    let d = ellip(p, V(0, 2.925, -0.025), V(0.094, 0.118, 0.135)); d = smin(d, ellip(p, V(0, 2.955, -0.085), V(0.080, 0.085, 0.085)), 0.05);
    d = smin(d, ellip(p, V(0, 2.83, 0.045), V(0.078, 0.10, 0.075)), 0.04);
    d = smin(d, capsule(p, V(0.012, 2.905, 0.118), V(0.078, 2.900, 0.066), 0.017, 0.017), 0.02);                       // brow
    d = smin(d, capsule(p, V(0.035, 2.805, 0.112), V(0.096, 2.835, 0.015), 0.0165, 0.013), 0.02);                      // cheekbone
    d = smin(d, capsule(p, V(0, 2.895, 0.121), V(0, 2.825, 0.133), 0.0075, 0.010), 0.02);                               // bridge of the nose
    d = smin(d, capsule(p, V(0.0, 2.765, 0.118), V(0.075, 2.755, 0.03), 0.021, 0.016), 0.03);                           // upper gum
    d = smax(d, -ellip(p, eye, V(0.0315, 0.029, 0.046)), 0.014); d = smax(d, -ellip(p, V(0.012, 2.812, 0.142), V(0.0065, 0.017, 0.016)), 0.006);
    d = smax(d, -ellip(p, V(0.112, 2.905, 0.03), V(0.028, 0.055, 0.05)), 0.03);                                         // sunken temples
    d = smax(d, -ellip(p, V(0.085, 2.780, 0.062), V(0.024, 0.032, 0.036)), 0.018);                                      // hollow cheeks
    d = smax(d, -ellip(p, V(0, 2.725, 0.045), V(0.056, 0.042, 0.072)), 0.012);                                          // roof of the mouth
    d = smin(d, capsule(p, V(0.090, 2.80, -0.02), V(0.080, 2.735, -0.005), 0.018, 0.016), 0.02);
    d += 0.0006 * noise(x * 90, y * 90, z * 90) + 0.0009 * Math.sin(y * 260 + Math.sin(x * 90) * 1.5) * ss(2.87, 2.95, y) * ss(0.02, 0.1, z);
    return d;
  };
  const jaw = p0 => {
    const p = [Math.abs(p0[0]), p0[1], p0[2]], [x, y, z] = p;
    let d = capsule(p, V(0.083, 2.735, -0.005), V(0.072, 2.655, 0.012), 0.016, 0.017); d = smin(d, capsule(p, V(0.072, 2.655, 0.012), V(0.026, 2.630, 0.116), 0.0165, 0.0155), 0.02);
    d = smin(d, ellip(p, V(0, 2.622, 0.122), V(0.036, 0.022, 0.019)), 0.02);
    let fl = ellip(p, V(0, 2.630, 0.045), V(0.060, 0.016, 0.075)); d = smin(d, fl, 0.018);
    d = smin(d, ellip(p, V(0, 2.652, 0.05), V(0.024, 0.013, 0.055)), 0.01);                                              // tongue
    return d + 0.0006 * noise(x * 90, y * 90, z * 90);
  };
  const t0 = Date.now(); console.log('sculpting body');
  const Mb = mesh(body, V(-1.62, -0.03, -0.32), V(1.62, 2.74, 0.32), 0.0105); console.log('  ', Date.now() - t0);
  const Mh = mesh(head, V(-0.16, 2.68, -0.20), V(0.16, 3.16, 0.18), 0.0042), Mj = mesh(jaw, V(-0.14, 2.58, -0.06), V(0.14, 2.78, 0.17), 0.0042); console.log('  ', Date.now() - t0);

  // ---- which bone moves which bit of skin ----
  const segs = []; const seg = (b, a, c, r = 1) => segs.push({ b: bones[b].i, a, c, r });
  const P = n => bones[n].p;
  seg('hips', V(0, 1.50, 0), V(0, 1.64, -0.02), 1.5); seg('spine1', P('spine1'), P('spine2'), 1.4); seg('spine2', P('spine2'), P('chest'), 1.5); seg('chest', P('chest'), V(0, 2.36, -0.05), 2.4); seg('neck', P('neck'), P('neck2'), 1); seg('neck2', P('neck2'), P('head'), 1);
  for (const s of ['L', 'R']) {
    const tip = f => { const q = fingers[f].tip; return s === 'L' ? q : V(-q[0], q[1], q[2]); };
    seg('clav' + s, P('clav' + s), P('arm' + s), 0.7); seg('arm' + s, P('arm' + s), P('fore' + s)); seg('fore' + s, P('fore' + s), P('hand' + s)); seg('hand' + s, P('hand' + s), P('f1a' + s));
    for (let f = 0; f < 5; f++) { seg('f' + f + 'a' + s, P('f' + f + 'a' + s), P('f' + f + 'b' + s), 0.5); seg('f' + f + 'b' + s, P('f' + f + 'b' + s), tip(f), 0.5); }
    seg('thigh' + s, P('thigh' + s), P('shin' + s)); seg('shin' + s, P('shin' + s), P('foot' + s)); seg('foot' + s, P('foot' + s), P('toe' + s)); seg('toe' + s, P('toe' + s), V(P('toe' + s)[0], 0.02, 0.24));
  }
  const skin = M => {
    M.si = []; M.sw = []; M.tag = [];
    for (let v = 0; v < M.pos.length / 3; v++) {
      const p = [M.pos[v * 3], M.pos[v * 3 + 1], M.pos[v * 3 + 2]], w = [];
      for (const s of segs) { if (Math.sign(s.a[0]) * p[0] < -0.02) continue; const d = Math.max(0.004, capsule(p, s.a, s.c, 0) / s.r); w.push([Math.pow(d, -5), s.b]); }
      w.sort((a, b) => b[0] - a[0]); const t = w.slice(0, 4), sum = t.reduce((a, b) => a + b[0], 0); while (t.length < 4) t.push([0, 0]);
      for (const [a, b] of t) { M.si.push(b); M.sw.push(a / sum); } M.tag.push(0);
    }
    return M;
  };
  const rigid = (M, b, tag = 0, tagf) => { const n = M.pos.length / 3; M.si = []; M.sw = []; M.tag = []; for (let i = 0; i < n; i++) { M.si.push(bones[b].i, 0, 0, 0); M.sw.push(1, 0, 0, 0); M.tag.push(tagf ? tagf(M.pos.slice(i * 3, i * 3 + 3), M.nor.slice(i * 3, i * 3 + 3)) : tag); } return M; };
  skin(Mb);
  rigid(Mh, 'head', 0, p => (p[1] < 2.775 && Math.hypot(p[0] / 0.06, (p[2] - 0.045) / 0.078) < 1.02) ? 1 : 0);
  rigid(Mj, 'jaw', 0, (p, n) => (n[1] > 0.1 && p[1] > 2.632 && Math.hypot(p[0] / 0.066, (p[2] - 0.045) / 0.082) < 1) ? 1 : 0);

  // ---- teeth: too many, too long ----
  const hard = [];
  const arc = (t, w, zf, zb) => V(Math.sin(t) * w, 0, mix(zb, zf, Math.cos(t)));
  for (let row = 0; row < 2; row++) {
    const n = row ? 9 : 13;
    for (let i = 0; i < n; i++) {
      const u = (i / (n - 1) - 0.5) * 2, t = u * 1.42 + (rnd() - .5) * 0.10, c = Math.abs(u);
      const a = arc(t, 0.066 - row * 0.014, 0.120 - row * 0.016, 0.028); a[1] = 2.762 - c * 0.004;
      const L = (row ? 0.040 : 0.078 - c * 0.034 + (Math.abs(c - 0.33) < 0.08 ? 0.048 : 0)) * (0.62 + rnd() * 0.6);
      hard.push(rigid(cone(a, V(Math.sin(t) * 0.10 + (rnd() - .5) * .16, -1, Math.cos(t) * 0.16), V(-Math.sin(t), 0, -Math.cos(t)), L, 0.0062 + L * 0.018 + rnd() * 0.0014, 7, 6), 'head', 0));
      const b = arc(t * 0.97, 0.060 - row * 0.013, 0.118 - row * 0.016, 0.024); b[1] = 2.640 + c * 0.012;
      const L2 = (row ? 0.034 : 0.064 - c * 0.026 + (Math.abs(c - 0.5) < 0.08 ? 0.040 : 0)) * (0.62 + rnd() * 0.6);
      hard.push(rigid(cone(b, V(Math.sin(t) * 0.12 + (rnd() - .5) * .16, 1, Math.cos(t) * 0.22), V(-Math.sin(t), 0, -Math.cos(t)), L2, 0.0058 + L2 * 0.018 + rnd() * 0.0014, 7, 6), 'jaw', 0));
    }
  }
  // ---- claws ----
  for (const s of ['L', 'R']) {
    const sg = s === 'L' ? 1 : -1, m = p => V(p[0] * sg, p[1], p[2]);
    for (const g of fingers) hard.push(rigid(cone(m(sub(g.tip, mul(g.d2, 0.012))), m(g.d2), m(V(-1, -0.2, 0)), g.thumb ? 0.13 : 0.215, 0.0098, 9, 10, 0.75), 'f' + g.f + 'b' + s, 1));
    for (let i = 0; i < 4; i++) { const o = (i - 1.5) * 0.026; hard.push(rigid(cone(m(V(0.182 + o * 1.7, 0.020, 0.222 - Math.abs(i - 1) * 0.018)), m(V(o, 0.12, 1)), V(0, -1, 0), 0.062, 0.0085, 7, 6), 'toe' + s, 1)); }
  }
  // ---- strings of skin still holding the jaw on ----
  const strands = [];
  for (const sg of [1, -1]) for (let i = 0; i < 6; i++) {
    const u = i / 5, a = V(sg * mix(0.081, 0.060, u), mix(2.775, 2.762, u), mix(0.018, 0.098, u)), b = V(sg * mix(0.075, 0.048, u), mix(2.665, 2.645, u), mix(0.022, 0.098, u));
    const pos = [], nor = [], ao = [], idx = [], si = [], sw = [], tag = [], R = 9, Q = 5;
    for (let r = 0; r <= R; r++) { const t = r / R, c = mixv(a, b, t), rad = 0.0016 + 0.0062 * Math.pow(Math.abs(t - .5) * 2, 2.2) * (0.6 + rnd() * .5); c[0] -= sg * 0.006 * Math.sin(t * Math.PI); for (let q = 0; q < Q; q++) { const an = q / Q * 6.283, o = V(Math.cos(an) * .6, 0, Math.sin(an)); pos.push(...add(c, mul(o, rad))); nor.push(...norm(o)); ao.push(0.7); si.push(bones.head.i, bones.jaw.i, 0, 0); const w = ss(0.15, 0.85, t); sw.push(1 - w, w, 0, 0); tag.push(0.6); } }
    for (let r = 0; r < R; r++) for (let q = 0; q < Q; q++) { const x = r * Q + q, y = r * Q + (q + 1) % Q; idx.push(x, y, x + Q, y, y + Q, x + Q); } strands.push({ pos, nor, ao, idx, si, sw, tag });
  }
  // ---- eyes ----
  const eyes = [];
  for (const sg of [1, -1]) { const c = V(eye[0] * sg, eye[1] - 0.002, eye[2] - 0.019), pos = [], nor = [], ao = [], idx = [], n = 12; for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { const a = i / n * Math.PI, b = j / n * 6.2832, o = V(Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)); pos.push(...add(c, mul(o, 0.0105))); nor.push(...o); ao.push(1); } for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j; idx.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1); } eyes.push(rigid({ pos, nor, ao, idx }, 'head', 0)); }
  save('silhouette', { bones: order.map(n => ({ name: n, parent: bones[n].parent, p: bones[n].p })), eye }, { skin: merge([Mb, Mh, Mj, ...strands]), hard: merge(hard), eyes: merge(eyes) });
}

// =====================================================================
//  MR. BUTTONS - the nursery toy. Always smiling. Always facing you.
// =====================================================================
function plush() {
  // tag: 0 = yellow fur, .25 = blue trousers, .5 = white gloves/face, .75 = red, 1 = black
  const head = p => { let d = ellip(p, V(0, 0.60, 0), V(0.165, 0.150, 0.140)); const ax = Math.abs(p[0]); d = smin(d, ellip([ax, p[1], p[2]], V(0.125, 0.745, -0.01), V(0.052, 0.058, 0.026)), 0.02); d = smin(d, ellip([ax, p[1], p[2]], V(0.075, 0.555, 0.105), V(0.045, 0.035, 0.035)), 0.03);
    const mz = Math.exp(-Math.pow((p[1] - (0.535 + 1.9 * p[0] * p[0])) / 0.0075, 2)) * (ax < 0.112 ? 1 : 0) * (p[2] > 0.05 ? 1 : 0); d += 0.010 * mz; return d + 0.0012 * noise(p[0] * 190, p[1] * 190, p[2] * 190); };
  const body = p => { const x = Math.abs(p[0]), q = [x, p[1], p[2]]; let d = ellip(q, V(0, 0.33, 0), V(0.115, 0.165, 0.095)); d = smin(d, capsule(q, V(0.085, 0.41, 0), V(0.205, 0.215, 0.03), 0.030, 0.026), 0.02); d = smin(d, capsule(q, V(0.205, 0.215, 0.03), V(0.225, 0.045, 0.10), 0.026, 0.028), 0.01); d = smin(d, ellip(q, V(0.228, 0.022, 0.12), V(0.040, 0.034, 0.050)), 0.012);
    d = smin(d, capsule(q, V(0.060, 0.215, 0.02), V(0.085, 0.055, 0.18), 0.043, 0.036), 0.03); d = smin(d, capsule(q, V(0.085, 0.055, 0.18), V(0.095, 0.045, 0.35), 0.036, 0.034), 0.015); d = smin(d, ellip(q, V(0.10, 0.065, 0.39), V(0.050, 0.068, 0.046)), 0.015); return d + 0.0012 * noise(p[0] * 190, p[1] * 190, p[2] * 190); };
  const tagB = M => { M.tag = []; for (let i = 0; i < M.pos.length; i += 3) { const x = Math.abs(M.pos[i]), y = M.pos[i + 1], z = M.pos[i + 2]; let t = 0; if (y < 0.29 && x < 0.15) t = .25; if (z > 0.335 && x < 0.16) t = .75; if (x > 0.17 && y < 0.075) t = .5; M.tag.push(t); } return M; };
  const tagH = M => { M.tag = []; for (let i = 0; i < M.pos.length; i += 3) { const x = M.pos[i], y = M.pos[i + 1], z = M.pos[i + 2]; let t = 0; if (z > 0.035 && Math.hypot(x / 0.125, (y - 0.555) / 0.075) < 1) t = .5; if (z > .05 && Math.abs(y - (0.535 + 1.9 * x * x)) < 0.0085 && Math.abs(x) < 0.114) t = 1; M.tag.push(t); } return M; };
  const parts = []; for (const sg of [1, -1]) { const c = V(sg * 0.058, 0.645, 0.128); const M = mesh(p => { let d = Math.max(Math.hypot(p[0] - c[0], p[1] - c[1]) - (sg > 0 ? 0.030 : 0.026), Math.abs(p[2] - c[2]) - 0.006) - 0.003; const r = Math.hypot(p[0] - c[0], p[1] - c[1]); if (p[2] > c[2]) d += 0.004 * ss(0.019, 0.016, r); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) d = Math.max(d, -(Math.hypot(p[0] - c[0] - a * 0.006, p[1] - c[1] - b * 0.006) - 0.0028)); return d; }, sub(c, V(.045, .045, .016)), add(c, V(.045, .045, .016)), 0.0016); M.tag = M.ao.map(() => 1); parts.push(M); }
  const nose = mesh(p => sphere(p, V(0, 0.600, 0.148), 0.020), V(-.03, .57, .115), V(.03, .63, .18), 0.003); nose.tag = nose.ao.map(() => .75);
  save('plush', {}, { head: merge([tagH(mesh(head, V(-0.21, 0.43, -0.17), V(0.21, 0.83, 0.18), 0.0062)), ...parts, nose]), body: tagB(mesh(body, V(-0.30, -0.04, -0.13), V(0.30, 0.52, 0.46), 0.0080)) });
}
// =====================================================================
//  BONES - one of each, in pieces. js/world/bones.js puts them together in different poses
// =====================================================================
async function bones() {
  const { MeshoptSimplifier: S } = await import('./src/meshopt_simplifier.module.js'); await S.ready;
  // throw away triangles nobody would miss, then drop the points nothing uses any more
  const lighter = (m, k) => { const pos = new Float32Array(m.pos), [ix] = S.simplify(new Uint32Array(m.idx), pos, 3, Math.floor(m.idx.length * k / 3) * 3, .02), map = new Map(), o = { pos: [], nor: [], ao: [], idx: [] }; for (const i of ix) { if (!map.has(i)) { map.set(i, map.size); o.pos.push(...m.pos.slice(i * 3, i * 3 + 3)); o.nor.push(...m.nor.slice(i * 3, i * 3 + 3)); o.ao.push(m.ao[i]); } o.idx.push(map.get(i)); } return o; };
  const chain = (p, pts, r) => { let d = 9; for (let i = 0; i < pts.length - 1; i++) d = Math.min(d, capsule(p, pts[i], pts[i + 1], r)); return d; }, rough = (p, k = 1) => k * (.0006 * noise(p[0] * 210, p[1] * 210, p[2] * 210) + .0007 * noise(p[0] * 60, p[1] * 60, p[2] * 60)), m = p => [Math.abs(p[0]), p[1], p[2]];
  const teeth = (q, y, zc, rx, rz) => { let d = 9; for (let i = 0; i < 7; i++) { const a = (i + .5) * .19, w = i < 1 ? .0043 : i < 4 ? .0036 : .0046; d = Math.min(d, ellip(q, V(rx * Math.sin(a), y, zc + rz * Math.cos(a)), V(w, .0085, .0038))); } return d; };
  const skull = p => { const q = m(p); let d = ellip(q, V(0, .118, -.012), V(.071, .073, .091)); d = smin(d, ellip(q, V(0, .062, .050), V(.050, .056, .040)), .03); d = smin(d, capsule(q, V(0, .094, .079), V(.040, .092, .060), .0105, .009), .016); d = smin(d, capsule(q, V(.040, .052, .068), V(.064, .058, .028), .0095, .0062), .014); d = smin(d, capsule(q, V(.064, .058, .028), V(.066, .064, -.012), .0055, .005), .012); d = smin(d, ellip(q, V(0, .018, .058), V(.031, .022, .030)), .016); d = smin(d, ellip(q, V(.050, .040, -.022), V(.012, .022, .014)), .014);
    d = smax(d, -ellip(q, V(.0305, .073, .090), V(.0195, .0175, .034)), .008); d = smax(d, -Math.min(ellip(q, V(.0055, .040, .098), V(.0072, .012, .026)), ellip(q, V(0, .053, .098), V(.0052, .014, .024))), .004); d = smax(d, -ellip(q, V(.084, .074, .036), V(.019, .030, .030)), .012); d = smax(d, -ellip(q, V(0, .006, .030), V(.021, .012, .034)), .008); d = smax(d, mix(.030, .002, ss(-.02, .042, p[2])) - p[1], .008); return smin(d, teeth(q, -.0035, .050, .0275, .0375), .002) + rough(p); };
  const jaw = p => { const q = m(p); let d = chain(q, [V(0, -.052, .086), V(.018, -.050, .081), V(.034, -.044, .058), V(.046, -.034, .020), V(.050, -.024, .004)], .0088); d = smin(d, capsule(q, V(.050, -.026, .004), V(.055, .034, -.006), .0092, .0052), .012); d = smin(d, capsule(q, V(0, -.058, .090), V(.010, -.057, .087), .009), .008); d = smin(d, chain(q, [V(0, -.031, .085), V(.016, -.031, .080), V(.027, -.030, .056)], .0062), .014); return smin(d, teeth(q, -.0195, .050, .0262, .0352), .002) + rough(p); };
  // the trunk: a curved spine with ribs hung on it
  const sz = y => -.035 - .030 * Math.sin(Math.PI * clamp(y / .5)) + .055 * ss(.42, .60, y), W = [.055, .083, .102, .115, .124, .129, .130, .126, .117, .103], ribs = W.map((w, i) => { const y0 = .455 - i * .0305, D = w * .84 + .012, end = i < 7 ? 2.86 : 2.5 - (i - 7) * .33, a = []; for (let k = 0; k <= 13; k++) { const t = k / 13 * end; a.push(V(w * Math.sin(t) + .006, y0 + .012 * Math.sin(t) - (.030 + i * .0085) * t / Math.PI * (1 + .35 * t / Math.PI), sz(y0) + D - D * Math.cos(t) - .006)); } return a; });
  const front = ribs.slice(0, 7).map(r => r[13]);
  const trunk = p => { const q = m(p); let d = 9; for (let i = 0; i < 24; i++) { const y = i * .0252, c = V(0, y, sz(y)), k = i > 17 ? .70 : 1 - i * .012; if (Math.abs(p[1] - y) > .06) continue; let v = ellip(q, c, V(.021 * k, .0125, .0175 * k)); v = smin(v, capsule(q, c, V(0, y - .016, c[2] - .046 * k), .0065, .0036), .008); v = smin(v, capsule(q, V(0, y, c[2] - .012), V(.030 * k, y + .002, c[2] - .022), .0050, .0034), .006); d = smin(d, v, .003); }
    for (const r of ribs) { if (Math.abs(p[1] - r[6][1]) > .11) continue; let e = 9; for (let i = 0; i < 13; i++) { const s = V(q[0], mix(r[i][1], q[1], .62) , q[2]); e = Math.min(e, capsule(s, r[i], r[i + 1], .0050)); } d = smin(d, e, .004); }
    d = smin(d, chain(q, front.map(f => V(0, f[1], f[2])), .0095), .012); for (const f of front) d = smin(d, capsule(q, V(0, f[1], f[2]), f, .0042), .006); d = smin(d, chain(q, [V(.012, front[0][1] + .012, front[0][2]), V(.055, .462, .040), V(.105, .474, .004), V(.158, .470, -.022)], .0056), .006); const s = V(q[0], q[1], q[2] + (q[0] - .1) * -.55); d = smin(d, ellip(s, V(.102, .388, -.098), V(.040, .070, .0052)), .006); d = smin(d, capsule(s, V(.070, .432, -.106), V(.152, .462, -.066), .0060, .0085), .008); return d + rough(p, .7); };
  const pelvis = p => { const q = m(p), a = .62, c = Math.cos(a), s = Math.sin(a), x = q[0] - .078, z = q[2] + .012, w = V(x * c + z * s, q[1] - .052, -x * s + z * c); let d = ellip(w, V(0, 0, 0), V(.058, .060, .0085)); d = smin(d, ellip(q, V(0, .030, -.050), V(.036, .054, .016)), .016); d = smin(d, sphere(q, V(.088, -.012, .008), .029), .014); d = smin(d, chain(q, [V(.080, -.018, .018), V(.040, -.030, .050), V(0, -.040, .052)], .0085), .010); d = smin(d, chain(q, [V(.082, -.030, -.004), V(.060, -.082, -.014), V(.030, -.074, .024), V(0, -.050, .048)], .0098), .008); d = smax(d, -sphere(q, V(.112, -.014, .012), .020), .005); return d + rough(p); };
  const femur = p => { let d = chain(p, [V(.010, -.02, 0), V(.008, -.13, .008), V(.002, -.27, .008), V(0, -.40, 0)], .0118); d = smin(d, capsule(p, V(-.026, .010, 0), V(.010, -.020, 0), .012, .015), .014); d = smin(d, sphere(p, V(-.034, .016, 0), .0225), .006); d = smin(d, ellip(p, V(.016, -.006, -.004), V(.015, .022, .016)), .012); for (const x of [-.019, .019]) d = smin(d, ellip(p, V(x, -.418, -.004), V(.017, .021, .028)), .012); return smax(d, -ellip(p, V(0, -.438, -.022), V(.007, .02, .018)), .006) + rough(p); };
  const shin = p => { let d = chain(p, [V(0, -.02, 0), V(0, -.15, .004), V(-.002, -.36, 0)], .0105); d = smin(d, ellip(p, V(0, -.008, 0), V(.035, .014, .024)), .018); d = smin(d, ellip(p, V(0, -.040, .012), V(.012, .024, .012)), .012); d = smin(d, ellip(p, V(-.006, -.368, 0), V(.020, .018, .018)), .012); let f = chain(p, [V(.030, -.030, -.012), V(.028, -.20, -.008), V(.022, -.375, -.002)], .0050); f = smin(f, ellip(p, V(.030, -.028, -.012), V(.009, .013, .009)), .006); f = smin(f, ellip(p, V(.022, -.380, -.002), V(.008, .016, .010)), .006); return Math.min(d, f) + rough(p); };
  const upper = p => { let d = chain(p, [V(.004, -.02, 0), V(.003, -.16, .004), V(0, -.285, 0)], .0092); d = smin(d, sphere(p, V(-.004, -.006, 0), .0215), .012); d = smin(d, ellip(p, V(0, -.300, 0), V(.030, .013, .013)), .014); return d + rough(p); };
  const fore = p => { let a = chain(p, [V(-.010, .004, -.006), V(-.012, -.12, -.004), V(-.013, -.235, 0)], .0058), b = chain(p, [V(.012, -.012, .002), V(.017, -.11, .006), V(.011, -.235, 0)], .0056); a = smin(a, ellip(p, V(-.010, .002, -.010), V(.011, .017, .012)), .008); b = smin(b, ellip(p, V(.012, -.240, 0), V(.014, .012, .010)), .010); return Math.min(a, b) + rough(p); };
  const digit = (p, a, dir, ls, r) => { let d = 9, c = a, v = dir; ls.forEach((l, i) => { const e = add(c, mul(norm(v), l)); d = Math.min(d, smin(capsule(p, add(c, mul(norm(v), .003)), add(e, mul(norm(v), -.003)), r * .72), Math.min(sphere(p, add(c, mul(norm(v), .004)), r), sphere(p, add(e, mul(norm(v), -.004)), r * .95)), .006)); c = e; v = [v[0] * .9, v[1], v[2] + .20 + i * .10]; r *= .88; }); return d; };
  const hand = p => { let d = 9; for (let i = 0; i < 8; i++) d = Math.min(d, ellip(p, V(-.017 + (i % 4) * .0112, -.012 - (i >> 2) * .012, (i % 3) * .002), V(.0068, .0070, .0065))); for (let f = 0; f < 4; f++) d = Math.min(d, digit(p, V(-.018 + f * .0122, -.030, 0), V(-.16 + f * .11, -1, .02), [.062 - f * .003, .040 - Math.abs(f - 1.3) * .004, .025, .017], .0056)); return Math.min(d, digit(p, V(-.022, -.018, .002), V(-.75, -.66, .30), [.042, .030, .022], .0062)) + rough(p, .6); };
  const foot = p => { let d = ellip(p, V(0, -.030, -.036), V(.019, .021, .034)); d = smin(d, ellip(p, V(0, -.008, .002), V(.020, .017, .024)), .006); for (const [x, y, z] of [[-.012, -.018, .034], [.008, -.022, .032], [-.016, -.022, .054], [-.002, -.022, .056], [.013, -.028, .054]]) d = Math.min(d, ellip(p, V(x, y, z), V(.0098, .0105, .013))); for (let f = 0; f < 5; f++) { const x = -.020 + f * .0100; d = Math.min(d, digit(p, V(x, -.026 - f * .002, .066), V(-.12 + f * .07, -.26, 1), [f ? .064 - f * .003 : .056, f ? .022 : .028, f ? .012 : .020], f ? .0050 : .0082)); } return d + rough(p, .6); };
  const make = (f, lo, hi, h, k) => lighter(mesh(f, lo, hi, h), k);
  save('bones', {}, { skull: make(skull, V(-.09, -.03, -.12), V(.09, .21, .12), .0027, .12), jaw: make(jaw, V(-.08, -.08, -.03), V(.08, .06, .12), .0027, .13), trunk: make(trunk, V(-.19, -.05, -.17), V(.19, .64, .22), .0036, .13), pelvis: make(pelvis, V(-.17, -.12, -.10), V(.17, .13, .09), .0040, .14), femur: make(femur, V(-.07, -.46, -.05), V(.05, .05, .05), .0040, .14), shin: make(shin, V(-.05, -.41, -.04), V(.05, .02, .05), .0038, .14), upper: make(upper, V(-.05, -.33, -.04), V(.05, .03, .04), .0038, .14), fore: make(fore, V(-.04, -.27, -.04), V(.045, .035, .03), .0033, .16), hand: make(hand, V(-.10, -.20, -.03), V(.06, .01, .09), .0026, .17), foot: make(foot, V(-.05, -.09, -.08), V(.05, .02, .19), .0032, .16) });
}
// =====================================================================
//  OFFICERS - the police who came looking for Wren. Same joints as the bones, but with everything still on them
// =====================================================================
async function officer() {
  const { MeshoptSimplifier: S } = await import('./src/meshopt_simplifier.module.js'); await S.ready;
  const lighter = (m, k) => { const pos = new Float32Array(m.pos), [ix] = S.simplify(new Uint32Array(m.idx), pos, 3, Math.floor(m.idx.length * k / 3) * 3, .006), map = new Map(), o = { pos: [], nor: [], ao: [], idx: [] }; for (const i of ix) { if (!map.has(i)) { map.set(i, map.size); o.pos.push(...m.pos.slice(i * 3, i * 3 + 3)); o.nor.push(...m.nor.slice(i * 3, i * 3 + 3)); o.ao.push(m.ao[i]); } o.idx.push(map.get(i)); } return o; };
  const m = p => [Math.abs(p[0]), p[1], p[2]], n3 = (p, f, o = 0) => noise(p[0] * f + o, p[1] * f + o * 1.7, p[2] * f - o), fold = (p, k = 1) => k * (.0042 * n3(p, 26) + .0020 * n3(p, 61, 3)), skin = (p, k = 1) => k * (.0011 * n3(p, 90) + .0006 * n3(p, 210, 2));
  // tag: 0 skin, .125 raw meat, .25 shirt, .375 trousers, .5 black leather, .625 hair, .75 teeth, .875 brass, 1 dead eye
  const T = { skin: 0, raw: .125, shirt: .25, pants: .375, black: .5, hair: .625, bone: .75, brass: .875, eye: 1 };
  const tear = V(.046, -.004, .064), eyeC = V(.0315, .078, .066);
  const teeth = (q, y, zc, rx, rz) => { let d = 9; for (let i = 0; i < 6; i++) { const a = (i + .5) * .21; d = Math.min(d, ellip(q, V(rx * Math.sin(a), y, zc + rz * Math.cos(a)), V(.0040, .0080, .0036))); } return d; };
  const mouth = q => ellip(q, V(0, -.012, .092), V(.0235, .0215, .036)), wound = p => ellip(p, tear, V(.020, .017, .030)) + .004 * n3(p, 130);
  const headF = p => { const q = m(p); let d = ellip(q, V(0, .120, -.012), V(.077, .080, .097)); d = smin(d, ellip(q, V(0, .050, .040), V(.055, .070, .052)), .035); d = smin(d, capsule(q, V(0, .097, .078), V(.044, .094, .056), .012, .010), .016); d = smin(d, ellip(q, V(.050, .050, .052), V(.016, .014, .018)), .018); d = smin(d, capsule(q, V(0, -.046, .072), V(.052, -.016, .004), .017, .015), .026); d = smin(d, capsule(q, V(0, .070, .092), V(0, .040, .112), .0085, .0125), .012); d = smin(d, ellip(q, V(.011, .035, .101), V(.0080, .0070, .0100)), .008);
    d = smin(d, capsule(q, V(0, -.040, -.024), V(0, .020, -.022), .050, .050), .026); { const e = V(q[0], q[1], q[2] + (q[0] - .070) * .5); d = smin(d, capsule(q, V(.052, .062, -.010), V(.074, .062, -.010), .016, .012), .012); d = smin(d, smax(ellip(e, V(.078, .062, -.012), V(.010, .031, .021)), -ellip(e, V(.090, .064, -.004), V(.008, .020, .012)), .004), .010); }
    d = smax(d, -ellip(q, V(.032, .077, .094), V(.0195, .0145, .027)), .010); d = smax(d, -ellip(q, V(.068, .012, .046), V(.018, .026, .026)), .020); d = smin(d, smax(ellip(q, V(0, -.012, .074), V(.032, .031, .026)), -mouth(q), .003), .016); d = smax(d, -mouth(q), .003); d = smax(d, -wound(p), .003);
    d += skin(p); d = Math.min(d, sphere(q, eyeC, .0135)); d = Math.min(d, teeth(q, .004, .050, .0255, .0400), teeth(q, -.030, .048, .0240, .0370)); const hair = (p[1] > .118 - Math.max(0, p[2]) * -.55 && p[2] < .062) || (p[1] > .060 && p[2] < -.030); return hair ? d - .0045 - .0022 * noise(p[0] * 260, p[1] * 60, p[2] * 60) : d; };
  const headT = p => { const q = m(p); if (sphere(q, eyeC, .0145) < .0006 && p[2] > .066) return T.eye; if (Math.min(teeth(q, .004, .050, .0255, .0400), teeth(q, -.030, .048, .0240, .0370)) < .0012) return T.bone; if (mouth(q) < .0012 || wound(p) < .0030) return T.raw; if ((p[1] > .122 + Math.max(0, p[2]) * .55 && p[2] < .062) || (p[1] > .064 && p[2] < -.032 && q[0] < .080)) return T.hair; return T.skin; };
  // shirt, tie, badge, and something has been at his stomach
  const gut = p => ellip(p, V(.030, .120, .095), V(.062, .072, .062)) + .010 * n3(p, 60);
  const neckF = p => { const q = m(p); let d = capsule(q, V(0, .47, -.026), V(0, .592, -.004), .054, .049); return smin(d, capsule(q, V(.016, .49, .020), V(.040, .600, -.004), .011, .011), .014) + skin(p); };
  const shirt = p => { const q = m(p); let d = ellip(q, V(0, .345, -.028), V(.158, .150, .108)); d = smin(d, ellip(q, V(0, .150, -.006), V(.138, .185, .104)), .08); d = smin(d, capsule(q, V(.050, .485, -.030), V(.166, .452, -.024), .046, .058), .05); d = smin(d, capsule(q, V(0, .47, -.020), V(0, .545, -.008), .062, .058), .035); d += fold(p, 1.1) + .0022 * Math.sin(p[1] * 95 + p[0] * 40 + n3(p, 9) * 5) * ss(.30, .06, p[1]); return d; };
  const front = (x, y) => { let z = .16; for (let i = 0; i < 40; i++) { const d = shirt([x, y, z]); if (d < .0006) break; z -= Math.max(.001, d * .7); } return z; }, badgeC = V(.082, .378, front(.082, .378));
  const badge = p => { const a = Math.atan2(p[1], p[0]), r = .0185 + .0062 * Math.cos(a * 5 - Math.PI / 2 * 5); return smin(Math.max(Math.hypot(p[0], p[1]) - r, Math.abs(p[2]) - .0022) * .75, ellip(p, V(0, 0, .0018), V(.0085, .0085, .0034)), .002); };
  const tie = p => { const y = p[1], w = y > .485 ? .017 : .0155 + (.485 - y) * .052, x = Math.abs(p[0] - .05 * (.50 - y) * (.50 - y) * 6); return smax(smax(shirt(p) - .0065, x - w, .004), Math.max(y - .515, .235 + x * .9 - y, -p[2]), .003); };
  const collar = p => { const q = m(p), r = Math.hypot(q[0], (p[2] + .010) * 1.05), y = .538 + (r - .06) * -.4 - Math.max(0, p[2]) * .30; return Math.max(Math.abs(r - .067) - .0055, Math.abs(p[1] - y) - .018); };
  const trunkF = p => { const q = m(p); let d = shirt(p); d = smin(d, smax(shirt(p) - .0045, box(q, V(.078, .338, .08), V(.034, .009, .09), .003), .003), .002); d = Math.min(d, neckF(p)); d = smin(d, collar(p), .006); d = Math.min(d, tie(p)); const g = gut(p); d = smax(d, -g, .004); d = smin(d, smax(shirt(p) + .020 + .010 * Math.sin(p[1] * 150 + Math.sin(p[0] * 90) * 2.2) * Math.sin(p[0] * 130), g - .020, .01), .004); return d; };
  const trunkT = p => { if (gut(p) < .0065) return T.raw; if (tie(p) < .0014) return T.black; return neckF(p) < .0012 && p[1] > .50 ? T.skin : T.shirt; };
  const hipsBase = p => { const q = m(p); let d = ellip(q, V(0, .010, 0), V(.142, .100, .104)); d = smin(d, sphere(q, V(.108, -.030, .006), .086), .05); d = smin(d, capsule(q, V(0, .02, -.004), V(0, .085, -.008), .112, .108), .05); return d + fold(p, .9); };
  const kit = p => Math.min(box(p, V(-.158, -.040, .012), V(.021, .062, .034), .010), box(p, V(.150, .030, .030), V(.022, .040, .020), .006), box(p, V(.060, .052, -.112), V(.036, .026, .014), .008)), belt = p => Math.max(hipsBase(p) - .0085, Math.abs(p[1] - .058) - .021), buckle = p => box(p, V(0, .058, .118), V(.026, .020, .010), .004);
  const legF = (a, b, k) => p => { let d = capsule(p, a, b, k[0], k[1]); d = smin(d, capsule(p, a, b, k[0] * .9, k[1] * .9), .02); return d + fold(p) + .0026 * Math.sin(p[1] * 88 + p[0] * 50 + n3(p, 12) * 4) * ss(b[1] + .16, b[1], p[1]); };
  const armF = p => capsule(p, V(0, .012, 0), V(0, -.312, 0), .056, .044) + fold(p) + .0030 * Math.sin(p[1] * 105 + n3(p, 14) * 4) * ss(-.20, -.31, p[1]);
  const cuff = -.185, foreSleeve = p => smax(capsule(p, V(0, .008, 0), V(.002, -.24, .002), .0455, .038) + fold(p, .8), cuff - .010 * n3(p, 50) - p[1], .004), foreF = p => Math.min(foreSleeve(p), ellip(p, V(0, -.215, 0), V(.024, .075, .018)) + skin(p));
  const digit = (p, a, dir, ls, r) => { let d = 9, c = a, v = dir; ls.forEach((l, i) => { const e = add(c, mul(norm(v), l)); d = Math.min(d, smin(capsule(p, c, e, r, r * .88), sphere(p, c, r * 1.10), .004)); c = e; v = [v[0] * .9, v[1], v[2] + .34 + i * .20]; r *= .86; }); return d; };
  const handF = p => { let d = ellip(p, V(-.001, -.045, .001), V(.034, .044, .0145)); d = smin(d, capsule(p, V(0, .02, 0), V(0, -.02, 0), .019, .022), .016); for (let f = 0; f < 4; f++) d = smin(d, digit(p, V(-.025 + f * .0165, -.078 + Math.abs(f - 1.4) * .003, .001), V(-.20 + f * .14, -1, .10), [.040 - Math.abs(f - 1.3) * .003, .026, .020], .0082), .006); return smin(d, digit(p, V(-.027, -.028, .005), V(-.80, -.62, .34), [.034, .027, .022], .0098), .010) + skin(p, .8); };
  const bootF = p => { let d = capsule(p, V(0, .060, -.006), V(0, -.045, -.010), .052, .046); d = smin(d, ellip(p, V(0, -.050, -.030), V(.036, .036, .044)), .02); d = smin(d, capsule(p, V(0, -.048, .010), V(-.003, -.060, .112), .036, .032), .03); d = smax(d, -.090 - p[1], .004); const sole = Math.max(Math.min(ellip(p, V(-.003, -.088, .085), V(.045, .05, .072)), ellip(p, V(0, -.088, -.032), V(.040, .05, .048)), capsule(p, V(0, -.088, -.03), V(-.002, -.088, .08), .036)), Math.abs(p[1] + .090) - .010); d = Math.min(d, sole); for (let i = 0; i < 4; i++) d = Math.min(d, capsule(p, V(-.016, .030 - i * .022, .044 + i * .008), V(.016, .024 - i * .022, .044 + i * .008), .0034)); return d + .0014 * n3(p, 50); };
  // his cap, lying wherever it landed
  const capF = p => { const r = Math.hypot(p[0], p[2]); let d = Math.max(Math.abs(r - .092) - .006, Math.abs(p[1] - .024) - .024); d = smin(d, ellip(p, V(0, .068, .006), V(.134, .026, .138)) + .003 * n3(p, 30), .014); d = smax(d, -ellip(p, V(0, .012, 0), V(.084, .044, .084)), .004); const v = V(p[0], p[1] + (p[2] - .09) * .45, p[2]); d = Math.min(d, Math.max(ellip(v, V(0, .006, .082), V(.088, .03, .072)), Math.abs(v[1] - .006) - .0042, .082 - p[2] - .012)); return Math.min(d, Math.max(Math.hypot(p[0], p[1] - .046) - .019, Math.abs(p[2] - .104) - .009)); };
  const make = (f, lo, hi, h, k, tag) => { const o = lighter(mesh(f, lo, hi, h), k); o.tag = []; for (let i = 0; i < o.pos.length; i += 3) o.tag.push(typeof tag === 'number' ? tag : tag([o.pos[i], o.pos[i + 1], o.pos[i + 2]])); return o; };
  save('officer', { badge: badgeC }, { head: make(headF, V(-.10, -.18, -.12), V(.10, .215, .14), .0026, .13, headT), trunk: make(trunkF, V(-.24, -.05, -.17), V(.24, .67, .17), .0042, .115, trunkT), badge: make(badge, V(-.03, -.03, -.008), V(.03, .03, .010), .0014, .3, T.brass), hips: make(p => Math.min(hipsBase(p), belt(p), kit(p), buckle(p)), V(-.22, -.14, -.14), V(.22, .13, .14), .0048, .11, p => buckle(p) < .001 ? T.brass : Math.min(belt(p), kit(p)) < .0012 ? T.black : T.pants),
    upper: make(armF, V(-.08, -.38, -.08), V(.08, .08, .08), .0048, .09, T.shirt), fore: make(foreF, V(-.07, -.30, -.07), V(.07, .07, .07), .0040, .10, p => foreSleeve(p) < .0012 ? T.shirt : T.skin), hand: make(handF, V(-.10, -.20, -.04), V(.06, .05, .10), .0024, .11, p => p[1] < -.135 && p[0] > -.045 ? T.raw : T.skin),
    thigh: make(legF(V(0, .01, 0), V(0, -.440, 0), [.088, .062]), V(-.11, -.53, -.11), V(.11, .12, .11), .0056, .09, T.pants), shin: make(legF(V(0, .004, 0), V(0, -.330, -.004), [.062, .058]), V(-.09, -.42, -.09), V(.09, .09, .09), .0052, .09, T.pants), boot: make(bootF, V(-.07, -.12, -.10), V(.07, .13, .18), .0040, .10, T.black), cap: make(capF, V(-.16, -.05, -.16), V(.16, .11, .18), .0040, .10, p => Math.hypot(p[0], p[1] - .046) < .0195 && p[2] > .094 ? T.brass : p[1] < .046 && p[2] < .09 ? T.black : T.shirt) });
}
// A much lighter Mr. Buttons, for the shelves full of him in the workshop. Made from the finished one, so run it after plush
async function spare() {
  const { MeshoptSimplifier: S } = await import('./src/meshopt_simplifier.module.js'); await S.ready; const j = JSON.parse(fs.readFileSync(OUT + 'plush.json')), f = fs.readFileSync(OUT + 'plush.bin'), b = f.buffer.slice(f.byteOffset, f.byteOffset + f.length), out = {};
  for (const [k, g] of Object.entries(j.groups)) { const pos = new Float32Array(b, g.pos.o, g.pos.n), nor = new Int16Array(b, g.nor.o, g.nor.n), ao = new Uint8Array(b, g.ao.o, g.ao.n), tag = new Uint8Array(b, g.tag.o, g.tag.n), idx = new Uint32Array(b, g.idx.o, g.idx.n), [ix] = S.simplify(idx, pos, 3, 2600 * 3, .05), map = new Map(), o = { pos: [], nor: [], ao: [], idx: [], tag: [] }; for (const i of ix) { if (!map.has(i)) { map.set(i, map.size); for (let c = 0; c < 3; c++) { o.pos.push(pos[i * 3 + c]); o.nor.push(nor[i * 3 + c] / 32767); } o.ao.push(ao[i] / 255); o.tag.push(tag[i] / 255); } o.idx.push(map.get(i)); } out[k] = o; } save('spare', {}, out);
}
const what = process.argv[2], all = { monster, plush, bones, officer, spare }; if (all[what]) await all[what](); else for (const f of Object.values(all)) await f();
