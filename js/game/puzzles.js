// The four puzzles on the top floor. Each one leans you in close and lets you click the real thing (or use A, D and E).
import * as THREE from 'three';
import { hud, $ } from '../ui/hud.js';
import { audio } from '../audio/audio.js';
import { input } from '../engine/input.js';
import { ease } from './script.js';
import { STORY } from './story.js';
import { makeBoard } from './board.js';
import { up, SAFE, TIME } from '../world/upstairs.js';
import { calm } from '../engine/calm.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), lerp = (a, b, t) => a + (b - a) * t, W = STORY.two;

class Closeup { // o: root, eye, look, items(), press(item), hint, wide (how many in a row), fov
  constructor(two) { this.two = two; this.g = two.g; this.on = false; this.busy = false; }
  get done() { return !!this.two.s[this.key]; }
  open() {
    if (this.on) return; const g = this.g, p = g.player, cam = g.cam, P = g.P; this.on = this.busy = true; Closeup.now = this; g.state = 'puzzle'; g.scripted = true; p.control = false; p.vel.set(0, 0, 0); g.dir.vanish(); g.focusLock = true; hud.prompt(''); hud.show('#hud', false); hud.objective('', '', false, .1);
    this.root.updateMatrixWorld(true); const a = cam.position.clone(), q0 = cam.quaternion.clone(), b = this.root.localToWorld(this.eye.clone()), look = this.root.localToWorld(this.look.clone()), q1 = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(b, look, V(0, 1, 0))), d = b.distanceTo(look); this.back = [a, q0]; p.fov = this.fov * (cam.aspect < 1.5 ? 1.18 : 1); g.key.color.set(0xffdcb0); g.key.distance = 4;
    g.S.run(async s => { await s.tween(.8, k => { cam.position.lerpVectors(a, b, k); cam.quaternion.slerpQuaternions(q0, q1, k); p.vm.position.y = -.5 * k; g.key.position.copy(b).add(_v.set(0, .35, 0)); g.key.intensity = k * (this.lamp ?? .8); P.focus = lerp(P.focus, d, k); P.focusRange = 1.4; P.dof = lerp(P.dof, .22, k); }); await this.ready?.(s); if (this.done) return; g.freeMouse(true); g.qteKey = c => this.keyed(c); $('#puzzle p').textContent = this.hint; $('#puzzle .pips').innerHTML = ''; $('#z-hint').hidden = !this.two.s.met; $('#puzzle').classList.add('on'); this.sel = -1; this.busy = false; this.begin?.(); });
  }
  // he whispers a hint, even from the next room
  ask() { if (!this.on || this.busy) return; const l = this.two.hint(this.key); this.two.toy.speak(l[2] * .7); audio.play('toy', { vol: .4, wet: .8 }); this.g.say(['MR. BUTTONS', l[1], l[2]]); }
  keyed(c) { if (c === 'KeyQ' || c === 'Escape') return this.leave(); if (c === 'KeyH') return this.ask(); if (this.busy) return; const n = this.items.length, w = this.wide || n, m = { KeyA: -1, ArrowLeft: -1, KeyD: 1, ArrowRight: 1, KeyW: -w, ArrowUp: -w, KeyS: w, ArrowDown: w }[c]; if (m) { this.sel = this.sel < 0 ? 0 : Math.max(0, Math.min(n - 1, this.sel + m)); this.mark(); } else if ((c === 'KeyE' || c === 'Space' || c === 'Enter') && this.sel >= 0) this.press(this.items[this.sel]); }
  at(e) { _n.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); _r.setFromCamera(_n, this.g.cam); const h = _r.intersectObjects(this.items, true)[0]; if (!h) return null; let o = h.object; while (o && !this.items.includes(o)) o = o.parent; return o; }
  mark() { const r = Closeup.ring ??= (() => { const q = new THREE.Mesh(new THREE.RingGeometry(.93, 1, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.15, .6), transparent: true, opacity: .9, depthTest: false, depthWrite: false })); q.renderOrder = 20; this.g.scene.add(q); return q; })(); const it = this.items[this.sel]; r.visible = !!it; if (!it) return; it.getWorldPosition(r.position); r.position.y += it.userData.lift || 0; r.scale.setScalar(it.userData.ring || .1); r.quaternion.copy(this.g.cam.quaternion); }
  shut() { $('#puzzle').classList.remove('on'); this.g.qteKey = null; if (Closeup.ring) Closeup.ring.visible = false; }
  leave() { if (!this.on || this.busy) return; this.busy = true; this.shut(); this.quit?.(); this.g.S.run(s => this.stepBack(s)); this.g.freeMouse(false); }
  async stepBack(s, quiet) { const g = this.g, p = g.player, cam = g.cam, a = cam.position.clone(), q = cam.quaternion.clone(), [b, q1] = this.back, k0 = g.key.intensity; p.fov = g.wide(); await s.tween(.55, k => { cam.position.lerpVectors(a, b, k); cam.quaternion.slerpQuaternions(q, q1, k); p.vm.position.y = -.5 * (1 - k); g.key.intensity = k0 * (1 - k); }); p.vm.position.y = 0; g.key.intensity = 0; g.key.distance = 3; g.focusLock = false; g.scripted = false; p.control = true; g.state = 'play'; g.dir.grace = Math.max(g.dir.grace, 7); hud.show('#hud', true); g.live(); this.on = this.busy = false; Closeup.now = null; }
  // solved: let go of the mouse, play the ending, step back
  win(scene) { const g = this.g; this.busy = true; this.shut(); g.freeMouse(false, true); hud.show('#bars', true); g.S.run(async s => { await scene(s); hud.show('#bars', false); await this.stepBack(s); await this.two.solved(this.key); }); }
  // wipe any half-finished state (after dying, or loading a save)
  static drop() { const n = Closeup.now; if (n) { n.on = n.busy = false; n.shut(); n.quit?.(); } Closeup.now = null; $('#puzzle')?.classList.remove('on'); }
}
Closeup.now = null; Closeup.ring = null;
export { Closeup };

