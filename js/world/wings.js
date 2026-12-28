// The two long halls either side of the lift, and the five rooms off them: the store room, the sick room, the bathroom, the party and the coats.
// This file only builds what you see. What happens in there is in js/game/scares.js
import * as THREE from 'three';
import { M, rr, canvas } from './materials.js';
import { lathe } from './builder.js';
import { groups } from './mansion.js';
import { addSolid } from '../engine/physics.js';
import { put, decal, inRoom, light, candle, painting, makeDoor, own, lay, lampOn, page, plush, batterySpots } from './props.js';
import { hides } from './hides.js';
import { up, std, add, Box, Cyl, place, built, bulb, shutWindow, cog } from './upstairs.js';
import * as PC from './pieces.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), G = r => (groups[r] ??= new THREE.Group()), D2R = Math.PI / 180;

// ---------- cloth ----------
// Cloth hanging round something. rings: [height, half as wide, half as deep], from the top down. The folds get deeper towards the hem
export function hang(rings, { n = 48, m = 30, folds = 9, deep = .03, seed = 0, dirt = .5 } = {}) {
  const c = new THREE.CatmullRomCurve3(rings.map(([y, w, d]) => V(w, y, d))), P = [], C = [], U = [], I = [], q = V(), top = rings[0][0], low = rings.at(-1)[0];
  for (let j = 0; j <= m; j++) { c.getPoint(j / m, q); const k = Math.max(0, (top - q.y) / (top - low)), amp = deep * Math.pow(k, 1.3); for (let i = 0; i <= n; i++) { const a = i % n / n * Math.PI * 2, f = Math.sin(a * folds + seed + Math.sin(a * 2 + seed) * 1.3), g = f * amp + Math.sin(a * folds * 2 + seed * 3 + k * 4) * amp * .3; P.push(Math.cos(a) * (Math.max(0, q.x) + g), q.y, Math.sin(a) * (Math.max(0, q.z) + g)); const s = (1 - dirt * Math.pow(k, 2.2)) * (.80 + f * .20 * Math.min(1, k * 2)); C.push(s, s * (1 - k * dirt * .10), s * (1 - k * dirt * .2)); U.push(i / n * 3, q.y); } }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
// put a few shapes together into one, so each coat is a single thing to draw
function join(list) { const P = [], N = [], C = [], U = [], I = []; for (const [g, x = 0, y = 0, z = 0, rz = 0] of list) { const q = g.clone().applyMatrix4(new THREE.Matrix4().makeRotationZ(rz).setPosition(x, y, z)), b = P.length / 3, a = q.attributes; P.push(...a.position.array); N.push(...a.normal.array); U.push(...a.uv.array); C.push(...(a.color ? a.color.array : new Float32Array(a.position.count * 3).fill(.72))); for (const i of q.index.array) I.push(b + i); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g; }
const cloth = (color, o = {}) => std(color, .96, 0, { vertexColors: true, side: THREE.DoubleSide, ...o });
const person = seed => hang([[1.76, .004, .004], [1.748, .055, .060], [1.69, .105, .115], [1.58, .112, .122], [1.49, .098, .100], [1.43, .165, .118], [1.37, .235, .145], [1.18, .262, .175], [.80, .280, .215], [.40, .325, .275], [.012, .385, .345]], { seed, folds: 8 + seed % 3, deep: .042, dirt: .62 });
// somebody lying under a sheet
function lying(seed) { const g = new THREE.PlaneGeometry(1.0, 1.98, 26, 48).rotateX(-Math.PI / 2), p = g.attributes.position, b = (v, at, w) => Math.exp(-(((v - at) / w) ** 2)); for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), edge = Math.max(0, Math.abs(x) - .40) / .10; let h = Math.max(.19 * b(z, -.74, .13) * b(x, 0, .13), .20 * b(z, -.32, .30) * b(x, 0, .25), .15 * b(z, .10, .34) * b(x, 0, .22), .12 * b(z, .50, .30) * Math.max(b(x, .09, .09), b(x, -.09, .09)), .21 * b(z, .84, .08) * b(x, .02, .15)); h += Math.sin(x * 31 + seed + z * 6) * .006 + Math.sin(z * 17 + seed * 2 + x * 9) * .008; p.setY(i, h - edge * edge * .20); if (edge) p.setX(i, Math.sign(x) * (.40 + Math.min(1, edge) * .05 + Math.sin(z * 22 + seed) * .012)); } g.computeVertexNormals(); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(p.count * 3).fill(.8), 3)); return g; }

