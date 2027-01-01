// The climb out of the lift shaft, at the start of chapter four. This file only builds it. What happens is in js/game/chapter4.js
// Everything here is put away in chapter three, which ends on the floor of the same shaft
import * as THREE from 'three';
import { M } from './materials.js';
import { world } from '../engine/physics.js';
import { light } from './props.js';
import { add, std, Box, Cyl, built } from './upstairs.js';
import { und, block, tube, heap, plaque } from './under.js';
import { limb } from './officers.js';

let seed = 977; const R = () => (seed = seed * 16807 % 2147483647) / 2147483647, rr = (a, b) => a + (b - a) * R(); // its own dice, so nothing else moves
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), PI = Math.PI;
export const BOX = { x0: 89.5, x1: 93.5, z0: 34, z1: 38.3 }, TOP = 18.3, HIGH = 24; // the inside of the shaft, how high the way out is, and the roof
// once round the walls, half a metre out: 0 is the corner left of the doors, 12 is all the way round
const ring = s => { s = (s % 12 + 12) % 12; return s < 3.1 ? [90.0, 37.8 - s] : s < 6 ? [90.0 + (s - 3.1) * 1.034, 34.5] : s < 9.1 ? [93.0, 34.5 + (s - 6) * 1.065] : [93.0 - (s - 9.1) * 1.034, 37.8]; };
// every ledge in order, from the bottom: how far round, how high, and what sort it is
// plank: holds. rot: gives way soon after you land on it. land: a landing, where you start again. lift: goes up and down. swing: goes from side to side
const P = [
  [.5, .68], [2.3, 1.36], [4.5, 2.04], [6.3, 2.74], [8.2, 3.44], [10.2, 4.14], [12.0, 4.84], [13.7, 5.54], ['land', 90.1, 6.20, 35.05, .6, .95, 0],
  [5.0, 6.92], [7.0, 7.64, 'rot'], [9.1, 8.36], [11.2, 9.08, 'rot'], [13.2, 9.80, 'rot'], [15.1, 10.52], [17.4, 11.24, 'rot'], ['land', 92.9, 11.94, 37.1, .6, 1.05, 1],
  [10.9, 12.64, 'rot'], [12.8, 13.34], ['lift', 90.15, 14.05, 35.2, .5, .5], [4.7, 15.62, 'rot'], [6.9, 16.28], [9.1, 16.95, 'rot'], ['swing', 91.45, 17.62, 36.3, .55, .5], ['land', 91.5, TOP, 34.45, .8, .55, 2],
];
export const climb = { ledges: [], gates: [], arms: [] };

const plank = (rot, k) => built(C => { const n = 3, w = .30; for (let i = 0; i < n; i++) { const z = -.46 + i * (w + .012), a = rr(-.10, .02), b = rr(-.02, .12); if (rot && i === k % 3) { C.box('oldwood', -.58 + a, -.055, z, -.10, 0, z + w); C.box('oldwood', .02, -.07, z, .58 + b, -.015, z + w); } else C.box('oldwood', -.58 + a, -.055, z, .58 + b, 0, z + w); } for (const x of [-.42, .36]) C.box(rot ? 'oldwood' : 'metal', x, -.12, -.46, x + .07, -.055, .46); });

