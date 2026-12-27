// Builds the mansion's bones: walls, floors, ceilings, windows, the grand staircase and balcony.
import * as THREE from 'three';
import { M, rr, rand, canvas, shared } from './materials.js';
import { Builder, PROFILE, lathe } from './builder.js';
import { ROOMS, ROOMS2, WALLS, T, GAL, STAIR } from './layout.js';
import { world, addSolid, addFloor } from '../engine/physics.js';

export const groups = {}; export const windows = []; export const MOON = new THREE.Vector3(-22, 27, 38).normalize();

export function buildMansion(scene) {
  const B = new Builder();
  for (const [k, r] of [...Object.entries(ROOMS), ...Object.entries(ROOMS2)]) { r.name = k; world.rooms[k] = r; }
  // ---- floors and ceilings ----
  for (const k in ROOMS) { const r = ROOMS[k]; B.room = k; if (k === 'basement') continue; const { x0, x1, z0, z1, h } = r;
    B.quad(r.floor, [x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1], [0, 1, 0]); B.quad(r.ceil, [x0, h, z0], [x1, h, z0], [x1, h, z1], [x0, h, z1], [0, -1, 0]); addFloor(x0, z0, x1, z1, 0);
    const beam = k === 'kitchen' || k === 'servant' || k === 'hall'; if (beam) { const n = Math.round((x1 - x0) / 2.4); for (let i = 1; i < n; i++) { const x = x0 + (x1 - x0) * i / n; B.box('oldwood', x - .1, h - .2, z0 + .1, x + .1, h + .02, z1 - .1, { skip: '+y-z+z' }); } }
    else { const nx = Math.round((x1 - x0) / 2.8), nz = Math.round((z1 - z0) / 2.8), d = k === 'foyer' ? .3 : .16, m = k === 'library' ? 'trim' : k === 'foyer' ? 'trim' : 'trimWhite'; for (let i = 1; i < nx; i++) { const x = x0 + (x1 - x0) * i / nx; B.box(m, x - .09, h - d, z0 + .1, x + .09, h + .02, z1 - .1, { skip: '+y-z+z' }); } for (let i = 1; i < nz; i++) { const z = z0 + (z1 - z0) * i / nz; B.box(m, x0 + .1, h - d * .92, z - .09, x1 - .1, h + .02, z + .09, { skip: '+y-x+x' }); } } }
  for (const w of WALLS) wall(B, w);
  staircase(B); basement(B);
  const meshes = B.finish(groups); for (const k in groups) { groups[k].name = k; scene.add(groups[k]); }
  for (const m of meshes) if (/ceiling|floor/.test(m.name)) m.castShadow = /ceiling/.test(m.name);
  balusters(); shell(scene); return meshes;
}
// An unseen skin round the outside, with holes for the windows. It's only there while the moon and lightning shadows are drawn, so light can't creep in where walls meet
export let skin = null;
function shell(scene) { const V = [], I = [], q = (a, b, c, d) => { const s = V.length / 3; V.push(...a, ...b, ...c, ...d); I.push(s, s + 1, s + 2, s, s + 2, s + 3); }; const X = 17.22, Z0 = -12.22, Z1 = 10.0, H = 7.9;
  const side = (ax, at, from, to, win) => { let c = from; const f = (a, b, y0, y1) => { if (b - a > .01 && y1 - y0 > .01) q(P(ax, a, y0, at), P(ax, b, y0, at), P(ax, b, y1, at), P(ax, a, y1, at)); }; for (const o of [...win].sort((a, b) => a.a - b.a)) { f(c, o.a, -.4, H); f(o.a, o.b, -.4, o.y0); f(o.a, o.b, o.y1, H); c = o.b; } f(c, to, -.4, H); };
  const holes = (ax, at) => WALLS.filter(w => w.ax === ax && w.at === at).flatMap(w => w.op.filter(o => o.win)); side('x', Z0, -X, X, holes('x', -12)); side('z', X, Z0, Z1, holes('z', 17)); side('z', -X, Z0, Z1, holes('z', -17)); q([-X, H, Z0], [X, H, Z0], [X, H, Z1], [-X, H, Z1]);
  for (const k in ROOMS) { const r = ROOMS[k]; if (k !== 'basement') q([r.x0, r.h + .06, r.z0], [r.x1, r.h + .06, r.z0], [r.x1, r.h + .06, r.z1], [r.x0, r.h + .06, r.z1]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setIndex(I); skin = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false, depthWrite: false })); skin.castShadow = true; skin.visible = false; skin.userData.soft = true; scene.add(skin); }
