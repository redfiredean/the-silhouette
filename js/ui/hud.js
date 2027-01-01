// Captions, prompts, battery, menus. Everything drawn on top of the game.
import { audio } from '../audio/audio.js';
import { input } from '../engine/input.js';
const $ = s => document.querySelector(s), wait = ms => new Promise(r => setTimeout(r, ms));
export const LOGO = `<small>The</small>S<svg viewBox="0 0 36 150" aria-label="I"><path fill="#e9e2d3" d="M18 0c5 0 8 5 8 12 0 6-2 11-5 14v4c6 1 9 4 10 9l3 38c.4 7-.8 15-1 22l-1.600 9-1-9c-.6-9-1-17-2.400-24l-3-22-1 22 2.500 34c.6 11 .6 22 1.500 36l3 5h-9l-1.500-6-1.800-40-2-14-2 14-1.800 40-1.500 6h-9l3-5c.9-14 .9-25 1.500-36l2.500-34-1-22-3 22c-1.400 7-1.800 15-2.400 24l-1 9-1.600-9c-.2-7-1.400-15-1-22l3-38c1-5 4-8 10-9v-4c-3-3-5-8-5-14 0-7 3-12 7.500-12z"/><circle class="eye" cx="14.600" cy="12" r="1.900"/><circle class="eye" cx="21.400" cy="12" r="1.900"/></svg>LHOUETTE`;
const ICON = { key: '<circle cx="7" cy="12" r="4"/><path d="M11 12h10M17 12v4M20.500 12v3"/>', cog: '<circle cx="12" cy="12" r="5.500"/><circle cx="12" cy="12" r="1.600"/><path d="M12 6.500V3M12 21v-3.500M6.500 12H3M21 12h-3.500M8.100 8.100 5.600 5.600M18.400 18.400l-2.500-2.500M15.900 8.100l2.500-2.500M5.600 18.400l2.500-2.500"/>', ticket: '<path d="M4 7h16v3.500a1.500 1.500 0 0 0 0 3V17H4v-3.500a1.500 1.500 0 0 0 0-3zM14.500 7v10"/>', oil: '<path d="M10 3h4v3l2 3v11H8V9l2-3zM8 13h8"/>', hammer: '<path d="M5 8h11l3-2v6l-3-1H5zM10 11v10M13 11v10M10 21h3"/>' };
class Hud {
  constructor() { this.captions = true; this.last = {}; this.cap = this.next = null; this.gap = 0; }
  init() { $('#logo').innerHTML = LOGO; }
  show(id, v) { $(id).classList.toggle('on', v); }
  screen(id) { document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === id)); }
  progress(p, msg) { $('#load').style.setProperty('--p', p); if (msg) $('#load p').textContent = msg; }
  error(m) { const p = $('#load p'); p.className = 'err'; p.textContent = m; this.screen('load'); }
  // One caption at a time: words drift in one after another, then the whole line melts away.
  // Runs on the game's clock (tick), so it stops when you pause and stays in step with the cutscenes.
  say(who, text, secs) { this.dropCap(); if (!this.captions && who !== 'force') return; this.next = { who, text, secs, wait: this.gap }; if (this.gap <= 0) this.showCap(); }
  showCap() { const { who, text, secs } = this.next; this.next = null; const d = document.createElement('div'); d.className = 'line ' + ({ WREN: 'wren', RECORDING: 'tape', DETECTIVE: 'det', 'MR. BUTTONS': 'toy' }[who] || ''); if (who && who !== 'YOU') { const w = document.createElement('span'); w.className = 'who'; w.textContent = { WREN: 'WREN, WRITING', RECORDING: 'WREN, ON TAPE', DETECTIVE: 'DETECTIVE' }[who] || who; d.append(w); } const ws = text.split(' '), per = Math.min(95, secs * 480 / ws.length); ws.forEach((w, i) => { const s = document.createElement('span'); s.className = 'w'; s.textContent = w + (i < ws.length - 1 ? ' ' : ''); s.style.animationDelay = `${60 + i * per}ms`; d.append(s); }); $('#cap').append(d); this.cap = { d, t: 0, secs: secs + .1 }; }
  dropCap() { this.next = null; const c = this.cap; if (!c) return; this.cap = null; this.gap = .26; c.d.classList.add('out'); setTimeout(() => c.d.remove(), 320); }
  // 'Click ESC to pause', where the captions go. It waits until you can walk and nobody is talking, and gets out of the way if they start
  note(secs) { this.esc = secs; this.calm = 0; this.show('#esc', false); }
  tick(dt) { if (this.esc > 0) { const busy = this.cap || this.next || this.gap > 0 || $('#bars').classList.contains('on') || !$('#hud').classList.contains('on'); this.calm = busy ? 0 : this.calm + dt; const v = this.calm > .7; this.show('#esc', v); if (v && (this.esc -= dt) <= 0) this.show('#esc', false); } if (this.gap > 0) this.gap -= dt; if (this.next && this.gap <= 0) this.showCap(); if (this.cap && (this.cap.t += dt) >= this.cap.secs) this.dropCap(); }
  clearCaps() { this.next = this.cap = null; this.gap = 0; $('#cap').replaceChildren(); }
  prompt(t) { if (t === this.last.p) return; this.last.p = t; const e = $('#prompt'); e.classList.toggle('on', !!t); if (t) e.querySelector('.t').textContent = t; $('#dot').classList.toggle('hot', !!t); $('#t-use').classList.toggle('on', !!t); }
  key(k) { $('#prompt .key').textContent = k; } // which key the prompt tells you to press
  battery(v, sp, has) { const b = $('#bat'), k = Math.round(v * 40) + '|' + sp + '|' + has; if (k === this.last.b) return; this.last.b = k; b.style.visibility = has ? '' : 'hidden'; b.querySelector('.fill').style.transform = `scaleX(${v})`; b.classList.toggle('low', v < .16); b.querySelector('.sp').innerHTML = '<i></i>'.repeat(sp); b.classList.toggle('tipon', sp > 0 && v < .3); $('#t-reload').classList.toggle('on', sp > 0 && v < .85); }
  keys(names) { $('#keys').replaceChildren(...names.map(n => { const d = document.createElement('div'); const [t, i = 'key'] = [].concat(n); d.innerHTML = `<svg viewBox="0 0 24 24">${ICON[i]}</svg>`; d.append(t); return d; })); }
  objective(t, sub = '', urgent = false, hold = 7) { const o = $('#obj'); clearTimeout(this.ot); this.obj = [t, sub, urgent]; o.classList.remove('on'); setTimeout(() => { o.querySelector('b').textContent = t; o.querySelector('span').textContent = sub; o.classList.toggle('urgent', urgent); o.classList.add('on'); }, 350); this.ot = setTimeout(() => o.classList.remove('on'), hold * 1000 + 350); }
  found(title, n, total) { const f = $('#found'); f.querySelector('b').textContent = title; f.querySelector('.pips').innerHTML = Array.from({ length: total || 0 }, (_, i) => `<i class="${i < n ? 'y' : ''}"></i>`).join(''); f.classList.add('on'); clearTimeout(this.ft); this.ft = setTimeout(() => f.classList.remove('on'), 4200); }
  card(big, small) { const c = $('#card'); c.innerHTML = big ? `<div class="chapter"><small>${big}</small>${small}</div>` : `<div class="title">${LOGO}</div>`; c.classList.remove('on'); void c.offsetWidth; c.classList.add('on'); }
  skip(fn) { const s = $('#skip'); s.classList.toggle('on', !!fn); s.onclick = fn || null; this.skipFn = fn; }
  on(id, f) { $(id).addEventListener('click', e => { audio.unlock(); audio.play('click', { vol: .3, wet: .2 }); f(e); }); }
}
export const hud = new Hud(); export { $, wait };
