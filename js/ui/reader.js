// Reading a page in your hands: what it is at the bottom, a zoom button, and the same words typed out beside it.
import { hud, $ } from './hud.js';
import { audio } from '../audio/audio.js';
import { PAGES } from '../audio/voices.js';
import { STORY } from '../game/story.js';
const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const wordsOf = id => (id.startsWith('song') ? STORY.songs[+id.slice(4)] : id.startsWith('journal') ? STORY.journal[+id.slice(7)] : null)?.text;

export class Reader {
  constructor(game) {
    this.g = game; this.on = false; const el = this.el = $('#read'); hud.on('#r-zoom', () => this.set(!this.zoom, false)); hud.on('#r-text', () => this.set(false, !this.text)); hud.on('#r-done', () => { this.done = true; }); let d = null;
    // zoomed in: the page follows your mouse, or your finger
    el.addEventListener('pointermove', e => { if (!this.zoom) return; if (e.pointerType === 'mouse') { this.tx = -(e.clientX / innerWidth * 2 - 1) * 1.15; this.ty = (e.clientY / innerHeight * 2 - 1) * 1.15; } else if (d) { this.tx = clamp(this.tx + (e.clientX - d.x) / innerWidth * 3, -1, 1); this.ty = clamp(this.ty - (e.clientY - d.y) / innerHeight * 3, -1, 1); d = { x: e.clientX, y: e.clientY, go: d.go + Math.hypot(e.clientX - d.x, e.clientY - d.y) }; } });
    el.addEventListener('pointerdown', e => { if (!e.target.closest('button,aside')) d = { x: e.clientX, y: e.clientY, go: 0 }; }); el.addEventListener('pointerup', () => { if (d && d.go < 9) this.set(!this.zoom, false); d = null; }); el.addEventListener('pointercancel', () => { d = null; }); el.addEventListener('wheel', e => { if (this.zoom) this.ty = clamp(this.ty + e.deltaY * .0022, -1, 1); }, { passive: true });
  }
  set(zoom, text) { if (zoom && !this.zoom) { this.tx = 0; this.ty = this.wide ? .1 : -1; } this.zoom = zoom; this.text = text; this.el.classList.toggle('zoom', zoom); this.el.classList.toggle('text', text); $('#r-zoom .t').textContent = zoom ? 'Zoom out' : 'Zoom in'; $('#r-text .t').textContent = text ? 'Hide the text' : 'Show the text'; }
  key(c) { if (c === 'KeyZ') this.set(!this.zoom, false); else if (c === 'KeyT') this.set(false, !this.text); else if (['KeyE', 'Escape', 'Enter'].includes(c)) this.done = true; else if (this.zoom) { const m = { KeyW: [0, -.3], ArrowUp: [0, -.3], KeyS: [0, .3], ArrowDown: [0, .3], KeyA: [.4, 0], ArrowLeft: [.4, 0], KeyD: [-.4, 0], ArrowRight: [-.4, 0] }[c]; if (m) { this.tx = clamp(this.tx + m[0], -1, 1); this.ty = clamp(this.ty + m[1], -1, 1); } } else return; if (['KeyZ', 'KeyT'].includes(c)) audio.play('click', { vol: .25, wet: .1 }); }
  async run(s, o, id) { // o: the page, already held up in front of the camera
    const g = this.g, C = STORY.clues[id], cam = g.cam, P = g.P; this.done = false; this.on = true; this.tx = this.ty = 0; this.set(false, false); $('#read .what').textContent = C.what; $('#read aside h3').textContent = C.title; const w = $('#read .words'); w.textContent = wordsOf(id); w.scrollTop = 0; o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox, pw = b.max.x - b.min.x, ph = b.max.y - b.min.y; this.wide = pw > ph; const z0 = -o.position.z; const voice = PAGES[id] && audio.voice(PAGES[id]); let heard = false; let a = 0, x = 0, y = 0, z = z0, lean = 1;
    hud.show('#bars', false); this.el.classList.add('on'); g.freeMouse(true); g.qteKey = c => this.key(c);
    await s.until(dt => { a += dt; if (voice?.clip && !heard && a > .5) { heard = true; audio.dip(.45); audio.speak(voice.clip); } /* Wren reads it to you */ const T = Math.tan(cam.fov * Math.PI / 360) * 2, asp = cam.aspect, short = innerHeight < 480; // how far away the page must be to fill this much of the screen
      const big = Math.min(short ? 2.5 : 1.8, .94 * asp * ph / pw), k = this.zoom ? big : short ? .70 : .72, Z = ph / k / T, H = Z * T, Wd = H * asp; const X = this.text ? -Wd * .20 : this.zoom ? this.tx * Math.max(0, (pw - Wd * .86) / 2) : 0, Y = this.zoom ? this.ty * Math.max(0, (ph - H * .66) / 2) + H * .05 : H * (short ? .085 : .065); const q = 1 - Math.exp(-dt * 8); x = lerp(x, X, q); y = lerp(y, Y, q); z = lerp(z, Z, q); lean = lerp(lean, this.zoom || this.text ? .25 : 1, q);
      o.position.set(x, y, -z); o.rotation.set(Math.sin(a * .7) * .035 * lean, Math.sin(a * .5) * .06 * lean, Math.sin(a * .4) * .012 * lean); P.focus = z; P.dof = lerp(P.dof, .55, q); g.key.position.set(.16 + Math.sin(a * .6) * .06, .20, -.04).applyMatrix4(cam.matrixWorld); return this.done; });
    if (heard) audio.hushVoice(.12); this.close(); hud.show('#bars', true);
  }
  close() { if (!this.on) return; this.on = false; this.el.classList.remove('on', 'zoom', 'text'); this.g.qteKey = null; this.g.freeMouse(false); }
}