// 1. THE FUSE BOARD. Turn the squares until the fire reaches both lamps
export class Fuse extends Closeup {
  constructor(two) { super(two); this.key = 'power'; this.root = up.fuse; this.eye = V(.02, .04, 1.42); this.look = V(0, 0, 0); this.fov = 46; this.hint = W.puzzle.fuse; this.items = up.fuse.userData.tiles; this.wide = 4; this.lamp = .9; }
  ports(q) { let p = q.userData.ports; for (let i = 0; i < ((q.userData.turn % 4) + 4) % 4; i++) p = ((p << 1) | (p >> 3)) & 15; return p; }
  // follow the fire from the left side and see which squares it gets to
  flow() { const T = this.items, live = new Set(), go = [[1, 0, 8]], ends = [false, false]; while (go.length) { const [r, c, from] = go.pop(); if (c === 4) { if (r === 0) ends[0] = true; if (r === 3) ends[1] = true; continue; } const q = T[r * 4 + c]; if (r < 0 || r > 3 || c < 0 || !q) continue; const p = this.ports(q); if (!(p & from) || live.has(q)) continue; live.add(q); if (p & 1) go.push([r - 1, c, 4]); if (p & 2) go.push([r, c + 1, 8]); if (p & 4) go.push([r + 1, c, 1]); if (p & 8) go.push([r, c - 1, 2]); } return [live, ends]; }
  show() { const [live, ends] = this.flow(); this.items.forEach(q => { q.userData.live = live.has(q) ? 1 : 0; }); up.fuse.userData.ends.forEach((e, i) => { ends[i] ? e.material.color.setRGB(.4, 2.6, .6) : e.material.color.setRGB(1.1, .05, .03); }); return ends[0] && ends[1]; }
  set(solved) { const B = makeBoard(this.two.s.seed), maps = up.fuse.userData.maps; this.items.forEach((q, i) => { const u = q.userData, b = B[i]; u.ports = b.kind; [u.face.map, u.face.emissiveMap] = maps[b.kind]; u.good = b.good; u.turn = solved ? b.good : b.turn; q.rotation.z = -u.turn * Math.PI / 2; }); this.lit = 0; this.show(); }
  press(q) { q.userData.turn++; audio.play('metal', { pos: up.fuse.position, vol: .35, rate: 1.6 }); audio.play('clickoff', { vol: .4 }); const n = this.lit || 0, ok = this.show(); this.lit = this.items.filter(t => t.userData.live).length; if (this.lit > n) audio.play('spark', { pos: up.fuse.position, vol: .5 }); if (ok) this.win(async s => { await s.wait(.5); audio.play('spark', { pos: up.fuse.position, vol: 1 }); this.g.player.addShake(.3); audio.play('boom', { vol: .6 }); await s.wait(.5); this.two.lights(true, s); await s.wait(1.4); }); }
  step(dt, t) { for (const q of this.items) { const w = -q.userData.turn * Math.PI / 2; q.rotation.z += (w - q.rotation.z) * Math.min(1, dt * 16); const u = q.userData, k = u.face.emissiveIntensity; u.face.emissiveIntensity = k + ((u.live ? 1.7 + Math.sin(t * 23 + u.r * 3 + u.c * 5) * (calm.on ? 0 : .35) : 0) - k) * Math.min(1, dt * 10); } }
}

