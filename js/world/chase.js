// Things that make the two big chases in chapter three worse: roofs that come down in front of you, and what is hanging in the last tunnel.
// This file only builds them. js/game/chapter3.js and chapter3b.js make them move
import * as THREE from 'three';
import { M } from './materials.js';
import { A } from '../engine/assets.js';
import { addSolid } from '../engine/physics.js';
import { add, Box } from './upstairs.js';
import { limb } from './officers.js';
import { skeleton } from './bones.js';
import { decal, inRoom, light } from './props.js';
import { makeLantern } from './lantern.js';
import { heap, tube, und } from './under.js';

export const dustLight = () => light(0, -50, 0, { room: 'dark', power: 0, range: 7, color: 0xff8a48, kind: 'lantern', flicker: .3, cast: .3 }); // follows whichever bit of roof fell last, so you can see it in time
let seed = 419; const R = () => (seed = seed * 16807 % 2147483647) / 2147483647, rr = (a, b) => a + (b - a) * R(); // its own dice, so nothing else moves
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), PI = Math.PI;

// a piece of roof that isn't there until it falls. side 0: a beam to duck under. 1 or -1: rocks that fill that side, so you have to swerve
export function cavein(g, P, d, side) {
  const q = P.at(d), a = Math.atan2(-q.tz, q.tx), b = new THREE.Group(); b.position.set(q.x, 0, q.z); b.rotation.y = a; b.visible = false; g.add(b); let s;
  if (!side) { add(b, Box(.24, .22, 2.2), M.oldwood, 0, 1.24, 0, rr(-.05, .05), 0, .04); heap(b, Array.from({ length: 26 }, () => [rr(-.36, .36), rr(1.42, 2.4), rr(-.95, .95), rr(.14, .3)])); s = addSolid(q.x, q.z, .6, 1.2, 1.08, 2.6, a, { color: 0x4a4640 }); }
  else { heap(b, Array.from({ length: 66 }, () => { const k = R(); return [rr(-.50, .50) * (1.1 - k * .5), .10 + k * 1.95, side * (rr(.10, 1.0) + k * .10), rr(.17, .40) * (1.1 - k * .3)]; })); const m = add(b, Box(.13, 2.3, .15), M.oldwoodV, .1, 1.0, side * .30, side * .32, 0, rr(-.2, .2)); m.castShadow = true; s = addSolid(q.x - q.tz * side * .60, q.z + q.tx * side * .60, .46, .62, 0, 3, a, { color: 0x4a4640 }); }
  s.on = false; return { g: b, d, side, solid: s, k: 0, front: { x: q.tx, z: q.tz } }; // front: towards you, on your way out
}

