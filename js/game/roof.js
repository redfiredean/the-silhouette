// The fight in the lift. It rides down on the roof, punches through, and grabs for you. Left or right, that is all you can do.
// "side" is always 1 for your left and -1 for your right, which is also which way they are from the middle of the lift (you face the gate the whole time)
import * as THREE from 'three';
import { hud, $ } from '../ui/hud.js';
import { audio } from '../audio/audio.js';
import { input } from '../engine/input.js';
import { up, HOLE, tear } from '../world/upstairs.js';
import { ease } from './script.js';
import { calm } from '../engine/calm.js';
import { STORY } from './story.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t, rr = (a, b) => a + (b - a) * Math.random(), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), L = STORY.two.roof;
const CAR = 84.85, OUT = Math.PI / 2, STEP = .46, TOP = 2.50; // the middle of the lift, facing the gate, how far a dodge takes you, and how high the roof is
// Seconds of warning before each punch. again: straight after the last one, from the other side. fake: it scratches on one side, then goes for the other
const WAVES = [[{ w: 1.7 }, { w: 1.4 }, { w: 1.2 }], [{ w: 1.0 }, { w: .95, fake: 1 }, { w: .9 }, { w: .85 }, { w: .75, again: 1 }], [{ w: .78 }, { w: .68, again: 1 }, { w: .8, fake: 1 }, { w: .7 }, { w: .62, again: 1 }, { w: .58, again: 1 }]];
const HITS = 3; // how many times it can get you in one wave

