// Bounced light and soft corner shadows, worked out ahead of time by tools/bake.mjs.
// The house is filled with a grid of points 25cm apart. Each one remembers how much candlelight and moonlight reaches it
// after bouncing around, which way it comes from, and how boxed-in it is. Every surface looks up the points next to it.
import * as THREE from 'three';
const blank = () => { const t = new THREE.Data3DTexture(new Uint8Array(4), 1, 1, 1); t.needsUpdate = true; return t; };
const W = new Uint8Array(34 * 22).fill(255), wt = new THREE.DataTexture(W, 34, 22, THREE.RedFormat); wt.unpackAlignment = 1; wt.needsUpdate = true;
export const giU = { giA: { value: blank() }, giB: { value: blank() }, giW: { value: wt }, giOn: { value: 0 }, giMoon: { value: new THREE.Color(0) }, giP: { value: 1 }, giAmt: { value: 34 } /* the house is painted so dark that honest bounce barely shows, so turn it up like a film would */, giLo: { value: new THREE.Vector3() }, giSize: { value: new THREE.Vector3(1, 1, 1) } };

const PARS = `
uniform highp sampler3D giA, giB; uniform sampler2D giW; uniform float giOn, giP, giAmt; uniform vec3 giMoon, giLo, giSize;`;
const LOOK = `
vec3 giE = vec3(0.);
if (giOn > .5) { vec3 gn = (vec4(nonPerturbedNormal, 0.) * viewMatrix).xyz, gp = cameraPosition + (vec4(-vViewPosition, 0.) * viewMatrix).xyz + gn * .19, g = (gp - giLo) / giSize; vec3 gi_e = smoothstep(vec2(-.004), vec2(.002), vec2(min(g.x, 1. - g.x), min(g.z, 1. - g.z))).xyy; float gin = gi_e.x * gi_e.y * step(-.02, g.y) * step(g.y, 1.02);
  if (gin > 0.) { vec4 ga = texture(giA, g), gb = texture(giB, g); vec3 gd = gb.xyz * 2. - 1.; float gl = max(.15, 1. + 1.7 * dot(gd, (vec4(normal, 0.) * viewMatrix).xyz)); ga *= ga; ga.rgb = mix(ga.rgb, dot(ga.rgb, vec3(.35, .5, .15)) * vec3(1.22, .96, .72), .5); giE = (ga.rgb * giP * texture2D(giW, g.xz).r + ga.a * giMoon) * gl * gin * giAmt; giOcc = mix(1., gb.a, gin); } }
#include <lights_fragment_begin>`;
// every solid surface in the game picks this up by itself
export function hookMaterials() {
  const P = THREE.MeshStandardMaterial.prototype;
  Object.defineProperty(P, 'onBeforeCompile', { configurable: true, get() { return this._giHook ??= (s, r) => { this._own?.call(this, s, r); Object.assign(s.uniforms, giU); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + PARS).replace('#include <lights_fragment_begin>', LOOK).replace('#include <lights_fragment_end>', 'irradiance = irradiance * giOcc + giE; radiance *= mix(1., giOcc, .8);\n#include <lights_fragment_end>'); }; }, set(f) { this._own = f; } });
  P.customProgramCacheKey = function () { return 'gi' + (this._own ? this._own.toString() : ''); };
}
let cells = null, power = {}, now = {};
export async function loadGI() {
  const [j, b] = await Promise.all([fetch('assets/data/gi.json').then(r => r.json()), fetch('assets/data/gi.bin').then(r => r.arrayBuffer())]); const n = j.n[0] * j.n[1] * j.n[2] * 4;
  const mk = o => { const t = new THREE.Data3DTexture(new Uint8Array(b, o, n), ...j.n); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }; giU.giA.value = mk(0); giU.giB.value = mk(n); giU.giP.value = j.lamp; giU.giLo.value.fromArray(j.lo); giU.giSize.value.fromArray(j.size); giU.moon = j.moon; giU.giOn.value = 1;
}
// lamps that go out take their bounced light with them; lightning floods in through the windows
export function stepGI(dt, t, lamps, moon, roomAt) {
  if (!giU.giOn.value) return; if (!cells) { cells = []; for (let z = 0; z < 22; z++) for (let x = 0; x < 34; x++) cells.push(roomAt(x - 16.5, z - 11.5)?.name || ''); for (const l of lamps) if (l.kind !== 'red') power[l.room] = (power[l.room] || 0) + l.power; }
  const sum = {}; for (const l of lamps) if (l.on && l.kind !== 'red') sum[l.room] = (sum[l.room] || 0) + l.power * (l.dim ?? 1); let i = 0; for (const k in power) { now[k] = (now[k] ?? 1) + ((sum[k] || 0) / power[k] - (now[k] ?? 1)) * Math.min(1, dt * 7); const f = .93 + .05 * Math.sin(t * 9 + i * 7) * Math.sin(t * 5.3 + i) + .02 * Math.sin(t * 21 + i++ * 3); now['_' + k] = now[k] * f * 235; }
  for (let c = 0; c < W.length; c++) W[c] = now['_' + cells[c]] || 0; wt.needsUpdate = true; giU.giMoon.value.copy(moon.color).multiplyScalar((1 + (moon.intensity / 1.15 - 1) * .3) * giU.moon * 12);
}