export function buildWings(B) {
  makeDoor('uSheets', 'z', 82, -7.5, 1.15, 2.4, { room: 'sheets', dir: 1 }); makeDoor('uWard', 'z', 82, -17, 1.15, 2.4, { room: 'ward', mat: 'trimPaint', math: 'trimPaint', dir: 1, locked: false, msg: 'uWard' }); makeDoor('uBath', 'z', 79, -14.6, 1.15, 2.4, { room: 'bath', mat: 'trimPaint', math: 'trimPaint', dir: -1 }); makeDoor('uFeast', 'z', 82, 5.4, 1.15, 2.4, { room: 'feast', dir: 1 }); makeDoor('uCoats', 'z', 79, 15, 1.15, 2.4, { room: 'coats', dir: -1 });
  north(B); south(B); sheets(B); ward(B); bath(B); feast(B); coats(B);
}

// ---------- the halls ----------
function north(B) {
  inRoom('north'); B.room = 'north'; B.box('runner', 79.9, 0, -21.3, 81.1, .012, -3.6, { bevel: .004 });
  for (const [z, f, id, s, t] of [[-5.0, 'e', 'fancy_picture_frame_01', 1.3, 4], [-9.4, 'e', 'hanging_picture_frame_03', 1.2, -6], [-11.4, 'e', 'fancy_picture_frame_02', 1.0, 3], [-18.6, 'e', 'fancy_picture_frame_01', 1.2, -9], [-4.9, 'w', 'fancy_picture_frame_02', 1.1, -4], [-10.4, 'w', 'fancy_picture_frame_01', 1.4, 2], [-13.6, 'w', 'hanging_picture_frame_03', 1.1, 8]]) painting(id, f === 'e' ? 79.14 : 81.86, 1.95, z, f, s, t);
  put('ClassicConsole_01', 81.56, -12.4, 270, { s: [.75, .92, .66] }); candle(81.6, .875, -12.0, .11); light(81.5, 1.2, -12.0, { power: 2.4, range: 5.5, flicker: .5 }); own(PC.deadPlant(.6, .10), 81.6, -12.75, 0, .875); put('painted_wooden_bench', 79.42, -11.6, 90, { tint: 0x8a6a5a }); put('GreenChair_01', 81.45, -20.9, 220, { tint: 0x8a7a70 });
  up.roller = put('wheelchair_01', 80.5, -20.3, 0, { solid: false }); decal('drag', 80.6, .0135, -9.6, 'up', 1.0, 5, 0); decal('hand', 79.142, 1.25, -12.9, 'e', .24, .46, 12); decal('hand', 79.142, 1.05, -13.4, 'e', .24, .46, -8); decal('damp', 81.858, 2.3, -14.6, 'w', 2.6, 1.9); decal('claw', 81.858, 1.6, -19.2, 'w', 1.2, 1.5, 6);
  batterySpots.push([81.5, .89, -12.3, 'north'], [79.45, .47, -11.3, 'north']); bulb('north', 80.5, -6.2, 3.3); bulb('north', 80.5, -12.6, 3.3, { flicker: .85 }); bulb('north', 80.5, -18.6, 3.3);
}
function south(B) {
  inRoom('south'); B.room = 'south'; B.box('runner', 79.9, 0, 3.6, 81.1, .012, 21.3, { bevel: .004 }); shutWindow('south', 80.5, 21.866, 180, 1.7, 2.1); { const l = light(80.5, 2.0, 20.6, { power: 3.2, range: 9, color: 0x7ea4e8, kind: 'lantern', flicker: .06 }); up.moonEnd = l; }
  for (const [z, f, id, s, t] of [[7.4, 'e', 'fancy_picture_frame_01', 1.4, -4], [10.6, 'e', 'hanging_picture_frame_03', 1.2, 5], [12.4, 'e', 'fancy_picture_frame_02', 1.0, -3], [8.6, 'w', 'fancy_picture_frame_02', 1.1, 6], [11.6, 'w', 'fancy_picture_frame_01', 1.3, -5], [17.2, 'w', 'hanging_picture_frame_03', 1.2, 3]]) painting(id, f === 'e' ? 79.14 : 81.86, 1.95, z, f, s, t);
  put('GothicCommode_01', 81.55, 14.4, 270); put('marble_bust_01', 81.6, 14.4, 268, { y: 1.21, solid: false }); put('vintage_suitcase', 79.4, 8.9, 90); put('vintage_suitcase', 79.36, 11.6, 84, { s: .8 }); put('painted_wooden_bench', 81.58, 19.0, 270, { tint: 0x8a6a5a }); decal('drag', 80.4, .0135, 12.2, 'up', 1.0, 4.6, 180); decal('claw', 79.142, 1.6, 17.6, 'e', 1.2, 1.5, -7); decal('runWords', 81.858, 1.95, 9.9, 'w', 2.1, 1.05, 0, ['DO NOT|SIT WITH THEM', 84]);
  batterySpots.push([81.5, .47, 18.7, 'south'], [79.45, .015, 6.4, 'south']); bulb('south', 80.5, 6.4, 3.3, { flicker: .85 }); bulb('south', 80.5, 12.8, 3.3); bulb('south', 80.5, 18.4, 3.3);
}

