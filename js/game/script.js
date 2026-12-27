// A tiny film director: runs cutscenes step by step, pauses with the game, and can be cancelled any time.
export const ease = { io: t => t * t * (3 - 2 * t), out: t => 1 - Math.pow(1 - t, 3), in: t => t * t * t, lin: t => t, back: t => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2) };
export class Script {
  constructor() { this.tasks = []; this.gen = 0; }
  cancel() { this.tasks = []; this.gen++; this.onCancel?.(); }
  run(fn) { const g = this.gen; const api = { wait: s => this._add(g, s), line: s => this._add(g, s, null, null, null, true), tween: (s, f, e = ease.io, line = false) => this._add(g, s, f, e, null, line), until: (c, max = 1e9) => this._add(g, max, null, null, c), all: a => Promise.all(a) }; return fn(api).catch(e => { console.error('Scene failed', e); throw e; }); }
  // "line" steps last as long as a caption. Skipping ends the wait, and hurries the camera to where it was going
  get hasLine() { return this.tasks.some(k => k.line); }
  skip() { for (const k of this.tasks) if (k.line) { if (k.f) k.rate = Math.max(1, (k.d - k.t) / .4); else k.t = k.d; } }
  _add(g, d, f, e, c, line) { return new Promise(r => { if (g !== this.gen) return; this.tasks.push({ t: 0, d, f, e, c, r, line }); f?.(0); }); }
  update(dt) { const l = this.tasks; this.tasks = []; for (const k of l) { k.t += dt * (k.rate || 1); if (k.f) k.f(k.e(Math.min(1, k.t / Math.max(k.d, 1e-4)))); if (k.t >= k.d || k.c?.(dt)) k.r(); else this.tasks.push(k); } }
}