const P = (ax, along, y, across) => ax === 'x' ? [along, y, across] : [across, y, along];

export function wall(B, w) {
  const { ax, at, from, to, op } = w, topAll = Math.max(...[w.n, w.p].filter(Boolean).map(k => world.rooms[k].h));
  // solid parts for walking and light bouncing
  const cuts = [...op.filter(o => !o.win)].sort((a, b) => a.a - b.a); let s = from; const col = world.rooms[w.p || w.n].wallColor; const sol = (a, b, y0, y1) => { if (b - a < .02) return; const m = (a + b) / 2, h = (b - a) / 2; addSolid(ax === 'x' ? m : at, ax === 'x' ? at : m, ax === 'x' ? h : T / 2, ax === 'x' ? T / 2 : h, y0, y1, 0, { color: col }); };
  for (const o of cuts) { sol(s, o.a, 0, topAll); sol(o.a, o.b, o.y1, topAll); s = o.b; } sol(s, to, 0, topAll);
  for (const [name, sg] of [[w.n, -1], [w.p, 1]]) { if (!name) continue; const r = world.rooms[name]; B.room = name; const off = at + sg * T / 2, n = ax === 'x' ? [0, 0, sg] : [sg, 0, 0], h = name === 'basement' ? 3 : r.h; const wh = r.wains, lower = r.wainsMat || 'wainscot', trim = r.trim || 'trim';
    let a0 = from, a1 = to; if (name === 'basement') { a0 = 2.2; a1 = 4.8; }
    const face = (a, b, y0, y1) => { if (b - a < .001 || y1 - y0 < .001) return; const put = (m, l, u) => { if (u - l > .001) B.quad(m, P(ax, a, l, off), P(ax, b, l, off), P(ax, b, u, off), P(ax, a, u, off), n); }; if (wh && y0 < wh) { put(lower, y0, Math.min(y1, wh)); put(r.wall, Math.max(y0, wh), y1); } else put(r.wall, y0, y1); };
    const so = [...op].sort((a, b) => a.a - b.a); let c = a0; for (const o of so) { face(c, o.a, 0, h); face(o.a, o.b, 0, o.y0); face(o.a, o.b, Math.min(o.y1, h), h); c = o.b; } face(c, a1, 0, h);
    const run = (prof, y, mat, hit) => { let c = a0; const seg = (a, b) => { if (b - a > .02) B.strip(mat, prof, P(ax, a, y, off), P(ax, b, y, off), n); }; for (const o of so) { if (!hit(o)) continue; seg(c, o.a - (o.win ? .1 : .13)); c = o.b + (o.win ? .1 : .13); } seg(c, a1); };
    run(PROFILE.base, 0, trim, o => o.y0 < .1); if (wh) run(PROFILE.rail, wh - .02, trim, o => o.y0 < wh); if (name !== 'servant' && name !== 'basement') run(name === 'foyer' ? PROFILE.crownBig : PROFILE.crown, h, name === 'foyer' || name === 'library' ? 'trim' : 'trimWhite', () => false);
    // door and window surrounds
    for (const o of op) { const d = .04, W = o.win ? .1 : .13, tv = trim === 'trim' ? 'trimV' : trim; const bx = (m, a, b, y0, y1, dd, ex) => { const z0 = Math.min(off, off + sg * dd), z1 = Math.max(off, off + sg * dd); ax === 'x' ? B.box(m, a, y0, z0, b, y1, z1, ex) : B.box(m, z0, y0, a, z1, y1, b, ex); };
      if (o.front) continue; bx(tv, o.a - W, o.a + .01, o.y0, o.y1, d); bx(tv, o.b - .01, o.b + W, o.y0, o.y1, d); bx(tv, o.a - W, o.a - W + .03, o.y0, o.y1, d + .018); bx(tv, o.b + W - .03, o.b + W, o.y0, o.y1, d + .018);
      bx(trim, o.a - W - .02, o.b + W + .02, o.y1 - .01, o.y1 + .16, d + .015); bx(trim, o.a - W - .06, o.b + W + .06, o.y1 + .16, o.y1 + .205, d + .05); if (o.win) { bx(trim, o.a - W - .05, o.b + W + .05, o.y0 - .05, o.y0 + .005, .13); bx(trim, o.a - W, o.b + W, o.y0 - .17, o.y0 - .05, d); } else { bx(trim, o.a - W - .012, o.a + .012, 0, .24, d + .025); bx(trim, o.b - .012, o.b + W + .012, 0, .24, d + .025); } } }
  // the thickness inside each opening
  B.room = w.p || w.n; if (w.n && w.p === 'servant') B.room = 'servant'; for (const o of op) { const l = at - T / 2 - .001, u = at + T / 2 + .001, r = world.rooms[w.p || w.n], t = r.trim || 'trim'; const q = (m, a, b, n) => B.quad(m, ...a, ...b, n);
    for (const [e, sg] of [[o.a, 1], [o.b, -1]]) B.quad(t, P(ax, e, o.y0, l), P(ax, e, o.y0, u), P(ax, e, o.y1, u), P(ax, e, o.y1, l), ax === 'x' ? [sg, 0, 0] : [0, 0, sg]);
    B.quad(t, P(ax, o.a, o.y1, l), P(ax, o.b, o.y1, l), P(ax, o.b, o.y1, u), P(ax, o.a, o.y1, u), [0, -1, 0]); if (o.win) { B.quad(t, P(ax, o.a, o.y0, l), P(ax, o.b, o.y0, l), P(ax, o.b, o.y0, u), P(ax, o.a, o.y0, u), [0, 1, 0]); windowAt(B, w, o); } }
}
function windowAt(B, w, o) { // sash window with real glazing bars
  const { ax, at } = w, bx = (a, b, y0, y1, d = .025, c = 0) => ax === 'x' ? B.box('trimV', a, y0, at + c - d, b, y1, at + c + d, { bevel: .004 }) : B.box('trimV', at + c - d, y0, a, at + c + d, y1, b, { bevel: .004 });
  const f = .055; bx(o.a, o.a + f, o.y0, o.y1, .035); bx(o.b - f, o.b, o.y0, o.y1, .035); bx(o.a, o.b, o.y0, o.y0 + f * 1.3, .035); bx(o.a, o.b, o.y1 - f, o.y1, .035); const H = o.y1 - o.y0, L = o.b - o.a, my = o.y0 + H * .56; bx(o.a, o.b, my - .028, my + .028, .034); for (const k of [1 / 3, 2 / 3]) bx(o.a + L * k - .012, o.a + L * k + .012, o.y0, o.y1, .016); const n = H > 3 ? 3 : 2; for (let i = 1; i < n; i++) { bx(o.a, o.b, o.y0 + (my - o.y0) * i / n - .012, o.y0 + (my - o.y0) * i / n + .012, .016); bx(o.a, o.b, my + (o.y1 - my) * i / n - .012, my + (o.y1 - my) * i / n + .012, .016); }
  const mid = (o.a + o.b) / 2, out = w.p ? -1 : 1; windows.push({ ax, x: ax === 'x' ? mid : at, z: ax === 'x' ? at : mid, w: L, y0: o.y0, y1: o.y1, out: ax === 'x' ? new THREE.Vector3(0, 0, out) : new THREE.Vector3(out, 0, 0), room: w.p || w.n });
  const g = new THREE.Mesh(new THREE.PlaneGeometry(L, H), M.glass); g.position.set(ax === 'x' ? mid : at, (o.y0 + o.y1) / 2, ax === 'x' ? at : mid); if (ax === 'z') g.rotation.y = Math.PI / 2; g.material.side = THREE.DoubleSide; (groups[w.p || w.n] ??= new THREE.Group()).add(g);
}