// 2. THE SINGING TOYS. They light up in an order. Give it back to them
export class Toys extends Closeup {
  constructor(two) { super(two); this.key = 'toys'; this.root = up.toys[0].parent; this.eye = V(65, 1.62, -6.55); this.look = V(65, 1.22, -8.8); this.fov = 50; this.hint = W.puzzle.toys; this.items = up.toys; this.lamp = .5; this.level = 0; }
  sing(i, vol = 1) { const u = up.toys[i].userData; u.hot = 1; audio.play('box_' + u.note, { pos: up.toys[i].position, vol: vol * 1.3, exact: true, ref: 2.4, wet: .6 }); audio.play('toy', { i: i % 6, pos: up.toys[i].position, vol: .35, rate: [1.5, .62, .9, .5][i] }); }
  make() { const n = 3 + this.level; this.song = []; for (let i = 0; i < n; i++) { let k; do k = Math.floor(Math.random() * 4); while (i > 1 && k === this.song[i - 1] && k === this.song[i - 2]); this.song.push(k); } }
  begin() { this.level = this.level || 0; this.make(); this.play(); }
  play() { this.busy = true; this.n = 0; const id = this.run = (this.run || 0) + 1; this.pips(); this.g.S.run(async s => { await s.wait(.7); for (const i of this.song) { if (id !== this.run || !this.on) return; this.sing(i); await s.wait(.62 - this.level * .07); } if (id === this.run && this.on) this.busy = false; }); }
  pips() { $('#puzzle .pips').innerHTML = this.song.map((_, i) => `<i class="${i < this.n ? 'y' : ''}"></i>`).join(''); }
  press(q) { const i = q.userData.i; this.sing(i); if (i !== this.song[this.n]) { this.busy = true; const g = this.g; this.miss = (this.miss || 0) + 1; for (const t of up.toys) t.userData.hot = 0; audio.play('joint', { vol: .7, pos: up.stage }); audio.play('box_A4', { pos: up.stage, rate: .4, vol: 1, exact: true }); g.player.addShake(.2); g.say(W.say.wrong); this.two.toy.speak(1.4); g.S.run(async s => { await s.wait(1.6); if (this.on) this.play(); }); return; }
    this.n++; this.pips(); if (this.n < this.song.length) return; this.level++; if (this.level < 3) { this.busy = true; this.g.S.run(async s => { await s.wait(.5); audio.play('chime', { vol: .3 }); await s.wait(.6); if (this.on) { this.make(); this.play(); } }); return; }
    this.win(async s => { await s.wait(.6); for (const i of [0, 1, 2, 3, 2, 3]) { this.sing(i, .8); await s.wait(.16); } await s.wait(.5); audio.play('step_carpet', { pos: up.stage, vol: 1 }); up.toyCog.visible = true; await s.tween(1.2, k => this.part(k)); await s.wait(.3); await this.two.take(s, up.toyCog, 'Brass cog'); }); }
  part(k) { for (const c of up.curtain) { c.scale.x = 1 - k * .72; c.position.x = c.userData.x + c.userData.s * k * .34; } }
  quit() { this.run = (this.run || 0) + 1; $('#puzzle .pips').innerHTML = ''; }
  set(solved) { this.level = 0; this.part(solved ? 1 : 0); up.toyCog.visible = false; for (const t of up.toys) t.userData.hot = 0; }
  step(dt) { for (const t of up.toys) { const u = t.userData; u.hot = Math.max(0, (u.hot || 0) - dt * 2.4); const k = u.hot * u.hot * (3 - 2 * u.hot); u.lamp.emissiveIntensity = k * 2.6; u.l.power = k * 5; u.hop.position.y = .055 + Math.sin(Math.min(1, (1 - u.hot) * 2.2) * Math.PI) * .07 * (u.hot > 0 ? 1 : 0); u.hop.rotation.z = Math.sin(u.hot * 9) * .12 * k; } }
}