// ---------- the store room: everything is under a sheet ----------
function sheets(B) {
  inRoom('sheets'); B.room = 'sheets'; const geo = [0, 1, 2].map(person), mats = [0x6f685a, 0x665f52, 0x767060].map(c => cloth(c));
  up.figures = [[84.1, -10.6], [85.4, -4.7], [86.3, -9.0], [87.2, -5.9], [87.9, -10.8], [88.8, -7.9], [89.7, -4.6], [89.9, -10.2], [84.0, -4.4]].map(([x, z], i) => { const m = new THREE.Mesh(geo[i % 3], mats[(i * 2) % 3]), k = 1 + [-.06, .05, .0, .10, -.12, .03, -.02, .07, -.09][i]; m.castShadow = m.receiveShadow = true; m.scale.set(1, k, 1); m.position.set(x, 0, z); m.userData = { x, z, a: rr(0, 6.28), solid: addSolid(x, z, .24, .24, 0, 1.7 * k, 0, { tag: 'door', color: 0x8a8272 }) }; m.rotation.y = m.userData.a; G('sheets').add(m); return m; });
  for (const [id, x, z, r, s] of [['ArmChair_01', 90.2, -6.2, 262, 1], ['Rockingchair_01', 83.3, -11.2, 40, 1], ['vintage_cabinet_01', 85.4, -11.55, 0, 1], ['Sofa_01', 88.6, -3.6, 180, 1]]) { const o = put(id, x, z, r, { s }); PC.drape(G('sheets'), o); }
  put('wooden_bookshelf_worn', 83.6, -3.45, 180); put('wooden_crate_01', 90.3, -11.45, 4); put('wooden_crate_01', 89.2, -11.5, -5, { s: 1.1 }); put('cardboard_box_01', 90.3, -11.45, 30, { y: .36, solid: false }); put('vintage_suitcase', 87.0, -11.6, 178); put('wooden_ladder_02', 82.55, -10.0, 90);
  put('round_wooden_table_02', 90.25, -8.0, 10, { s: .9 }); own(PC.papers(4, .16), 90.25, -8.0, 0, .68); up.sheetCog = place(cog(), 'sheets', 90.2, .70, -8.0, 0); up.sheetCog.rotation.x = -Math.PI / 2; candle(90.42, .68, -7.8, .11); light(90.2, 1.05, -7.85, { power: 2.4, range: 5.5, flicker: .5 });
  batterySpots.push([89.25, .40, -11.45, 'sheets'], [83.4, .015, -8.9, 'sheets']); bulb('sheets', 86.4, -7.5, 3.6, { power: 4.2, flicker: .85 }); decal('drag', 84.2, .0072, -7.4, 'up', .9, 3.6, 90); decal('runWords', 86.6, 2.35, -11.862, 's', 2.4, 1.2, 0, ['STAND|STILL', 120]);
}

