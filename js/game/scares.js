// The scary rooms on the top floor. No puzzles in here: each one is a room with a brass cog in it, and a good reason not to take it.
//   sheets  things under sheets that walk towards you, but only while you're walking
//   ward    the lights die and something walks the length of the room. Be under a bed
//   bath    reach into the water
//   feast   a party of unfinished toys, and an empty chair
//   coats   four red coats, four pockets
// The rooms themselves are built in js/world/wings.js
import * as THREE from 'three';
import { hud } from '../ui/hud.js';
import { audio } from '../audio/audio.js';
import { input } from '../engine/input.js';
import { pushOut, moveSolid } from '../engine/physics.js';
import { doors, practicals } from '../world/props.js';
import { up } from '../world/upstairs.js';
import { hangCoat } from '../world/wings.js';
import { ease } from './script.js';
import { STORY } from './story.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t, rr = (a, b) => a + (b - a) * Math.random(), near = a => Math.atan2(Math.sin(a), Math.cos(a)), W = STORY.two;
// where the sheets are standing when the light comes back: all between you and the door, none close enough to touch you yet
const CROWD = [[84.5, -5.9], [87.3, -5.7], [87.0, -9.9], [86.3, -8.7], [85.0, -9.3], [89.0, -4.4], [85.6, -5.3], [88.9, -11.0], [84.1, -8.9]];
const HALLS = ['gallery', 'lobby', 'north', 'south'];

export class Scares {
  constructor(two) { this.two = two; this.g = two.g; this.sway = []; /* your hand, for the bath. Made now, because phones throw its shape away once everything has loaded */ const a = this.arm = new THREE.Group(), q = this.g.player.mkHand('fist'); q.rotation.set(Math.PI / 2 - .5, 0, 0); q.rotateZ(-2.2); a.add(q); a.visible = false; this.g.cam.add(a); this.reset(); }
  // put every room back the way it should look for what you've done
  reset() {
    const s = this.two.s; this.creep = 0; this.carry = null; this.awake = false; this.touch = 0; this.scene = ''; this.black = 0; this.pockets = 0; this.swayT = 6; this.slide = 0; this.g.dir.tough = .16; this.g.dir.quick = 0;
    for (const f of up.figures) { const u = f.userData; f.visible = true; f.position.set(u.x, 0, u.z); f.rotation.set(0, u.a, 0); moveSolid(u.solid, u.x, u.z, 0); }
    up.sheetCog.visible = !s.sheets; up.wardCog.visible = !s.ward; up.sitterBody.visible = !s.ward; up.feastCog.visible = up.coatCog.visible = up.tubEyes.visible = false; up.lid.position.set(90.88, .976, 8.4); up.lid.rotation.set(0, 0, 0); this.watched = !!s.feast; if (s.feast) this.lidAside(1); this.lids(1); up.wardMoon.on = true; for (const r of ['sheets', 'ward', 'feast', 'coats', 'lobby', 'south']) this.lamps(r, true); up.wardMoon.power = 2.2; doors.uWard.locked = false; this.home(); for (const c of up.reds) { c.visible = true; c.userData.done = !!s.coats; } up.roller.position.z = s.n1 ? -10.4 : -20.3; this.arm.visible = false; for (const q of this.sway) for (let i = 0; i < q.row.list.length; i++) hangCoat(q.row, i); for (const q of this.sway) q.row.m.instanceMatrix.needsUpdate = true; this.sway = [];
  }
  // you got caught with "can't die" on: whatever was happening stops, and the room goes back to how you found it
  undo() { const two = this.two; if (two.hold) return; if (this.scene || this.carry || this.awake) this.reset(); this.black = 0; two.lights(!!two.s.power); for (const r of ['sheets', 'ward', 'feast', 'coats']) this.lamps(r, true); hud.keys(two.pocket()); two.told = ''; }
  home() { for (const t of up.guests) { const h = t.userData.home; t.position.copy(h.p); t.rotation.y = h.a; t.userData.head.rotation.set(0, 0, 0); } }
  lidAside(k) { up.lid.position.set(90.88 - k * .02, .976 + Math.sin(k * Math.PI) * .22, 8.4 + k * .40); up.lid.rotation.x = Math.sin(k * Math.PI) * .7; }
  lamps(room, on) { for (const l of practicals) if (l.room === room && l !== up.wardMoon) l.on = on && (!up.bulbs.some(b => b.l === l) || this.two.lit); for (const b of up.bulbs) if (b.room === room) b.m.color.setRGB(...(on && this.two.lit ? [7, 4.4, 2.0] : [.07, .045, .03])); }
  // Anything that moves, appears or vanishes does it in here: the lights die, "change" happens where nobody can see it, and then it's up to the scene to bring the light back
  async dark(s, room, change, hold = .3) { const g = this.g; if (room) this.lamps(room, false); g.player.force = 0; audio.play('clickoff', { vol: .7, rate: .6 }); await s.tween(.09, k => { g.P.fade = 1 - k; }); await s.wait(.05); change(); await s.wait(hold); }
  light(force = 1) { this.g.P.fade = 1; this.g.player.force = force; }
  // stop you moving while something happens
  freeze() { const g = this.g; this.two.busy = true; g.player.control = false; g.player.vel.set(0, 0, 0); hud.prompt(''); g.dir.vanish(); g.dir.active = false; }
  melt() { this.two.busy = false; this.g.player.control = true; }