// 3. THE BIG CLOCK. Set it to the moment it stopped
export class Clock extends Closeup {
  constructor(two) { super(two); this.key = 'clock'; this.root = up.clock; this.eye = V(0, 1.98, 1.72); this.look = V(0, 1.98, 0); this.fov = 48; this.hint = W.puzzle.clock; this.items = up.clock.userData.knobs; this.lamp = .9; this.h = 12; this.m = 0; this.sh = 12; this.sm = 0; this.spin = [0, 0]; }
  press(q) { const i = q.userData.i; this.spin[i]++; if (i) this.m += 5; else this.h++; audio.play('tick', { vol: 1, i, exact: true }); audio.play('metal', { vol: .25, rate: 1.8 }); clearTimeout(this.wait); const id = this.stamp = (this.stamp || 0) + 1; if (this.h % 12 === TIME[0] % 12 && this.m % 60 === TIME[1]) this.g.S.run(async s => { await s.wait(.9); if (id === this.stamp && this.on && !this.busy) this.strike(); }); }
  strike() { const U = up.clock.userData; this.win(async s => { for (let i = 0; i < 4; i++) { audio.play('gong', { pos: up.clock.position, vol: 1.1, ref: 4, exact: true }); this.g.player.addShake(.14); await s.wait(.85); } const cam = this.g.cam, a = cam.position.clone(), q0 = cam.quaternion.clone(), b = up.clock.localToWorld(V(0, 1.15, 1.45)), q1 = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(b, up.clock.localToWorld(V(.05, .62, 0)), V(0, 1, 0))); await s.tween(.7, k => { cam.position.lerpVectors(a, b, k); cam.quaternion.slerpQuaternions(q0, q1, k); }); up.clockCog.visible = true; audio.play('door_open', { pos: up.clock.position, vol: .8, rate: 1.3 }); await s.tween(.8, k => { U.door.rotation.y = -k * 1.7; }, ease.out); await s.wait(.3); await this.two.take(s, up.clockCog, 'Brass cog'); }); }
  set(solved) { const U = up.clock.userData; this.h = this.sh = solved ? TIME[0] : 12; this.m = this.sm = solved ? TIME[1] : 0; U.door.rotation.y = solved ? -1.7 : 0; up.clockCog.visible = false; this.spin = [0, 0]; this.stamp = (this.stamp || 0) + 1; }
  step(dt, t) { const U = up.clock.userData, k = Math.min(1, dt * 11); this.sh += (this.h - this.sh) * k; this.sm += (this.m - this.sm) * k; U.hr.rotation.z = -(this.sh + (this.sm % 60) / 60) * Math.PI / 6; U.mn.rotation.z = -this.sm * Math.PI / 30 + (this.done ? 0 : Math.sin(t * 9) * .004); U.knobs.forEach((q, i) => { q.rotation.z += (-this.spin[i] * Math.PI / 6 - q.rotation.z) * k; }); U.pend.rotation.z = this.done ? Math.sin(t * 2.6) * .16 : 0; }
}

// 4. THE SAFE. Four numbers that only show in the dark
export class Safe extends Closeup {
  constructor(two) { super(two); this.key = 'safe'; this.root = up.safe; this.eye = V(0, .06, 1.02); this.look = V(0, .04, 0); this.fov = 40; this.hint = W.puzzle.safe; this.items = up.safe.userData.dials; this.lamp = .6; }
  begin() { if (!this.told) { this.told = true; this.g.say(W.say.safe); } }
  press(q) { q.userData.n++; audio.play('tick', { vol: 1, i: 1, rate: 1.3 }); audio.play('metal', { vol: .2, rate: 2 }); if (this.items.map(d => d.userData.n % 10).join('') === SAFE) this.win(async s => { await s.wait(.5); audio.play('metal', { vol: 1, rate: .6, pos: up.safe.position }); audio.play('clickoff', { vol: 1, rate: .5 }); await s.wait(.4); up.safeCog.visible = true; audio.play('door_open', { pos: up.safe.position, vol: 1, rate: .7 }); await s.tween(1.1, k => { up.safe.userData.door.rotation.y = -k * 1.9; }, ease.io); await s.wait(.3); await this.two.take(s, up.safeCog, 'Brass cog'); }); }
  set(solved) { up.safe.userData.door.rotation.y = solved ? -1.9 : 0; up.safeCog.visible = false; this.items.forEach((d, i) => { d.userData.n = solved ? +SAFE[i] : 0; }); }
  step(dt) { for (const d of this.items) { const w = d.children[0], u = d.userData; u.a = (u.a ?? u.n) + (u.n - (u.a ?? u.n)) * Math.min(1, dt * 14); w.rotation.set(ROLL + u.a * Math.PI / 5, 0, Math.PI / 2, 'XYZ'); } }
}
const ROLL = Math.PI / 10; // so that 0 faces you when a dial hasn't been touched
const _n = new THREE.Vector2(), _r = new THREE.Raycaster(), _v = V();
export function wirePuzzles() { const el = $('#puzzle'); el.addEventListener('pointerdown', e => { const n = Closeup.now; if (!n || n.busy || e.target.closest('button')) return; const q = n.at(e); if (q) { n.sel = -1; n.mark(); n.press(q); } }); el.addEventListener('pointermove', e => { const n = Closeup.now; if (!n || input.touch) return; el.style.cursor = !n.busy && n.at(e) ? 'pointer' : 'default'; }); hud.on('#z-leave', () => Closeup.now?.leave()); hud.on('#z-hint', () => Closeup.now?.ask()); }
