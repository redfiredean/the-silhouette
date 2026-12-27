// A map of everywhere the monster can crawl, and a way to find the shortest route.
import { world, groundY } from './physics.js';
const S = .3; let X0, Z0, NX, NZ, ok, hgt; const maps = {};
export const navBox = { x0: 0, z0: 0, x1: 0, z1: 0 };
// switch to the map of another place. Each one is worked out the first time it's needed
export function useNav(name, x0, z0, x1, z1) { if (navBox.name === name) return; if (!maps[name]) { buildNav(x0, z0, x1, z1); maps[name] = { X0, Z0, NX, NZ, ok, hgt }; } ({ X0, Z0, NX, NZ, ok, hgt } = maps[name]); const m = maps[name]; Object.assign(navBox, { name, x0: m.X0, z0: m.Z0, x1: x1 ?? navBox.x1, z1: z1 ?? navBox.z1 }); }
export function buildNav(x0, z0, x1, z1, r = .3) {
  X0 = x0; Z0 = z0; NX = Math.ceil((x1 - x0) / S); NZ = Math.ceil((z1 - z0) / S); ok = new Uint8Array(NX * NZ * 2); hgt = new Float32Array(NX * NZ * 2);
  for (let l = 0; l < 2; l++) for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const x = X0 + (i + .5) * S, z = Z0 + (j + .5) * S, k = i + j * NX + l * NX * NZ, inside = world.floors.some(f => x > f.x0 && x < f.x1 && z > f.z0 && z < f.z1); const y = groundY(x, z, l ? 4 : .6); hgt[k] = y; if (!inside || (l && y < .5)) continue; let free = true;
    for (const s of world.solids) { if (!s.on || s.tag === 'door' || s.y1 <= y + (s.tag === 'stair' ? .62 : .3) /* the next few steps up aren't a wall */ || s.y0 >= y + 1.6) continue; const dx = x - s.x, dz = z - s.z; if (Math.abs(dx) > s.r + r || Math.abs(dz) > s.r + r) continue; const lx = Math.max(0, Math.abs(dx * s.c - dz * s.s) - s.hx), lz = Math.max(0, Math.abs(dx * s.s + dz * s.c) - s.hz); if (lx * lx + lz * lz < r * r) { free = false; break; } } ok[k] = free ? 1 : 0; }
}
const cell = (x, z, y) => { const i = Math.floor((x - X0) / S), j = Math.floor((z - Z0) / S); let best = -1, bd = 1e9; for (let r = 0; r < 7; r++) { for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue; const p = i + a, q = j + b; if (p < 0 || q < 0 || p >= NX || q >= NZ) continue; for (let l = 0; l < 2; l++) { const k = p + q * NX + l * NX * NZ; if (!ok[k]) continue; const d = a * a + b * b + Math.abs(hgt[k] - y) * 40; if (d < bd) { bd = d; best = k; } } } if (best >= 0 && bd < 20) break; } return best; };
const pos = k => { const m = k % (NX * NZ), i = m % NX, j = (m / NX) | 0; return { x: X0 + (i + .5) * S, y: hgt[k], z: Z0 + (j + .5) * S }; };
// the closest spot to here that you can actually stand on
export function nearFree(x, z, y = 0) { const k = cell(x, z, y); return k < 0 ? null : pos(k); }
export function isFree(x, z, y = 0) { const i = Math.floor((x - X0) / S), j = Math.floor((z - Z0) / S); if (i < 0 || j < 0 || i >= NX || j >= NZ) return false; return !!ok[i + j * NX + (y > 1.5 ? NX * NZ : 0)]; }
export function findPath(a, b, cost) {
  const s = cell(a.x, a.z, a.y || 0), e = cell(b.x, b.z, b.y || 0); if (s < 0 || e < 0) return null; const N = NX * NZ * 2, g = new Float32Array(N).fill(1e9), from = new Int32Array(N).fill(-1), seen = new Uint8Array(N), heap = [], E = pos(e);
  const H = k => { const p = pos(k); return Math.hypot(p.x - E.x, p.z - E.z) + Math.abs(p.y - E.y) * .5; };
  const push = (k, f) => { heap.push([f, k]); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return t; };
  g[s] = 0; push(s, H(s)); const L = NX * NZ; let found = false;
  while (heap.length) { const [, k] = pop(); if (seen[k]) continue; seen[k] = 1; if (k === e) { found = true; break; } const m = k % L, i = m % NX, j = (m / NX) | 0;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { if (!a && !b) continue; const p = i + a, q = j + b; if (p < 0 || q < 0 || p >= NX || q >= NZ) continue; for (let l = 0; l < 2; l++) { const n = p + q * NX + l * L; if (!ok[n] || seen[n] || Math.abs(hgt[n] - hgt[k]) > .5) continue; if (a && b && !(ok[i + a + j * NX + l * L] && ok[i + (j + b) * NX + l * L])) continue; const w = g[k] + S * (a && b ? 1.414 : 1) * (cost ? cost(X0 + (p + .5) * S, Z0 + (q + .5) * S) : 1); if (w < g[n]) { g[n] = w; from[n] = k; push(n, w + H(n)); } } } }
  if (!found) return null; const out = []; for (let k = e; k >= 0; k = from[k]) out.push(pos(k)); out.reverse(); const sm = [out[0]]; for (let i = 2; i < out.length - 1; i += 2) sm.push(out[i]); sm.push(out[out.length - 1]); return sm;
}
export function debugNav() { return { X0, Z0, NX, NZ, ok, S }; }
