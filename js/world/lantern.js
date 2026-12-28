// The old hand lantern Mr. Buttons finds in the tunnel. From then on it is your light.
// Its middle is the top of the handle, so it swings from wherever it's held
import * as THREE from 'three';
import { M } from './materials.js';
import { lathe } from './builder.js';
import { flame } from './fire.js';
import { practicals } from './props.js';

export function makeLantern(room) {
  const g = new THREE.Group(), add = (geo, mat, x = 0, y = 0, z = 0, rx = 0, rz = 0) => { const q = new THREE.Mesh(geo, mat); q.position.set(x, y, z); q.rotation.set(rx, 0, rz); q.castShadow = false; /* or it would throw its own shadow over everything */ q.receiveShadow = false; g.add(q); return q; };
  const tin = new THREE.MeshStandardMaterial({ color: 0x3b1512, roughness: .46, metalness: .55, envMapIntensity: 2.4 }), wire = new THREE.MeshStandardMaterial({ color: 0x4a4238, roughness: .4, metalness: .8, envMapIntensity: 2 }), glass = new THREE.MeshStandardMaterial({ color: 0xffd9a8, roughness: .08, transparent: true, opacity: .13, depthWrite: false, side: THREE.DoubleSide, emissive: 0xff8a30, emissiveIntensity: 0 });
  const B = -.385; add(lathe([[0, 0], [.064, 0], [.068, .006], [.068, .046], [.058, .058], [.030, .066], [.026, .080], [.034, .084], [.034, .092], [0, .092]], 32), tin, 0, B); add(new THREE.CylinderGeometry(.012, .012, .014, 16), M.brass, .046, B + .060); add(lathe([[.030, 0], [.046, .022], [.053, .052], [.046, .086], [.031, .112]], 32), glass, 0, B + .092); add(lathe([[.040, 0], [.044, .006], [.036, .014], [.028, .030], [.030, .040], [.018, .054], [0, .058]], 28), tin, 0, B + .200); add(new THREE.CylinderGeometry(.010, .012, .018, 14), M.brass, 0, B + .098);
  for (const s of [-1, 1]) add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[.060, .040], [.074, .090], [.074, .170], [.056, .222], [.026, .238]].map(([x, y]) => new THREE.Vector3(s * x, y, 0))), 24, .0052, 8), tin, 0, B); for (const y of [.120, .165]) add(new THREE.TorusGeometry(.057, .0017, 6, 36), wire, 0, B + y, 0, Math.PI / 2); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .78; add(new THREE.CylinderGeometry(.0015, .0015, .104, 6), wire, Math.cos(a) * .056, B + .145, Math.sin(a) * .056); }
  add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-.074, -.205], [-.082, -.13], [-.066, -.045], [-.034, -.004], [0, 0], [.034, -.004], [.066, -.045], [.082, -.13], [.074, -.205]].map(([x, y]) => new THREE.Vector3(x, y, 0))), 48, .0028, 8), wire); add(new THREE.CylinderGeometry(.0085, .0085, .078, 14), new THREE.MeshStandardMaterial({ color: 0x2a1a0e, roughness: .8 }), 0, 0, 0, 0, Math.PI / 2);
  const f = flame(0, B + .108, 0, 1.35); f.removeFromParent(); g.add(f); const l = { pos: new THREE.Vector3(0, -50, 0), color: new THREE.Color(0xff9a48), power: 9, range: 13, flicker: .22, room, on: false, kind: 'candle', cast: 1, seed: 63.9 }; practicals.push(l);
  return { g, l, flame: f, lit(v) { l.on = v; f.visible = v; f.userData.lamp = v ? l : null; glass.emissiveIntensity = v ? 1.6 : 0; }, track(up = .16, ahead) { f.getWorldPosition(l.pos); l.pos.y += up; if (ahead) l.pos.add(ahead); } }; // the light sits a little away from the flame, so whatever is holding it doesn't burn out white
}
