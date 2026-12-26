// A tiny film director: runs cutscenes step by step, pauses with the game, and can be cancelled any time.
export const ease = { io: t => t * t * (3 - 2 * t), out: t => 1 - Math.pow(1 - t, 3), in: t => t * t * t, lin: t => t, back: t => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2) };
export class Script {
  constructor() { this.tasks = []; this.gen = 0; }
  cancel() { this.tasks = []; this.gen++; }
  run(fn) { const g = this.gen; const api = { wait: s => this._add(g, s), tween: (s, f, e = ease.io) => this._add(g, s, f, e), until: (c, max = 1e9) => this._add(g, max, null, null, c), all: a => Promise.all(a) }; return fn(api).catch(e => { console.error('Scene failed', e); throw e; }); }
  _add(g, d, f, e, c) { return new Promise(r => { if (g !== this.gen) return; this.tasks.push({ t: 0, d, f, e, c, r }); f?.(0); }); }
  update(dt) { const l = this.tasks; this.tasks = []; for (const k of l) { k.t += dt; if (k.f) k.f(k.e(Math.min(1, k.t / Math.max(k.d, 1e-4)))); if (k.t >= k.d || k.c?.()) k.r(); else this.tasks.push(k); } }
}
