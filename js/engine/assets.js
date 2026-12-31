// Loads every picture, model and sculpt, and reports progress for the loading screen.
import * as THREE from 'three';
import { GLTFLoader } from '../../lib/loaders/GLTFLoader.js';

export const TEX = { // name: [size in metres, files]
  decrepit_wallpaper: 2.5, dark_paneled_wood: 1.4, checkered_pavement_tiles: 2.6, herringbone_parquet: 2.6, wood_floor_worn: 2, old_wooden_floor_01: 2, mossy_cobblestone: 2, stone_brick_wall_001: 2.5, brown_mud_leaves_01: 2.2,
  worn_plaster_wall: 1.8, damaged_plaster: 1.85, peeling_painted_wall: 1.8, diagonal_parquet: 2.36, worn_tile_floor: 2, long_white_tiles: 1.27, blue_plaster_weathered: 2, blue_painted_planks: 1, wooden_panels: 2.1, dark_wood: 1.6, castle_brick_07: 2.5, medieval_blocks_03: 2, roof_slates_02: 3, bark_brown_02: 1, quatrefoil_jacquard_fabric: .28, velour_velvet: .28, dirty_carpet: .6, weathered_planks: 2, white_plaster_rough_01: 1.6, rusty_metal_04: 2, brown_leather: .4, wood_cabinet_worn_long: 1, old_wood_floor: 3,
};
export const MODELS = 'ArmChair_01 ClassicConsole_01 GothicCabinet_01 GothicCommode_01 Rockingchair_01 Sofa_01 sofa_02 sofa_03 vintage_cabinet_01 vintage_grandfather_clock_01 wooden_bookshelf_worn gothic_coffee_table round_wooden_table_01 painted_wooden_cabinet large_castle_door Television_01 GreenChair_01 small_plastic_torch Camera_01 portable_cassette_player gothic_statue side_table_tall_01 painted_wooden_chair_01 painted_wooden_table painted_wooden_shelves Chandelier_03 lantern_chandelier_01 vintage_oil_lamp brass_candleholders antique_ceramic_vase_01 fancy_picture_frame_01 fancy_picture_frame_02 hanging_picture_frame_03 marble_bust_01 mantel_clock_01 ornate_mirror_01 bull_head horse_statue_01 standing_picture_frame_01 brass_goblets brass_pan_01 brass_pot_01 tea_set_01 wine_bottles_01 wooden_crate_01 cardboard_box_01 wicker_basket_01 vintage_suitcase old_bed_frame wheelchair_01 spinning_wheel_01 rubber_duck_toy carved_wooden_elephant electric_stove wooden_hammer_01 street_rat large_iron_gate street_lamp_02 painted_wooden_stool binder_notebook desk_lamp_arm_01 covered_car vintage_day_bed painted_wooden_cabinet_02 WoodenChair_01 WoodenTable_03 vintage_wooden_drawer_01 ClassicNightstand_01 Ottoman_01 painted_wooden_bench painted_wooden_nightstand round_wooden_table_02 wooden_broom wooden_bucket_01 wine_barrel_01 wooden_ladder_02 gallinera_chair wicker_basket_02 brass_vase_02 wooden_stool_01 jug_01 metal_jug pot_enamel_01 standing_picture_frame_02'.split(' ');
const DATA = ['silhouette', 'hand_torch', 'hand_fist', 'plush', 'bones', 'officer', 'spare', 'bather', 'watcher', 'venter', 'buttons'];

export const A = { tex: {}, models: {}, data: {}, small: false, phone: false, lite: false }; // small = phones and tablets: load the light copies in assets/small (made by tools/small.mjs). lite = it crashed last time, so go lighter still

function shrink(t, max) { // redraw a picture smaller before it reaches the graphics chip
  const i = t.image; if (!i || Math.max(i.width, i.height) <= max) return t; const k = max / Math.max(i.width, i.height), c = document.createElement('canvas'); c.width = i.width * k; c.height = i.height * k; c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); i.close?.(); t.image = c; t.source = new THREE.TextureSource(c); t.needsUpdate = true; return t;
}

