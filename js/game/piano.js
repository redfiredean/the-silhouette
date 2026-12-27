// The piano puzzle. Find both halves of the song, play it, and the piano gives something back.
import * as THREE from 'three';
import { hud, $ } from '../ui/hud.js';
import { audio } from '../audio/audio.js';
import { STORY } from './story.js';
import { ease } from './script.js';
import { NOTES, TUNE } from '../world/tune.js';
import { special, practicals } from '../world/props.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), lerp = (a, b, t) => a + (b - a) * t;

export class PianoGame {
  constructor(game) {
    this.g = game; this.on = false; this.rig = special.pianoRig; this.at = 0; this.misses = 0; const row = $('#piano .keys'); [...NOTES].forEach((l, i) => { const b = document.createElement('button'); b.textContent = l; b.setAttribute('aria-label', 'Play ' + l); b.addEventListener('pointerdown', e => { e.preventDefault(); audio.unlock(); this.play(i); }); row.append(b); });
    $('#piano .pips').innerHTML = '<i></i>'.repeat(TUNE.length); hud.on('#p-leave', () => this.leave());
  }
  world(x, y, z) { return this.rig.g.localToWorld(V(x, y, z)); }
  get both() { return this.g.found.has('song0') && this.g.found.has('song1'); }
  pips() { [...$('#piano .pips').children].forEach((e, i) => e.classList.toggle('y', i < this.at)); }
  // put the piano back how it should be: at the start, or after loading a save
  reset() { const R = this.rig, s = this.g.solved; this.on = false; this.at = this.misses = 0; $('#piano').classList.remove('on', 'song'); R.halves.forEach(h => { h.visible = s; }); R.lid.rotation.x = s ? -1.25 : 0; R.hole.visible = s; for (let i = 0; i < 7; i++) R.set(i, 0); }
  open() {
    const g = this.g, p = g.player, cam = g.cam, P = g.P; if (this.on) return; this.on = true; this.busy = true; g.state = 'piano'; g.scripted = true; p.control = false; p.vel.set(0, 0, 0); g.dir.vanish(); g.focusLock = true; hud.prompt(''); hud.show('#hud', false); hud.objective('', '', false, .1); const a = cam.position.clone(), q0 = cam.quaternion.clone(), b = this.world(-.02, 1.27, .74), look = this.world(-.02, .885, .01), q1 = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(b, look, V(0, 1, 0))); this.back = [a, q0]; p.fov = innerHeight < 480 ? 36 : 42; g.key.color.set(0xffdcb0); this.at = 0; this.pips();
    g.S.run(async s => { audio.play('wood', { vol: .3 }); await s.tween(.9, k => { cam.position.lerpVectors(a, b, k); cam.quaternion.slerpQuaternions(q0, q1, k); p.vm.position.y = -.5 * k; g.key.position.copy(this.world(-.25, 1.45, .55)); g.key.intensity = k * .55; P.focus = lerp(P.focus, .78, k); P.focusRange = 1.1; P.dof = lerp(P.dof, .3, k); });
      // set the music on the stand
      if (!g.solved) for (const i of [0, 1]) { const h = this.rig.halves[i]; if (!g.found.has('song' + i) || h.visible) continue; h.visible = true; audio.play('paper', { vol: .6 }); const y = h.position.y; await s.tween(.4, k => { h.position.y = y + .16 * (1 - k); }, ease.out); }
      g.freeMouse(true); g.qteKey = c => this.key(c); $('#piano').classList.add('on'); $('#piano').classList.toggle('song', this.both && !g.solved); this.busy = false; const n = +g.found.has('song0') + +g.found.has('song1'); if (!g.solved && n < 2) g.say(STORY.hints[n ? 'halfSong' : 'noSong']); });
  }
  key(c) { if (c === 'KeyQ' || c === 'Escape') return this.leave(); const i = c.startsWith('Key') ? NOTES.indexOf(c[3]) : -1; if (i >= 0) this.play(i); }
  sound(i, vol = .9) { audio.play('pkey', { i, exact: true, vol, pos: this.world(-.2, .8, 0), ref: 2, wet: .7 }); this.rig.set(i, 1); clearTimeout(this['t' + i]); this['t' + i] = setTimeout(() => this.rig.set(i, 0), 210); }
  play(i) {
    if (!this.on || this.busy) return; this.sound(i); const b = $('#piano .keys').children[i]; b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); if (!this.both || this.g.solved) return;
    const l = NOTES[i]; if (l === TUNE[this.at]) { this.at++; this.pips(); if (this.at === TUNE.length) this.win(); return; }
    const had = this.at; this.at = l === TUNE[0] ? 1 : 0; this.pips(); if (had < 2) return; // a wrong note: the room does not like it
    this.misses++; audio.play('pkey', { i: 0, rate: .27, exact: true, vol: .8, wet: 1 }); audio.play('joint', { vol: .5, pos: this.world(0, 1.1, -.2), delay: .15 }); this.g.player.addShake(.25); for (const q of practicals) if (q.room === 'parlor') { q.dim = .2; setTimeout(() => { q.dim = 1; }, 420); } $('#piano .pips').animate([{ transform: 'translateX(-7px)' }, { transform: 'translateX(6px)' }, { transform: 'none' }], 220); if (this.misses % 3 === 0) audio.play('breath', { pos: this.g.behind(1.2, 1.6), vol: 1, ref: 1.2, delay: .7 });
  }
  win() { // the piano plays it back to you by itself, faster, and then the top flies open
    const g = this.g, R = this.rig; this.busy = true; g.qteKey = null; $('#piano').classList.remove('on'); g.freeMouse(false, true); hud.show('#bars', true);
    g.S.run(async s => { const cam = g.cam, lamps = practicals.filter(q => q.room === 'parlor' && q.kind !== 'fire'); await s.wait(1.0); for (const q of lamps) q.dim = .3; for (let k = 0; k < TUNE.length; k++) { this.sound(NOTES.indexOf(TUNE[k]), .8); await s.wait(.33 - k * .012); } await s.wait(.55); audio.play('joint', { vol: 1, pos: this.world(0, 1.2, -.15) }); await s.wait(.35);
      const p0 = cam.position.clone(), q0 = cam.quaternion.clone(), p1 = this.world(-.05, 1.62, .78), q1 = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(p1, this.world(.04, 1.34, -.06), V(0, 1, 0))); s.tween(.55, k => { cam.position.lerpVectors(p0, p1, k); cam.quaternion.slerpQuaternions(q0, q1, k); g.P.focus = .85; }); await s.wait(.38);
      g.solved = true; g.placeKeys(); const key = g.keyObj.nursery, end = key.position.clone(), er = key.rotation.clone(), from = V(.015, 1.20, -.15); key.position.copy(from); R.hole.visible = true; audio.play('bash', { vol: .7, pos: this.world(0, 1.2, -.15), i: 1 }); audio.play('pkey', { i: 0, rate: .4, exact: true, vol: .7 }); g.player.addShake(.45); s.tween(.16, k => { R.lid.rotation.x = -1.42 * k; }, ease.out).then(() => s.tween(.3, k => { R.lid.rotation.x = -1.42 + .17 * k; }));
      await s.tween(.78, k => { key.position.lerpVectors(from, end, k); key.position.y += Math.sin(k * Math.PI) * .30; key.rotation.set(er.x + (1 - k) * 15, er.y + (1 - k) * 9, er.z); }, ease.lin); audio.play('metal', { vol: .7, pos: this.world(0, 1.27, 0), rate: 1.5 }); await s.tween(.24, k => { key.position.y = end.y + Math.sin(k * Math.PI) * .035; }, ease.lin); audio.play('metal', { vol: .35, pos: this.world(0, 1.27, 0), rate: 1.7 }); key.position.copy(end); key.rotation.copy(er); for (const q of lamps) q.dim = 1; g.save(); await s.wait(.7);
      hud.show('#bars', false); await this.stepBack(s); g.say(STORY.hints.popped); audio.startBox(special.musicbox.position.clone()); /* the nursery answers */ g.tell(); });
  }
  leave() { if (!this.on || this.busy) return; this.busy = true; $('#piano').classList.remove('on'); this.g.qteKey = null; this.g.S.run(s => this.stepBack(s)); this.g.freeMouse(false); }
  async stepBack(s) { const g = this.g, p = g.player, cam = g.cam, a = cam.position.clone(), q = cam.quaternion.clone(), [b, q1] = this.back; p.fov = g.wide(); await s.tween(.6, k => { cam.position.lerpVectors(a, b, k); cam.quaternion.slerpQuaternions(q, q1, k); p.vm.position.y = -.5 * (1 - k); g.key.intensity = .55 * (1 - k); }); p.vm.position.y = 0; g.key.intensity = 0; g.focusLock = false; g.scripted = false; p.control = true; g.state = 'play'; g.dir.grace = Math.max(g.dir.grace, 7); hud.show('#hud', true); g.live(); this.on = this.busy = false; }
}
