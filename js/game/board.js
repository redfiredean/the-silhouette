// Draws a new fuse board: a path for the fire from the left side to both red lights, with odd squares filling the gaps.
// The same number always makes the same board, so a saved game gets its own board back
// sides of a square: 1 up, 2 right, 4 down, 8 left. Three kinds: 3 = corner, 5 = straight, 7 = three ways
export const spin = (p, n) => { for (let i = 0; i < ((n % 4) + 4) % 4; i++) p = ((p << 1) | (p >> 3)) & 15; return p; };
const STEP = [[1, -1, 0], [2, 0, 1], [4, 1, 0], [8, 0, -1]], back = { 1: 4, 2: 8, 4: 1, 8: 2 }, bits = p => (p & 1) + (p >> 1 & 1) + (p >> 2 & 1) + (p >> 3 & 1);
export function makeBoard(seed) { // gives 16 squares: kind, turn = how it's lying when you find it, good = one way round that works
  let a = (seed | 0) || 1; const R = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, mix = l => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  for (;;) {
    const P = Array(16).fill(0), used = new Set(); P[4] = 8; // the fire comes in on the left, second row down
    const walk = (k, end, trail) => { if (k === end) return trail; for (const [d, dr, dc] of mix(STEP)) { const r = (k >> 2) + dr, c = (k & 3) + dc, n = r * 4 + c; if (r < 0 || r > 3 || c < 0 || c > 3 || used.has(n)) continue; used.add(n); const t = walk(n, end, [...trail, [k, d, n]]); if (t) return t; used.delete(n); } return null; }, lay = t => { for (const [k, d, n] of t) { P[k] |= d; P[n] |= back[d]; } };
    used.add(4); const one = walk(4, 3, []); if (!one) continue; lay(one); P[3] |= 2; let two = null; for (const k of mix([...used])) { if (bits(P[k]) !== 2) continue; const was = new Set(used); two = walk(k, 15, []); if (two && two.length) break; two = null; used.clear(); was.forEach(q => used.add(q)); } if (!two) continue; lay(two); P[15] |= 2;
    const live = P.filter(Boolean).length; if (live < 10 || live > 14) continue; const out = P.map(p => { const kind = !p ? (R() < .6 ? 3 : 5) : bits(p) === 3 ? 7 : p === 5 || p === 10 ? 5 : 3; let good = 0; if (p) while (spin(kind, good) !== p) good++; let turn = Math.floor(R() * 4); if (p) while (spin(kind, turn) === p) turn = Math.floor(R() * 4); /* every square on the path starts the wrong way round */ return { kind, good, turn }; }); return out;
  }
}