  // ---------- things you can touch ----------
  things(add) {
    const s = this.two.s; if (this.scene || this.carry) return; const it = (k, at, label, f, r = 2.3) => { if (!s[k]) add(at, label, () => f.call(this), r, -.2); };
    it('sheets', V(90.2, .74, -8.0), 'Take the cog', this.takeSheets); it('ward', V(91.66, 1.12, -17), 'Take the cog', this.takeWard); it('ward', V(91.66, .70, -17), 'Take the cog', this.takeWard); it('bath', up.tub, 'Reach into the water', this.takeBath); it('feast', V(90.88, 1.06, 8.4), 'Lift the lid', this.takeFeast, 2.5);
    if (!s.coats) for (const c of up.reds) if (!c.userData.done) add(c.userData.at, 'Check the pockets', () => this.pocket(c), 2.1, -.05);
  }

  // ---------- 1. the store room ----------
  takeSheets() {
    const g = this.g, two = this.two; this.carry = 'sheets'; this.freeze(); g.player.battery = Math.max(.35, g.player.battery); g.S.run(async s => {
      await two.take(s, up.sheetCog, 'Brass cog'); two.got('sheets'); await this.dark(s, 'sheets', () => { up.figures.forEach((f, i) => { const [x, z] = CROWD[i]; f.position.set(x, 0, z); moveSolid(f.userData.solid, x, z, 0); this.toYou(f, 9); }); audio.play('breath', { i: 1, vol: .8 }); audio.play('step_carpet', { pos: V(87, .2, -7), vol: 1, rate: .6 }); audio.play('scrape', { pos: V(86, .2, -8), vol: .7, rate: .6, delay: .25 }); }, .9); await two.glance(s, .3, V(86.6, 1.4, -7.6)); this.light(); audio.play('whisper', { pos: V(87, 1.4, -7), vol: 1, ref: 2 }); audio.play('sting', { vol: .5, i: 1 }); g.say(W.scare.sheets); await s.wait(1.0); this.awake = true; this.touch = 0; this.melt(); g.state = 'play'; hud.objective(...W.todo.out, true, 7); });
  }
  toYou(f, most) { const p = this.g.player.pos, a = near(Math.atan2(p.x - f.position.x, p.z - f.position.z) - f.rotation.y); f.rotation.y += clamp(a, -most, most); }
  // They only walk when you walk, and very slowly. Stop, and they all stop
  stepSheets(dt, room) {
    const g = this.g, p = g.player, awake = this.awake, done = this.two.s.sheets && !awake; /* once you're out they only watch */ if (room !== 'sheets' && !awake) { this.creep = 0; return; } const going = p.speed > .25 && !p.hide ? p.speed : 0; this.creep = (this.creep || 0) + (going - (this.creep || 0)) * Math.min(1, dt * (going ? 4 : 14)); if (this.creep < .03) this.creep = 0; let hot = 99, who = null;
    for (const f of up.figures) { const u = f.userData, q = f.position, dx = p.pos.x - q.x, dz = p.pos.z - q.z, d = Math.hypot(dx, dz); if (d < hot) { hot = d; who = f; } if (!this.creep) continue; this.toYou(f, dt * this.creep * .55); u.gait = (u.gait || u.a) + dt * this.creep * 1.5; f.rotation.z = Math.sin(u.gait) * .022; const stop = awake ? .74 : 1.5; if (done || d < stop) continue; const v = Math.min(d - stop, dt * this.creep * (awake ? .17 : .07)); q.x += dx / d * v; q.z += dz / d * v; pushOut(q, .24, .1, 1.5, u.solid); q.x = Math.max(83.5, q.x); q.y = 0; moveSolid(u.solid, q.x, q.z, 0); }
    if (this.creep && !done) { this.slide -= dt * this.creep; if (this.slide < 0) { this.slide = rr(1.0, 1.9); audio.play(Math.random() < .7 ? 'step_carpet' : 'scrape', { pos: who.position, vol: awake ? .9 : .5, rate: .62, ref: 2 }); if (awake && hot < 2.0) audio.play('breath', { pos: who.position, vol: .7, ref: 1.2 }); } } if (!awake) return; g.dir.dread = clamp(1.1 - hot / 5, .1, .9); audio.mood.tension = .75;
    if (hot < .86 && this.creep) { this.touch += dt; if (this.touch > 1.1) { this.awake = false; this.freeze(); g.S.run(async s => { await this.dark(s, 'sheets', () => { who.visible = false; g.mo.place(who.position.x, 0, who.position.z, who.rotation.y); }, .4); this.light(); g.kill(2); }); return; } } else this.touch = Math.max(0, this.touch - dt);
    if (p.pos.x < 81.85) { this.awake = false; this.carry = null; const d = doors.uSheets; d.fast = true; d.target = 0; setTimeout(() => { d.fast = false; }, 500); audio.play('slam', { pos: d.pos, vol: 1 }); p.addShake(.4); this.lamps('sheets', true); g.dir.active = true; g.dir.grace = 12; this.two.solved('sheets'); }
  }

