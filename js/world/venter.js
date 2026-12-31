// The venters. Wind-up toys, as big as Mr. Buttons, with cymbals for hands. They can do his voice.
// This file is the body and how it moves. What they do with it is in js/game/venters.js
import * as THREE from 'three';
import { sculptGeo } from '../engine/assets.js';
import { shared } from './materials.js';
import { lathe } from './builder.js';
import { audio } from '../audio/audio.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), near = a => Math.atan2(Math.sin(a), Math.cos(a));
const NECK = .485, HINGE = [0, .530, -.015], SIZE = .82, SHUT = -.44, OPEN = .74; // how far the arms swing in and out
let kit;
// one set of shapes and materials, shared by all of them
function parts() {
  if (kit) return kit; const pal = [[.105, .068, .045], [.23, .018, .022], [.50, .40, .25], [.17, .014, .016], [.014, .012, .012]];
  const fur = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .88 }); fur.onBeforeCompile = s => { s.uniforms.tNoise = shared.tNoise; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO; uniform sampler2D tNoise;').replace('#include <color_fragment>', '#include <color_fragment>\n{ float f = texture2D(tNoise, vO.xy * 8.).r * texture2D(tNoise, vO.zy * 13.).g, d = texture2D(tNoise, vO.xz * 1.9 + vO.y).b, b = smoothstep(.52, .72, texture2D(tNoise, vO.xy * 1.3 + .37).r); diffuseColor.rgb *= mix(.40, 1.5, f * 1.7) * mix(.4, 1.1, smoothstep(.25, .7, d)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.055, .003, .002), b * .8); }'); }; fur.customProgramCacheKey = () => 'venter'; /* matted, and stained with something */
  const geo = (n, off = [0, 0, 0]) => { const g = sculptGeo('venter', n), t = g.attributes.aoTag, c = new Float32Array(t.count * 3); for (let i = 0; i < t.count; i++) { const k = pal[Math.round(t.getY(i) * 4)], a = .22 + .78 * t.getX(i); c.set([k[0] * a, k[1] * a, k[2] * a], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g.translate(...off); };
  const h = [0, -NECK, 0], j = HINGE.map(x => -x), disc = lathe([[0, -.004], [.026, -.004], [.031, -.018], [.040, -.020], [.046, -.006], [.112, .006], [.118, .005], [.113, .010], [.046, -.001], [.030, .001], [0, .001]], 40).rotateZ(Math.PI / 2); // a cymbal, facing +x
  const body = geo('body'); { const p = body.attributes.position, c = body.attributes.color; for (let i = 0; i < p.count; i++) if (p.getY(i) > .47 && Math.hypot(p.getX(i), p.getZ(i)) < .085) c.setXYZ(i, .020, .002, .002); } /* the top of its neck shows at the back of its mouth: make it a throat */
  return kit = { fur, body, head: geo('head', h), jaw: geo('jaw', j), arm: geo('arm'), up: geo('up', h), low: geo('low', j), disc, tooth: new THREE.MeshStandardMaterial({ color: 0xb09a68, roughness: .22 }), brass: new THREE.MeshStandardMaterial({ color: 0xa8792c, metalness: 1, roughness: .30, side: THREE.DoubleSide, envMapIntensity: 2.4 }), tin: new THREE.MeshStandardMaterial({ color: 0x6a5230, metalness: .95, roughness: .42, envMapIntensity: 2 }), glass: new THREE.MeshStandardMaterial({ color: 0xc8b070, roughness: .07, emissive: 0x7a4a10, emissiveIntensity: 1.5, envMapIntensity: 2 }), black: new THREE.MeshStandardMaterial({ color: 0x020101, roughness: .1 }), ball: new THREE.SphereGeometry(.031, 20, 14), pip: new THREE.SphereGeometry(.0125, 14, 10), shaft: new THREE.CylinderGeometry(.007, .007, .075, 10).rotateX(Math.PI / 2), bow: new THREE.TorusGeometry(.024, .0065, 8, 20), knob: new THREE.SphereGeometry(.0085, 12, 8) };
}
export class Venter {
  constructor(scene, i = 0) {
    const K = parts(), g = this.g = new THREE.Group(), mesh = (to, geo, mat, x = 0, y = 0, z = 0) => { const q = new THREE.Mesh(geo, mat); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; to.add(q); return q; }; g.rotation.order = 'YXZ'; g.scale.setScalar(SIZE); g.visible = false; this.i = i; this.bod = new THREE.Group(); g.add(this.bod); mesh(this.bod, K.body, K.fur);
    const h = this.head = new THREE.Group(); h.position.y = NECK; h.rotation.order = 'YXZ'; this.bod.add(h); mesh(h, K.head, K.fur); mesh(h, K.up, K.tooth); const jw = this.jaw = new THREE.Group(); jw.position.set(HINGE[0], HINGE[1] - NECK, HINGE[2]); h.add(jw); mesh(jw, K.jaw, K.fur); mesh(jw, K.low, K.tooth);
    this.eyes = [1, -1].map(s => { const e = new THREE.Group(); e.position.set(s * .062, .655 - NECK, .112); mesh(e, K.ball, K.glass); mesh(e, K.pip, K.black, 0, 0, .0235); h.add(e); return e; });
    this.arms = [1, -1].map(s => { const a = new THREE.Group(); a.position.set(s * .112, .415, 0); a.scale.x = s; a.rotation.order = 'YXZ'; const c = new THREE.Mesh(K.disc, K.brass); c.castShadow = c.receiveShadow = true; c.position.set(-.024, -.050, .226); c.rotation.y = SHUT * -1; a.add(c); mesh(a, K.arm, K.fur); this.bod.add(a); return a; });
    const k = this.key = new THREE.Group(); k.position.set(0, .345, -.115); mesh(k, K.shaft, K.tin); mesh(k, K.bow, K.tin, .024, 0, -.044); mesh(k, K.bow, K.tin, -.024, 0, -.044); this.bod.add(k); for (const y of [.40, .335, .27]) mesh(this.bod, K.knob, K.brass, .012, y, .094 - Math.abs(y - .335) * .12);
    this.want = { open: 1, jaw: .1, nod: 0, turn: 0, tip: 0, lean: 0 }; this.is = { ...this.want }; this.look = null; this.yaw = 0; this.phase = Math.random() * 6; this.speed = 0; this.beat = 9; this.t = Math.random() * 9; this.talkT = 0; this.blip = 0; this.wind = 1; this.last = V(); scene.add(g);
  }
  get pos() { return this.g.position; } get on() { return this.g.visible; }
  put(x, y, z, yaw) { this.pos.set(x, y, z); this.last.copy(this.pos); this.yaw = yaw; this.speed = 0; this.beat = 9; this.g.visible = true; Object.assign(this.want, { open: 1, jaw: .1, nod: 0, turn: 0, tip: 0, lean: 0 }); Object.assign(this.is, this.want); this.look = null; this.free = false; this.reach = 1; this.wind = 1; this.g.rotation.set(0, yaw, 0); return this; }
  hide() { this.g.visible = false; this.talkT = 0; this.free = false; }
  face(o = V()) { return this.head.localToWorld(o.set(0, .600 - NECK, .13)); }
  // his voice, exactly. deep: when it stops bothering to pretend
  speak(secs, deep = 0) { this.talkT = secs; this.blip = 0; this.deep = deep; }
  // CLANG. The arms come together, and spring back open
  clap(vol = 1, o = {}) { this.beat = 0; audio.play('cymbal', { pos: this.pos.clone().setY(this.pos.y + .35), vol, ref: 2.2, wet: .5, ...o }); }
  update(dt) {
    if (!this.on) return; this.t += dt; const W = this.want, I = this.is, v = Math.hypot(this.pos.x - this.last.x, this.pos.z - this.last.z) / Math.max(dt, .001); this.last.copy(this.pos); this.speed = damp(this.speed, v > 14 ? 0 : v, 10, dt); for (const k in W) I[k] = damp(I[k], W[k], k === 'jaw' ? 16 : k === 'open' ? 12 : 9, dt);
    // it scuttles: short stiff hops, rocking from foot to foot
    const run = clamp(this.speed / 3); this.phase += dt * (3.4 + this.speed * 3.1) * (this.speed > .15 ? 1 : 0); const s = Math.sin(this.phase), hop = Math.abs(s) * .075 * clamp(this.speed / 1.4); if (!this.free) { this.bod.position.y = hop; this.bod.rotation.set(run * .24 + I.lean, 0, s * .17 * clamp(this.speed / 1.2)); this.g.rotation.set(0, this.yaw, 0); } if (this.speed > .5 && Math.floor(this.phase / Math.PI) !== this.foot) { this.foot = Math.floor(this.phase / Math.PI); if (Math.random() < .6) audio.play('step_carpet', { pos: this.pos, vol: .5, rate: 1.9, ref: 1.6 }); }
    // the arms. beat: seconds since the last clap
    this.beat += dt; const b = this.beat, k = b < .05 ? b / .05 : b < .10 ? 1 : Math.max(0, 1 - (b - .10) / .24), a = OPEN * I.open + (SHUT - OPEN * I.open) * k + Math.sin(b * 70) * .05 * Math.exp(-b * 9); this.arms.forEach((q, i) => { q.rotation.set(-.10 - run * .22, (i ? -1 : 1) * a, 0); q.scale.set((i ? -1 : 1), 1, this.reach || 1); });
    // the head. It can go all the way round
    if (this.look) { const h = this.head.getWorldPosition(_a), dx = this.look.x - h.x, dz = this.look.z - h.z, dy = this.look.y - h.y; W.turn = clamp(near(Math.atan2(dx, dz) - this.yaw), -1.5, 1.5); W.nod = clamp(-Math.atan2(dy, Math.hypot(dx, dz)), -.8, .5) - run * .2; } const tick = Math.sin(this.t * 23 + this.i) > .93 ? .10 : 0; let talk = 0; if (this.talkT > 0) { this.talkT -= dt; this.blip -= dt; if (this.blip < 0) { this.blip = this.deep ? .15 + Math.random() * .1 : .10 + Math.random() * .085 + (Math.random() < .13 ? .16 : 0); this.gab = .26; audio.play('toy', { pos: this.face(_b), vol: this.deep ? 1.1 : .75, ref: 1.8, rate: this.deep ? .46 + Math.random() * .08 : .92 + Math.random() * .2, wet: .3 }); } } this.gab = damp(this.gab || 0, 0, 14, dt); talk = this.gab;
    // a big mouth has to go somewhere: the head tips back and lifts, and the jaw slides forward, or it swings straight into its own chest. Each clang bites it shut
    const m = Math.max(0, I.jaw + talk + tick * .6) * (1 - .8 * k), o = clamp(m / 1.1); this.head.rotation.set(Math.min(I.nod, .5 - .5 * o) - talk * .3 - o * .34, I.turn, I.tip + tick); this.head.position.y = NECK + .035 * o; this.jaw.rotation.x = Math.min(m, 1.05) * .92; this.jaw.position.z = HINGE[2] + .058 * o; const wob = Math.sin(this.t * 31) * .06; this.eyes.forEach((e, i) => { e.rotation.set(wob * (i ? 1 : -1), wob, 0); e.scale.setScalar(1 + I.jaw * .10); });
    this.key.rotation.z -= dt * (1.2 + this.speed * 5) * this.wind;
  }
}
const _a = V(), _b = V();