// ---------- somebody wrapped up, and hung by the feet ----------
const PROFILE = [[0, .028], [.05, .034], [.10, .085], [.20, .100], [.42, .105], [.60, .135], [.82, .190], [.95, .185], [1.12, .205], [1.24, .225], [1.34, .175], [1.40, .115], [1.47, .128], [1.56, .124], [1.64, .080], [1.68, 0]]; // how far down, how wide
const wide = y => { let i = 1; while (i < PROFILE.length - 1 && PROFILE[i][0] < y) i++; const [a, p] = PROFILE[i - 1], [b, q] = PROFILE[i], k = Math.max(0, Math.min(1, (y - a) / (b - a))); return p + (q - p) * k * k * (3 - 2 * k); };
function shroud(n) {
  const nu = A.small ? 22 : 40, nv = A.small ? 26 : 54, P = [], C = [], I = [], bend = rr(-.10, .10), sk = rr(0, 6), wet = .95 + rr(-.15, .1); for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const y = 1.68 * j / nv, a = i / nu * PI * 2, fold = 1 + .055 * Math.sin(a * 7 + y * 5 + sk) + .04 * Math.sin(a * 13 - y * 9 + sk * 2) + .03 * Math.sin(y * 34 + a * 3), r = wide(y) * fold; P.push(Math.sin(a) * r + bend * Math.sin(y * 1.9), -y, Math.cos(a) * r * .80);
    // clean at the top, soaked at the bottom, where the head is
    const w = Math.max(0, Math.min(1, (y - wet + .20 * Math.sin(a * 3 + sk) + .10 * Math.sin(a * 8 + y * 4)) / .34)), sp = Math.sin(a * 5 + sk) * Math.sin(y * 11 + sk * 3) > .82 ? .7 : 0, b = Math.max(w, sp), dirt = .62 + .38 * Math.sin(a * 2 + y * 3.1 + sk) * Math.sin(y * 7); C.push(.42 * dirt * (1 - b) + .165 * b, .36 * dirt * (1 - b) + .006 * b, .26 * dirt * (1 - b) + .005 * b); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; I.push(a, b, a + 1, b, b + 1, a + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); return { g, bend, n };
}
export function hangers(g, P, spots) {
  const cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62, side: THREE.DoubleSide, envMapIntensity: 1.6 }), rope = new THREE.MeshStandardMaterial({ color: 0x4a3a22, roughness: .95 }), bags = [0, 1, 2].map(shroud), hands = [limb('fore', false, .8), limb('hand', true, .95)];
  const POSE = [{ head: [.75, .2, .25], jaw: .55, arms: [[[.1, 0, .10], [-.3, 0, 0]], [[-.05, 0, -.12], [-.15, 0, 0]]], legs: [[[.05, 0, .05], [.15, 0, 0]], [[-.10, 0, -.04], [.35, 0, 0]]] }, { head: [.55, -.5, -.3], jaw: .8, arms: [[[-2.7, 0, .25], [-.25, 0, 0]], [[.15, 0, -.18], [-.5, 0, 0]]], legs: [[[-.1, 0, .06], [.3, 0, 0]], [[.12, 0, -.05], [.1, 0, 0]]], lose: ['foot1'] }], bones = (A.small ? POSE.slice(0, 1) : POSE).map(p => skeleton(p));
  const out = spots.map(([d, e, kind], i) => {
    const q = P.at(d), x = q.x - q.tz * e, z = q.z + q.tx * e, piv = new THREE.Group(); piv.position.set(x, 2.40, z); g.add(piv); const len = rr(.10, .24), yaw = rr(0, 6.28); let low;
    tube(piv, [V(0, .1, 0), V(.01, -len * .5, 0), V(0, -len - .05, 0)], .011, rope, 6);
    if (kind) { const b = bags[i % 3], m = add(piv, b.g, cloth, 0, -len, 0, 0, yaw, 0); for (const y of [.10, .52, .98, 1.38]) { const t = add(m, new THREE.TorusGeometry(wide(y) * 1.03, .010, 6, 22), rope, b.bend * Math.sin(y * 1.9), -y, 0, PI / 2 + rr(-.12, .12), rr(-.12, .12)); t.scale.y = .82; } if (i % 3 === 1) { const a = new THREE.Group(), [f, h] = hands.map(o => new THREE.Mesh(o.geometry, o.material)); f.castShadow = h.castShadow = true; h.position.y = -.246; a.add(f, h); a.position.set(.16, -1.16, 0); a.rotation.z = .22; m.add(a); } low = 2.40 - len - 1.66; inRoom('after'); decal('pool', x, .032, z, 'up', rr(.7, 1.1), rr(.6, .9), rr(0, 360)); }
    else { const s = bones[i % bones.length], m = new THREE.Mesh(s.geometry, s.material); m.castShadow = m.receiveShadow = true; m.position.y = -len - .74; m.rotation.y = yaw; piv.add(m); const t = add(piv, new THREE.TorusGeometry(.055, .011, 6, 18), rope, 0, -len - .10, 0, PI / 2); t.scale.x = .9; low = .5; }
    return { g: piv, d, e, x, z, bag: !!kind, low, ax: 0, az: 0, vx: 0, vz: 0, hit: 0, ph: rr(0, 6) };
  });
  // the drips
  const n = A.small ? 26 : 54, m = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 7, 6), new THREE.MeshStandardMaterial({ color: 0x4a0303, roughness: .08, envMapIntensity: 3 }), n); m.frustumCulled = false; g.add(m); const o = new THREE.Object3D(); o.scale.setScalar(0); o.updateMatrix(); for (let i = 0; i < n; i++) m.setMatrixAt(i, o.matrix); und.drips = { m, o, l: Array.from({ length: n }, () => ({ t: R() * 1.4, h: null, x: 0, z: 0, y: 0, v: 0 })) };
  // a few old lanterns, so you can see the shapes coming
  und.hangLamps = [11, 33.5, 50, 64].map((d, i) => { const q = P.at(d), e = i % 2 ? .78 : -.78, L = makeLantern('after'); L.g.position.set(q.x - q.tz * e, 2.02, q.z + q.tx * e); L.g.scale.setScalar(.8); g.add(L.g); tube(g, [V(L.g.position.x, 2.45, L.g.position.z), V(L.g.position.x, 2.02, L.g.position.z)], .004, M.black, 4); L.l.power = 5.5; L.l.range = 8; L.l.color.set(0xff5a26); L.l.flicker = .5; L.l.cast = .9; g.updateMatrixWorld(true); L.lit(true); L.track(-.02); return L; });
  return out;
}