export function buildClimb(g) {
  const c = climb.g = new THREE.Group(); g.add(c); const { x0, x1, z0, z1 } = BOX; const wall = (a, b, c0, d) => block(a, b, c0, d, 4, HIGH); wall(89.2, x0, 33.9, 38.6); wall(x1, 93.8, 33.9, 38.6); wall(89.3, 93.7, z1, 38.6); block(89.3, 93.7, 33.7, z0, 4, TOP - .1); block(89.3, 90.7, 33.7, z0, TOP - .1, HIGH); block(92.3, 93.7, 33.7, z0, TOP - .1, HIGH); // chapter three only needed the first four metres
  // the ladder, which is there in chapter three too. In one piece, until you climb it
  const L = climb.ladder = new THREE.Group(); L.position.set(89.56, 0, 35.2); L.add(built(C => { for (let y = .35; y < 9; y += .34) C.box('metal', 0, y, -.30, .06, y + .035, .30); for (const z of [-.32, .30]) C.box('metal', -.02, 0, z, .04, 9.2, z + .03); })); g.add(L);
  // what's left of it, and what came down with it
  const B = climb.bits = new THREE.Group(); c.add(B); const half = built(C => { for (let y = .2; y < 2.2; y += .34) C.box('metal', 0, y, -.30, .06, y + .035, .30); for (const z of [-.32, .30]) C.box('metal', -.02, 0, z, .04, 2.3, z + .03); }); half.position.set(92.3, .02, 34.1); half.rotation.set(.30, PI / 2, 0, 'YXZ'); B.add(half); for (const [x, z, a, l] of [[91.1, 34.8, .5, 1.7], [92.4, 36.9, 2.2, 1.5], [90.3, 36.2, 1.2, 1.3]]) { const b = built(C => C.box('oldwood', -l / 2, 0, -.09, l / 2, .07, .09)); b.position.set(x, .03, z); b.rotation.y = a; B.add(b); } heap(B, Array.from({ length: 34 }, () => { const s = rr(.03, .10), x = R() < .5 ? rr(89.7, 90.3) : rr(92.7, 93.3); return [x, s * .4, rr(34.2, 38), s]; }));
  // the ledges
  P.forEach((q, i) => {
    const big = typeof q[0] === 'string', kind = big ? q[0] : q[2] || 'plank', [x, z] = big ? [q[1], q[3]] : ring(q[0]), y = big ? q[2] : q[1], m = new THREE.Group(); let hx = .62, hz = .5, ry = 0;
    if (kind === 'land') { hx = q[4]; hz = q[5]; m.add(built(C => { for (let k = -hx; k < hx - .02; k += .1) C.box('metal', k, -.05, -hz, k + .055, 0, hz); for (const k of [-hz, hz - .07]) C.box('metal', -hx, -.14, k, hx, -.005, k + .07); for (const k of [-hx, hx - .07]) C.box('metal', k, -.14, -hz, k + .07, -.005, hz); })); }
    else if (kind === 'lift' || kind === 'swing') { hx = q[4]; hz = q[5]; m.add(built(C => { C.box('metal', -hx, -.34, -hz, hx, -.02, hz); C.box('oldwood', -hx - .02, -.02, -hz - .02, hx + .02, .02, hz + .02); for (const k of [-.30, 0, .24]) C.box('metal', -hx - .03, -.30, k, hx + .03, -.05, k + .05); })); for (const [a, b] of [[-1, -1], [1, 1]]) { const ch = add(m, Cyl(.014, .014, 9, 8), M.iron, a * (hx - .07), 4.5, b * (hz - .07)); ch.castShadow = false; } }
    else { const s = (q[0] % 12 + 12) % 12, along = (s > 3.1 && s < 6) || s > 9.1; ry = along ? 0 : PI / 2; if (!along) [hx, hz] = [hz, hx]; const b = plank(kind === 'rot', i); b.rotation.y = ry; m.add(b); m.rotation.set(rr(-.025, .025), 0, rr(-.03, .03)); }
    m.position.set(x, y, z); c.add(m); const f = { x0: x - hx - .07, x1: x + hx + .07, z0: z - hz - .07, z1: z + hz + .07, y: -99 }; world.floors.push(f); climb.ledges.push({ i, x, y, z, hx, hz, kind, land: kind === 'land' ? q[6] : -1, g: m, f, tilt: m.rotation.clone(), gone: 0, t: 0 });
  });
  // two old lift gates with something behind them. You can't open either one
  for (const [x, y, z, s, n] of [[x0, 6.20, 35.05, 1, 'B 7'], [x1, 11.94, 37.1, -1, 'B 6']]) {
    const q = new THREE.Group(); q.position.set(x, y, z); q.rotation.y = s * PI / 2; c.add(q); add(q, new THREE.PlaneGeometry(1.5, 2.25), new THREE.MeshBasicMaterial({ color: 0x010101 }), 0, 1.14, .012).castShadow = false; q.add(built(C => { for (const k of [-.86, .74]) C.box('oldwoodV', k, 0, 0, k + .12, 2.4, .13); C.box('oldwood', -.9, 2.28, 0, .9, 2.42, .14); for (let k = -.66; k < .7; k += .17) C.box('metal', k, 0, .07, k + .025, 2.28, .095); for (const k of [.08, 1.1, 2.12]) C.box('metal', -.74, k, .06, .74, k + .045, .10); })); plaque(q, n, 0, 2.6, .02, 0, .42, .22); climb.gates.push(q);
  }
  // the people behind the second one
  { const q = climb.gates[1]; [[-.52, 1.28, .2], [-.24, 1.62, -.3], [.10, 1.05, .1], [.30, 1.48, .4], [.55, .74, -.2]].forEach(([x, y, r], i) => { const a = new THREE.Group(), f = limb('fore', i % 2 > 0, .2), h = limb('hand', i % 2 === 0, .3); f.add(h); h.position.y = -.246; h.rotation.set(-.35, .3, 0); a.add(f); f.rotation.x = -PI / 2; for (const k of [f, h]) k.frustumCulled = false; a.position.set(x, y, -.5); a.rotation.z = r; a.userData = { x, y, r, k: 0 }; q.add(a); climb.arms.push(a); }); }
  // the way out at the top: a short passage, and a gate that opens from the other side
  const T = TOP, pass = built(C => { C.box('oldwood', 90.5, T - .1, 29.5, 92.5, T, 34.0); C.box('brick', 90.4, T, 29.5, 90.7, T + 2.2, 33.7, { bevel: 0, grain: false }); C.box('brick', 92.3, T, 29.5, 92.6, T + 2.2, 33.7, { bevel: 0, grain: false }); C.box('oldwood', 90.4, T + 2.2, 29.5, 92.6, T + 2.3, 33.7); for (const z of [33.3, 31.6, 30.0]) { for (const x of [90.7, 92.18]) C.box('oldwoodV', x, T, z, x + .12, T + 2.1, z + .14); C.box('oldwood', 90.7, T + 2.06, z, 92.3, T + 2.2, z + .14); } }); g.add(pass); add(g, new THREE.PlaneGeometry(1.7, 2.3), new THREE.MeshBasicMaterial({ color: 0x010101 }), 91.5, T + 1.1, 29.52).castShadow = false; block(90.3, 90.7, 29.4, 34, T - .1, HIGH); block(92.3, 92.7, 29.4, 34, T - .1, HIGH); block(90.3, 92.7, 29.2, 29.6, T - .1, HIGH); const f = { x0: 90.5, x1: 92.5, z0: 29.4, z1: 34.02, y: T }; world.floors.push(f);
  const G = climb.gate = new THREE.Group(); G.position.set(90.72, T, 33.86); G.add(built(C => { for (let k = .02; k < 1.56; k += .172) C.box('metal', k, .02, -.012, k + .026, 2.14, .014); for (const k of [.05, 1.0, 2.06]) C.box('metal', 0, k, -.02, 1.56, k + .05, .022); })); add(G, Box(.22, .07, .05), M.iron, 1.42, 1.04, -.05); g.add(G); climb.solid = block(90.7, 92.3, 33.80, 33.92, T - .1, HIGH);
  climb.lamps = [light(90.3, 8.9, 35.0, { room: 'shaft', power: 0, range: 6, color: 0xff5a30, kind: 'lantern', flicker: .3 }), light(92.7, 14.6, 37.0, { room: 'shaft', power: 0, range: 6, color: 0xff5a30, kind: 'lantern', flicker: .5 }), light(91.5, 20.1, 32.4, { room: 'shaft', power: 0, range: 8, color: 0xffb060, kind: 'lantern', flicker: .25 })];
  putAway();
}
// a ledge back where it started, or all of them
export function mend(l) { l.gone = l.t = 0; l.g.visible = true; l.g.position.set(l.x, l.y, l.z); l.g.rotation.copy(l.tilt); l.f.y = l.y; l.f.x0 = l.x - l.hx - .07; l.f.x1 = l.x + l.hx + .07; l.f.z0 = l.z - l.hz - .07; l.f.z1 = l.z + l.hz + .07; }
export function gone(l) { l.g.visible = false; l.f.y = -99; }
// chapter three: only the ladder. ready: chapter four, with the ladder still up. fell: the ledges are there
export function putAway() { climb.g.visible = false; climb.ladder.visible = true; climb.ladder.rotation.set(0, 0, 0); climb.ladder.position.set(89.56, 0, 35.2); for (const l of climb.ledges) l.f.y = -99; for (const l of climb.lamps) l.power = 0; if (und.high) { und.high.pos.y = 15; und.high.power = 16; und.cables.visible = true; } climb.gate.rotation.y = 0; climb.solid.on = true; }
export function fell() { climb.g.visible = true; climb.ladder.visible = false; und.cables.visible = false; /* they'd be right in your face */ und.high.power = 11; /* this one goes up with you */ climb.ledges.forEach(mend); climb.lamps.forEach((l, i) => { l.power = [5, 5, 7][i]; }); }
