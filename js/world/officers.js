// The police who came looking for Wren. Everyone was told they gave up after nine days. They never left the house.
import * as THREE from 'three';
import { A, sculptGeo } from '../engine/assets.js';
import { shared, M, canvas } from './materials.js';

const parts = {}, part = n => parts[n] ??= sculptGeo('officer', n);
// what each bit is made of: skin, raw meat, shirt, trousers, leather, hair, teeth, brass, dead eye.  [red, green, blue, how shiny]
const PAL = [[.150, .160, .118, .60], [.150, .010, .008, .20], [.013, .020, .042, .92], [.008, .010, .018, .92], [.011, .010, .010, .42], [.020, .014, .010, .80], [.360, .300, .175, .40], [.420, .270, .080, .30], [.560, .560, .480, .10]];
let mat;
const deadMat = () => mat ??= (() => { // grey skin with dark veins, and blood soaked into everything
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 }); m.onBeforeCompile = s => { s.uniforms.tNoise = shared.tNoise; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 kind; varying vec4 vK; varying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvK = kind; vO = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vK; varying vec3 vO; uniform sampler2D tNoise; float gBl = 0.;') // vK: crevices, blood, shine, is it skin
      .replace('#include <color_fragment>', `#include <color_fragment>
      { vec4 a = texture2D(tNoise, vO.xy * 1.7 + vO.z), b = texture2D(tNoise, vO.zy * 5.3 + vO.x * 2.1), c = texture2D(tNoise, vO.xz * 13. + vO.y * 4.);
        diffuseColor.rgb *= mix(.16, 1.1, smoothstep(.1, .95, vK.x)) * mix(.62, 1.30, a.r * .5 + b.g * .5);
        float vein = pow(1. - abs(fract((a.b * .6 + b.a * .4) * 3.1) - .5) * 2., 7.); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * mix(vec3(1.), vec3(.42, .26, .46), vein * .85 + smoothstep(.55, .85, b.r) * .5), vK.w);
        float n = a.g * .42 + b.r * .38 + c.b * .20; gBl = smoothstep(1. - vK.y, 1.10 - vK.y, n + .30 * vK.y); float fresh = smoothstep(.35, .75, c.r + a.a * .3);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.028, .002, .0015), vec3(.085, .0025, .002), fresh) * mix(.4, 1., vK.x), gBl * .96); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(vK.z, .17, gBl * .9);').replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.a = .8;'); }; m.customProgramCacheKey = () => 'officer'; return m; })();

function weld(root, bloody) { // one mesh for the whole body
  root.updateMatrixWorld(true); const P = [], N = [], C = [], K = [], I = [], v = new THREE.Vector3(), nm = new THREE.Matrix3(); root.traverse(o => { if (!o.isMesh) return; const g = o.geometry, p = g.attributes.position, n = g.attributes.normal, t = g.attributes.aoTag, ix = g.index, base = P.length / 3, flip = o.matrixWorld.determinant() < 0, B = (o.userData.blood ?? .4) * bloody; nm.getNormalMatrix(o.matrixWorld);
    for (let i = 0; i < p.count; i++) { const k = Math.round(t.getY(i) * 8), c = PAL[k]; let b = B; if (o.userData.at) b = o.userData.at(p.getX(i), p.getY(i), p.getZ(i), k) * bloody; if (k === 8) b = .12; if (k === 1) b = .85; v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); P.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z); C.push(c[0], c[1], c[2]); K.push(t.getX(i), Math.min(.95, b), c[3], k === 0 ? 1 : 0); }
    for (let i = 0; i < ix.count; i += 3) I.push(base + ix.getX(i), base + ix.getX(i + (flip ? 2 : 1)), base + ix.getX(i + (flip ? 1 : 2))); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('kind', new THREE.Float32BufferAttribute(K, 4)); g.setIndex(I); const m = new THREE.Mesh(g, deadMat()); m.castShadow = m.receiveShadow = true; return m;
}
const piece = (n, parent, p, r, mirror, blood) => { const j = new THREE.Group(), q = new THREE.Mesh(part(n)); j.position.set(...p); j.rotation.set(...r, 'YXZ'); if (mirror) q.scale.x = -1; if (typeof blood === 'function') q.userData.at = blood; else q.userData.blood = blood; j.add(q); parent.add(j); return j; };
// one part of a body on its own, for the people in the waiting room
export const limb = (n, mirror, blood = .3) => { const r = new THREE.Group(); piece(n, r, [0, 0, 0], [0, 0, 0], mirror, blood); return weld(r, 1); };
const near = (x, y, z, r) => (a, b, c) => Math.max(0, 1 - Math.hypot(a - x, b - y, c - z) / r);

// A whole officer. Faces +z, and 0,0,0 is the middle of the hips. Same joints as skeleton() in bones.js: [nod, turn, lean]
export function officer({ hips = [0, 0, 0], back = [0, 0, 0], head = [0, 0, 0], arms, legs, cap, lose = [], blood = 1 } = {}) {
  const root = new THREE.Group(), pel = piece('hips', root, [0, 0, 0], hips, false, (x, y) => .30 + Math.max(0, y + .02) * 3), gut = near(.03, .12, .09, .24), bite = near(.10, .50, 0, .20), tr = piece('trunk', pel, [0, .058, -.010], back, false, (x, y, z, k) => k === 7 ? .22 : .28 + gut(x, y, z) * .75 + bite(x, y, z) * .6), B = A.data.officer.j.badge; piece('badge', tr, [B[0], B[1], B[2] + .003], [.12, .42, .10], false, .30);
  const mouth = near(0, -.03, .10, .115), neck = near(.05, -.08, .02, .11), brow = near(-.05, .14, .06, .07), h = piece('head', tr, [0, .598, .022], head, false, (x, y, z, k) => .13 + mouth(x, y, z) * .75 + neck(x, y, z) * .7 + brow(x, y, z) * .6 + (k === 5 ? .1 : 0)); if (cap) piece('cap', h, [0, .108, -.006], [-.12, .2, .10], false, .3);
  [1, -1].forEach((s, i) => { const [a, b, c = [0, 0, 0]] = arms[i], [d, e, f = [0, 0, 0]] = legs[i], up = piece('upper', tr, [s * .170, .450, -.024], a, s < 0, (x, y) => .32 + Math.max(0, y + .10) * 1.8); if (!lose.includes('arm' + i)) { const lo = piece('fore', up, [0, -.308, 0], b, s < 0, (x, y) => .34 + Math.max(0, -y - .10) * 2.2); if (!lose.includes('hand' + i)) piece('hand', lo, [0, -.246, 0], c, s > 0, (x, y) => .40 - y * 2.2); }
    const th = piece('thigh', pel, [s * .108, -.028, .008], d, s < 0, .36), sh = piece('shin', th, [0, -.436, 0], e, s < 0, .36); if (!lose.includes('foot' + i)) piece('boot', sh, [0, -.384, .004], f, s < 0, .34); });
  return weld(root, blood);
}
export function policeCap() { const r = new THREE.Group(); piece('cap', r, [0, 0, 0], [0, 0, 0], false, .42); return weld(r, 1); }

// The torch he dropped, and a radio that nobody is answering
export function deadTorch() { const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0x101114, roughness: .45, metalness: .6 }), add = (r0, r1, l, x) => { const q = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, l, 18), m); q.rotation.z = Math.PI / 2; q.position.x = x; q.castShadow = q.receiveShadow = true; g.add(q); }; add(.017, .017, .20, 0); add(.027, .018, .05, -.118); add(.0195, .0195, .014, .104); const l = new THREE.Mesh(new THREE.CircleGeometry(.024, 20), M.glass); l.rotation.y = -Math.PI / 2; l.position.x = -.1435; g.add(l); return g; }

// how a body can end up
const sitLegs = (a = 0, b = 0) => [[[-1.50 + a, .16, .10], [.10, 0, 0], [.35, .25, 0]], [[-1.46, -.22, -.10], [.42 + b, 0, 0], [.30, -.2, 0]]];
export const POSES = {
  // back against a wall, legs out, chin on his chest
  slumped: { hips: [-.20, 0, 0], back: [.24, .04, .10], head: [.34, .30, .22], arms: [[[.02, 0, .34], [-.42, 0, 0], [-.30, 0, .1]], [[-.40, 0, -.22], [-.95, .5, 0], [.2, 0, 0]]], legs: sitLegs() },
  // same wall, but his head has fallen right back and his mouth is open
  staring: { hips: [-.24, 0, 0], back: [.12, -.06, -.14], head: [-.42, -.22, -.18], arms: [[[-.34, 0, .16], [-1.10, -.7, 0], [.1, 0, 0]], [[.06, 0, -.46], [-.20, 0, 0], [-.4, 0, 0]]], legs: sitLegs(.05, .7) },
  // face down, still reaching for the way out
  crawling: { hips: [0, 0, 0], back: [-.08, 0, .10], head: [-.40, .62, .10], arms: [[[-2.75, 0, -.25], [-.20, 0, 0], [.15, 0, 0]], [[-1.90, 0, -.80], [-1.35, 0, 0], [.1, 0, 0]]], legs: [[[.02, .10, .14], [.10, 0, 0], [1.05, 0, 0]], [[-.42, -.2, -.42], [.95, 0, 0], [.85, 0, 0]]] },
  // flat on his back
  flat: { hips: [0, 0, 0], back: [.03, .05, .06], head: [-.16, .72, .10], arms: [[[-.10, 0, 1.05], [-.55, 0, 0], [0, 0, 0]], [[-.28, 0, -.30], [-1.05, .9, 0], [0, 0, 0]]], legs: [[[-.06, .30, .20], [.18, 0, 0], [.45, .3, 0]], [[-.50, -.42, -.16], [1.10, 0, 0], [.35, 0, 0]]] },
};
// put one down. slumped and staring sit on their hips, crawling and flat lie on the floor
export function layOfficer(name, x, y, z, deg, o = {}) {
  const P = POSES[name], m = officer({ ...P, ...o }), down = name === 'crawling' ? 1 : name === 'flat' ? -1 : 0, g = new THREE.Group(); if (down) { m.rotation.x = down * Math.PI / 2; } g.add(m); g.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(m); m.position.y = down ? -b.min.y - .012 : .118; g.position.set(x, y, z); g.rotation.y = deg * Math.PI / 180; return g;
}