export class Roof {
  constructor(two) {
    this.two = two; this.g = two.g; this.on = this.live = false; this.lost = 0; this.arm = { 1: V(), [-1]: V() };
    addEventListener('mousedown', e => { if (input.touch) return; if (input.held) this.press(e.button === 2 ? -1 : 1); else this.press(e.clientX < innerWidth / 2 ? 1 : -1); }); addEventListener('pointerdown', e => { if (input.touch) this.press(e.clientX < innerWidth / 2 ? 1 : -1); });
    // sparks off the torn metal
    const n = 90, q = new THREE.BufferGeometry(); this.sp = new Float32Array(n * 3).fill(-99); this.sv = new Float32Array(n * 3); q.setAttribute('position', new THREE.BufferAttribute(this.sp, 3)); this.sparks = new THREE.Points(q, new THREE.PointsMaterial({ color: new THREE.Color(5, 2.2, .7), size: .014, transparent: true, depthWrite: false })); this.sparks.frustumCulled = false; this.sparks.visible = false; this.g.scene.add(this.sparks);
  }
  press(side) { if (!this.on || !this.live || this.g.paused || this.lane === side) return; this.lane = side; audio.play('step_wood', { vol: .7, rate: 1.3 }); audio.play('step_carpet', { vol: .6, rate: 1.5 }); }
  // everything back to normal. Safe to call at any time
  end() { this.on = this.live = false; const g = this.g, m = g.mo, p = g.player; g.qteKey = null; hud.show('#dodge', false); m.floor = null; m.elbow = 1; Object.assign(m.goal, { lift: 0, reach: 0, curl: .3, tilt: 0, twitch: 1 }); this.sparks.visible = false; p.grab = null; p.hand.visible = true; for (const s of [1, -1]) tear(s, 0); }
  // it lets go of the lift, and the lift lets go of everything
  let() { this.on = false; const m = this.g.mo; m.goal.reach = 0; this.sparks.visible = false; }
  hole(side, dy = 0) { return V(CAR + HOLE.x, HOLE.y + dy, side * HOLE.z); }
  rest(side) { return V(CAR + HOLE.x - .1, TOP + .55, side * .45); } // where a hand waits, out of sight
  burst(at, n = 40) { for (let i = 0; i < n; i++) { const k = (this.si = ((this.si || 0) + 1) % 90) * 3; this.sp.set([at.x + rr(-.15, .15), at.y - .03, at.z + rr(-.15, .15)], k); this.sv.set([rr(-.6, 1.4), rr(-1.6, .3), rr(-1.2, 1.2)], k); } }
  // ---------- every frame ----------
  frame(dt) {
    const g = this.g, c = g.cam, p = g.player, m = g.mo, t = g.t, want = this.free ? 0 : this.lane * STEP; this.z = damp(this.z, want, 15, dt); this.shove = damp(this.shove, 0, 5, dt); this.pitch = damp(this.pitch, this.aim, 6, dt); const lean = want - this.z;
    c.position.set(CAR + .72, 1.50 - Math.abs(lean) * .30, this.z); c.rotation.set(this.pitch - Math.abs(this.shove) * .4, OUT - this.z * .42, clamp(lean, -.6, .6) * .30 + this.shove, 'YXZ'); p.yaw = c.rotation.y; p.pos.set(c.position.x, 0, this.z);
    m.look = c.position.clone(); /* move the whole body so its head ends up where this.head says */ m.headPos(_h); if (this.peek) { _v.copy(this.hole(this.peek, -.04)); _v.x -= .10; _v.z -= this.peek * .06; } else _v.set(CAR + this.mx, TOP + .72, this.mz); _v.sub(_h).multiplyScalar(Math.min(1, dt * (this.peek ? 5 : 6))); m.root.position.add(_v); [-1, 1].forEach((s, i) => { m.reachT[i].copy(this.arm[s]).add(_v.set(Math.sin(t * 23 + i) * .012, Math.sin(t * 19 + i * 2) * .012, Math.sin(t * 27 + i) * .012)); });
    { const on = this.glow * (!calm.on && Math.sin(t * 37) + Math.sin(t * 11.3) > 1.5 - this.fear * .9 ? .15 : 1); up.carLight.dim = on * .55; up.carBulb.color.setRGB(7 * on, 4.6 * on * on, 2.2 * on * on); } if (Math.random() < dt * (1 + this.fear * 2)) p.addShake(.07 + this.fear * .06); g.P.blood = damp(g.P.blood, this.hits * .07, 2.2, dt);
    for (let i = 0; i < 90; i++) { const k = i * 3; if (this.sp[k + 1] < -9) continue; this.sv[k + 1] -= dt * 7; for (let j = 0; j < 3; j++) this.sp[k + j] += this.sv[k + j] * dt; if (this.sp[k + 1] < .01) this.sp[k + 1] = -99; } this.sparks.geometry.attributes.position.needsUpdate = true; return !this.on;
  }
  // The lights cut out. When they come back it is hanging upside down with its face through the hole (side), or back up on the roof (0)
  async face(s, side) { const g = this.g, m = g.mo, was = this.glow; this.glow = 0; g.player.force = 0; m.eyeK = 0; audio.play('clickoff', { vol: .8, rate: .6 }); await s.wait(.26); this.peek = side; m.elbow = side ? 1 : -1; const h = this.hole(side || 1); m.place(side ? h.x - .77 : CAR + this.mx - .68, side ? h.y + .78 : TOP - .09, side * .48, OUT, !!side); await s.wait(.24); m.eyeK = 1; this.glow = was; }
  say(l) { if (l[0] === 'B') this.two.toy.speak(l[2] * .7); this.g.say([l[0] === 'B' ? 'MR. BUTTONS' : l[0], l[1], l[2]]); }
  // ---------- one punch ----------
  async warn(s, side, secs) { // it shifts over, and the roof creaks and shakes above you
    const q = up.roof[side], at = this.hole(side); this.mz = side * .26; audio.play('claw', { pos: at, vol: 1.3, ref: 2 }); audio.play('creak', { pos: at, vol: 1.1, rate: 1.5 - this.fear * .4, ref: 2 }); audio.play('claw', { pos: at, vol: 1.3, ref: 2, delay: secs * .45 }); this.burst(at, 5); $('#dodge').dataset.go = this.teach ? (side > 0 ? 'r' : 'l') : '';
    await s.tween(secs, k => { const y = -Math.abs(Math.sin(k * secs * 26)) * .014 * (.4 + k); for (const g of q) g.position.y = y; this.arm[side].lerpVectors(this.rest(side), this.hole(side, .22), k); }, ease.lin); for (const g of q) g.position.y = 0; $('#dodge').dataset.go = '';
  }
  async punch(s, side) { // resolves once the arm is all the way down. The way back up looks after itself
    const g = this.g, p = g.player, m = g.mo, a = this.arm[side], from = a.clone(), at = this.hole(side), to = V(CAR + .46, 1.40, side * STEP); this.torn[side] = Math.min(2, Math.max(this.torn[side], this.fear > .5 ? 2 : 1)); tear(side, this.torn[side]); this.burst(at); m.goal.curl = -.1; m.goal.jaw = 1; audio.play('bash', { pos: at, vol: 1.3, ref: 3 }); audio.play('metal', { pos: at, vol: 1.2, rate: rr(.6, .8), ref: 3 }); p.addShake(.5); await s.tween(.12, k => a.lerpVectors(from, to, k), ease.in);
    const hit = this.lane === side; m.goal.curl = .9; if (hit) { this.hits++; g.P.blood = .30; p.addShake(1); p.kick = 7; this.shove = side * .32; audio.play('crunch', { vol: .8, rate: 1.3 }); audio.play('gasp', { vol: 1 }); audio.play('sting', { vol: .7, i: 1 }); } else { audio.play('step_carpet', { vol: 1, rate: .6 }); audio.play(Math.random() < .5 ? 'growl' : 'shriek', { pos: m.headPos(), vol: .7 + this.fear * .4, ref: 4 }); p.addShake(.3); }
    // it feels about for you, then pulls back
    s.tween(.34, k => { a.set(to.x + Math.sin(k * 9) * .08, to.y + Math.sin(k * 7) * .09, to.z - side * Math.sin(k * 5) * .10); }, ease.lin).then(() => { const b = a.clone(); return s.tween(.26, k => a.lerpVectors(b, this.rest(side), k), ease.io); }); return hit;
  }
  async strike(s, o) {
    const e = 1 + Math.min(4, this.lost) * .10 + (input.touch ? .12 : 0), side = this.lane; if (o.fake) { await this.warn(s, side, o.w * .75 * e); await this.warn(s, -side, o.w * .62 * e); await this.punch(s, -side); } else { await this.warn(s, side, o.w * e); await this.punch(s, side); }
    if (this.hits >= HITS && !this.g.immortal) return this.caught(s); return true;
  }
  async caught(s) { const g = this.g; this.live = false; this.lost++; await s.wait(.2); await s.tween(.10, k => { g.P.fade = 1 - k; }); this.end(); g.P.blood = 0; g.mo.place(CAR - .7, 0, this.z, OUT); await s.wait(.35); g.P.fade = 1; g.kill(2); return false; }
  // ---------- the whole fight ----------
  // comes back false if it got you. Otherwise it has your flashlight, and everything is dark
  async run(s) {
    const g = this.g, p = g.player, m = g.mo; this.end(); this.on = true; this.lane = 1; this.free = true; this.z = g.cam.position.z; this.shove = 0; this.pitch = g.cam.rotation.x; this.aim = .50; this.mx = -.45; this.mz = 0; this.peek = 0; this.glow = .8; this.fear = 0; this.hits = 0; this.teach = true; this.torn = { 1: 0, [-1]: 0 }; for (const k of [1, -1]) this.arm[k].copy(this.rest(k)); this.sp.fill(-99); this.sparks.visible = true; p.force = 1;
    g.dir.state = 'script'; m.show(true); m.place(CAR + this.mx, TOP, 0, OUT); m.floor = TOP + .12; m.elbow = -1; m.eyeK = 1; Object.assign(m.goal, { crawl: 1, hunch: 1, jaw: .5, lift: -.30, reach: 1, curl: .2, twitch: 2 }); Object.assign(m.pose, m.goal); s.until(dt => this.on ? this.frame(dt) : true); audio.mood.chase = .7; audio.mood.tension = 1;
    // it comes through
    audio.play('sting', { vol: 1 }); audio.play('shriek', { pos: this.hole(-1), vol: 1.2, ref: 5 }); await this.punch(s, -1); this.hits = 0; this.say(L.on); g.qteKey = c => { if (c === 'KeyA' || c === 'ArrowLeft') this.press(1); else if (c === 'KeyD' || c === 'ArrowRight') this.press(-1); }; hud.show('#dodge', true); this.free = false; this.live = true; await s.wait(1.0);
    for (const [i, wave] of WAVES.entries()) {
      if (i) { // it stops, and looks in at you. Then it's worse
        this.mz = 0; this.hits = 0; m.goal.jaw = .2; this.glow = i > 1 ? .10 : .30; this.aim = .62; audio.play('breath', { pos: this.hole(1), vol: 1.2, ref: 2 }); await s.wait(.6); await this.face(s, -this.lane); p.force = 1; audio.play('rattle', { pos: this.hole(this.lane), vol: 1, ref: 2 }); this.say(i > 1 ? L.late : L.mid); await s.wait(1.5);
        this.fear = i / 2; audio.play('shriek', { pos: m.headPos(), vol: 1.2, ref: 5 }); audio.play('sting', { vol: .7, i }); p.addShake(.8); for (const k of [1, -1]) { this.torn[k] = 2; tear(k, 2); this.burst(this.hole(k), 30); } audio.play('scrape', { vol: 1, rate: .8 }); audio.play('metal', { vol: 1.2, rate: .55 }); m.goal.jaw = 1.3; await s.wait(.45); await this.face(s, 0); p.force = 1; m.goal.jaw = 1; this.aim = .50; this.glow = i > 1 ? .16 : .42; m.goal.twitch = 2 + i; await s.wait(.6);
      }
      for (const o of wave) { if (!o.again) await s.wait(rr(.30, .50)); if (!await this.strike(s, o)) return new Promise(() => { }); if (o === WAVES[0][1]) this.teach = false; } await s.wait(.7);
    }
    // it has gone quiet
    this.live = false; hud.show('#dodge', false); g.qteKey = null; this.free = true; this.hits = 0; this.mz = 0; this.mx = -1.8; this.fear = 0; this.glow = .35; m.goal.jaw = .2; audio.mood.chase = .1; this.aim = .30; await s.wait(1.0); this.say(L.quiet); await s.wait(1.9);
    // and takes your flashlight
    const T = p.torch, c = g.cam, a = this.arm[-1], w = V(), from = a.clone(), end = this.hole(-1, .5); this.mx = -.45; this.mz = -.2; this.aim = .42; T.getWorldPosition(w); w.y += .06; this.burst(this.hole(-1)); m.goal.curl = 0; audio.play('bash', { vol: 1.4 }); audio.play('metal', { vol: 1.2, rate: .6 }); audio.play('shriek', { vol: 1.2 }); audio.play('sting', { vol: 1 }); p.addShake(1); await s.tween(.13, k => a.lerpVectors(from, w, k), ease.in); m.goal.curl = 1; p.kick = 6; this.glow = .22; this.say(L.light); const held = V(), b0 = T.position.clone(); let k0 = 0;
    p.hand.visible = false; p.grab = q => { c.worldToLocal(held.copy(a)); q.position.lerpVectors(b0, held, Math.min(1, k0 * 3)); q.rotation.set(k0 * 1.1 + Math.sin(k0 * 26) * .35, Math.sin(k0 * 17) * .9, k0 * 5); }; for (let i = 0; i < 4; i++) audio.play('step_wood', { vol: .5, rate: 1.6, delay: i * .09 }); const g0 = a.clone(); await s.tween(.42, k => { k0 = k * .5; a.set(g0.x + Math.sin(k * 16) * .09, g0.y + Math.sin(k * 11) * .10, g0.z + Math.sin(k * 13) * .09); }, ease.lin); const g1 = a.clone(); await s.tween(.42, k => { k0 = .5 + k * .5; a.lerpVectors(g1, end, k); }, ease.in);
    audio.play('crunch', { vol: 1.2, rate: 1.4 }); audio.play('clickoff', { vol: 1, rate: .5 }); p.grab = null; p.hasLight = false; p.on = false; p.force = 0; this.glow = 0; m.eyeK = 0; this.aim = .60; m.goal.jaw = .4; audio.mood.chase = 0; audio.silence(.3); return true;
  }
}
const _v = V(), _h = V();
