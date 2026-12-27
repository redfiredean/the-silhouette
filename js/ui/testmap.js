// The secret test screen. Type the code on the title screen or while paused, and you can start any chapter or jump anywhere on the floor plans.
import { hud, $ } from './hud.js';
import { ROOMS, ROOMS2, WALLS, WALLS2 } from '../world/layout.js';
import { world } from '../engine/physics.js';

const NAMES = { foyer: 'Front hall', parlor: 'Parlor', dining: 'Dining room', library: 'Library', kitchen: 'Kitchen', hall: 'Back hall', nursery: 'Nursery', servant: 'Maid\'s room', basement: 'Cellar stairs', gallery: 'Corridor', play: 'Playroom', shop: 'Workshop', study: 'Clock room', bed: 'Big bedroom', lobby: 'Lift' };
const SPOT = { foyer: [0, 7.2, 0], parlor: [-9.2, 5.8, 1.57], dining: [9.2, 6.2, -1.57], library: [-12, -3.2, 0], kitchen: [9.4, -3.6, -1.2], hall: [0, -3.5, 1.57], nursery: [-3.5, -6.3, 0], servant: [3.5, -6.4, 0], basement: [3.5, -13.2, 0], gallery: [62.6, 0, -1.57], play: [65.5, -2.8, 0], shop: [76, -2.8, .5], study: [64.2, 2.8, 3.14], bed: [73.6, 2.8, 3.14], lobby: [80, 0, -1.57] }; // x, z, which way you face
const all = { met: 1, power: 1, open: 1, toys: 1, clock: 1, boards: 1, safe: 1, placed: 3 };
const MOMENTS = [['Chapter one', [['The storm', g => g.testOutside()], ['Inside the front door', g => g.testAt(1, 0, 6.6, 0, 0, {}, true)], ['The chase', g => g.testAt(1, -12, -4, 0, 0, { phase: 'chase' })], ['Boarding the door', g => g.testAt(1, 3.5, -11, 0, 0, { phase: 'board' })]]],
  ['Chapter two', [['The cellar', g => g.startTwo()], ['The chase upstairs', g => g.testAt(2, 3.5, -11, 0, 0, { phase: 'c2run' })], ['The boarded door', g => g.testAt(2, 6, 4, 3.6, 0, { phase: 'c2top' })], ['Meet Mr. Buttons', g => g.testAt(2, 62.4, 0, 0, -1.57, { two: {} })], ['Power on', g => g.testAt(2, 74, 0, 0, 1.57, { two: { met: 1, power: 1, open: 1 } })], ['Call the lift', g => g.testAt(2, 81.6, 1.2, 0, -1.8, { two: all })], ['Ride the lift', g => { g.testAt(2, 82, 0, 0, -1.57, { two: all }); g.two.ready(); }]]]];
const S = (n, a = {}, kids = []) => { const e = document.createElementNS('http://www.w3.org/2000/svg', n); for (const k in a) e.setAttribute(k, a[k]); e.append(...kids); return e; };