// The internet hiccups. Ask for a file up to four times, waiting a bit longer each time, before giving up on it
export const again = async (f, tries = 4) => { for (let i = 1; ; i++) { try { return await f(); } catch (e) { if (i >= tries) throw e; await new Promise(r => setTimeout(r, 500 * i * i)); } } };
export const get = async url => { const r = await fetch(url); if (!r.ok) throw new Error(r.status + ' ' + url); return r; };
export async function loadAll(onProgress, maxAniso = 8) {
  const DIR = A.small ? 'assets/small/' : 'assets/'; const jobs = []; const tl = new THREE.TextureLoader(), gl = new GLTFLoader(); let done = 0, failed = [];
  const track = (p, name) => p.then(v => v, e => { failed.push(name); console.error('Could not load', name, e); return null; }).finally(() => { done++; onProgress(done / jobs.length); });
  for (const [n, size] of Object.entries(TEX)) for (const k of ['diff', 'nor', 'arm']) jobs.push([`${n}_${k}`, () => tl.loadAsync(`${DIR}textures/${n}_${k}.jpg`).then(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / size, 1 / size); t.anisotropy = maxAniso; if (k === 'diff') t.colorSpace = THREE.SRGBColorSpace; A.tex[`${n}_${k}`] = A.lite ? shrink(t, 256) : t; })]);
  for (const m of MODELS) jobs.push([m, () => gl.loadAsync(`${DIR}models/${m}.glb`).then(g => { if (A.lite) { const seen = new Set(); g.scene.traverse(o => { const mt = o.material; if (mt) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) if (mt[k] && !seen.has(mt[k])) { seen.add(mt[k]); shrink(mt[k], 128); } }); } g.scene.traverse(o => { if (o.isMesh) prepMesh(o, m, maxAniso); }); g.scene.updateMatrixWorld(true); g.scene.userData.box = new THREE.Box3().setFromObject(g.scene); A.models[m] = g.scene; })]);
  for (const d of DATA) jobs.push([d, async () => { const [j, b] = await Promise.all([get(`assets/data/${d}.json`).then(r => r.json()), get(`assets/data/${d}.bin`).then(r => r.arrayBuffer())]); A.data[d] = { j, b }; }]);
  jobs.push(['wren', () => new Promise((ok, no) => { const i = new Image(); i.onload = () => { A.wren = i; ok(); }; i.onerror = no; i.src = 'assets/pics/wren.jpg'; })]);
  jobs.push(['fonts', () => Promise.all(['16px Garamond', 'italic 16px Garamond', '16px Jost', '16px Handwriting', '16px Typewriter', '16px Newspaper', '700 16px Headline'].map(f => document.fonts.load(f)))]);
  // a few at a time so slower connections don't choke
  const queue = jobs.map(([n, f]) => () => track(again(f), n)); await Promise.all(Array.from({ length: A.small ? 5 : 10 }, async () => { while (queue.length) await queue.shift()(); }));
  if (failed.length) throw new Error('Missing files: ' + failed.join(', ')); plainTorch(A.models.small_plastic_torch);
}
// The scanned flashlight is bright yellow with a big logo. Make it plain black plastic, and take off the wrist strap
function plainTorch(g) { g.traverse(o => { if (!o.isMesh || /glass/.test(o.material.name)) return; const i = o.material.map.image, c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }); c.width = i.width; c.height = i.height; x.drawImage(i, 0, 0); const d = x.getImageData(0, 0, c.width, c.height), p = d.data; for (let k = 0; k < p.length; k += 4) { const hi = Math.max(p[k], p[k + 1], p[k + 2]), lo = Math.min(p[k], p[k + 1], p[k + 2]), l = p[k] * .3 + p[k + 1] * .6 + p[k + 2] * .1, red = p[k] > 110 && p[k + 1] < p[k] * .45; if (red) continue; const v = hi - lo > 45 ? 20 + l * .11 : l * .75; p[k] = v; p[k + 1] = v; p[k + 2] = v * 1.04; } x.putImageData(d, 0, 0); const t = o.material.map.clone(); t.image = c; t.source = new THREE.TextureSource(c); t.needsUpdate = true; o.material.map = t;
  const P = o.geometry.attributes.position, I = o.geometry.index, keep = []; for (let k = 0; k < I.count; k += 3) { const t = [I.getX(k), I.getX(k + 1), I.getX(k + 2)]; if (Math.max(...t.map(q => P.getX(q))) < .0285) keep.push(...t); } o.geometry.setIndex(keep); }); }
