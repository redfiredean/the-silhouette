// The house remembers. Stand near something and you faintly hear who used to use it.
import * as THREE from 'three';
import { audio } from '../audio/audio.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
// sound, where, how close before it starts (metres), how loud right next to it
export const haunts = [
  { id: 'L_piano', room: 'parlor', at: V(-7.6, 1, 3.0), r: 4.4, vol: .85 }, // the lullaby
  { id: 'L_wheel', room: 'parlor', at: V(-15.9, .7, 8.4), r: 3.0, vol: .55 }, // grandmother's spinning wheel
  { id: 'L_baby', room: 'nursery', at: V(-1.12, .6, -5.92), r: 3.4, vol: .60 }, // the crib
  { id: 'L_kids', room: 'nursery', at: V(-1.0, .8, -10.5), r: 2.9, vol: .50 }, // giggling from the bed
  { id: 'L_dinner', room: 'dining', at: V(12, 1, 5.2), r: 4.6, vol: .62, long: 2.2 }, // guests at the table
  { id: 'L_chop', room: 'kitchen', at: V(12, .9, -6.2), r: 3.8, vol: .60 }, // the cook
  { id: 'L_write', room: 'library', at: V(-12, .9, -10.4), r: 3.4, vol: .70 }, // someone at the desk
  { id: 'L_snore', room: 'servant', at: V(.64, .6, -7.2), r: 3.2, vol: .60 }, // the maid, asleep
];
const now = [ // small one-off sounds: the hall mirror whispers, the rocker creaks as it rocks
  { play: 'whisper', room: 'foyer', at: V(6.7, 1.6, 2.0), r: 2.3, vol: .42, gap: [5, 9], o: { ref: .9, wet: .5 } }, { play: 'creak', room: 'nursery', at: V(-3.75, .3, -10.55), r: 3.6, vol: .20, gap: [2.03, 2.03], o: { i: 2, rate: .8, wet: .3 } },
];
export function stepHaunts(dt, p, room, awake) { // awake: nothing is chasing you and no scene is playing
  if (!audio.ready) return; for (const h of haunts) { let v = 0; if (awake && room === h.room) { const dz = Math.max(0, Math.abs(p.z - h.at.z) - (h.long || 0)), d = Math.hypot(p.x - h.at.x, dz), k = Math.max(0, 1 - d / h.r); v = h.vol * k * k * (3 - 2 * k); } h.v = v;
    if (v > .002 && !h.l) h.l = audio.loop(h.id, { pos: h.at, ref: 2.4, roll: .5, bus: 'sfx' }); if (h.l && Math.abs(v - (h.cur ?? 0)) > .003) { h.l.vol(v, v > (h.cur || 0) ? .9 : .5); h.cur = v; } }
  for (const s of now) { s.t = (s.t ?? 1) - dt; if (s.t < 0) { s.t = s.gap[0] + Math.random() * (s.gap[1] - s.gap[0]); const d = Math.hypot(p.x - s.at.x, p.z - s.at.z); if (awake && room === s.room && d < s.r) audio.play(s.play, { pos: s.at, vol: s.vol * (1.15 - d / s.r), ...s.o }); } }
}