export class TestMap {
  constructor(game) {
    this.g = game; this.buf = ''; const list = $('#map .moments'); for (const [name, items] of MOMENTS) { const h = document.createElement('h3'); h.textContent = name; list.append(h, ...items.map(([t, f]) => { const b = document.createElement('button'); b.textContent = t; b.addEventListener('click', () => f(game)); return b; })); }
    this.plans = [this.plan('House', ROOMS, WALLS, 1, 0), this.plan('Balcony', { foyer: ROOMS.foyer }, WALLS.filter(w => [w.n, w.p].includes('foyer')), 1, 3.6), this.plan('Top floor', ROOMS2, WALLS2, 2, 0)]; $('#map .plans').append(...this.plans.map(p => p.el)); hud.on('#b-mapback', () => this.close()); hud.on('#b-safe', () => { game.immortal = !game.immortal; this.show(); });
  }
  // draw one floor from the same numbers the house is built from. 1 unit = 1 metre
  plan(name, rooms, walls, chap, y) {
    const R = Object.entries(rooms), up = y > 0, x0 = Math.min(...R.map(r => r[1].x0)), x1 = Math.max(...R.map(r => r[1].x1)), z0 = Math.min(...R.map(r => r[1].z0)), z1 = Math.max(...R.map(r => r[1].z1)), svg = S('svg', { viewBox: `${x0 - .4} ${z0 - .4} ${x1 - x0 + .8} ${z1 - z0 + .8}`, role: 'img', 'aria-label': name + ' floor plan' });
    for (const [k, r] of R) svg.append(S('rect', { class: 'room', 'data-room': k, x: r.x0, y: r.z0, width: r.x1 - r.x0, height: r.z1 - r.z0 })); if (up) svg.append(S('rect', { class: 'void', x: -5.4, y: .2, width: 10.8, height: 9.8 }), S('rect', { class: 'steps', x: -1.65, y: .2, width: 3.3, height: 4.8 }));
    for (const s of world.solids) { if (['door', 'front', 'gate', 'stair'].includes(s.tag) || s.x < x0 || s.x > x1 || s.z < z0 || s.z > z1 || s.hx * s.hz < .02 || Math.min(s.hx, s.hz) < .1 && Math.max(s.hx, s.hz) > .6 || !s.on) continue; if (up ? s.y0 < 3.5 || s.y0 > 4 : s.y0 > 1) continue; svg.append(S('rect', { class: 'thing', x: -s.hx, y: -s.hz, width: s.hx * 2, height: s.hz * 2, transform: `translate(${s.x} ${s.z}) rotate(${-Math.atan2(s.s, s.c) * 180 / Math.PI})` })); }
    for (const w of walls) { let c = w.from; const line = (a, b, cls) => { if (b - a > .01) svg.append(S('line', w.ax === 'x' ? { class: cls, x1: a, x2: b, y1: w.at, y2: w.at } : { class: cls, x1: w.at, x2: w.at, y1: a, y2: b })); }; for (const o of up ? [] : [...w.op].sort((a, b) => a.a - b.a)) { line(c, o.a, 'wall'); if (o.win) line(o.a, o.b, 'win'); c = o.b; } line(c, w.to, 'wall'); }
    if (!up) for (const [k, r] of R) { const t = S('text', { x: (r.x0 + r.x1) / 2, y: (r.z0 + r.z1) / 2 + .3 }); t.textContent = NAMES[k]; if (k === 'basement') t.setAttribute('transform', `rotate(-90 ${(r.x0 + r.x1) / 2} ${(r.z0 + r.z1) / 2})`); svg.append(t); } const you = S('path', { class: 'you', d: 'M0-.75 .5 .5 0 .25-.5 .5z' }), aim = S('circle', { class: 'aim', r: .28 }); svg.append(aim, you);
    const at = e => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse()); return [p.x, p.y]; }, inn = (x, z) => R.some(([, r]) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1);
    svg.addEventListener('pointermove', e => { const [x, z] = at(e), ok = inn(x, z); aim.style.opacity = ok ? 1 : 0; aim.setAttribute('cx', x); aim.setAttribute('cy', z); }); svg.addEventListener('pointerleave', () => { aim.style.opacity = 0; }); svg.addEventListener('click', e => { const [x, z] = at(e); if (inn(x, z)) this.g.testAt(chap, x, z, y); });
    const el = document.createElement('figure'), cap = document.createElement('figcaption'); cap.textContent = name; el.className = up ? 'small' : ''; el.append(cap, svg); if (!up) { const row = document.createElement('div'); row.className = 'rooms'; for (const [k] of R) { const b = document.createElement('button'); b.textContent = NAMES[k]; const [x, z, yaw] = SPOT[k]; b.addEventListener('click', () => this.g.testAt(chap, x, z, 0, yaw)); row.append(b); } el.append(row); } return { el, you, chap, up, inn };
  }
  show() { $('#b-safe').setAttribute('aria-checked', this.g.immortal); }
  open(from) { this.from = from; this.show(); const g = this.g, p = g.player, live = from === 'pause' && !g.out; for (const q of this.plans) { const here = live && q.inn(p.pos.x, p.pos.z) && q.up === p.pos.y > 2; q.you.style.display = here ? '' : 'none'; q.you.setAttribute('transform', `translate(${p.pos.x} ${p.pos.z}) rotate(${-p.yaw * 180 / Math.PI})`); } hud.screen('map'); }
  get on() { return $('#map').classList.contains('on'); }
  close() { hud.screen(this.from === 'pause' ? 'pause' : 'menu'); }
  // listen for the code. Returns true once the right four numbers have been typed
  typed(e, right) { if (!/^\d$/.test(e?.key || '')) { this.buf = ''; return false; } this.buf = (this.buf + e.key).slice(-4); if (this.buf.length < 4 || !right(this.buf)) return false; this.buf = ''; return true; }
}
