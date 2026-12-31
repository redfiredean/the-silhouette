// The people in the waiting room. They breathe, but nobody is home. They follow light, slowly, like moths.
// Every body is the same few parts drawn many times over (15 of each at once), which is a lot faster than 15 separate people
import * as THREE from 'three';
import { limb } from '../world/officers.js';
import { groups } from '../world/mansion.js';
import { audio } from '../audio/audio.js';
import { findPath } from '../engine/nav.js';
import { pushOut, lineClear } from '../engine/physics.js';
import { SEATS, und, number } from '../world/under.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), near = a => Math.atan2(Math.sin(a), Math.cos(a)), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const SKIN = new THREE.Color(1.5, 1.45, 1.35), CLOTH = [[1, 1, 1], [5, 2.6, 1.0], [3.2, 3.0, 2.2], [1.8, 2.2, 1.2], [5.5, 1.1, .8], [2.6, 2.2, 1.6]].map(c => new THREE.Color(...c)); // the first one is police blue
const COPS = [2, 8, 13];
export class Crowd {
  constructor() {
    const g = this.g = groups.wait, n = SEATS.length; this.parts = {}; const kinds = { hips: [0], trunk: [0], head: [0], upper: [0, 1], fore: [0, 1], hand: [1, 0], thigh: [0, 1], shin: [0, 1], boot: [0, 1] };
    for (const k in kinds) kinds[k].forEach((mirror, i) => { const src = limb(k, !!mirror, k === 'head' ? .10 : .22), m = new THREE.InstancedMesh(src.geometry, src.material, n); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; g.add(m); this.parts[k + i] = m; }); const bs = limb('badge', false, .2); this.badge = new THREE.InstancedMesh(bs.geometry, bs.material, COPS.length); this.badge.frustumCulled = false; g.add(this.badge);
    this.p = SEATS.map(([x, z], i) => { // the joints. 0,0,0 is the floor under them
      const J = {}, j = (name, up, x = 0, y = 0, z = 0) => { const q = new THREE.Group(); q.position.set(x, y, z); q.rotation.order = 'YXZ'; up.add(q); return J[name] = q; }, root = new THREE.Group(); g.add(root); const h = j('hips0', root), t = j('trunk0', h, 0, .058, -.010); j('head0', t, 0, .598, .022); [1, -1].forEach((s, k) => { const a = j('upper' + k, t, s * .170, .450, -.024), f = j('fore' + k, a, 0, -.308, 0); j('hand' + k, f, 0, -.246, 0); const l = j('thigh' + k, h, s * .108, -.028, .008), c = j('shin' + k, l, 0, -.436, 0); j('boot' + k, c, 0, -.384, .004); });
      const card = number(.036, .058, und.atlas); card.position.set(.0, .30, .137); card.rotation.set(-.10, 0, .05); t.add(card); const c = COPS.includes(i) ? CLOTH[0] : CLOTH[1 + i * 7 % 5]; for (const k in this.parts) this.parts[k].setColorAt(i, /head|hand/.test(k) ? SKIN : c);
      return { i, J, root, card, seat: [x, z], tall: .95 + (i * 37 % 11) * .010, t: i * 1.7 }; }); this.reset();
  }
  // everybody back in their chair, looking straight ahead
  reset() { this.awake = false; this.touch = 0; this.turned = 0; this.snd = 1; this.bump = 0; for (const p of this.p) { Object.assign(p, { x: p.seat[0] - .02, z: p.seat[1], yaw: Math.PI / 2, up: 0, want: 0, w: 0, ph: p.i, hx: .18, hy: ((p.i * 53) % 7 - 3) * .03, hz: ((p.i * 29) % 5 - 2) * .05, look: false, reach: 0, lost: 0, re: p.i * .07, path: null, on: false, off: 0, kx: 0, kz: 0, hold: 0, hop: 0, done: false /* or you could never search them again after dying */ }); } this.pose(0); }
  deal(first) { const a = first.filter(Boolean); this.p.forEach((p, i) => { p.no = a[i]; p.card.userData.set(p.no); }); }
  // where someone's neck and face are
  neck(p, o = V()) { return p.J.trunk0.getWorldPosition(o).add(_a.set(Math.sin(p.yaw) * .12, .42 * p.tall, Math.cos(p.yaw) * .12)); } face(p, o = V()) { return p.J.head0.getWorldPosition(o).add(_a.set(0, .08, 0)); }
  // turn a head to look at e. most: how far a neck goes
  aim(p, e, k = 1, most = 2.5) { p.J.head0.getWorldPosition(_b); const dx = e.x - _b.x, dy = e.y - _b.y - .06, dz = e.z - _b.z; p.hy += (clamp(near(Math.atan2(dx, dz) - p.yaw), -most, most) - p.hy) * k; p.hx += (clamp(-Math.atan2(dy, Math.hypot(dx, dz)), -.7, .5) - .16 - p.hx) * k; }
  step(dt, t, o) { // o: eye, pos, vel, lit, home (are you in the room?), shoved (you pushed somebody)
    let hot = 99; if (this.awake) {
      this.bump -= dt; this.snd -= dt; for (const p of this.p) { if (!p.on) continue; p.up = Math.min(1, p.up + dt * 1.4); const dx = o.pos.x - p.x, dz = o.pos.z - p.z, d = Math.hypot(dx, dz); p.off = Math.max(0, p.off - dt); if (!p.off) hot = Math.min(hot, d); /* somebody you just shoved can't grab you */ if (o.lit) { p.lost = 0; p.last = V(o.pos.x, 0, o.pos.z); } else p.lost += dt; let v = 0;
        const to = p.lost < .5 ? p.last : null; if (to && p.up > .7) { const q = V(p.x, .5, p.z), ld = Math.hypot(to.x - p.x, to.z - p.z); p.re -= dt; if (p.re < 0 && !this.busy) { p.re = .8 + (p.i % 5) * .07; this.busy = true; p.path = lineClear(q, _c.set(to.x, .5, to.z), false) ? null : findPath({ x: p.x, z: p.z, y: 0 }, to); p.path?.shift(); }
          let tx = to.x, tz = to.z; while (p.path?.length && Math.hypot(p.path[0].x - p.x, p.path[0].z - p.z) < .22) p.path.shift(); if (p.path?.length) { tx = p.path[0].x; tz = p.path[0].z; } const ax = tx - p.x, az = tz - p.z, l = Math.hypot(ax, az) || 1, stop = .56; if (ld > stop && !p.off) { v = .56 + (p.i % 4) * .05; const m = Math.min(ld - stop, v * dt); p.x += ax / l * m; p.z += az / l * m; } p.yaw += near(Math.atan2(ax, az) - p.yaw) * Math.min(1, dt * 2.6); }
        if (!o.soft) {
          // walk into somebody and they stagger out of your way, so they can crowd you but never wall you in
          const sp = Math.hypot(o.vel.x, o.vel.z); if (this.bump < 0 && !p.off && p.up > .7 && d < .86 && sp > .5 && (-dx * o.vel.x - dz * o.vel.z) / (d * sp || 1) > .35) { this.bump = .3; p.off = o.lit ? 1.1 : 1.8; this.touch = Math.max(0, this.touch - .35); const s = (-dx * o.vel.z + dz * o.vel.x) > 0 ? -1 : 1, a = -dx / d * .5 + o.vel.z / sp * s * -.9, b = -dz / d * .5 - o.vel.x / sp * s * -.9, l = Math.hypot(a, b) || 1; p.kx = a / l * 2.6; p.kz = b / l * 2.6; o.shoved(p); }
          if (p.kx || p.kz) { p.x += p.kx * dt; p.z += p.kz * dt; const k = Math.exp(-dt * 4.5); p.kx = Math.abs(p.kx) < .05 ? 0 : p.kx * k; p.kz = Math.abs(p.kz) < .05 ? 0 : p.kz * k; }
          // no light for a while: they forget about you and shuffle back to their chairs
          if (!o.lit && p.lost > 1 && !p.off && p.up > .7) { const ax = p.seat[0] + .32 - p.x, az = p.seat[1] - p.z, l = Math.hypot(ax, az); if (l > .12) { v = .42; p.x += ax / l * Math.min(l, v * dt); p.z += az / l * Math.min(l, v * dt); p.yaw += near(Math.atan2(ax, az) - p.yaw) * Math.min(1, dt * 1.6); } const ex = p.x - o.pos.x, ez = p.z - o.pos.z, e = Math.hypot(ex, ez) || .01; if (e < .72) { p.x += ex / e * Math.min(.72 - e, dt * 1.2); p.z += ez / e * Math.min(.72 - e, dt * 1.2); } }
        }
        for (const q of this.p) { if (q === p || !q.on) continue; const ex = p.x - q.x, ez = p.z - q.z, e = Math.hypot(ex, ez); if (e < .52 && e > 1e-3) { p.x += ex / e * (.52 - e) * .5; p.z += ez / e * (.52 - e) * .5; } } if (o.soft) { const ex = p.x - o.pos.x, ez = p.z - o.pos.z, e = Math.hypot(ex, ez) || .01; if (e < .7) { p.x = o.pos.x + ex / e * .7; p.z = o.pos.z + ez / e * .7; if (e < .66) p.off = .8; if (this.bump < 0) { this.bump = 1.2 + Math.random(); o.nudge(-ex, -ez); } } } /* can't die: they only jostle you, and they move when you walk into them */ _c.set(p.x, 0, p.z); pushOut(_c, .20, 1.0, 1.7); p.x = _c.x; p.z = _c.z; /* chairs don't stop them */
        p.w = damp(p.w, v ? Math.min(1.4, v / .6) : 0, 5, dt); p.ph += dt * (v ? 3.2 + v * 1.8 : 0); p.reach = damp(p.reach, to && d < 2.4 ? 1 : 0, 3.5, dt); if (o.lit || d < 1.2) this.aim(p, o.eye, Math.min(1, dt * 4), 1.5); else { p.hx = damp(p.hx, .34, 1.5, dt); p.hy = damp(p.hy, Math.sin(t * .4 + p.i) * .5, 1, dt); } }
      this.busy = false; if (this.snd < 0 && o.lit) { this.snd = .28 + Math.random() * .3; const q = this.p.filter(p => p.on && p.w > .3).sort((a, b) => (a.x - o.pos.x) ** 2 + (a.z - o.pos.z) ** 2 - (b.x - o.pos.x) ** 2 - (b.z - o.pos.z) ** 2)[Math.floor(Math.random() * 4)]; if (q) audio.play(Math.random() < .75 ? 'step_stone' : 'breath', { pos: V(q.x, .4, q.z), vol: .8, rate: .6, ref: 1.6 }); } this.touch = o.soft ? 0 : hot < (o.lit ? .74 : .5) /* in the dark they're only feeling about */ ? this.touch + dt : Math.max(0, this.touch - dt * 2); }
    this.near = hot; this.pose(dt, t);
  }
  pose(dt, t = 0) {
    for (const p of this.p) { const J = p.J, k = p.up * p.up * (3 - 2 * p.up), w = p.w, s = Math.sin(p.ph), br = Math.sin(t * 1.3 + p.t) * .018, sway = k * Math.sin(t * .7 + p.t) * .035, r = p.reach, R = (n, x, y, z) => J[n].rotation.set(x, y, z, 'YXZ'); p.root.position.set(p.x, 0, p.z); p.root.rotation.y = p.yaw; p.root.scale.setScalar(p.tall); J.hips0.position.set(0, lerp(.565, .905, k) + Math.abs(s) * .012 * w, 0);
      R('hips0', lerp(-.05, .05, k), s * .07 * w, sway + s * .05 * w); R('trunk0', lerp(.16, .20 + .10 * r, k) + br, -s * .08 * w, -sway * 1.4); R('head0', p.hx, p.hy, p.hz + sway); [1, -1].forEach((q, i) => { const f = Math.sin(p.ph + (i ? Math.PI : 0)), h = i === 1 ? p.hold : 0, up = lerp(lerp(-.42, .04 - f * .12 * w, k), -1.28 - i * .12, r); R('upper' + i, lerp(up, -1.18, h), 0, lerp(q * .08, q * .10, k) - q * h * .28); R('fore' + i, lerp(lerp(lerp(-1.02, -.20, k), -.34, r), -.62, h), lerp(-q * .30, 0, k), 0); R('hand' + i, lerp(.18, -.25 * r, k), 0, 0); R('thigh' + i, lerp(-1.53, f * .27 * w, k), q * .08, 0); R('shin' + i, lerp(1.50, Math.max(0, -Math.cos(p.ph + (i ? Math.PI : 0))) * .42 * w, k), 0, 0); R('boot' + i, lerp(.03, 0, k), q * .08, 0); }); p.root.updateMatrixWorld(true); }
    for (const k in this.parts) { const m = this.parts[k]; for (const p of this.p) m.setMatrixAt(p.i, p.J[k].matrixWorld); m.instanceMatrix.needsUpdate = true; } COPS.forEach((c, i) => { _m.makeTranslation(.082, .378, .0665); this.badge.setMatrixAt(i, _m.premultiply(this.p[c].J.trunk0.matrixWorld)); }); this.badge.instanceMatrix.needsUpdate = true;
  }
}
const _a = V(), _b = V(), _c = V(), _m = new THREE.Matrix4();
