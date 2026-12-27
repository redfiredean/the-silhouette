// The clues you've found: little pictures in the pause menu. Pick one to look at it again.
import * as THREE from 'three';
import { hud, $ } from './hud.js';
import { A } from '../engine/assets.js';
import { STORY } from '../game/story.js';
import { clues } from '../world/props.js';
import { wordsOf } from './reader.js';
import * as ART from '../world/art.js';

const paper = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
export class ClueBook {
  constructor(game, order, extra = [], two = []) { this.g = game; this.two = two; this.count = order.length; this.order = [...order, ...extra]; this.open = null; this.small = {}; hud.on('#b-close', () => this.close()); hud.on('#b-prev', () => this.turn(-1)); hud.on('#b-next', () => this.turn(1)); }
  get have() { return (this.g.chap === 2 ? this.two : this.order).filter(k => this.g.found.has(k)); }
  // the row of cards in the pause menu
  strip() {
    const box = $('#clues'), row = box.querySelector('.row'); box.hidden = !this.have.length; box.querySelector('p span').textContent = this.g.chap === 2 ? `${this.have.length} of ${this.two.length}` : `${this.g.got} of ${this.count}`;
    row.replaceChildren(...this.have.map(id => { const b = document.createElement('button'), s = document.createElement('span'); b.className = 'card'; b.setAttribute('aria-label', STORY.clues[id].title); s.textContent = STORY.clues[id].title; b.append(this.thumb(id), s); b.addEventListener('click', () => this.show(id)); return b; }));
  }
  thumb(id) { if (this.small[id]) return this.small[id]; const src = this.pictures(id).at(-1), c = paper(184, 208), k = Math.max(184 / src.width, 208 / src.height); c.getContext('2d').drawImage(src, (184 - src.width * k) / 2, id.startsWith('j') || id.startsWith('s') ? 0 : (208 - src.height * k) / 2, src.width * k, src.height * k); return this.small[id] = c; }
  show(id) {
    this.open = id; const C = STORY.clues[id], pic = $('#clue .pic'), words = $('#clue .words'), imgs = this.pictures(id), J = wordsOf(id); pic.classList.toggle('many', imgs.length > 1); pic.replaceChildren(...imgs); $('#clue h2').textContent = C.title; words.scrollTop = 0;
    if (J) words.textContent = J; else words.replaceChildren(...C.lines.map(([who, text], i) => { const p = document.createElement('p'); if (who === 'RECORDING' && !i) { const s = document.createElement('small'); s.textContent = 'Wren, on tape'; p.append(s); } p.append(text); return p; }));
    $('#clue .flip').classList.toggle('one', this.have.length < 2); hud.screen('clue');
  }
  turn(d) { const l = this.have; if (l.length > 1) this.show(l[(l.indexOf(this.open) + d + l.length) % l.length]); }
  close() { if (!this.open) return; this.open = null; $('#clue .pic').replaceChildren(); hud.screen('pause'); }
  pictures(id) {
    if (id === 'camera') return this.g.pics.map(t => this.develop(t)); if (id === 'recorder') return [this.pose(clues[id].obj)];
    // phones throw the big drawings away after loading, so draw this one again
    const own = clues[id].obj.material.map.image, src = !A.small && own?.getContext && own.width > 1 ? own : (id === 'badge' ? ART.badge() : id.startsWith('song') ? ART.song(+id.slice(4)) : ART.journal(+id.slice(7))).image, c = paper(src.width, src.height); c.getContext('2d').drawImage(src, 0, 0); return [c];
  }
  develop(tex) { // one of the photos on her camera
    const { width: w, height: h } = tex.image, m = this.dev ??= new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { map: { value: null } }, vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`, fragmentShader: `varying vec2 vUv; uniform sampler2D map; void main(){ vec3 c = texture2D(map, vUv).rgb * vec3(.94, 1., 1.05); c = 1. - exp(-c * 1.7); vec2 q = vUv - .5; gl_FragColor = vec4(pow(c, vec3(1. / 2.2)) * (1. - dot(q, q) * .9), 1.); }` });
    m.uniforms.map.value = tex; const s = new THREE.Scene(), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; s.add(q); const c = this.print(s, new THREE.Camera(), w, h); q.geometry.dispose(); return c;
  }
  pose(obj) { // stand the real thing up under a lamp and take its picture
    const o = obj.clone(true), s = new THREE.Scene(), b = new THREE.Box3(), w = 640, h = 440; o.visible = true; o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(1); s.add(o); s.updateMatrixWorld(true); b.setFromObject(o); const c = b.getCenter(new THREE.Vector3()), z = b.getSize(new THREE.Vector3()), cam = new THREE.PerspectiveCamera(28, w / h, .01, 10), d = Math.max(z.y, z.x * h / w) / 2 / Math.tan(14 * Math.PI / 180) * 1.25 + z.z / 2;
    cam.position.set(c.x + d * .22, c.y + d * .16, c.z + d); cam.lookAt(c); s.environment = this.g.scene.environment; s.environmentIntensity = .7; const k = new THREE.DirectionalLight(0xffd9a8, 3.2), r = new THREE.DirectionalLight(0x7fa0e0, 1.4); k.position.set(c.x - 1, c.y + 1.4, c.z + 1.6); r.position.set(c.x + 1.5, c.y + .4, c.z - .4); k.target.position.copy(c); r.target.position.copy(c); s.add(k, k.target, r, r.target); return this.print(s, cam, w, h, true);
  }
  print(scene, cam, w, h, curve) { // draw it off screen, then copy the pixels into a normal picture
    const r = this.g.r, rt = new THREE.WebGLRenderTarget(w, h, { samples: A.small ? 0 : 4 }), px = new Uint8Array(w * h * 4), col = r.getClearColor(new THREE.Color()), al = r.getClearAlpha(), sm = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.setClearColor(0x000000, 0); r.setRenderTarget(rt); r.clear(); r.render(scene, cam); r.readRenderTargetPixels(rt, 0, 0, w, h, px); r.setRenderTarget(null); r.setClearColor(col, al); r.shadowMap.autoUpdate = sm; rt.dispose();
    const c = paper(w, h), g = c.getContext('2d'), im = g.createImageData(w, h), f = v => curve ? 255 * Math.pow(v / 255, 1 / 2.2) : v; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = ((h - 1 - y) * w + x) * 4, i = (y * w + x) * 4; for (let k = 0; k < 3; k++) im.data[i + k] = f(px[a + k]); im.data[i + 3] = px[a + 3]; } g.putImageData(im, 0, 0); return c;
  }
}
