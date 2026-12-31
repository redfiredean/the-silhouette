// Mr. Buttons. He talks, he watches you, and he is never quite where you left him.
import * as THREE from 'three';
import { plush } from '../world/props.js';
import { audio } from '../audio/audio.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), turn = a => Math.atan2(Math.sin(a), Math.cos(a)), lerp = (a, b, t) => a + (b - a) * t;

export class Friend {
  constructor(game, scene) { this.g = game; this.m = plush('plush', true); this.legs = this.m.userData; this.rig = this.legs.rig; this.up = 0; this.stride = 0; this.pace = 0; this.seat = false; this.was = V(); /* up: 0 sitting, 1 on his feet */ this.m.scale.setScalar(.82); this.head = this.m.userData.head; this.m.visible = false; scene.add(this.m); this.yaw = 0; this.talkT = 0; this.nextBlip = 0; this.nod = 0; this.want = null; this.t = Math.random() * 9; this.stare = 0; this.room = ''; }
  get pos() { return this.m.position; }
  face(o = V()) { return this.head.getWorldPosition(o).add(_u.set(0, .12, 0)); }
  put(x, y, z, deg) { this.m.position.set(x, y, z); this.yaw = deg * Math.PI / 180; this.m.rotation.set(0, this.yaw, 0); this.m.visible = true; this.want = null; this.moving = false; this.seat = y > .06; /* up on something: he sits. On the floor he stands */ this.up = this.seat ? 0 : 1; this.was.copy(this.pos); this.pace = 0; this.pose3(0); }
  hide() { this.m.visible = false; this.want = null; this.moving = this.still = false; }
  // he goes to his next spot only when you aren't looking at either end
  later(x, y, z, deg) { this.want = [x, y, z, deg]; }
  speak(secs) { this.talkT = secs; this.nextBlip = 0; } quiet() { this.talkT = 0; }
  // his legs. They swing one after the other as he goes, and bend him down again when he sits
  pose3(dt) {
    const L = this.legs, w = this.was, p = this.pos, d = Math.hypot(p.x - w.x, p.z - w.z); w.copy(p); if (dt > 0) { this.pace = damp(this.pace, d / dt > 9 ? 0 : d / dt, 12, dt); if (d < .5) this.stride += d / .20 * Math.PI; } if (this.pace > .25) this.seat = false; const to = this.seat ? 0 : this.duck ?? 1; this.up = dt > 0 ? damp(this.up, to, 11, dt) : this.up; if (Math.abs(this.up - to) < .01) this.up = to;
    const u = this.up, on = u > .04, go = Math.min(1, this.pace / 1.1), s = Math.sin(this.stride); L.up.visible = on; L.sit.visible = !on; this.rig.position.y = on ? .113 * u : 0; L.legs.forEach((l, i) => { const k = i ? -s : s; l.rotation.x = -(1 - u) * 1.1 - k * go * .62; l.position.y = .232 + Math.max(0, k) * go * .022; }); this.rig.rotation.y = s * go * .13; this.rig.rotation.x = go * .05;
  }
  // little hops, on legs that were never meant to walk
  async scamper(s, x, z, speed = 1.9) { const a = this.pos.clone(), b = V(x, 0, z), d = a.distanceTo(b); this.moving = true; this.yaw = Math.atan2(b.x - a.x, b.z - a.z); let last = -1; await s.tween(d / speed, k => { const n = k * d / .20, h = Math.abs(Math.sin(n * Math.PI)); this.pos.lerpVectors(a, b, k); this.pos.y = a.y * (1 - Math.min(1, k * 5)) + h * .06; this.m.rotation.set(.10, this.yaw, Math.sin(n * Math.PI) * .16, 'YXZ'); if (Math.floor(n) !== last) { last = Math.floor(n); audio.play('step_carpet', { pos: this.pos, vol: .5, rate: 1.7 }); } }, t => t); this.moving = false; this.m.rotation.set(0, this.yaw, 0); }
  // Home, through his own little door. He opens it, looks back at you, ducks, and walks into the dark behind it
  async home(s, hatch) {
    const { leaf, den } = hatch.userData, x = hatch.position.x, wall = hatch.position.z, m = this.m, at = hatch.position, L = [leaf.rotation.y]; await this.scamper(s, x + .16, wall + .62, 2.6); this.moving = true; const turnTo = (y, t) => { const a = this.yaw, d = turn(y - a); return s.tween(t, k => { this.yaw = a + d * k; m.rotation.y = this.yaw; }); }; await turnTo(Math.PI, .22);
    den.visible = true; audio.play('clickoff', { pos: at, vol: .6, rate: 1.4 }); audio.play('door_open', { pos: at, vol: .6, rate: 1.9 }); await s.tween(.45, k => { leaf.rotation.y = lerp(L[0], -1.95, k); m.rotation.x = -Math.sin(k * Math.PI) * .10; }); await s.wait(.25); this.moving = false; await s.wait(.7); /* one look back */ this.moving = true; this.still = true; this.duck = .25; /* it's a very small door */
    // in he goes, head down, a waddle at a time
    const a = this.pos.clone(), b = V(x, 0, wall - .78), H = this.head.rotation, h0 = [H.x, H.y, H.z]; let last = -1; await s.tween(1.25, k => { const e = Math.min(1, k * 2.4), n = k * 6; this.pos.set(lerp(a.x, x, e), Math.abs(Math.sin(n * Math.PI)) * .018, lerp(a.z, b.z, k)); m.rotation.set(.16 * e, this.yaw, Math.sin(n * Math.PI) * .07, 'YXZ'); H.set(lerp(h0[0], .22, e), lerp(h0[1], 0, e), lerp(h0[2], 0, e)); if (Math.floor(n) !== last) { last = Math.floor(n); audio.play('step_carpet', { pos: this.pos, vol: .45, rate: 1.7 }); } }, k => k);
    await s.tween(.38, k => { leaf.rotation.y = -1.95 * (1 - k); }, k => k * k); audio.play('wood', { pos: at, vol: .7, rate: 1.5 }); this.hide(); this.duck = undefined; den.visible = false; await s.tween(.22, k => { leaf.rotation.y = -Math.sin(k * Math.PI) * .05; }); leaf.rotation.y = 0;
  }
  update(dt, cam, viewing) {
    if (!this.m.visible) { this.talkT = 0; const w = this.want; if (w && !viewing(_b.set(w[0], w[1] + .5, w[2]), 1.0)) this.put(...w); /* he only turns up where you aren't looking */ return; } this.t += dt; this.pose3(dt); const h = this.face(_a), dx = cam.x - h.x, dy = cam.y - h.y, dz = cam.z - h.z, flat = Math.hypot(dx, dz);
    if (this.want && !this.moving && this.talkT <= 0) { const w = this.want; if (flat > 1.6 && !viewing(h, 1.0) && !viewing(_b.set(w[0], w[1] + .5, w[2]), 1.0)) { this.put(...w); audio.play('step_carpet', { pos: this.pos, vol: .5, rate: 1.8 }); return; } }
    // eyes on you. The body turns too, but only while you look away
    const want = turn(Math.atan2(dx, dz) - this.yaw), max = 1.35, y = Math.max(-max, Math.min(max, want)), H = this.head.rotation, seen = viewing(h, .8); if (!this.still) { H.y = damp(H.y, y, 4.5, dt); H.x = damp(H.x, Math.max(-.55, Math.min(.5, -Math.atan2(dy, flat) * .7)) + this.nod, 9, dt); H.z = damp(H.z, Math.sin(this.t * .7) * .07 + (this.talkT > 0 ? Math.sin(this.t * 5.5) * .06 : 0), 6, dt); } if (!seen && !this.moving && Math.abs(want) > 1.0) { this.yaw += want * .8; this.m.rotation.y = this.yaw; H.y = 0; }
    this.nod = damp(this.nod, 0, 11, dt); if (this.talkT > 0) { this.talkT -= dt; this.nextBlip -= dt; if (this.nextBlip < 0) { this.nextBlip = .10 + Math.random() * .085 + (Math.random() < .13 ? .16 : 0); this.nod = .10 + Math.random() * .10; audio.play('toy', { pos: h, vol: .75, ref: 1.8, rate: .92 + Math.random() * .2, wet: .3 }); } }
    this.m.scale.y = .82 * (1 + Math.sin(this.t * 2.1) * .008 - this.nod * .10);
  }
}
const _a = V(), _b = V(), _u = V();