const rails = []; // [from, to, y0, y1] lines that need balusters
function handrail(B, a, b, newels = [1, 1], room = 'foyer') { // a,b = [x,y,z] floor points
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dz), H = .98; rails.push([a, b]); const ox = -dz / l, oz = dx / l; const at = (p, o, h) => [p[0] + ox * o, p[1] + h, p[2] + oz * o];
  const prof = [[-.035, H - .03], [-.045, H], [-.034, H + .035], [0, H + .05], [.034, H + .035], [.045, H], [.035, H - .03], [-.035, H - .03]]; for (let i = 0; i < prof.length - 1; i++) { const [o0, h0] = prof[i], [o1, h1] = prof[i + 1], m = [(o0 + o1) / 2, (h0 + h1) / 2 - H], k = Math.hypot(...m) || 1; B.quad('trim', at(a, o0, h0), at(b, o0, h0), at(b, o1, h1), at(a, o1, h1), [ox * m[0] / k, m[1] / k, oz * m[0] / k], [[0, i * .05], [l, i * .05], [l, i * .05 + .05], [0, i * .05 + .05]]); }
  for (const [o, h, w] of [[0, .06, .028]]) { B.quad('trim', at(a, -w, h), at(b, -w, h), at(b, w, h), at(a, w, h), [0, 1, 0]); B.quad('trim', at(a, -w, 0), at(b, -w, 0), at(b, -w, h), at(a, -w, h), [-ox, 0, -oz]); B.quad('trim', at(a, w, 0), at(b, w, 0), at(b, w, h), at(a, w, h), [ox, 0, oz]); }
  [a, b].forEach((p, i) => { if (!newels[i]) return; const s = newels[i] === 2 ? .11 : .075, t = newels[i] === 2 ? 1.28 : 1.12; B.box('trimV', p[0] - s, p[1], p[2] - s, p[0] + s, p[1] + t, p[2] + s, { bevel: .012 }); B.box('trim', p[0] - s - .025, p[1] + t, p[2] - s - .025, p[0] + s + .025, p[1] + t + .05, p[2] + s + .025, { bevel: .012 }); B.box('trimV', p[0] - s - .02, p[1], p[2] - s - .02, p[0] + s + .02, p[1] + .22, p[2] + s + .02, { bevel: .01 }); });
}
function balusters() {
  const geo = lathe([[.012, 0], [.026, .0], [.026, .06], [.014, .08], [.019, .10], [.012, .13], [.018, .2], [.027, .30], [.022, .42], [.012, .54], [.02, .57], [.012, .6], [.016, .78], [.013, .84], [.022, .86], [.022, .93], [.01, .93]], 10); const pts = [];
  for (const [a, b] of rails) { const l = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(2, Math.round(l / .165)); for (let i = 1; i < n; i++) { const t = i / n; if (rand() < .05) continue; pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + .04, a[2] + (b[2] - a[2]) * t, rand() < .06 ? rr(-.25, .25) : 0]); } }
  const m = new THREE.InstancedMesh(geo, M.trimV, pts.length), o = new THREE.Object3D(); pts.forEach((p, i) => { o.position.set(p[0], p[1], p[2]); o.rotation.set(p[3], 0, p[3] * .6); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.castShadow = m.receiveShadow = true; groups.foyer.add(m);
}
function staircase(B) {
  const { x, z0, z1, n } = STAIR, dz = (z1 - z0) / n, dy = GAL / n; B.room = 'foyer';
  for (let i = 0; i < n; i++) { const z = z1 - i * dz, y = (i + 1) * dy, w = x + (i < 2 ? .28 - i * .12 : 0); B.box('trim', -w, y - .035, z - dz - .005, w, y, z + .03, { bevel: .008 }); B.box('trimV', -w + .02, y - dy, z - .02, w - .02, y - .03, z, { bevel: 0, skip: '-z+y-y-x+x' });
    B.box('runner', -.72, y - .002, z - dz - .001, .72, y + .010, z + .036, { bevel: .004 }); B.box('runner', -.72, y - dy + .008, z - .002, .72, y, z + .008, { bevel: 0, skip: '-z' }); B.box('brass', -.75, y - dy + .012, z + .004, .75, y - dy + .026, z + .02, { bevel: .003 });
    addSolid(0, z - dz / 2, w, dz / 2 + .01, 0, y - .02, 0, { color: 0x4a3028, tag: 'stair' }); }
  // panelled sides under the stairs
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const a = z1 - i * dz, b = a - dz, y = i * dy; B.quad('wainscot', [s * x, 0, a], [s * x, 0, b], [s * x, y + dy, b], [s * x, y + dy, a], [s, 0, 0]); }
  for (const s of [-1, 1]) B.strip('trim', PROFILE.base, [s * x, 0, z1], [s * x, 0, z0], [s, 0, 0]);
  // ...and a proper wall across the back, so you can't see up inside them
  { const zb = z0 - .012, top = GAL - .26, n = [0, 0, -1]; B.quad('wainscot', [-x, 0, zb], [x, 0, zb], [x, 1.15, zb], [-x, 1.15, zb], n); B.quad('wallFoyer', [-x, 1.15, zb], [x, 1.15, zb], [x, top, zb], [-x, top, zb], n); for (const [p, y, m] of [[PROFILE.base, 0, 'trim'], [PROFILE.rail, 1.13, 'trim'], [PROFILE.crown, top, 'trim']]) B.strip(m, p, [-x, y, zb], [x, y, zb], n); for (const s of [-1, 1]) B.box('trimV', Math.min(s * x, s * (x - .11)), 0, zb - .035, Math.max(s * x, s * (x - .11)), top, zb + .03, { bevel: .008 }); }
  addFloor(-x, z0, x, z1, 0, (px, pz) => Math.min(GAL, (z1 - pz) / (z1 - z0) * GAL + dy * .5));
  // balcony
  const G = GAL, t = .26, gx = 5.4, zb = -1.87; const slab = (x0, z0_, x1, z1_) => { B.quad('floorHall', [x0, G, z0_], [x1, G, z0_], [x1, G, z1_], [x0, G, z1_], [0, 1, 0]); B.quad('ceilingFoyer', [x0, G - t, z0_], [x1, G - t, z0_], [x1, G - t, z1_], [x0, G - t, z1_], [0, -1, 0]); addFloor(x0, z0_, x1, z1_, G); addSolid((x0 + x1) / 2, (z0_ + z1_) / 2, (x1 - x0) / 2, (z1_ - z0_) / 2, G - t, G - .02, 0, { color: 0x5a4a40 }); };
  slab(-6.87, zb, 6.87, z0); slab(-6.87, z0, -gx, 9.87); slab(gx, z0, 6.87, 9.87);
  const edge = (a, b, out) => { B.strip('trim', [[0, -t - .06], [.05, -t - .04], [.05, -t + .02], [.03, -t + .05], [.03, -.07], [.06, -.04], [.06, 0], [0, 0]], [a[0], G, a[1]], [b[0], G, b[1]], out); };
  edge([-gx, z0], [-x, z0], [0, 0, 1]); edge([x, z0], [gx, z0], [0, 0, 1]); edge([-gx, z0], [-gx, 9.87], [1, 0, 0]); edge([gx, z0], [gx, 9.87], [-1, 0, 0]);
  handrail(B, [-gx, G, z0 + .02], [-x - .08, G, z0 + .02], [1, 1]); handrail(B, [x + .08, G, z0 + .02], [gx, G, z0 + .02], [1, 1]); handrail(B, [-gx + .02, G, z0 + .02], [-gx + .02, G, 9.84], [0, 0]); handrail(B, [gx - .02, G, z0 + .02], [gx - .02, G, 9.84], [0, 0]);
  for (const s of [-1, 1]) { handrail(B, [s * (x - .09), dy, z1 - .08], [s * (x - .09), G, z0 + .02], [2, 0]); for (let i = 0; i < 10; i++) { const a = i / 10, b = (i + 1) / 10, za = z1 - (z1 - z0) * a, zb2 = z1 - (z1 - z0) * b; addSolid(s * (x - .05), (za + zb2) / 2, .07, (za - zb2) / 2 + .01, 0, G * b + 1.05, 0, { see: true }); } }
  const rs = (cx, cz, hx, hz) => addSolid(cx, cz, hx, hz, G, G + 1.05, 0, { see: true }); rs(-(gx + x) / 2, z0, (gx - x) / 2, .07); rs((gx + x) / 2, z0, (gx - x) / 2, .07); rs(-gx, (z0 + 9.87) / 2, .07, (9.87 - z0) / 2); rs(gx, (z0 + 9.87) / 2, .07, (9.87 - z0) / 2);
  // columns
  for (const s of [-1, 1]) for (const z of [z0 + .02, 3.4, 8.3]) { const cx = s * gx; const g = lathe([[.21, 0], [.21, .12], [.18, .14], [.19, .19], [.155, .23], [.15, .26], [.145, 1.6], [.125, 2.86], [.15, 2.89], [.15, 2.93], [.13, 2.95], [.2, 3.06], [.2, 3.09]], 20); const m = new THREE.Mesh(g, M.trimV); m.position.set(cx, .0, z); m.castShadow = m.receiveShadow = true; (groups.foyer ??= new THREE.Group()).add(m); B.box('trim', cx - .23, 3.08, z - .23, cx + .23, G - t, z + .23); B.box('trim', cx - .23, 0, z - .23, cx + .23, .1, z + .23); addSolid(cx, z, .17, .17, 0, 3.4, Math.PI / 4, { color: 0x3a261e }); }
}
function basement(B) { // the stairwell behind the last door
  B.room = 'basement'; const x0 = 2.33, x1 = 4.67, zA = -12.13, zL = -13.7, zE = -19, n = 14, dz = .3, dy = .2, W = 'wallBasement'; addFloor(2.2, zL, 4.8, -12, 0); addFloor(2.2, zE, 4.8, zL, 0, (x, z) => Math.max(-n * dy, -(zL - z) / dz * dy - .1));
  B.quad('floorServant', [x0, 0, zL], [x1, 0, zL], [x1, 0, zA + .13], [x0, 0, zA + .13], [0, 1, 0]); for (let i = 0; i < n; i++) { const z = zL - i * dz, y = -(i + 1) * dy; B.box('oldwood', x0, y - .05, z - dz - .02, x1, y, z, { bevel: .008 }); B.quad('black', [x0, y, z], [x1, y, z], [x1, y + dy - .05, z], [x0, y + dy - .05, z], [0, 0, -1]); }
  B.quad(W, [x0, -4, zE], [x0, -4, zA], [x0, 3, zA], [x0, 3, zE], [1, 0, 0]); B.quad(W, [x1, -4, zE], [x1, -4, zA], [x1, 3, zA], [x1, 3, zE], [-1, 0, 0]); B.quad(W, [x0, -4, zE], [x1, -4, zE], [x1, 3, zE], [x0, 3, zE], [0, 0, 1]); B.quad('floorServant', [x0, -n * dy, zE], [x1, -n * dy, zE], [x1, -n * dy, zL], [x0, -n * dy, zL], [0, 1, 0]); B.quad('oldwood', [x0, 3, zE], [x1, 3, zE], [x1, 3, zA], [x0, 3, zA], [0, -1, 0]);
  for (let i = 0; i < 6; i++) B.box('oldwood', x0, 2.8, zA - .7 - i * 1.1, x1, 3.02, zA - .54 - i * 1.1, { skip: '+y' });
  addSolid(2.2, -15.5, .14, 3.6, -4, 3, 0, { color: 0x4e3c34 }); addSolid(4.8, -15.5, .14, 3.6, -4, 3, 0, { color: 0x4e3c34 }); addSolid(3.5, -19.1, 1.4, .14, -4, 3);
}