  // ---------- 2. the sick room ----------
  takeWard() {
    const g = this.g, p = g.player, m = g.mo, D = g.dir, two = this.two, d = doors.uWard; this.scene = 'ward'; this.carry = 'ward'; this.freeze();
    const gait = () => { this.stepN = (this.stepN || 0) + 1; }, walk = (s, x, z, speed) => { const a = m.root.position.clone(), l = Math.hypot(x - a.x, z - a.z), y0 = m.yawNow, dy = near(Math.atan2(x - a.x, z - a.z) - y0); gait(); return s.tween(l / speed, k => { if (D.state !== 'walk') return; m.root.position.set(lerp(a.x, x, k), 0, lerp(a.z, z, k)); m.yawNow = y0 + dy * Math.min(1, k * l * 1.4); }, ease.lin); };
    g.S.run(async s => {
      await two.take(s, up.wardCog, 'Brass cog'); two.got('ward'); await s.wait(.3); audio.play('spark', { pos: V(87.6, 3, -17), vol: 1 }); up.wardMoon.on = false; await this.dark(s, 'ward', () => { up.sitterBody.visible = false; /* nobody is in the chair any more */ audio.play('creak', { pos: V(92, .6, -17), vol: .8, rate: 1.4 }); }, .7); d.fast = true; d.target = 0; audio.play('slam', { pos: d.pos, vol: 1.2 }); p.addShake(.5); d.locked = true; await s.wait(.3); this.light(0); up.wardMoon.on = true; up.wardMoon.power = 14; /* so you can see its legs go past */ setTimeout(() => { d.fast = false; }, 500);
      g.say(W.scare.ward); this.melt(); g.state = 'play'; D.active = true; D.state = 'walk'; D.grace = 99; D.dark = 0; audio.mood.tension = .9; await s.wait(2.4); g.say(W.scare.door); for (let i = 0; i < 9; i++) audio.play('claw', { pos: V(80.5, .2, -4 - i * 1.5), vol: 1, delay: i * .42, ref: 3, lp: 2600 }); await s.wait(4.6); audio.play('breath', { pos: V(81, 1.6, -17), vol: 1, ref: 2 }); await s.wait(1.4);
      // the door opens
      audio.play('door_open', { pos: d.pos, vol: 1, rate: .6 }); d.locked = false; d.target = g.away(d, V(80, 0, -17)) * 1.5; m.show(true); m.place(80.7, 0, -17, Math.PI / 2); m.eyeK = 1; Object.assign(m.goal, { crawl: 0, hunch: .72, jaw: .25 }); Object.assign(m.pose, m.goal); let caught = false, over = false;
      s.until(() => { if (over || caught) return true; if (!p.hide) { caught = true; D.state = 'hunt'; D.brave = true; D.t = 0; D.re = 0; D.lit = 0; D.hs = 2.6; Object.assign(m.goal, { crawl: 1, hunch: .8, jaw: 1 }); audio.play('shriek', { pos: m.headPos(), vol: 1.2, ref: 5 }); p.addShake(.6); return true; } return false; });
      const route = async () => { const bx = clamp(p.pos.x, 84, 91); await s.wait(.8); await walk(s, bx, -17, 1.5); if (caught) return; const e = g.cam.position, z = e.z > -17 ? -15.9 : -18.1; await walk(s, bx, z, 1.0); if (caught) return; Object.assign(m.goal, { crawl: 1, hunch: 1, jaw: .35 }); audio.play('rattle', { pos: m.headPos(), vol: 1, ref: 1.8 }); await s.wait(1.2); audio.play('breath', { pos: m.headPos(), vol: 1.1, ref: 1.4 }); p.addShake(.12); await s.wait(1.6); audio.play('chatter', { pos: m.headPos(), vol: 1, ref: 1.6 }); await s.wait(1.0); if (caught) return; Object.assign(m.goal, { crawl: 0, hunch: .72, jaw: .25 }); await walk(s, bx, -17, 1.2); if (caught) return; await walk(s, 91.0, -17, 1.6); if (caught) return; await s.wait(1.1); if (caught) return; await walk(s, 80.6, -17, 1.9); };
      await route(); if (caught) await s.until(() => D.state === 'gone'); over = true; if (!caught) for (let i = 0; i < 6; i++) audio.play('claw', { pos: V(80.5, .2, -15 + i * 1.8), vol: .9, delay: i * .2, ref: 3 }); D.vanish(); D.active = true; await s.wait(.8); p.force = 1; audio.play('click', { vol: .5 }); this.lamps('ward', true); up.wardMoon.power = 2.2; this.scene = ''; this.carry = null; D.grace = 14; two.solved('ward'); });
  }

