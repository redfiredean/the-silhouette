// What the venters do. In the vents they use Mr. Buttons' voice to get you to come close. In the last tunnel they run with the silhouette.
// Part of ChapterThree (chapter3.js). Their bodies are in js/world/venter.js
import * as THREE from 'three';
import { hud, $ } from '../ui/hud.js';
import { audio } from '../audio/audio.js';
import { input } from '../engine/input.js';
import { pushOut } from '../engine/physics.js';
import { und } from '../world/under.js';
import { WAYS, POP, DUCK, cell } from '../world/under2.js';
import { Venter } from '../world/venter.js';
import { A } from '../engine/assets.js';
import { poly } from './chapter3b.js';
import { STORY } from './story.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t, rr = (a, b) => a + (b - a) * Math.random(), pick = l => l[Math.floor(Math.random() * l.length)], W = STORY.three, PI = Math.PI, DEG = 180 / PI;
export const SHAKE = 2; // seconds to get one off your face
const START = 1; // in the vents you have to be shaking by now, or that's it
// the three ways, from the fork to the hole at the far end, and how long each one is before they meet
const PRE = WAYS.map(w => poly(w.map(q => cell(...q))).L), WAY = WAYS.map((w, i) => poly([...[...w, ...(i < 2 ? [[13, 17]] : []), [13, 21]].map(q => cell(...q)), [50.4, 86.2]]));
// who is waiting, and how far along. 0: Mr. Buttons came this way. 1 and 2: he didn't, and it gets worse. There is always at least one
const PLAN = [[['lure', .11, .30]], [['lure', .11, .30], ['drop', .62, .86]], [['lure', .11, .30], ['behind', .46, .56], ['drop', .66, .86]]]; // from how far along to how far along. Exactly where is different every single time, so you can't learn it
const PEEK = [15.6, 10.8, 20.4]; // where the silhouette looks in at you, on each way
export const deal = () => { const l = [0, 1, 2]; for (let i = 2; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; }; // which way is which. Dealt out again every time you start chapter three

// where the real one stands: the nearest place with a clear look down the vent, not just round a corner
const clear3 = (P, d) => { const e = P.at(d); let k = .4; for (; k < 6; k += .2) { const q = P.at(d - k); if (Math.abs((q.x - e.x) * e.tz - (q.z - e.z) * e.tx) > .15) break; } return k; }, spots = {};
const SPOT = (w, kind) => spots[w + (kind ? 'b' : 'a')] ??= (() => { const P = WAY[w], from = kind ? PRE[w] + .5 : PRE[w] * .58, S = []; for (let o = kind ? 0 : -2; o <= 7; o += .25) if (from + o < P.L - 1.5) S.push([Math.min(4.4, clear3(P, from + o)) - Math.abs(o) * .12, from + o]); return S.sort((a, b) => b[0] - a[0])[0][1]; })();
export const venting = {
  makeVenters() { this.vs = Array.from({ length: A.small ? 4 : 6 }, (_, i) => new Venter(this.g.scene, i)); },
  ventReset() { for (const v of this.vs) { v.hide(); v.fly = null; v.busy = false; } if (this.cling) this.letGo3(); this.vent = this.pack = this.fake = null; this.gunk = this.gunkS = this.wipeT = this.slowT = 0; this.gunkTold = false; if (this.g.P) this.g.P.blood = 0; for (const h of und.hung) { h.hit = 0; h.near = false; } },
  spare3() { return this.vs.find(v => !v.on && !v.busy); },
  // his voice, from somewhere you can't see
  mimic(pos, secs, rate = 1, vol = 1) { for (let t = 0; t < secs; t += rr(.10, .20)) audio.play('toy', { pos, vol, ref: 2.4, rate: rate * rr(.92, 1.12), wet: .6, delay: t }); },
  // ---------- one of them has your face ----------
  leap(v, need = 6, fly = .24, start = 0) { // it jumps from wherever it is, and lands in this many seconds. Then you have two. start: you have to be shaking by then
    if (this.cling || this.g.state === 'dead') return; const g = this.g; v.busy = v.free = true; v.look = null; v.fly = null; v.talkT = 0; v.bod.position.y = 0; v.bod.rotation.set(0, 0, 0); this.cling = { v, need, fly, start, t: -fly, n: 0, dir: 0, acc: 0, key: 0, tick: 0, from: v.pos.clone(), q0: v.g.quaternion.clone(), jig: 0 }; Object.assign(v.want, { open: 1.15, jaw: 1, turn: 0, nod: 0, tip: 0, lean: 0 }); audio.play('sting', { vol: 1.1 }); audio.play('shriek', { pos: v.pos.clone(), vol: .9, rate: 1.75, ref: 4 }); audio.play('gasp', { vol: .9 }); g.player.addShake(.8); g.player.kick = 6; g.player.panic = 1; g.focusLock = true; hud.prompt('');
    $('#door span').textContent = input.touch ? W.vent.shakeT : W.vent.shake; $('#door i').style.transform = 'scaleX(1)'; $('#door').style.transition = 'opacity .1s'; hud.show('#qte', true);
  },
  letGo3() { this.cling = null; this.g.focusLock = false; hud.show('#qte', false); $('#door').style.transition = ''; $('#door span').textContent = 'The door is breaking'; },
  stepCling(dt) {
    const g = this.g, J = this.cling, v = J.v, c = g.cam, i = g.inp || { yaw: 0, x: 0 }; J.t += dt; const hot = J.t >= 0;
    // every change of direction counts: the mouse, a finger, the arrows, or A and D
    if (hot) { const s = Math.sign(i.yaw); if (s && s !== J.dir) { J.dir = s; J.acc = 0; J.said = false; } J.acc += Math.abs(i.yaw); let hit = false; if (!J.said && J.acc > .07) { J.said = true; hit = true; } const k = Math.abs(i.x) > .5 ? Math.sign(i.x) : 0; if (k && k !== J.key) { J.key = k; hit = true; } if (hit) { J.n++; J.jig = 1; J.side = -(J.side || 1); g.player.addShake(.25); audio.play('metal', { vol: .5, rate: rr(1.3, 1.8) }); audio.play('step_carpet', { vol: .8, rate: 1.3 }); } }
    J.jig = Math.max(0, J.jig - dt * 6); const k = clamp((J.t + J.fly) / J.fly), e = k * k, loose = J.n / J.need, sx = (J.side || 0) * J.jig * (.05 + loose * .10);
    _q.copy(c.quaternion).multiply(_r.setFromEuler(_e.set(-.04 + J.jig * .10, sx * .8, sx * 3.2 + Math.sin(g.t * 27) * .03))); v.g.quaternion.copy(J.q0).slerp(_q, e); _p.set(sx, -.475 + J.jig * .02, -.47 - loose * .06).applyQuaternion(c.quaternion).add(c.position); v.pos.lerpVectors(J.from, _p, e); if (k < 1) v.pos.y += Math.sin(k * PI) * .18;
    v.want.jaw = .5 + .5 * Math.abs(Math.sin(g.t * 13)); v.want.open = 1.1 + .15 * Math.sin(g.t * 21); v.wind = 5; g.P.focus = .40; g.P.focusRange = 1.1; if (hot && (J.tick -= dt) < 0) { J.tick = lerp(.17, .05, J.t / (J.start || SHAKE)); audio.play('tick', { vol: .9, rate: 1 + J.t * .5 }); }
    const late = J.start && J.n < 2; /* one twitch isn't shaking: it has to go one way and back */ $('#door i').style.transform = `scaleX(${clamp(1 - J.t / (late ? J.start : SHAKE))})`; if (J.n >= J.need) return this.shookOff(); if (J.t >= SHAKE || (late && J.t >= J.start)) { this.fast = !!J.start; this.killer = v; if (g.immortal) return this.shookOff(); this.letGo3(); if (g.state !== 'chase') g.state = 'play'; g.kill(2, 'venter'); }
  },
  shookOff() { // off it comes
    const g = this.g, v = this.cling.v, f = V(0, 0, -1).applyQuaternion(g.cam.quaternion), s = this.cling.side || 1; this.letGo3(); v.fly = { vx: f.x * 3.4 + f.z * s * 1.2, vy: 1.4, vz: f.z * 3.4 - f.x * s * 1.2, t: 0, down: false, spin: s * 9 }; v.wind = 1; v.want.open = .8; audio.play('shriek', { pos: v.pos.clone(), vol: .8, rate: 1.9, ref: 3 }); audio.play('bash', { vol: .6, rate: 1.4 }); g.player.addShake(.4); if (!this.said.off) { this.said.off = 1; g.say(W.vent.off); }
  },
  stepFly(v, dt) { // it bounces, rights itself, and is gone
    const f = v.fly, p = v.pos; f.t += dt; if (!f.up) { f.vy -= 11 * dt; p.x += f.vx * dt; p.z += f.vz * dt; p.y += f.vy * dt; const y = p.y; pushOut(p, .24, .3, .9); p.y = y; v.g.rotateX(-f.spin * dt * .7); v.g.rotateZ(f.spin * dt); if (p.y < .16) { p.y = .16; if (!f.down || f.vy < -1.5) audio.play('cymbal', { pos: p.clone(), vol: f.down ? .5 : 1, rate: 1.1, ref: 2.4 }); f.down = true; f.vy *= -.35; f.vx *= .55; f.vz *= .55; f.spin *= .4; } if (f.t > .85) f.up = true; return; }
    if (f.t > 1.35 || this.pack) { audio.play('claw', { pos: p.clone(), vol: .8, rate: 1.4 }); v.hide(); v.fly = null; v.busy = false; if (this.pack && this.run2) this.join(v, this.run2.at - 3, Math.sign(f.spin) || 1); /* and straight back after you */ }
  },
  // how fast you can go: slower with one on your face or after hitting a body, quicker on your knees when something is right behind you
  pace(dt, room) { const g = this.g, p = g.player; this.slowT = Math.max(0, (this.slowT || 0) - dt); if (room === 'pools' && !this.cling) return; p.slow = this.cling ? (g.state === 'chase' ? .8 : .35) : this.slowT > 0 ? .74 : p.low && g.state === 'chase' ? 1.95 : 1; },
  stepVenters(dt, room) { // every frame, whatever else is going on
    const g = this.g; if (g.state === 'play' || g.state === 'chase') { this.pace(dt, room); if (this.cling) this.stepCling(dt); } for (const v of this.vs) if (v.on) { if (v.fly) this.stepFly(v, dt); v.update(dt); } this.stepGunk(dt);
  },
  // ---------- the vents ----------
  goLow() { // he goes in first. Then the light goes, and there are three of him
    const g = this.g, T = this.toy, [x, z] = cell(1, 4); this.ventReset(); this.lead = null; T.put(x, 0, z + .15, 180); this.vent = { stage: 0, t: 0, way: -1, me: 0, call: 1.2, ways: this.s.ways.map(k => PLAN[k].map(([kind, a, b]) => ({ kind, f: rr(a, b) }))) }; this.over = W.todo.voice; g.save('c3low'); this.tell(true);
  },
  mouth(i, d = 2.6) { const q = WAY[i].at(d); return V(q.x, .5, q.z); },
  stepVents(dt, room) {
    const g = this.g, p = g.player, N = this.vent, T = this.toy, L = W.vent; N.t += dt; audio.mood.tension = .6; if (room === 'sump' && p.pos.x > 48.9) { this.vent = null; this.over = null; for (const v of this.vs) v.hide(); return this.goSump(); } if (this.cling || this.scene) return;
    if ((this.over3 = (this.over3 ?? 9) - dt) < 0) { this.over3 = rr(8, 14); const a = V(p.pos.x + rr(-3, 3), 1.6, p.pos.z + rr(-3, 3)); audio.play('step_vent', { pos: a, vol: 1.2, rate: .8, ref: 3 }); audio.play('step_vent', { pos: a, vol: 1, rate: .9, ref: 3, delay: .34 }); if (Math.random() < .5) audio.play('cymbal', { pos: a, vol: .35, lp: 1800, delay: .9, ref: 3 }); }
    if (N.stage === 0) { if (N.t > .9 || p.pos.z > 71.0) { N.stage = 1; g.S.run(async s => { T.speak(1.3); g.say(L.in); await s.line(L.in[2]); await this.blink(s, () => { T.hide(); for (let i = 0; i < 9; i++) audio.play('step_vent', { pos: this.mouth(i % 3, 1 + i * .5), vol: .8, rate: 1.4, delay: i * .11, ref: 2.4 }); }, 1.25); await s.wait(.6); g.say(L.gone); await s.line(L.gone[2]); for (const i of deal()) { if (N.way >= 0) break; const l = L.sides[i]; this.mimic(this.mouth(i), l[2] * .7, 1, 1.2); g.say(['MR. BUTTONS', l[1], l[2]]); await s.line(l[2] + .25); } if (N.way < 0) { g.say(L.three); this.over = W.todo.which; this.tell(true); } N.stage = 2; N.call = 5; }); } return; }
    // which way are you in? Near the fork it's none of them
    let w = N.way; { const D = WAY.map(P => { const d = P.near(p.pos.x, p.pos.z), q = P.at(d); return [d, Math.hypot(q.x - p.pos.x, q.z - p.pos.z)]; }); if (w < 0 || D[w][1] > .9 || D[w][0] < .7) { w = -1; let m = .85; D.forEach(([d, e], i) => { if (d > 1.1 && e < m) { m = e; w = i; } }); } if (w !== N.way) { N.way = w; N.me = w < 0 ? 0 : D[w][0]; if (w >= 0) { this.over = N.met ? null : W.todo.real; if (!N.met) T.hide(); this.tell(true); } } }
    if (w < 0) { if (N.stage === 2 && (N.call -= dt) < 0) { N.call = rr(4.5, 7); const i = Math.floor(rr(0, 3)), l = L.sides[i]; this.mimic(this.mouth(i), l[2] * .7, 1, 1.2); g.say(['MR. BUTTONS', l[1], l[2]]); } return; }
    const P = WAY[w], me = N.me = P.near(p.pos.x, p.pos.z, N.me - 3, N.me + 3), kind = this.s.ways[w];
    if (!this.said.peek && me > PEEK[w] && me < PEEK[w] + 1.4 && !this.lead && !this.vs.some(v => v.on)) { this.said.peek = 1; return this.peek(P, me); }
    for (const it of N.ways[w]) if (!it.done) this.wait3(it, P, PRE[w] * it.f, me, dt, 5 + kind);
    // the real one. Halfway along if you picked right, at the far end if you didn't
    if (!N.met) { const at = SPOT(w, kind); if (me > at - 6.5 && !T.m.visible && N.ways[w].every(q => q.done)) { const q = P.at(at); T.put(q.x, 0, q.z, Math.atan2(-q.tx, -q.tz) * DEG); T.speak(1.2); g.say(['MR. BUTTONS', ...(kind ? L.end : L.mid).slice(1)]); } if (T.m.visible && at - me < 2.3) { N.met = true; this.over = null; this.lead = { P, d: at, say: W.todo.voice, gap: 2.2, max: P.L - .2, at: 'low', me, call: 9, n: 0 }; this.chatter(kind ? L.late : L.real); this.tell(true); } }
  },
  // one of them is close. You never see it first
  wait3(it, P, at, me, dt, need) {
    const g = this.g, c = g.cam;
    // the first one calls you with his voice, from a bit further on. There is nobody there
    if (it.kind === 'lure' && me > at - 7.5 && me < at && (it.call = (it.call ?? .5) - dt) < 0) { const l = pick(W.vent.lure.filter(q => q !== it.last)), q = P.at(me + 4); it.last = l; it.call = l[2] + rr(.7, 1.6); this.mimic(V(q.x, .5, q.z), l[2] * .75, 1, 1.2); g.say(['MR. BUTTONS', l[1], l[2]]); }
    if (me < at) return; const v = this.spare3(); if (!v) return; it.done = true; hud.clearCaps();
    // out of the roof, out of a wall, or from right behind you
    const side = Math.random() < .5 ? -1 : 1, [f, r, y] = { lure: [.45, side * .75, .30], behind: [-.8, side * .15, .10], drop: [.40, 0, .95] }[it.kind], q = P.at(me); v.put(q.x + q.tx * f - q.tz * r, y, q.z + q.tz * f + q.tx * r, Math.atan2(c.position.x - q.x - q.tx * f, c.position.z - q.z - q.tz * f)); audio.play('crash', { pos: v.pos.clone(), vol: 1.1, rate: 1.5 }); this.leap(v, need, .11, START); if (!this.said.him) { this.said.him = 1; g.say(W.vent.notHim); }
  },
  peek(P, me) { // the silhouette is in here as well
    const g = this.g, p = g.player, m = g.mo, a = P.at(me + 2.4), away = Math.atan2(-a.tx, -a.tz); this.scene = 'peek'; this.two.busy = true; p.control = false; p.vel.set(0, 0, 0); hud.clearCaps(); g.S.run(async s => { this.dim = .4; await this.two.glance(s, .3, V(a.x, .7, a.z)); m.floor = null; m.show(true); m.place(a.x, 0, a.z, away); Object.assign(m.goal, { crawl: 1, hunch: 1, lift: -.2, jaw: .2, tilt: .5, tuck: .5 }); Object.assign(m.pose, m.goal); m.eyeK = 0; m.look = g.cam.position.clone(); this.out = true; audio.play('breath', { vol: .7, i: 1 }); await s.wait(.35); audio.play('sting', { vol: 1.1 }); await s.tween(.12, k => { m.eyeK = k; }); g.say(W.low.peek); m.goal.jaw = 1.3; audio.play('shriek', { pos: m.headPos(), vol: 1, ref: 3, rate: 1.1 }); p.addShake(.8); await s.wait(.8); m.show(false); m.goal.lift = m.goal.tuck = m.pose.lift = m.pose.tuck = 0; for (let i = 0; i < 4; i++) { const q = P.at(me + 4 + i * 2); audio.play('step_vent', { pos: V(q.x, .6, q.z), vol: 1.3, ref: 4, delay: i * .2, rate: .7 }); } await s.wait(.7); this.out = false; this.dim = 1; this.scene = ''; this.two.busy = false; p.control = true; });
  },
  // ---------- the roof comes down in the knocking ----------
  fallReset() { if (und.dust) und.dust.power = 0; for (const f of und.falls || []) { f.g.visible = false; f.solid.on = false; f.k = 0; f.done = false; } },
  stepFalls(d) { // d: how far in you still are. They come down while you can still see them coming
    const g = this.g, p = g.player; for (const f of und.falls) { if (f.done || d - f.d > 7.2 || d < f.d + 1.2) continue; f.done = true; f.solid.on = true; f.g.visible = true; { const a = f.side * -.35, c = f.g.position, n = f.front; und.dust.pos.set(c.x + n.x * 1.5 - n.z * a, 1.75, c.z + n.z * 1.5 + n.x * a); und.dust.power = 11; } const q = V(f.g.position.x, 1.4, f.g.position.z); audio.play('crack', { pos: q, vol: 1.2, ref: 4 }); audio.play('rubble', { pos: q, vol: 1.3, ref: 6 }); audio.play('crash', { pos: q, vol: .9, rate: .7, ref: 6 }); p.addShake(.7); if (!f.side) hud.objective('DUCK', input.touch ? 'Tap the crouch button' : 'Hold Space', true, 1.8); else hud.objective(W.todo.swerve[0], W.todo.swerve[1], true, 1.8); g.S.run(s => s.tween(.30, k => { f.g.position.y = 2.2 * (1 - k * k); }, k => k)).then(() => { f.g.position.y = 0; }); }
  },
  // ---------- the last tunnel ----------
  goPack(d) { this.pack = { l: [], pop: POP.map(([at, side]) => ({ at, side })), cool: 7, t: 0 }; const n = A.small ? 1 : 2; for (let i = 0; i < n; i++) this.join(this.vs[i], d - 7 - i, i ? -1 : 1); },
  join(v, at, side) { v.busy = true; v.free = false; if (!v.on) { const q = und.after.at(Math.max(.2, at)); v.put(q.x, 0, q.z, Math.atan2(q.tx, q.tz)); } v.want.open = 1; v.want.tip = 0; this.pack.l.push({ v, at, side, off: rr(-1.1, .5), e: side * .6, clap: rr(.3, 1.2), ph: rr(0, 6) }); },
  // d: how far along you are. e: how far off the middle. back: where the silhouette is
  stepPack(dt, d, e, back) {
    const g = this.g, K = this.pack, P = und.after, p = g.player; if (!K) return; K.t += dt; K.cool -= dt; const face = v => { v.look = g.cam.position.clone(); };
    // the ones waiting against the wall. They grab you if you pass on their side
    for (const q of K.pop) { if (q.done || d < q.at - 9) continue; if (!q.v) { const v = this.spare3(); if (!v) continue; const a = P.at(q.at), o = q.side * .62; q.v = v.put(a.x - a.tz * o, 0, a.z + a.tx * o, Math.atan2(-a.tx, -a.tz)); v.busy = true; v.want.open = .8; audio.play('cymbal', { pos: v.pos.clone(), vol: 1, ref: 4 }); if (!K.told) { K.told = 1; hud.objective(...W.todo.wide, true, 3); } } const v = q.v; face(v); v.want.jaw = clamp(1 - (q.at - d) / 6); if (d > q.at - 1.0) { q.done = true; if (e * q.side > .10 && !this.cling) this.leap(v, 5); else { v.clap(1.4); p.addShake(.4); this.join(v, q.at, q.side); } } }
    for (const k of K.l) { const v = k.v; if (v.fly || (this.cling && this.cling.v === v)) continue; const want = Math.min(back + k.off, d - 1.15); k.at += clamp((want - k.at) * 3, -1, 7.5) * dt; k.at = Math.max(0, k.at); const q = P.at(k.at), o = k.e + Math.sin(K.t * 5 + k.ph) * .09; v.pos.set(q.x - q.tz * o, 0, q.z + q.tx * o); v.yaw = Math.atan2(q.tx, q.tz); face(v); v.want.jaw = .6 + .4 * Math.sin(K.t * 9 + k.ph); if ((k.clap -= dt) < 0) { k.clap = rr(.55, 1.4); v.clap(.8, { ref: 3 }); } }
    // too slow, and one of them jumps
    if (g.state === 'chase' && !this.cling && K.cool < 0 && K.l.length && d - back < 2.7 && !DUCK.some(b => Math.abs(b - d) < 3)) { const k = K.l.shift(); K.cool = 9; this.leap(k.v, 5); }
  },
  // everybody hanging from the roof
  stepHung(dt, d, e, t) {
    const g = this.g, p = g.player, live = g.state === 'chase'; for (const h of und.hung) { if (Math.abs(h.d - d) > 16) continue; const dx = h.x - p.pos.x, dz = h.z - p.pos.z, l = Math.hypot(dx, dz) || .01; h.hit = Math.max(0, h.hit - dt);
      if (live && l < .50 && h.hit <= 0 && !p.low) { h.hit = .9; const k = 2.2 + p.speed * .55; h.vx -= p.vel.z / (p.speed + .5) * k; h.vz += p.vel.x / (p.speed + .5) * k; this.slowT = .34; p.addShake(.35); audio.play('step_carpet', { vol: 1, rate: .7 }); if (h.bag) { audio.play('step_wet', { vol: 1, rate: .6 }); this.splat(.36); } else for (let i = 0; i < 3; i++) audio.play('crack', { vol: .5, rate: rr(1.4, 2), delay: i * .05 }); } else if (live && h.bag && !h.near && l < 1.0) { h.near = true; this.splat(.13); audio.play('drip', { vol: .7 }); } if (h.near && l > 3) h.near = false;
      h.vx += (-h.ax * 7.5 - h.vx * .9 + Math.sin(t * .9 + h.ph) * .05) * dt; h.vz += (-h.az * 7.5 - h.vz * .9 + Math.cos(t * .7 + h.ph) * .05) * dt; h.ax = clamp(h.ax + h.vx * dt, -.75, .75); h.az = clamp(h.az + h.vz * dt, -.75, .75); h.g.rotation.set(h.ax, 0, h.az); }
    const D = und.drips, bags = und.hung.filter(h => h.bag && h.d > d - 3 && h.d < d + 13); D.l.forEach((q, i) => { if (!q.h) { if ((q.t -= dt) < 0 && bags.length) { const h = q.h = pick(bags), r = 2.4 - h.low; q.x = h.x + Math.sin(h.az) * r + rr(-.09, .09); q.z = h.z - Math.sin(h.ax) * r + rr(-.09, .09); q.y = h.low; q.v = 0; } } else { q.v += 9.8 * dt; q.y -= q.v * dt; if (q.y < .03) { q.h = null; q.t = rr(.05, .55); if (Math.random() < .12) audio.play('drip', { pos: V(q.x, .1, q.z), vol: .7 }); } } const o = D.o; if (q.h) { o.position.set(q.x, q.y, q.z); o.scale.set(.010, .010 + q.v * .009, .010); } else o.scale.setScalar(0); o.updateMatrix(); D.m.setMatrixAt(i, o.matrix); }); D.m.instanceMatrix.needsUpdate = true;
  },
  // ---------- blood in your eyes ----------
  splat(k) { this.gunk = Math.min(.95, (this.gunk || 0) + k); if (this.gunk > .28 && !this.gunkTold) { this.gunkTold = true; hud.objective(...W.todo[input.touch ? 'wipeT' : 'wipe'], true, 2.6); } },
  stepGunk(dt) { const g = this.g; if (this.wipeT > 0) { this.wipeT -= dt; this.gunk = Math.max(0, this.gunk - dt * 3.6); } const s = this.gunkS = (this.gunkS || 0) + ((this.gunk || 0) - (this.gunkS || 0)) * Math.min(1, dt * 14); if (['play', 'chase', 'board'].includes(g.state) && (s > .004 || this.wasGunk)) { this.wasGunk = s > .004; g.P.blood = this.wasGunk ? Math.min(.92, s) : 0; } },
  // true: the use button wipes your eyes right now, and nothing else
  wiping(press) { if (!(this.gunk > .15) || this.cling || !['chase'].includes(this.g.state)) return false; hud.prompt(W.vent.wipe); if (press && !(this.wipeT > 0)) { this.wipeT = .28; this.g.player.addShake(.25); audio.play('step_carpet', { vol: 1, rate: .9 }); audio.play('step_wet', { vol: .5, rate: 1.4 }); } return true; },
};
const _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _e = new THREE.Euler(), _p = V();
