// What goes on in chapter three between the big scenes, so that no room down there is ever just quiet.
// Part of ChapterThree (chapter3.js). Things only ever appear or go while the lights are off
import * as THREE from 'three';
import { hud } from '../ui/hud.js';
import { audio } from '../audio/audio.js';
import { pushOut, lineClear } from '../engine/physics.js';
import { practicals } from '../world/props.js';
import { und } from '../world/under.js';
import { STORY } from './story.js';
import { calm } from '../engine/calm.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rr = (a, b) => a + (b - a) * Math.random(), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), pick = l => l[Math.floor(Math.random() * l.length)], W = STORY.three, STEP = { pools: 'step_wet', down: 'step_wet', low: 'step_vent', prints: 'step_wood', cross: 'step_stone', wait: 'step_stone', nest: 'step_wet' };
// sounds each room can make by itself, and how long it waits in between
const SOUNDS = { cross: ['fTail', 'fNear', 'fDrag', 'fFar'], wait: ['fNear', 'fMurmur', 'fJoint'], pools: ['fSlap', 'fNear', 'fHum', 'fSink'], prints: ['fClick', 'fNear', 'fFilm', 'fTail'], down: ['fTail', 'fOver', 'fNear', 'fDrag'], low: ['fNear', 'fTail', 'fOver'] }, GAP = { cross: [9, 15], wait: [9, 16], pools: [8, 14], prints: [9, 15], down: [6, 10], low: [8, 13] };
export const fear = {
  fearReset() { this.fearT = 8; this.fearIn = 0; this.fearRoom = ''; this.walkT = 0; this.peepT = 14; this.stareT = 16; this.stares = 0; this.lastFear = ''; this.risen = false; },
  stepFear(dt, room) {
    const g = this.g, p = g.player; if (!SOUNDS[room]) return; if (room !== this.fearRoom) { this.fearRoom = room; this.fearIn = 0; this.fearT = Math.min(this.fearT ?? 8, 5); } this.fearIn += dt;
    // the longer you stay, the worse it feels
    g.dir.dread = Math.max(g.dir.dread, .12 + Math.min(.26, this.fearIn * .004)); audio.mood.tension = Math.max(audio.mood.tension, .32);
    // stop walking, and something behind you takes two more steps
    if (p.speed > .7) this.walkT += dt; else { if (this.walkT > 2.4 && g.t > (this.tailT || 0) && Math.random() < .5) { this.tailT = g.t + rr(14, 24); this.fTail(room); } this.walkT = 0; }
    if ((this.fearT -= dt) < 0) { this.fearT = rr(...GAP[room]); const k = pick(SOUNDS[room].filter(q => q !== this.lastFear)); this.lastFear = k; this[k](room); }
    if (room === 'prints' && this.s.st >= 2 && !this.s.print && (this.peepT -= dt) < 0) { this.peepT = rr(17, 27); this.peep(); }
    if (room === 'wait' && !this.panic && !this.crowd.awake && !this.s.key && this.seen && this.stares < 2 && (this.stareT -= dt) < 0) { this.stareT = rr(32, 46); this.stare(); }
    if (room === 'down' && !this.said.drop && this.lead?.at === 'down') { const d = und.down.near(p.pos.x, p.pos.z); const end = und.down.L; if (d > 12 && d < end - 5.5 && (!this.chatting || d > end - 7.5)) { this.said.drop = 1; this.cut = true; hud.clearCaps(); this.dropDown(d); } }
  },
  // ---------- sounds ----------
  fTail(room) { const g = this.g; for (const [d, t] of [[2.6, .30], [1.9, .78]]) audio.play(STEP[room], { pos: g.behind(d, .1), vol: 1.1, rate: .72, delay: t, ref: 2 }); g.player.panic = .7; },
  fNear() { audio.play('breath', { pos: this.g.behind(.55, 1.6), vol: .9, i: 1, rate: .85, ref: .9, wet: .3 }); this.g.player.panic = 1; },
  fDrag(room) { const a = this.g.behind(6, .2); for (let i = 0; i < 4; i++) audio.play('scrape', { pos: V(a.x + i * .7, .2, a.z), vol: .9, rate: .6, delay: i * .85, ref: 3, wet: .8 }); },
  fFar() { audio.play(pick(['growl', 'hum']), { pos: this.g.behind(-14, 1), vol: .9, rate: .7, ref: 5, wet: 1, lp: 900 }); },
  fMurmur() { for (let i = 0; i < 4; i++) { const p = pick(this.crowd.p); audio.play('whisper', { pos: V(p.x, 1.1, p.z), vol: .6, delay: i * .35, ref: 1.6 }); } this.g.player.panic = .7; },
  fJoint() { const p = pick(this.crowd.p); audio.play('joint', { pos: V(p.x, 1.2, p.z), vol: 1.1, i: 2, ref: 2 }); audio.play('breath', { pos: V(p.x, 1.2, p.z), vol: .9, i: 0, delay: .5, ref: 2 }); },
  fSlap() { const g = this.g; for (let i = 0; i < 4; i++) audio.play('step_wet', { pos: g.behind(5.2 - i * 1.25, .1), vol: .8 + i * .15, rate: .95, delay: i * .24, ref: 2.2 }); g.player.panic = .8; },
  fHum() { const S = this.swim, q = S ? V(S.x, .1, S.z) : V(36, -.5, 44); audio.play('hum', { pos: q, vol: 1.2, rate: .62, ref: 3.4, wet: 1, lp: 1500 }); },
  fSink() { const l = practicals.filter(q => q.room === 'pools' && q.kind === 'lamp'); for (const q of l) q.dim = .06; this.g.S.run(s => s.wait(rr(1.1, 1.9))).then(() => { for (const q of l) q.dim = 1; }); audio.play('clickoff', { vol: .8, rate: .6 }); audio.play('step_wet', { pos: this.g.behind(1.6, -.2), vol: 1, rate: .42, delay: .5, ref: 2 }); this.g.player.panic = .9; },
  fClick() { const g = this.g; audio.play('shutter', { pos: g.behind(rr(2.4, 4), 1.9), vol: 1.1, ref: 2 }); g.player.panic = .8; },
  fFilm() { const a = this.g.behind(3, 1.8); for (let i = 0; i < 7; i++) audio.play('tick', { pos: a, vol: .9, i: i % 2, delay: i * .11, ref: 2 }); },
  fOver() { const e = this.g.player.pos, a = rr(0, 6.28); for (let i = 0; i < 5; i++) audio.play('claw', { pos: V(e.x + Math.cos(a) * (3 - i * 1.3), 2.4, e.z + Math.sin(a) * (3 - i * 1.3)), vol: 1.1, lp: 1800, delay: i * .13, ref: 3 }); },
  // ---------- he takes one of you ----------
  // Somewhere in front of you, for one flash. Closer every time
  peep(near) { // near: exactly how close
    const g = this.g, p = g.player, m = g.mo, c = g.cam, n = this.peeps = (this.peeps || 0) + 1, far = near || Math.max(2.6, 6 - n * .9), f = -p.yaw; let at = null; for (let i = 0; i < 40 && !at; i++) { const a = p.yaw + rr(-.42, .42), d = far * rr(.85, 1.1), q = V(p.pos.x - Math.sin(a) * d, 0, p.pos.z - Math.cos(a) * d), o = q.clone(); if (q.x < 37.7 || q.x > 46.6 || q.z < 54.9 || q.z > 65.2) continue; pushOut(q, .3, .4, 2); if (q.distanceTo(o) > .05 || !lineClear(c.position, V(q.x, 1.6, q.z), true)) continue; at = q; } if (!at) { this.peeps--; this.peepT = 4; return this.fClick(); }
    this.two.busy = true; g.S.run(async s => { this.redsOff(true); audio.play('clickoff', { vol: .9 }); await s.wait(.42); m.floor = null; m.show(true); m.place(at.x, 0, at.z, Math.atan2(p.pos.x - at.x, p.pos.z - at.z)); Object.assign(m.goal, { crawl: 0, hunch: .55, jaw: .15 + n * .2, tilt: rr(-.6, .6), reach: 0, lift: 0, tuck: 0, ball: 0, twitch: 0, curl: .2 }); Object.assign(m.pose, m.goal); m.eyeK = 1.4; m.look = c.position.clone(); m.first = true; const L = g.key; L.color.set(0xf4f0e6); L.distance = 9; L.position.set(at.x + (p.pos.x - at.x) * .22, 2.5, at.z + (p.pos.z - at.z) * .22); L.intensity = 12; g.P.white = .25; audio.play('shutter', { pos: V(at.x, 2, at.z), vol: 1.5, ref: 4 }); if (n < 3) audio.play('sting', { vol: .55 }); p.panic = 1; p.addShake(.25); await s.tween(calm.on ? .9 : .24, k => { g.P.white = .25 * (1 - k); }); g.P.white = 0; L.intensity = 0; m.show(false); await s.wait(.5); this.redsOff(false); this.two.busy = false; });
  },
  // ---------- one of them got up ----------
  stare() {
    const g = this.g, p = g.player, C = this.crowd, fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), at = V(p.pos.x + fx * .86, 0, p.pos.z + fz * .86), o = at.clone(); pushOut(at, .2, .3, 1.7); if (at.distanceTo(o) > .04) { this.stareT = 3; return; } const l = C.p.filter(q => q !== this.next && !q.on && !q.done), q = pick(l); if (!q) return; const old = { x: q.x, z: q.z, yaw: q.yaw, up: q.up, hx: q.hx, hy: q.hy, look: q.look }; this.stares++; this.scene = 'stare'; this.two.busy = true; p.control = false; p.vel.set(0, 0, 0); hud.prompt('');
    g.S.run(async s => { audio.silence(.2); await this.blink(s, () => { this.turnHeads(15); q.x = at.x; q.z = at.z; q.up = 1; q.yaw = Math.atan2(-fx, -fz); q.hy = 0; C.pose(0, g.t); C.aim(q, g.cam.position); }, .95); audio.play('sting', { vol: 1.1 }); C.aim(q, g.cam.position); await this.two.glance(s, .10, C.face(q)); p.panic = 1; p.addShake(.35); await s.wait(.85); audio.play('breath', { pos: C.face(q), vol: 1.2, i: 1, ref: 1 }); await s.wait(.45); await this.blink(s, () => { Object.assign(q, old); audio.play('scrape', { pos: V(q.x, .3, q.z), vol: .8, rate: .8 }); }, .6); audio.unsilence(.6); this.scene = ''; this.two.busy = false; p.control = true; });
  },
  // ---------- on the way down, it's hanging there ----------
  dropDown(d) {
    const g = this.g, p = g.player, m = g.mo, T = this.toy, a = und.down.at(Math.min(und.down.L - 1, d + 1.5)); this.scene = 'drop'; this.two.busy = true; p.control = false; p.vel.set(0, 0, 0); hud.prompt(''); g.S.run(async s => { const e = V(p.pos.x, 1.62, p.pos.z); let dx = a.x - e.x, dz = a.z - e.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; for (const k of calm.on ? [.6, .35, .15] : [.25, .9, .15]) { this.dim = k; audio.play('clickoff', { vol: .4, rate: 1.3 }); await s.wait(.13); } this.out = true; audio.silence(.1); await this.two.glance(s, .35, V(e.x + dx * 3, 1.55, e.z + dz * 3)); await s.wait(.55); audio.play('drip', { pos: V(e.x + dx * .6, 1.6, e.z + dz * .6), vol: 1 }); await s.wait(.7); audio.play('breath', { pos: V(e.x + dx * .5, 1.6, e.z + dz * .5), vol: 1.2, i: 1, ref: 1 }); await s.wait(.75);
      T.m.visible = false; m.floor = null; m.show(true); m.place(a.x, 2.36, a.z, Math.atan2(-dx, -dz), true); Object.assign(m.goal, { crawl: 1, hunch: 1, jaw: .4, tilt: 0, reach: 0, lift: 0, tuck: .2, ball: 0, twitch: 2 }); Object.assign(m.pose, m.goal); m.eyeK = 1; m.look = g.cam.position.clone(); m.first = true; m.update(1 / 60, g.t); const h = m.headPos(), r = m.root.position; r.x += e.x + dx * .72 - h.x; r.z += e.z + dz * .72 - h.z; m.first = true; m.update(1 / 60, g.t); this.dim = .8; this.glow = .8; this.out = false; p.yaw = Math.atan2(-dx, -dz); { const q = m.b.head.localToWorld(V(0, .15, .08)); p.yaw = Math.atan2(g.cam.position.x - q.x, g.cam.position.z - q.z); p.pitch = Math.atan2(q.y - g.cam.position.y, .72); } audio.unsilence(.05); audio.play('sting', { vol: 1.2 }); m.goal.jaw = 1.5; m.cry('shriek', { vol: 1.4 }); p.addShake(1); p.kick = 8; p.panic = 1; await s.wait(.62);
      this.out = true; this.glow = 0; g.P.fade = 0; m.show(false); for (let i = 0; i < 6; i++) audio.play('claw', { pos: V(e.x + dx * (1 + i * 1.6), 2.3, e.z + dz * (1 + i * 1.6)), vol: 1.3, delay: i * .11, ref: 4 }); await s.wait(.35); g.P.fade = 1; await s.wait(.75); T.m.visible = true; this.out = false; this.dim = 1; this.scene = ''; this.two.busy = false; p.control = true; await s.wait(.7); T.speak(1.2); g.say(['MR. BUTTONS', ...W.down.why.slice(1)]); });
  },
};
