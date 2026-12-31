// Every surface in the mansion. Scanned textures plus extra dirt, damp and wallpaper patterns on top.
import * as THREE from 'three';
import { A } from '../engine/assets.js';
import { hookMaterials } from './gi.js';

// Lights this close to a wall would burn a white hole in it, so cap how strong they get
THREE.ShaderChunk.lights_pars_begin = THREE.ShaderChunk.lights_pars_begin.replace('max( pow( lightDistance, decayExponent ), 0.01 )', 'max( pow( lightDistance, decayExponent ), 0.3 )').replace(/^/, 'float giOcc = 1.;\n'); // giOcc: how open the spot is, see gi.js
hookMaterials();
// Bounced torch light should make things glow, not leave shiny dots on wet floors and glass.
// Bounce lamps are the only ones with a falloff of 1.6, so that's how the shader spots them.
{ const k = 'lights_fragment_begin', s = THREE.ShaderChunk[k], call = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );'; const i = s.indexOf(call); if (i < 0) console.warn('Bounce light patch did not apply'); else THREE.ShaderChunk[k] = s.slice(0, i) + `{ vec3 keepSpec = reflectedLight.directSpecular; directLight.color *= mix( 1., giOcc, .75 ); ${call} if ( abs( pointLight.decay - 1.6 ) < .02 ) reflectedLight.directSpecular = keepSpec; }` + s.slice(i + call.length); }
export const M = {};
export const shared = { tNoise: { value: null }, time: { value: 0 }, wet: { value: 0 }, rise: { value: 0 } }; // rise = how far the top floor has slid up past the lift
let rs = 1234567; export const rand = () => { rs ^= rs << 13; rs ^= rs >>> 17; rs ^= rs << 5; return (rs >>> 0) / 4294967296; };
export const rr = (a, b) => a + (b - a) * rand();
export const pick = a => a[Math.floor(rand() * a.length)];

export function canvas(w, h, draw, o = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h); if (o.raw) return c;
  if (A.small && Math.max(w, h) >= 256) { const k = A.lite ? .4 : h > w * 1.2 && w >= 700 ? .7 : .5, s = document.createElement('canvas'); s.width = Math.round(w * k); s.height = Math.round(h * k); const q = s.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(c, 0, 0, s.width, s.height); c.width = c.height = 0; return finish(s, o); } return finish(c, o);
}
function finish(c, o) {
  const t = new THREE.CanvasTexture(c); if (o.srgb !== false) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = o.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
export function noiseTexture(S = 256) { // four layers of tiling cloud noise in one picture
  const d = new Uint8Array(S * S * 4);
  for (let ch = 0; ch < 4; ch++) {
    const acc = new Float32Array(S * S); let amp = 1, tot = 0;
    for (let o = 0; o < 5; o++) { const n = 4 << o, g = new Float32Array(n * n).map(() => rand()); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const fx = x / S * n, fy = y / S * n, ix = fx | 0, iy = fy | 0, u = fx - ix, v = fy - iy, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), i1 = (ix + 1) % n, j1 = (iy + 1) % n; acc[y * S + x] += amp * ((g[iy * n + ix] * (1 - a) + g[iy * n + i1] * a) * (1 - b) + (g[j1 * n + ix] * (1 - a) + g[j1 * n + i1] * a) * b); } tot += amp; amp *= .55; }
    let lo = 1e9, hi = 0; for (const v of acc) { lo = Math.min(lo, v); hi = Math.max(hi, v); } for (let i = 0; i < S * S; i++) d[i * 4 + ch] = (acc[i] - lo) / (hi - lo) * 255;
  }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