// ---------- the sick room ----------
const BEDS = [84.2, 86.6, 89.0, 91.4];
function ward(B) {
  inRoom('ward'); B.room = 'ward'; const white = cloth(0x7d7768), stain = cloth(0x685a4a); up.beds = [];
  for (const [side, z, deg] of [[-1, -20.72, 0], [1, -13.28, 180]]) BEDS.forEach((x, i) => {
    put('old_bed_frame', x, z, deg, { tint: 0x9aa098 }); const mt = add(G('ward'), Box(.84, .15, 1.84), M.linen, x, .50, z); mt.name = 'mattress'; const full = side < 0 ? i !== 2 : i !== 1; if (full) { const b = add(G('ward'), lying(i * 3 + side), i % 2 ? white : stain, x, .585, z); b.rotation.y = deg * D2R; }
    else { decal('splat', x, .582, z, 'up', .9, .9, i * 50); } up.beds.push({ x, z }); hides.push({ id: 'bed', room: 'ward', label: 'Hide under the bed', aim: [V(x, .35, z - side * 1.0), V(x - .45, .35, z - side * .5), V(x + .45, .35, z - side * .5), V(x - .45, .35, z), V(x + .45, .35, z)], spot: () => ({ eye: V(x, .24, z - side * .42), yaw: side > 0 ? 0 : Math.PI, span: 1.0, up: .16 }) });
  });
  // curtains on rails between the beds
  const cg = new THREE.PlaneGeometry(1.9, 1.75, 60, 1); { const p = cg.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 26) * .035 + Math.sin(p.getX(i) * 9) * .02); cg.computeVertexNormals(); cg.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(p.count * 3).fill(.75), 3)); }
  for (const [z, s] of [[-20.9, 1], [-13.1, -1]]) for (const x of [85.4, 87.8, 90.2]) { const q = add(G('ward'), cg, white, x, 1.22, z); q.rotation.y = Math.PI / 2; add(G('ward'), Cyl(.012, .012, 2.0, 8), M.iron, x, 2.11, z, Math.PI / 2); add(G('ward'), Cyl(.012, .016, 2.11, 8), M.iron, x, 1.055, z + s * .98); addSolid(x, z, .04, .95, .3, 2.1, 0, { color: 0x8a8272 }); }
  for (const [x, z, r] of [[85.0, -21.6, 0], [90.65, -21.6, 0], [83.3, -12.5, 180], [88.2, -12.45, 180]]) put('painted_wooden_nightstand', x, z, r, { s: .8, tint: 0xb8c0b4 });
  // somebody is sitting at the far end, waiting to be noticed
  up.sitter = new THREE.Group(); const ch = put('wheelchair_01', 0, 0, 0, { solid: false }); up.sitter.add(ch); const who = up.sitterBody = add(up.sitter, hang([[.84, .004, .004], [.832, .055, .06], [.775, .108, .118], [.67, .114, .124], [.59, .098, .10], [.53, .17, .12], [.46, .235, .15], [.28, .25, .20], [.12, .27, .30], [.05, .29, .40], [-.10, .27, .43], [-.34, .25, .42]], { seed: 5, deep: .03, dirt: .7 }), white, 0, .50, .02); who.rotation.y = 0; up.wardCog = cog(); up.wardCog.position.set(0, .625, .33); up.wardCog.rotation.x = -1.2; up.sitter.add(up.wardCog); place(up.sitter, 'ward', 92.0, 0, -17, 270);
  page('journal7', 7, 82.96 + 2.0, .512, -21.55, [-Math.PI / 2, 0, .3]); candle(90.55, .50, -21.65, .09); light(90.6, .95, -21.5, { power: 2.2, range: 5, flicker: .5 }); batterySpots.push([83.3, .515, -12.5, 'ward'], [88.2, .515, -12.45, 'ward']); shutWindow('ward', 92.866, -17, 270, 1.8, 1.9); up.wardMoon = light(91.6, 2.4, -17, { power: 2.2, range: 10, color: 0x7ea4e8, kind: 'lantern', flicker: .05 });
  decal('drag', 86.4, .0072, -17.1, 'up', 1.0, 6, 90); decal('hand', 84.2, .9, -21.862, 's', .24, .46, 20); decal('damp', 87.5, 2.6, -12.138, 'n', 3, 1.8); bulb('ward', 85.6, -17, 3.6, { power: 5 }); bulb('ward', 89.8, -17, 3.6, { power: 5, flicker: .85 }); put('wooden_stool_01', 84.9, -15.6, 20);
}