  // ---------- 3. the bath ----------
  lids(k) { for (const e of up.tubEyes.children) e.scale.y = Math.max(.02, k); }
  takeBath() {
    const g = this.g, p = g.player, c = g.cam, two = this.two, T = up.tub; this.scene = 'bath'; this.freeze(); g.state = 'board'; g.scripted = true; hud.show('#hud', false); hud.show('#bars', true); g.mo.place(T.x - .3, 0, T.z, 0); // which side of the bath are you on?
    const side = c.position.x > T.x ? 1 : -1, a = c.position.clone(), q0 = c.quaternion.clone(), at = (x, y, z, ly) => [V(T.x + side * x, y, T.z + z), new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(V(T.x + side * x, y, T.z + z), V(T.x, ly, T.z - .10), V(0, 1, 0)))], go = async (s, [b, q], t, e) => { const a0 = c.position.clone(), r0 = c.quaternion.clone(); await s.tween(t, k => { c.position.lerpVectors(a0, b, k); c.quaternion.slerpQuaternions(r0, q, k); }, e); };
    const arm = this.arm, reach = k => { arm.position.set(lerp(.22, .05, k), lerp(-.42, -.05, k), lerp(-.35, -.74, k)); arm.rotation.set(-1.57 + (1 - k) * .5, 1.57, 0); };
    g.S.run(async s => { p.vm.position.y = -.5; await go(s, at(.74, 1.34, .06, .5), 1.0); g.key.color.set(0xffdcb0); g.key.position.set(T.x + side * .5, 1.5, T.z + .3); g.key.intensity = .5; g.say(W.scare.tub); await s.wait(1.6); arm.visible = true; reach(0); s.tween(1.3, reach); await go(s, at(.60, 1.02, .04, .48), 1.3); audio.play('drip', { vol: 1 }); audio.play('step_wet', { vol: .6 }); await s.wait(1.1); audio.play('metal', { vol: .4, rate: 1.4 }); g.say(W.scare.got); await s.wait(1.5); audio.silence(.3); up.tubEyes.visible = true; this.lids(0); await s.tween(.5, k => this.lids(k)); await s.wait(.7);
      // it has your hand
      audio.unsilence(.05); audio.play('sting', { vol: 1 }); audio.play('shriek', { vol: .9, lp: 1500, rate: .8 }); audio.play('step_wet', { vol: 1.2, rate: .6 }); p.addShake(1); await go(s, at(.36, .88, .02, .42), .16, ease.in); const b = c.position.clone(); let k = .55, live = true, won = false; const pull = () => { if (!live) return; k += .105; p.addShake(.22); audio.play('step_wet', { vol: .5, rate: rr(.8, 1.2) }); }; g.qteKey = q => { if (q === 'KeyE' || q === 'Space') pull(); }; const tap = () => { if (input.touch || input.locked) pull(); }; addEventListener('pointerdown', tap); hud.show('#hud', true); hud.objective('', '', false, .1); g.forcePrompt = W.scare.pull; let snd = 0, tm = 0;
      await s.until(dt => { tm += dt; k -= dt * (.11 + tm * .015); snd -= dt; if (snd < 0) { snd = rr(.7, 1.2); audio.play(Math.random() < .5 ? 'growl' : 'gasp', { vol: .7, lp: 1800 }); } c.position.y = b.y - (1 - clamp(k)) * .07 + clamp(k) * .10; g.P.warp = (1 - clamp(k)) * .18; if (k >= 1) { won = true; return true; } return k <= 0; }); live = false; removeEventListener('pointerdown', tap); g.qteKey = null; g.forcePrompt = ''; hud.show('#hud', false); g.P.warp = 0; if (!won) { arm.visible = false; up.tubEyes.visible = false; g.kill(2); return; }
      audio.play('step_wet', { vol: 1.3, rate: .7 }); audio.play('gasp', { vol: 1 }); p.addShake(.8); arm.visible = false; s.tween(.3, q => { c.position.lerpVectors(b, a, q); }, ease.out); s.tween(.2, q => this.lids(1 - q)); await s.tween(.3, q => { c.quaternion.slerp(q0, q); }); up.tubEyes.visible = false; const cg = this.wet ??= up.wardCog.clone(); g.scene.add(cg); cg.position.set(T.x + side * .3, .9, T.z); cg.visible = true; g.key.intensity = 0; await two.take(s, cg, 'Brass cog'); p.vm.position.y = 0; g.scripted = false; hud.show('#bars', false); hud.show('#hud', true); g.state = 'play'; this.scene = ''; this.melt(); g.dir.active = true; g.dir.grace = 8; audio.play('slam', { pos: doors.uBath.pos, vol: .8 }); two.solved('bath'); });
  }

  // ---------- 4. the party ----------
  takeFeast() {
    const g = this.g, p = g.player, two = this.two, m = g.mo, eye = g.cam.position; this.scene = 'feast'; this.freeze();
    g.S.run(async s => { audio.play('metal', { pos: up.lid.position, vol: .7, rate: 1.5 }); up.feastCog.visible = true; await s.tween(.7, k => this.lidAside(k)); await s.wait(.25); await two.take(s, up.feastCog, 'Brass cog'); two.got('feast');
      // the lights go. When they come back, every head has turned to you, and from now on they follow you round the room
      await this.dark(s, 'feast', () => { this.watched = true; this.heads(9); for (let i = 0; i < 4; i++) audio.play('joint', { pos: V(86 + i, 1.2, 8.4), vol: .9, delay: .1 + i * .13, i: i % 2 }); }, .9); await two.glance(s, .3, V(87.4, 1.15, 8.4)); this.light(); this.lamps('feast', true); audio.play('whisper', { pos: V(87, 1.2, 8.4), vol: .8, ref: 2 }); audio.play('sting', { vol: .4, i: 1 }); g.say(W.scare.moved); await s.wait(1.2); this.melt(); g.state = 'play'; await s.until(() => p.pos.x < 87.4 || this.two.room !== 'feast', 14);
      // on your way out they go again, and somebody has taken the other end of the table
      if (this.two.room === 'feast') { this.freeze(); await this.dark(s, 'feast', () => { g.dir.state = 'script'; m.show(true); m.place(83.35, 0, 8.4, Math.PI / 2); m.eyeK = 1; Object.assign(m.goal, { crawl: 0, hunch: .35, jaw: .9 }); Object.assign(m.pose, m.goal); m.look = eye.clone(); }, .5); await two.glance(s, .25, V(83.6, 1.8, 8.4)); this.light(); this.lamps('feast', true); audio.play('sting', { vol: .9 }); audio.play('shriek', { pos: m.headPos(), vol: .8, ref: 5 }); p.addShake(.7); await s.wait(.95); await this.dark(s, 'feast', () => { m.show(false); g.dir.vanish(); }, .8); this.light(); this.lamps('feast', true); this.melt(); }
      this.scene = ''; g.state = 'play'; g.dir.active = true; g.dir.grace = 20; two.solved('feast'); });
  }
  // every head turns to look at you. k: how much of the way to go this time
  heads(k) { const e = this.g.cam.position; up.guests.forEach((t, i) => { const H = t.userData.head.rotation, dx = e.x - t.position.x, dz = e.z - t.position.z, q = Math.min(1, k * (.75 + (i * 37 % 5) * .14)); H.y += (clamp(near(Math.atan2(dx, dz) - t.rotation.y), -2.7, 2.7) - H.y) * q; H.x += (clamp(-Math.atan2(e.y - t.position.y - .7, Math.hypot(dx, dz)) * .7, -.5, .3) - H.x) * q; H.z += (((i * 53 % 7) / 7 - .43) * .34 - H.z) * q; }); }
  stepParty(dt, t, room) {
    if (!this.watched) return; if (room !== 'feast') { if (!this.scene) this.heads(9); return; } const h = up.guests[2].userData.head.rotation, y = h.y; this.heads(1 - Math.exp(-dt * 5)); this.crick = (this.crick || 0) + Math.abs(h.y - y); if (this.crick > .5) { this.crick = 0; const q = up.guests[Math.floor(Math.random() * up.guests.length)].position; audio.play('joint', { pos: q, vol: .55, ref: 1.6, i: Math.floor(Math.random() * 2) }); }
  }
  // it comes for you, wherever it can find a way in
  send(tries = 12) { const g = this.g; g.S.run(async s => { for (let i = 0; i < tries; i++) { if (g.state !== 'play' || g.dir.state !== 'gone' || g.player.hide || this.two.busy) return; if (g.dir.come(true)) return; await s.wait(.5); } }); }

  // ---------- 5. the coats ----------
  pocket(c) {
    const g = this.g, p = g.player, two = this.two, u = c.userData, n = ++this.pockets, m = g.mo; u.done = true; this.scene = 'coats'; this.freeze(); audio.play('step_carpet', { pos: u.at, vol: .9 });
    g.S.run(async s => { await two.glance(s, .4, u.at); s.tween(.9, k => { c.rotation.z = Math.sin(k * 9) * .06 * (1 - k); }); await s.wait(.8);
      if (n === 1) { if (p.spares < 4) p.spares++; audio.play('battery', { vol: .6 }); g.say(W.scare.pocket[0]); await s.wait(.8); }
      else if (n === 2) { g.say(W.scare.pocket[1]); await s.wait(1.0); audio.play('whisper', { pos: g.behind(1, 1.6), vol: .8, ref: 1 }); this.wave(up.rows[Math.floor(Math.random() * 3)]); }
      else if (n === 3) { // this one isn't empty
        audio.play('breath', { pos: u.at, vol: 1, ref: 1 }); await s.wait(.9); const e = g.cam.position; await this.dark(s, 'coats', () => { c.visible = false; g.dir.state = 'script'; m.show(true); m.place(c.position.x - .75, 0, c.position.z, Math.atan2(e.x - c.position.x + .75, e.z - c.position.z)); Object.assign(m.goal, { crawl: 0, hunch: 1, jaw: 1 }); Object.assign(m.pose, m.goal); m.eyeK = 1; m.look = e.clone(); }, .45); this.light(); audio.play('sting', { vol: 1 }); audio.play('shriek', { pos: m.headPos(), vol: 1.2, ref: 4 }); p.addShake(1); p.kick = 8; p.panic = 1; await two.glance(s, .12, m.headPos()); await s.wait(.75); await this.dark(s, '', () => { m.show(false); g.dir.vanish(); }, .4); for (const r of up.rows) this.wave(r); await s.wait(.5); this.light(); this.lamps('coats', true); }
      else { up.coatCog.position.copy(u.at); up.coatCog.visible = true; await two.take(s, up.coatCog, 'Brass cog'); }
      this.scene = ''; this.melt(); g.state = 'play'; g.dir.active = true; g.dir.grace = 15; if (n === 4) { two.solved('coats'); await s.wait(2.4); this.lamps('coats', false); audio.play('breath', { i: 1, vol: .6 }); for (const r of up.rows) this.wave(r); await s.wait(6); this.lamps('coats', true); } });
  }
  // something brushes along a row of coats
  wave(row) { if (this.sway.some(q => q.row === row)) return; const d = Math.random() < .5 ? 1 : -1; this.sway.push({ row, d, z: d > 0 ? row.a - .6 : row.b + .6, n: 0 }); }
  stepCoats(dt, room) {
    if (room === 'coats' && !this.two.s.coats && !this.scene) { this.swayT -= dt; if (this.swayT < 0) { this.swayT = rr(7, 13); const x = this.g.player.pos.x, l = up.rows.filter(r => Math.abs(r.x - x) < 2.4); if (l.length) this.wave(l[Math.floor(Math.random() * l.length)]); } }
    this.sway = this.sway.filter(q => { q.z += q.d * dt * 3.4; q.n -= dt; if (q.n < 0) { q.n = .24; audio.play('step_carpet', { pos: V(q.row.x, 1.2, q.z), vol: .55, ref: 1.6, rate: .8 }); } const over = q.d > 0 ? q.z > q.row.b + 1.6 : q.z < q.row.a - 1.6; q.row.list.forEach((c, i) => { const w = c.z - q.z; hangCoat(q.row, i, over ? 0 : Math.exp(-w * w * 3) * .42 * q.d); }); q.row.m.instanceMatrix.needsUpdate = true; return !over; });
  }

  // ---------- the halls ----------
  stepHalls(dt, room) {
    const g = this.g, two = this.two, s = two.s, p = g.player, calm = g.dir.state === 'gone' && !two.busy && !two.hold && !this.scene && !this.awake; if (!calm) return;
    if (room === 'north' && p.pos.z < -5.2 && !s.n1) { s.n1 = 1; const w = up.roller; g.S.run(async q => { const l = audio.loop('L_wheel', { pos: w.position, ref: 3, bus: 'sfx' }); l.vol(1.1, .1); audio.play('creak', { pos: w.position, vol: 1 }); let n = 0; await q.tween(5.2, k => { w.position.z = lerp(-20.3, Math.min(-10.4, p.pos.z - 1.6), k); w.position.x = 80.5 + Math.sin(k * 7) * .10; w.rotation.y = Math.sin(k * 9) * .10; l.move(w.position); if (k > n) { n += .16; audio.play('creak', { pos: w.position, vol: .7, rate: 1.4 }); } }, ease.out); l.stop(.3); p.panic = 1; await q.wait(.8); audio.play('breath', { pos: w.position, vol: 1, ref: 1.4 }); }); }
    else if (room === 'south' && p.pos.z > 4.4 && !s.s1) { s.s1 = 1; const m = g.mo; g.S.run(async q => { await this.dark(q, 'south', () => { m.show(true); m.place(80.5, 0, 20.2, Math.PI); Object.assign(m.goal, { crawl: 0, hunch: .2, jaw: .1 }); Object.assign(m.pose, m.goal); m.eyeK = 1; g.dir.state = 'walk'; g.dir.rattle = 9; }, .25); this.light(); this.lamps('south', true); /* it just stands there in front of the window, for long enough that you're sure */ await q.until(() => g.dir.state !== 'walk' || p.pos.z > 11, 2.8); if (g.dir.state === 'walk' && g.state === 'play') g.dir.flee(); }); audio.play('hum', { pos: V(80.5, 2, 20), vol: 1.2, ref: 6, wet: .8 }); audio.play('boom', { vol: .4 }); p.panic = .8; }
    else if (room === 'gallery' && s.toys && !s.echo) { s.echo = 1; g.S.run(async q => { await q.wait(1.6); if (g.state !== 'play') return; const d = doors.uPlay; for (const n of ['A4', 'E5', 'A4', 'C5']) { audio.play('box_' + n, { pos: V(65, 1.2, -7), vol: 1.6, exact: true, ref: 4, wet: 1, rate: .5 }); await q.wait(.7); } d.fast = true; d.target = 0; await q.wait(.15); d.fast = false; audio.play('slam', { pos: d.pos, vol: .9 }); p.panic = 1; }); }
    else if (HALLS.includes(room) && !s.woke && two.cogs >= 4) this.wake();
  }
  // half the cogs are gone, and it knows
  wake() {
    const g = this.g, two = this.two; two.s.woke = 1; this.black = 1; g.S.run(async s => { audio.play('growl', { vol: 1.2, rate: .55 }); audio.play('boom', { vol: 1 }); g.player.addShake(.8); await s.wait(.9); for (const b of up.bulbs) { b.l.on = false; b.m.color.setRGB(.07, .045, .03); } audio.play('spark', { vol: .8 }); audio.play('clickoff', { vol: 1, rate: .5 }); const h = two.toy; for (const l of W.awake) { h.speak(l[2] * .7); g.say(['MR. BUTTONS', l[1], l[2]]); await s.line(l[2] + .2); } g.dir.grace = 0; await s.wait(2.8); this.send(20); await s.wait(16); this.black = 0; two.lights(!!two.s.power, s); two.save(); two.tell(); });
  }
  step(dt, t, room) { this.stepParty(dt, t, room); if (this.g.state !== 'play') { if (this.sway.length) this.stepCoats(dt, room); return; } this.stepSheets(dt, room); this.stepCoats(dt, room); if (this.two.s.met) this.stepHalls(dt, room); }
}
const _a = V();