// Adds world-space grime, damp near floors/ceilings, and an optional printed pattern.
export function weather(mat, o = {}) {
  const u = { uTint: { value: new THREE.Color(o.tint ?? 0xffffff) }, uGrime: { value: o.grime ?? .6 }, uTop: { value: o.top ?? 99 }, uPat: { value: o.pattern ?? null }, uPatC: { value: new THREE.Color(o.patColor ?? 0xffffff) }, uPatS: { value: new THREE.Vector2(...(o.patSize ?? [.62, .92])) }, uGloss: { value: o.gloss ?? 1 }, uFloor: { value: o.floor ? 1 : 0 } };
  mat.userData.u = u;
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, u, { tNoise: shared.tNoise, uTime: shared.time, uWet: shared.wet, uRise: shared.rise });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vWN;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vW = (modelMatrix * vec4(position, 1.)).xyz; vWN = mat3(modelMatrix) * normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW; varying vec3 vWN; uniform sampler2D tNoise; uniform vec3 uTint, uPatC; uniform float uGrime, uTop, uGloss, uTime, uWet, uFloor, uRise; uniform vec2 uPatS; float gRough = 1., gPud = 0.;
      ${o.pattern ? 'uniform sampler2D uPat;' : ''}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      { vec3 an = abs(vWN), wp = vW; wp.y -= uRise * step(50., vW.x) * step(vW.x, 83.66); /* dirt travels with a wall that moves */ vec2 q = an.y > .6 ? wp.xz : (an.x > an.z ? wp.zy : wp.xy);
        vec4 n1 = texture2D(tNoise, q * .073), n2 = texture2D(tNoise, q * .31 + .37); float g = n1.r * .65 + n2.g * .35;
        diffuseColor.rgb *= uTint;
        ${o.pattern ? `float pt = texture2D(uPat, q / uPatS).r; pt *= smoothstep(.28, .5, n2.b + n1.a * .4); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * uPatC, pt); gRough *= mix(1., .72, pt);` : ''}
        diffuseColor.rgb *= mix(1., .42 + .95 * g, uGrime);
        float low = an.y > .6 ? 0. : (1. - smoothstep(0., .55 + n2.r * .5, wp.y)) + smoothstep(uTop - .9 - n1.g * .9, uTop, wp.y) * .8;
        diffuseColor.rgb *= 1. - low * .55 * uGrime; float st = smoothstep(.62, .8, texture2D(tNoise, vec2(q.x * .6, q.y * .045)).b) * step(an.y, .6); diffuseColor.rgb *= 1. - st * .38 * uGrime;
        gRough *= mix(1.14, .72, smoothstep(.45, .8, n1.b)) * uGloss; float pud = uWet * uFloor * smoothstep(.52, .68, n1.a); gPud = pud; gRough = mix(gRough, .07, pud); diffuseColor.rgb *= 1. - pud * .45; }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = clamp(roughnessFactor * gRough, .045, 1.);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(mix(normal, nonPerturbedNormal, gPud * .92));')
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>' + (o.matte ? '\n gl_FragColor.a = .8;' : ''));
  };
  mat.customProgramCacheKey = () => 'weather' + (o.pattern ? 1 : 0) + (o.matte ? 'm' : ''); return mat;
}
export function pbr(name, o = {}) {
  const t = k => A.tex[`${name}_${k}`]; let tx = t('diff'), nm = t('nor'), ar = t('arm');
  if (o.size) { const f = 1 / o.size; [tx, nm, ar] = [tx, nm, ar].map(q => { const c = q.clone(); c.repeat.set(f, f); return c; }); }
  if (o.rot) { [tx, nm, ar] = [tx, nm, ar].map(q => { const c = q.clone(); c.rotation = Math.PI / 2; return c; }); }
  const m = new THREE.MeshStandardMaterial({ map: tx, normalMap: nm, roughnessMap: ar, roughness: o.rough ?? 1, metalness: o.metal ?? 0, side: o.side ?? THREE.FrontSide }); if (o.metal) { m.metalnessMap = ar; } if (o.ao !== false) { m.aoMap = ar; m.aoMapIntensity = .9; }
  m.normalScale.setScalar(o.bump ?? 1); m.name = name; return weather(m, o);
}

function damask(g, w, h) { // hand-made Victorian wallpaper motif
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h); const motif = (cx, cy, s) => { g.save(); g.translate(cx, cy); g.scale(s, s); g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineCap = 'round';
    for (const f of [1, -1]) { g.save(); g.scale(f, 1);
      g.beginPath(); g.moveTo(0, -118); g.bezierCurveTo(34, -84, 40, -52, 12, -22); g.bezierCurveTo(6, -40, 4, -60, 0, -118); g.fill();
      g.beginPath(); g.moveTo(4, -12); g.bezierCurveTo(44, -56, 92, -40, 78, 4); g.bezierCurveTo(72, -20, 44, -20, 30, 4); g.bezierCurveTo(56, 2, 66, 30, 44, 44); g.bezierCurveTo(48, 20, 22, 14, 4, 30); g.fill();
      g.beginPath(); g.moveTo(2, 40); g.bezierCurveTo(30, 44, 54, 70, 40, 104); g.bezierCurveTo(30, 82, 14, 80, 0, 122); g.fill();
      g.lineWidth = 5; g.beginPath(); g.moveTo(78, 4); g.bezierCurveTo(104, 34, 92, 70, 62, 72); g.stroke(); g.beginPath(); g.arc(60, 66, 7, 0, 7); g.fill(); g.beginPath(); g.moveTo(34, -64); g.bezierCurveTo(64, -92, 84, -72, 74, -56); g.stroke(); g.beginPath(); g.arc(72, -54, 6, 0, 7); g.fill(); g.restore(); }
    g.fillStyle = '#000'; g.beginPath(); g.ellipse(0, -52, 5, 22, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(0, 6, 9, 12, 0, 0, 7); g.fill(); g.restore(); };
  const s = w / 256; for (const [x, y] of [[.5, .5], [0, 0], [1, 0], [0, 1], [1, 1]]) motif(x * w, y * h, s * .98);
}
function stripes(g, w, h) { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(0, 0, w * .42, h); g.fillStyle = '#888'; g.fillRect(w * .48, 0, w * .02, h); g.fillRect(w * .92, 0, w * .02, h); }
function stars(g, w, h) { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; const star = (x, y, r, k) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + k, q = i % 2 ? r * .45 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill(); }; for (const [x, y] of [[.25, .25], [.75, .75]]) star(x * w, y * h, w * .09, .3); g.beginPath(); g.arc(w * .75, h * .25, w * .075, 0, 7); g.fill(); g.fillStyle = '#000'; g.beginPath(); g.arc(w * .785, h * .235, w * .065, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(w * .25, h * .75, w * .025, 0, 7); g.fill(); }