// ---------- the bathroom ----------
function bath(B) {
  inRoom('bath'); B.room = 'bath'; const x = 73.7, z = -17.6, g = new THREE.Group(), tub = hang([[.17, .01, .01], [.17, .55, .20], [.21, .67, .27], [.40, .76, .33], [.585, .80, .365], [.62, .83, .395], [.605, .87, .43], [.55, .855, .415], [.30, .81, .375], [.14, .64, .27], [.11, .01, .01]], { n: 56, m: 66, deep: 0, dirt: .4 }); add(g, tub, std(0x8a8474, .25, 0, { vertexColors: true, side: THREE.DoubleSide, envMapIntensity: 2 }));
  for (const [a, b] of [[-.55, -.24], [.55, -.24], [-.55, .24], [.55, .24]]) { const f = add(g, new THREE.SphereGeometry(.055, 12, 8), M.iron, a, .06, b); f.scale.y = 1.25; } add(g, Cyl(.014, .014, .66, 10), M.brass, -.93, .33, 0); add(g, Cyl(.013, .013, .22, 10), M.brass, -.85, .72, 0, 0, 0, 1.2); add(g, Cyl(.016, .016, .10, 10), M.brass, -.92, .70, 0);
  up.tubWater = add(g, new THREE.CircleGeometry(1, 48), std(0x2a0a07, .16, 0, { envMapIntensity: 1 }), 0, .50, 0, -Math.PI / 2); up.tubWater.scale.set(.775, .345, 1); up.tubWater.castShadow = false; const eye = new THREE.MeshBasicMaterial({ color: new THREE.Color(14, .6, .18) }); up.tubEyes = new THREE.Group(); for (const s of [-1, 1]) add(up.tubEyes, new THREE.SphereGeometry(.012, 12, 8), eye, .10, .506, s * .042).castShadow = false; up.tubEyes.visible = false; g.add(up.tubEyes); place(g, 'bath', x, 0, z, 90); up.tub = V(x, .5, z); addSolid(x, z, .44, .88, 0, .62, 0, { see: true, color: 0xa8a494 });
  put('painted_wooden_cabinet', 76.6, -19.6, 0, { tint: 0xb8c0b4 }); put('ornate_mirror_01', 78.84, -17.6, 270, { y: 1.75, s: 1.7, solid: false, rough: .10 }); put('ClassicNightstand_01', 78.55, -17.6, 270, { tint: 0xb8c0b4 }); put('metal_jug', 78.55, -17.75, 20, { y: .705, solid: false }); put('wooden_stool_01', 72.6, -16.0, 10); put('wooden_bucket_01', 75.1, -19.5, 40); put('wicker_basket_02', 78.4, -13.5, 20, { solid: false }); put('Ottoman_01', 75.6, -13.5, 0, { s: .8, tint: 0x8a9088 });
  decal('drag', 75.2, .0072, -15.8, 'up', .9, 4, 48); decal('pool', 74.9, .0070, -17.2, 'up', 1.2, 1.2); decal('hand', 72.142, 1.25, -17.1, 'e', .24, .46, 14); decal('hand', 72.142, 1.0, -18.2, 'e', .24, .46, -16); decal('runWords', 75.4, 2.35, -19.862, 's', 2.0, 1.0, 0, ['IT CAN HOLD|ITS BREATH', 84]);
  candle(76.4, 1.185, -19.6, .10); light(76.4, 1.55, -19.45, { power: 2.4, range: 6, flicker: .5 }); batterySpots.push([76.9, 1.195, -19.55, 'bath'], [78.45, .72, -17.4, 'bath']); bulb('bath', 75.5, -16.5, 3.4, { power: 5.5, flicker: .85 }); shutWindow('bath', 72.137, -15.0, 90, 1.0, 1.5);
}

