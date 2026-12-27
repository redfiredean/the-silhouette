// Mr. Buttons. He talks, he watches you, and he is never quite where you left him.
import * as THREE from 'three';
import { plush } from '../world/props.js';
import { audio } from '../audio/audio.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), turn = a => Math.atan2(Math.sin(a), Math.cos(a));

export class Friend {
  constructor(game, scene) { this.g = game; this.m = plush(); this.m.scale.setScalar(.82); this.head = this.m.userData.head; this.m.visible = false; scene.add(this.m); this.yaw = 0; this.talkT = 0; this.nextBlip = 0; this.nod = 0; this.want = null; this.t = Math.random() * 9; this.stare = 0; this.room = ''; }
  get pos() { return this.m.position; }
  face(o = V()) { return this.head.getWorldPosition(o).add(_u.set(0, .12, 0)); }
  put(x, y, z, deg) { this.m.position.set(x, y, z); this.yaw = deg * Math.PI / 180; this.m.rotation.set(0, this.yaw, 0); this.m.visible = true; this.want = null; this.moving = false; }
  hide() { this.m.visible = false; this.want = null; this.moving = false; }
  // he goes to his next spot only when you aren't looking at either end
  later(x, y, z, deg) { this.want = [x, y, z, deg]; }
  speak(secs) { this.talkT = secs; this.nextBlip = 0; } quiet() { this.talkT = 0; }
  // little hops, on legs that were never meant to walk
  async scamper(s, x, z, speed = 1.9) { const a = this.pos.clone(), b = V(x, 0, z), d = a.distanceTo(b); this.moving = true; this.yaw = Math.atan2(b.x - a.x, b.z - a.z); let last = -1; await s.tween(d / speed, k => { const n = k * d / .20, h = Math.abs(Math.sin(n * Math.PI)); this.pos.lerpVectors(a, b, k); this.pos.y = a.y * (1 - Math.min(1, k * 5)) + h * .06; this.m.rotation.set(.10, this.yaw, Math.sin(n * Math.PI) * .16, 'YXZ'); if (Math.floor(n) !== last) { last = Math.floor(n); audio.play('step_carpet', { pos: this.pos, vol: .5, rate: 1.7 }); } }, t => t); this.moving = false; this.m.rotation.set(0, this.yaw, 0); }
  update(dt, cam, viewing) {
    if (!this.m.visible) { this.talkT = 0; return; } this.t += dt; const h = this.face(_a), dx = cam.x - h.x, dy = cam.y - h.y, dz = cam.z - h.z, flat = Math.hypot(dx, dz);
    if (this.want && !this.moving && this.talkT <= 0) { const w = this.want; if (flat > 1.6 && !viewing(h, 1.0) && !viewing(_b.set(w[0], w[1] + .5, w[2]), 1.0)) { this.put(...w); audio.play('step_carpet', { pos: this.pos, vol: .5, rate: 1.8 }); return; } }
    // eyes on you. The body turns too, but only while you look away
    const want = turn(Math.atan2(dx, dz) - this.yaw), max = 1.35, y = Math.max(-max, Math.min(max, want)), H = this.head.rotation, seen = viewing(h, .8); H.y = damp(H.y, y, 4.5, dt); H.x = damp(H.x, Math.max(-.55, Math.min(.5, -Math.atan2(dy, flat) * .7)) + this.nod, 9, dt); H.z = damp(H.z, Math.sin(this.t * .7) * .07 + (this.talkT > 0 ? Math.sin(this.t * 5.5) * .06 : 0), 6, dt); if (!seen && !this.moving && Math.abs(want) > 1.0) { this.yaw += want * .8; this.m.rotation.y = this.yaw; H.y = 0; }
    this.nod = damp(this.nod, 0, 11, dt); if (this.talkT > 0) { this.talkT -= dt; this.nextBlip -= dt; if (this.nextBlip < 0) { this.nextBlip = .10 + Math.random() * .085 + (Math.random() < .13 ? .16 : 0); this.nod = .10 + Math.random() * .10; audio.play('toy', { pos: h, vol: .75, ref: 1.8, rate: .92 + Math.random() * .2, wet: .3 }); } }
    this.m.scale.y = .82 * (1 + Math.sin(this.t * 2.1) * .008 - this.nod * .10);
  }
}
const _a = V(), _b = V(), _u = V();
