// The Blackthorn family. Five people sat down to dinner in 1961, and this is where each of them ended up.
import * as THREE from 'three';
import { sculptGeo } from '../engine/assets.js';
import { shared } from './materials.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), parts = {}, part = n => parts[n] ??= sculptGeo('bones', n);
let mat;
const boneMat = () => mat ??= (() => { // old, brown in the cracks, and blotchy where things soaked in
  const m = new THREE.MeshStandardMaterial({ color: 0x7f6f54, roughness: .74 }); m.onBeforeCompile = s => { s.uniforms.tNoise = shared.tNoise; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aoTag; varying float vA; varying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvA = aoTag.x; vO = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vA; varying vec3 vO; uniform sampler2D tNoise;').replace('#include <color_fragment>', '#include <color_fragment>\n { float a = texture2D(tNoise, vO.xy * 1.9 + vO.z).r, b = texture2D(tNoise, vO.zy * 7. + vO.x * 3.).g, k = smoothstep(.15, .95, vA); diffuseColor.rgb *= mix(vec3(.10, .055, .03), vec3(1.), k) * mix(vec3(.38, .27, .18), vec3(1.12, 1.08, 1.), smoothstep(.28, .62, a * .65 + b * .35)); }').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(1., roughnessFactor, vA);'); }; m.customProgramCacheKey = () => 'bone'; return m; })();

// Weld a pile of posed pieces into one mesh, so a whole body costs the graphics card a single draw
function weld(root) {
  root.updateMatrixWorld(true); const P = [], N = [], T = [], I = [], v = V(), nm = new THREE.Matrix3(); root.traverse(o => { if (!o.isMesh) return; const g = o.geometry, p = g.attributes.position, n = g.attributes.normal, t = g.attributes.aoTag, ix = g.index, base = P.length / 3, flip = o.matrixWorld.determinant() < 0; nm.getNormalMatrix(o.matrixWorld); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); P.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z); T.push(t.getX(i), 0); } for (let i = 0; i < ix.count; i += 3) I.push(base + ix.getX(i), base + ix.getX(i + (flip ? 2 : 1)), base + ix.getX(i + (flip ? 1 : 2))); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aoTag', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); const m = new THREE.Mesh(g, boneMat()); m.castShadow = m.receiveShadow = true; return m;
}
const piece = (n, parent, p = [0, 0, 0], r = [0, 0, 0], mirror) => { const j = new THREE.Group(), q = new THREE.Mesh(part(n)); j.position.set(...p); j.rotation.set(...r, 'YXZ'); if (mirror) q.scale.x = -1; j.add(q); parent.add(j); return j; };

// A whole skeleton. It faces +z, and 0,0,0 is the middle of the hips. Angles are [nod, turn, lean] for every joint.
// arms and legs: [shoulder or hip, elbow or knee, wrist or ankle], first the one on the +x side
export function skeleton({ hips = [0, 0, 0], back = [0, 0, 0], head = [0, 0, 0], jaw = .1, arms, legs, lose = [] } = {}) {
  const root = new THREE.Group(), pel = piece('pelvis', root, [0, 0, 0], hips), tr = piece('trunk', pel, [0, .058, -.010], back); if (!lose.includes('head')) { const h = piece('skull', tr, [0, .598, .022], head); if (!lose.includes('jaw')) piece('jaw', h, [0, .028, -.002], [jaw, 0, 0]).children[0].position.set(0, -.028, .002); }
  [1, -1].forEach((s, i) => { const [a, b, c = [0, 0, 0]] = arms[i], [d, e, f = [0, 0, 0]] = legs[i], up = piece('upper', tr, [s * .170, .450, -.024], a, s < 0); const lo = piece('fore', up, [0, -.308, 0], b, s < 0); if (!lose.includes('hand' + i)) piece('hand', lo, [0, -.246, 0], c, s > 0); const th = piece('femur', pel, [s * .120, -.028, .008], d, s < 0), sh = piece('shin', th, [0, -.436, 0], e, s < 0); if (!lose.includes('foot' + i)) piece('foot', sh, [0, -.384, .004], f, s < 0); });
  return weld(root);
}
// loose bones: a list of [piece, x, y, z, nod, turn, lean]
export function pile(list) { const root = new THREE.Group(); for (const [n, x, y, z, a = 0, b = 0, c = 0] of list) piece(n, root, [x, y, z], [a, b, c]); return weld(root); }