// ---------- the party ----------
function feast(B) {
  inRoom('feast'); B.room = 'feast'; lay(87.6, 8.4, 8.6, 4.6, 'crimson', 0); for (const x of [85.3, 87.65, 90.0]) put('painted_wooden_table', x, 8.4, 0, { tint: 0x8a6a58 }); add(G('feast'), Box(7.0, .012, .62), M.linen, 87.65, .966, 8.4); const src = plush('spare'), plate = lathe([[0, .004], [.07, .004], [.075, .010], [.115, .018], [.115, .022], [.074, .014], [0, .010]], 26), china = std(0xb8b09c, .25);
  up.guests = []; const seat = (x, z, deg) => { put('painted_wooden_chair_01', x, z, deg, { tint: 0x8a7a68 }); const t = src.clone(true), a = deg * D2R; t.userData.head = t.children[1]; t.scale.setScalar(1.18); t.position.set(x + Math.sin(a) * .05, .47, z + Math.cos(a) * .05); t.rotation.y = a; t.userData.home = { p: t.position.clone(), a }; G('feast').add(t); up.guests.push(t); const px = x + Math.sin(a) * .52, pz = z + Math.cos(a) * .52; add(G('feast'), plate, china, px, .972, pz); };
  for (const x of [84.9, 86.55, 88.2, 89.85]) { seat(x, 7.55, 0); seat(x, 9.25, 180); }
  // the best chair, at the head of the table, is empty
  put('WoodenChair_01', 92.0, 8.4, 270, { tint: 0x8a6a58 }); const lid = up.lid = new THREE.Group(), silver = std(0x9a9a96, .24, 1, { envMapIntensity: 3, side: THREE.DoubleSide }); add(lid, new THREE.SphereGeometry(.165, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2), silver).scale.y = .82; add(lid, new THREE.SphereGeometry(.02, 14, 10), silver, 0, .152, 0); place(lid, 'feast', 90.88, .976, 8.4, 0); add(G('feast'), plate, china, 90.88, .972, 8.4).scale.setScalar(1.5); up.feastCog = place(cog(), 'feast', 90.88, 1.0, 8.4, 0); up.feastCog.rotation.x = -Math.PI / 2; up.feastCog.visible = false;
  for (const x of [85.7, 89.05]) { put('brass_candleholders', x, 8.4, 90, { y: .97, s: .5, solid: false }); } up.partyLights = [light(85.7, 1.65, 8.4, { power: 4, range: 7, flicker: .5 }), light(89.05, 1.65, 8.4, { power: 4, range: 7, flicker: .5 })]; put('brass_goblets', 87.4, 8.35, 30, { y: .972, s: .7, solid: false }); put('wine_bottles_01', 86.6, 8.45, 170, { y: .972, solid: false });
  put('GothicCabinet_01', 92.2, 11.6, 270); put('vintage_cabinet_01', 86.0, 12.55, 180); put('ClassicConsole_01', 88.2, 3.42, 0); own(PC.deadPlant(.6, .10), 87.8, 3.4, 0, .95); lampOn(88.6, .95, 3.42, { power: 3.6 }); put('gallinera_chair', 91.9, 3.9, 320, { tint: 0xc0a898 }); painting('fancy_picture_frame_01', 90.4, 2.1, 3.14, 's', 2.0, -3); painting('fancy_picture_frame_02', 89.4, 2.1, 12.86, 'n', 1.6, 4); decal('runWords', 85.2, 2.35, 3.138, 's', 2.4, 1.2, 0, ['EVERYBODY|CAME', 104]);
  hides.push({ id: 'table', room: 'feast', label: 'Hide under the table', aim: [-1, 1].flatMap(s => [84.4, 85.7, 87.4, 89.0, 90.3].map(x => V(x, .5, 8.4 + s * .62))), spot: p => { const s = p.z < 8.4 ? -1 : 1; return { eye: V(Math.max(84.5, Math.min(90.6, p.x)), .42, 8.4 - s * .10), yaw: s < 0 ? 0 : Math.PI, span: 1.1, up: .25 }; } });
  batterySpots.push([88.0, .965, 3.5, 'feast'], [91.9, .52, 3.95, 'feast']); bulb('feast', 87.6, 6.0, 3.9, { power: 5 });
}