function prepMesh(o, name, aniso) {
  o.castShadow = o.receiveShadow = true; const m = o.material; m.envMapIntensity = 1;
  for (const k of ['map', 'normalMap', 'roughnessMap']) if (m[k]) m[k].anisotropy = Math.min(4, aniso);
  const n = m.name || ''; if (/_flame/.test(n)) { o.material = new THREE.MeshBasicMaterial({ name: n, map: m.map, color: new THREE.Color(7, 4.2, 1.9), transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }); o.castShadow = o.receiveShadow = false; return; } /* flames that came with a model: make them glow like ours */
  if (/glass/.test(n)) { m.transparent = true; m.opacity = .16; m.roughness = .08; m.metalness = 0; m.color.set(0x889090); m.depthWrite = false; o.castShadow = false; if (m.transmission) m.transmission = 0; }
}
// A copy of a model that shares its textures and shape
export function clone(name) { const s = A.models[name]; if (!s) throw new Error('No model ' + name); const c = s.clone(true); c.userData = { box: s.userData.box, id: name }; return c; }

// Once a picture is on the graphics chip the browser doesn't need its own copy. On phones, letting go of those copies is the difference between playing and crashing
export function freePictures(r, scene) { const use = new Map(), see = t => { if (t?.isTexture && t.source?.data && !t.isRenderTargetTexture && !t.isData3DTexture && !t.isDataTexture) (use.get(t.source) || use.set(t.source, new Set()).get(t.source)).add(t); }, mats = new Set(); scene.traverse(o => [].concat(o.material || []).forEach(m => mats.add(m))); for (const m of mats) { for (const k in m) see(m[k]); for (const k in m.uniforms || {}) see(m.uniforms[k].value); const u = m.userData?.u; if (u) see(u.uPat?.value); }
  let n = 0; for (const [s, ts] of use) { if (![...ts].every(t => r.properties.get(t).__version === t.version)) continue; const d = s.data, w = d.width, h = d.height; if (!w || !h) continue; s.data = { width: w, height: h }; if (d.close) d.close(); else if (d.getContext) d.width = d.height = 0; n++; } A.tex = {}; A.data = {}; return n; }

// Turn one of our own sculpts into geometry
export function sculptGeo(name, part) {
  const { j, b } = A.data[name], g = j.groups[part], geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(b, g.pos.o, g.pos.n), 3)); geo.setAttribute('normal', new THREE.BufferAttribute(new Int16Array(b, g.nor.o, g.nor.n), 3, true)); geo.setIndex(new THREE.BufferAttribute(new Uint32Array(b, g.idx.o, g.idx.n), 1));
  const n = g.pos.n / 3, ao = new Uint8Array(b, g.ao.o, g.ao.n), tag = g.tag ? new Uint8Array(b, g.tag.o, g.tag.n) : null, at = new Float32Array(n * 2); for (let i = 0; i < n; i++) { at[i * 2] = ao[i] / 255; at[i * 2 + 1] = tag ? tag[i] / 255 : 0; }
  geo.setAttribute('aoTag', new THREE.BufferAttribute(at, 2));
  if (g.si) { geo.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(b, g.si.o, g.si.n), 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint16Array(b, g.sw.o, g.sw.n), 4, true)); }
  return geo;
}