export function makeMaterials() {
  shared.tNoise.value = noiseTexture(); const dam = canvas(512, 760, damask, { srgb: false }), str = canvas(128, 16, stripes, { srgb: false }), sta = canvas(256, 256, stars, { srgb: false });
  const w = (n, m) => { M[n] = m; m.name = n; };
  w('wallFoyer', pbr('decrepit_wallpaper', { tint: 0xa8463c, pattern: dam, patColor: 0x4a3432, top: 7.4, grime: .75, ao: false }));
  w('wallParlor', pbr('decrepit_wallpaper', { tint: 0x5f8a6c, pattern: dam, patColor: 0x3f5a48, top: 4, grime: .75, ao: false }));
  w('wallDining', pbr('decrepit_wallpaper', { tint: 0xb08a52, pattern: str, patColor: 0x6a4a3a, patSize: [.34, 1], top: 4, grime: .8, ao: false }));
  w('wallLibrary', pbr('wooden_panels', { tint: 0x9a7a68, top: 4.6, grime: .55 }));
  w('wallKitchen', pbr('worn_plaster_wall', { tint: 0xb9c4ae, top: 3.6, grime: .8 }));
  w('tileKitchen', pbr('long_white_tiles', { tint: 0xc4cdbc, grime: .95, gloss: .55 }));
  w('wallHall', pbr('peeling_painted_wall', { tint: 0x96625a, top: 3.4, grime: .85 }));
  w('wallNursery', pbr('blue_plaster_weathered', { tint: 0x9fc4d8, pattern: sta, patColor: 0xffd98a, patSize: [.55, .55], top: 3.6, grime: .75 }));
  w('wainNursery', pbr('blue_painted_planks', { tint: 0xc9b26a, grime: .7, rot: true }));
  w('wallServant', pbr('damaged_plaster', { tint: 0x9c9484, top: 3.2, grime: .85 }));
  w('wallBasement', pbr('castle_brick_07', { tint: 0x7a6a62, grime: .9 }));
  w('wainscot', pbr('dark_paneled_wood', { tint: 0xb08a72, grime: .55, gloss: .75, size: 1.12 }));
  w('trim', pbr('dark_wood', { tint: 0x6e4c3e, grime: .5, gloss: .72, ao: false })); w('trimV', pbr('dark_wood', { tint: 0x6a493c, grime: .55, gloss: .72, ao: false }));
  w('trimWhite', pbr('white_plaster_rough_01', { tint: 0xb9b2a0, grime: .7, ao: false })); w('trimPaint', pbr('wood_cabinet_worn_long', { tint: 0xb4c0b0, grime: .7, ao: false, rot: true }));
  w('floorFoyer', pbr('checkered_pavement_tiles', { tint: 0xd8cfc4, grime: .5, gloss: .42, floor: true, bump: .8 })); w('floorParlor', pbr('herringbone_parquet', { tint: 0x8a6650, grime: .6, gloss: .7, floor: true }));
  w('floorDining', pbr('diagonal_parquet', { tint: 0x7a4a34, grime: .6, gloss: .72, floor: true })); w('floorLibrary', pbr('wood_floor_worn', { tint: 0x7c5846, grime: .6, gloss: .75, floor: true }));
  w('floorKitchen', pbr('worn_tile_floor', { tint: 0xb0b8b0, grime: .7, gloss: .6, floor: true })); w('floorHall', pbr('old_wood_floor', { tint: 0xa08470, grime: .6, gloss: .8, floor: true }));
  w('floorNursery', pbr('old_wooden_floor_01', { tint: 0x9a8068, grime: .7, gloss: .85, floor: true })); w('floorServant', pbr('medieval_blocks_03', { tint: 0x8c867c, grime: .8, floor: true }));
  w('ceiling', pbr('worn_plaster_wall', { tint: 0x9a9184, grime: .85, ao: false })); w('ceilingFoyer', pbr('white_plaster_rough_01', { tint: 0x8c8274, grime: .85, ao: false }));
  w('stone', pbr('medieval_blocks_03', { tint: 0xa09a90, grime: .7 })); w('brick', pbr('castle_brick_07', { tint: 0x8a6a5a, grime: .8 }));
  w('curtain', pbr('velour_velvet', { tint: 0x7a2024, grime: .6, side: THREE.DoubleSide, size: .5, ao: false })); w('runner', pbr('quatrefoil_jacquard_fabric', { matte: true, tint: 0xa04a48, grime: .7, size: .5 })); w('carpet', pbr('dirty_carpet', { matte: true, tint: 0xb0a89c, grime: .7 }));
  w('oldwood', pbr('weathered_planks', { tint: 0xe0c4a4, grime: .6, rot: true })); w('oldwoodV', pbr('weathered_planks', { tint: 0xd8b898, grime: .6 })); w('metal', pbr('rusty_metal_04', { metal: .8, grime: .5 })); w('vent', pbr('rusty_metal_04', { metal: .45, grime: .45, tint: 0x8fb2c0, size: 1.3 }));
  w('facade', pbr('stone_brick_wall_001', { tint: 0x74767c, grime: .8 })); w('roof', pbr('roof_slates_02', { tint: 0x585e6a, grime: .7 })); w('mud', pbr('brown_mud_leaves_01', { tint: 0x74706a, grime: .8, floor: true, gloss: .8 })); w('cobble', pbr('mossy_cobblestone', { tint: 0x9a9a98, grime: .6, floor: true, gloss: .55 })); w('bark', pbr('bark_brown_02', { tint: 0x55504c, grime: .5 }));
  // the top floor
  w('wallGallery', pbr('decrepit_wallpaper', { tint: 0x8a6288, pattern: dam, patColor: 0x4a3a4c, top: 3.3, grime: .8, ao: false })); w('wallPlay', pbr('decrepit_wallpaper', { tint: 0xc2a04e, pattern: sta, patColor: 0x7a3a2a, patSize: [.7, .7], top: 3.6, grime: .75, ao: false })); w('wainPlay', pbr('blue_painted_planks', { tint: 0x8fae9a, grime: .7, rot: true }));
  w('wallShop', pbr('damaged_plaster', { tint: 0xa8a08c, top: 3.6, grime: .85 })); w('wallStudy', pbr('wooden_panels', { tint: 0x6f8a78, top: 3.6, grime: .6 })); w('wallBed', pbr('decrepit_wallpaper', { tint: 0x6478a4, pattern: str, patColor: 0x3a4260, patSize: [.34, 1], top: 3.6, grime: .8, ao: false })); w('wallLobby', pbr('castle_brick_07', { tint: 0x8a7468, top: 3.8, grime: .85 }));
  const std = (n, o) => { M[n] = new THREE.MeshStandardMaterial(o); M[n].name = n; return M[n]; };
  std('brass', { color: 0x9a7434, metalness: 1, roughness: .34 }); std('iron', { color: 0x15161a, metalness: .85, roughness: .55 }); std('black', { color: 0x020203, roughness: 1 }); std('glass', { color: 0x0a0f18, roughness: .06, metalness: 0, transparent: true, opacity: .38, depthWrite: false }); std('linen', { color: 0x8a8272, roughness: .95, side: THREE.DoubleSide });
  std('wax', { color: 0xc8b890, roughness: .55, emissive: 0x3a1c06, emissiveIntensity: .5 }); std('paper', { color: 0xcabd9c, roughness: .9, side: THREE.DoubleSide });
  // candle wax lets the flame glow through its top
  M.wax.defines = { USE_UV: '' }; M.wax.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance = vec3(1., .40, .10) * .55 * pow(clamp(vUv.y, 0., 1.), 5.);'); }; M.wax.customProgramCacheKey = () => 'wax';
}
// Marks on walls and floors: blood, scratches, damp, handprints
const KEEP_ALPHA = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }; // so stains on carpet don't turn it into a mirror
export function decalMaterial(draw, w = 512, h = 512, o = {}) { const t = canvas(w, h, draw, { clamp: true }); return new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...KEEP_ALPHA, roughness: o.rough ?? .5, color: o.color ?? 0xffffff, side: THREE.DoubleSide, ...(o.extra || {}) }); }