// ---------- the coats ----------
const coatGeo = () => { const arm = hang([[0, .035, .035], [-.02, .062, .058], [-.30, .060, .056], [-.62, .056, .052], [-.66, .052, .050]], { n: 14, m: 9, folds: 3, deep: .010, dirt: .3 }); return join([[hang([[-.02, .015, .012], [-.045, .06, .035], [-.075, .15, .050], [-.12, .205, .062], [-.28, .212, .074], [-.60, .205, .082], [-.90, .225, .098], [-1.16, .255, .115], [-1.18, .245, .105]], { n: 30, m: 20, folds: 7, deep: .022, dirt: .45, seed: 2 })], [arm, .195, -.11, 0, .10], [arm, -.195, -.11, 0, -.10]]); };
const _o = new THREE.Object3D();
export function hangCoat(row, i, tilt = 0) { const c = row.list[i]; _o.position.set(row.x + c.dx, row.y, c.z); _o.rotation.set(tilt, c.a, 0, 'YXZ'); _o.scale.set(c.s, c.s * c.l, c.s); _o.updateMatrix(); row.m.setMatrixAt(i, _o.matrix); }
function coats(B) {
  inRoom('coats'); B.room = 'coats'; const geo = coatGeo(), mat = cloth(0xffffff), tone = [0x2c2a2e, 0x3a2f26, 0x26303a, 0x403a30, 0x2a3328, 0x33262a].map(c => new THREE.Color(c)); lay(74, 16.5, 8.4, 6.6, 'navy', 0);
  // three rails across the room, open at one end each, so you have to weave between them
  up.rows = [[77.0, 12.25, 19.2], [75.0, 13.9, 20.8], [73.0, 12.25, 19.2]].map(([x, a, b]) => { const y = 1.86, n = Math.floor((b - a) / .235), m = new THREE.InstancedMesh(geo, mat, n), row = { x, y, a, b, m, list: [] }; for (let i = 0; i < n; i++) { row.list.push({ z: a + .12 + i * .235, dx: rr(-.03, .03), a: rr(-.16, .16), s: rr(.94, 1.06), l: rr(.86, 1.12) }); m.setColorAt(i, tone[Math.floor(rr(0, 5.99))]); hangCoat(row, i); } m.castShadow = m.receiveShadow = true; m.frustumCulled = false; G('coats').add(m); add(G('coats'), Cyl(.016, .016, b - a + .1, 12), M.iron, x, y + .03, (a + b) / 2, Math.PI / 2); for (const z of [a, b]) { add(G('coats'), Cyl(.016, .016, y + .03, 12), M.iron, x, (y + .03) / 2, z); add(G('coats'), Box(.5, .03, .05), M.iron, x, .015, z); } addSolid(x, (a + b) / 2, .20, (b - a) / 2 - .02, 0, 1.95, 0, { color: 0x2c2a2e }); return row; });
  // four red ones. Something is in one of the pockets
  const red = cloth(0x561311); up.reds = [[77.42, 18.0, 1], [75.42, 15.2, 1], [73.42, 17.6, 1], [69.5, 14.6, 1]].map(([x, z, s]) => { const g = new THREE.Group(), q = add(g, geo, red); q.position.y = 1.9; q.rotation.y = Math.PI / 2; place(g, 'coats', x, 0, z, 0); add(G('coats'), Box(.12, .02, .02), M.iron, x - .06, 1.9, z); g.userData = { side: s, at: V(x + .08, 1.15, z) }; return g; });
  up.coatCog = cog(); up.coatCog.visible = false; G('coats').add(up.coatCog); for (const [x, z, y] of [[77, 15.4, 90], [73, 14.4, 270]]) hides.push({ id: 'coats', room: 'coats', label: 'Hide in the coats', aim: [V(x + .25, 1.2, z), V(x - .25, 1.2, z)], spot: p => { const s = p.x > x ? 1 : -1; return { eye: V(x + s * .02, 1.50, z), yaw: s > 0 ? -Math.PI / 2 : Math.PI / 2, span: .7, up: .22 }; } });
  put('vintage_wooden_drawer_01', 70.1, 19.9, 0, { s: .85 }); put('ornate_mirror_01', 71.6, 12.16, 0, { y: 1.7, s: 1.8, solid: false, rough: .12 }); put('Ottoman_01', 70.2, 16.8, 80, { tint: 0x6a5a68 }); put('vintage_suitcase', 71.7, 20.6, 182); put('cardboard_box_01', 78.4, 20.3, 20); put('cardboard_box_01', 78.45, 12.5, 80, { s: 1.1 }); own(PC.coatRack(), 69.6, 12.6, 0, 0, [.18, .18, 1.8]);
  lampOn(70.0, .93, 19.8, { power: 3.4, cast: .7 }); batterySpots.push([70.35, .945, 19.7, 'coats'], [78.4, .36, 20.3, 'coats']); decal('damp', 72, 2.4, 20.862, 'n', 2.6, 1.8); decal('claw', 69.142, 1.6, 18.2, 'e', 1.2, 1.5, 5); bulb('coats', 78.1, 14.2, 3.4, { power: 4 }); bulb('coats', 72.0, 18.4, 3.4, { power: 4, flicker: .85 });
}
