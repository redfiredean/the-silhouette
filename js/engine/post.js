// The "camera lens" of the game: everything that happens after the 3D scene is drawn.
// Ambient occlusion, light beams, motion blur, depth of field, glow, colour grade, grain.
import * as THREE from 'three';
import { leaks } from '../world/leaks.js';

const VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const COMMON = `
precision highp float; varying vec2 vUv;
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
`;
const DEPTH = `
uniform sampler2D tDepth; uniform mat4 invProj; uniform float near, far;
float linZ(float d){ return near * far / (far - d * (far - near)); }
vec3 viewPos(vec2 uv){ float d = texture2D(tDepth, uv).x; vec4 p = invProj * vec4(vec3(uv, d) * 2. - 1., 1.); return p.xyz / p.w; }
`;

export class Post {
  constructor(renderer) {
    this.r = renderer;
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false;
    this.scene = new THREE.Scene(); this.scene.add(this.quad);
    this.scale = 1; this.samples = 4; this.volSteps = 22;
    this.prevVP = new THREE.Matrix4(); this.first = true;
    this.params = { exposure: 1, ao: 1, blur: 1, dof: 0, focus: 1, focusRange: 1, bloom: .055, vignette: 1, grain: 1, ca: 1, sat: 1, dread: 0, blood: 0, fade: 1, white: 0, wake: 0, fogColor: new THREE.Color(0x05070a), fogDensity: .012, fogHeight: 0, warp: 0, brightness: 1, beam: 1, wet: 0, polish: 0, outdoor: 0 };
    this.objVel = new THREE.Vector2();
    const mat = (frag, uniforms, defines) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: COMMON + frag, uniforms, defines: defines || {}, depthTest: false, depthWrite: false, toneMapped: false });
    const D = () => ({ tDepth: { value: null }, invProj: { value: new THREE.Matrix4() }, near: { value: .05 }, far: { value: 100 } });

    this.mAO = mat(DEPTH + `
      uniform vec2 res; uniform float radius, projScale, t;
      void main(){
        vec3 p = viewPos(vUv); float z = -p.z; if (z > 40. || z < .35) { gl_FragColor = vec4(1., z, 0., 1.); return; }
        vec2 px = 1. / res;
        vec3 l = p - viewPos(vUv - vec2(px.x, 0.)), r = viewPos(vUv + vec2(px.x, 0.)) - p, d = p - viewPos(vUv - vec2(0., px.y)), u = viewPos(vUv + vec2(0., px.y)) - p;
        vec3 n = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(d.z) < abs(u.z) ? d : u));
        float rad = radius * projScale / z, a0 = ign(gl_FragCoord.xy) * 6.2832, occ = 0.; rad = min(rad, .16);
        const int N = 14;
        for (int i = 0; i < N; i++) {
          float f = (float(i) + .5) / float(N), an = a0 + float(i) * 2.39996;
          vec2 o = vec2(cos(an), sin(an)) * rad * f; o.x *= res.y / res.x;
          vec3 q = viewPos(vUv + o) - p; float dd = dot(q, q), nv = dot(q, n) / sqrt(dd + 1e-5);
          occ += max(0., nv - .06) * smoothstep(radius * radius * 1.6, 0., dd) * step(.3, -(q.z + p.z));
        }
        gl_FragColor = vec4(pow(max(0., 1. - occ * 2.1 / float(N)), 1.5), z, 0., 1.);
      }`, { ...D(), res: { value: new THREE.Vector2() }, radius: { value: .55 }, projScale: { value: 1 }, t: { value: 0 } });

    this.mAOBlur = mat(`
      uniform sampler2D tex; uniform vec2 dir;
      void main(){ vec2 c = texture2D(tex, vUv).xy; float s = c.x, w = 1.;
        for (int i = -3; i <= 3; i++) { if (i == 0) continue; vec2 q = texture2D(tex, vUv + dir * float(i)).xy; float k = exp(-abs(q.y - c.y) * 14. / (c.y * .25 + .3)) * (1. - abs(float(i)) * .2); s += q.x * k; w += k; }
        gl_FragColor = vec4(s / w, c.y, 0., 1.); }`, { tex: { value: null }, dir: { value: new THREE.Vector2() } });

    // Marches through the air in front of you and asks, at every step, "does the torch reach here?"
    this.mVol = mat(DEPTH + `
      uniform mat4 invView, lightMat; uniform vec3 lightPos, lightDir, lightCol; uniform sampler2DShadow tShadow; uniform sampler2D tCookie, tNoise; uniform float t, on, cosA;
      void main(){
        vec3 vp = viewPos(vUv); float L = min(length(vp), 13.); vec3 rd = normalize((invView * vec4(normalize(vp), 0.)).xyz), ro = invView[3].xyz;
        float st = L / float(STEPS), j = ign(gl_FragCoord.xy + 5.588238 * mod(t * 60., 64.)); vec3 acc = vec3(0.);
        if (on > .001) for (int i = 0; i < STEPS; i++) {
          float d = (float(i) + j) * st; vec3 p = ro + rd * d, tl = p - lightPos; float ld = length(tl), c = dot(tl / ld, lightDir);
          if (c < cosA) continue;
          vec4 s = lightMat * vec4(p, 1.); s.xyz /= s.w; if (s.w < 0.) continue;
          float sh = texture(tShadow, vec3(s.xy, s.z - .0012));
          float nz = texture2D(tNoise, p.xz * .11 + vec2(t * .008, p.y * .13)).r * texture2D(tNoise, p.zy * .23 - vec2(t * .013, p.x * .07)).g;
          // soft rays: thicker and thinner streaks that all fan out from the bulb
          vec2 q = s.xy - .5; float an = atan(q.y, q.x) / 6.2832, ray = texture2D(tNoise, vec2(an * 2. + t * .006, .13 + t * .004)).r * .55 + texture2D(tNoise, vec2(an * 5. - t * .008, .61)).g * .45; ray = mix(1., .25 + 2.1 * smoothstep(.38, .72, ray), .8 * smoothstep(.015, .13, length(q)));
          acc += ray * texture2D(tCookie, s.xy).rgb * sh * (.25 + nz * 2.6) / (ld * ld + .5) * smoothstep(.12, 1.1, d);
        }
        gl_FragColor = vec4(acc * lightCol * st * on, -vp.z);
      }`, { ...D(), invView: { value: new THREE.Matrix4() }, lightMat: { value: new THREE.Matrix4() }, lightPos: { value: new THREE.Vector3() }, lightDir: { value: new THREE.Vector3() }, lightCol: { value: new THREE.Color() }, tShadow: { value: null }, tCookie: { value: null }, tNoise: { value: null }, t: { value: 0 }, on: { value: 0 }, cosA: { value: .8 } }, { STEPS: this.volSteps });
    this.mVolBlur = mat(`uniform sampler2D tex; uniform vec2 dir; void main(){ vec4 c = texture2D(tex, vUv); vec3 s = c.rgb; float w = 1.; for (int i = -4; i <= 4; i++) { if (i == 0) continue; vec4 q = texture2D(tex, vUv + dir * float(i)); float k = exp(-abs(q.a - c.a) * 1.2) * exp(-float(i * i) * .09); s += q.rgb * k; w += k; } gl_FragColor = vec4(s / w, c.a); }`, { tex: { value: null }, dir: { value: new THREE.Vector2() } });

    // Mirrors the picture in wet floors and polished marble by tracing rays across the screen.
    this.mSSR = mat(DEPTH + `
      uniform sampler2D tScene, tNoise; uniform mat4 invView, view, proj; uniform vec2 res; uniform float wet, polish, t, outdoor; uniform vec3 leak[5];
      void main(){
        vec3 p = viewPos(vUv); float z = -p.z; gl_FragColor = vec4(0.); if (z > 26. || z < .7) return; float al = texture2D(tScene, vUv).a; if (al > .72 && al < .975) return;
        vec2 px = 1. / res; vec3 l = p - viewPos(vUv - vec2(px.x, 0.)), r = viewPos(vUv + vec2(px.x, 0.)) - p, d = p - viewPos(vUv - vec2(0., px.y)), u = viewPos(vUv + vec2(0., px.y)) - p;
        vec3 n = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(d.z) < abs(u.z) ? d : u)); vec3 up = view[1].xyz; float flat_ = smoothstep(.93, .985, dot(n, up)); if (flat_ < .01) return;
        vec3 wp = (invView * vec4(p, 1.)).xyz; float nz = texture2D(tNoise, wp.xz * .073).a, pud = wet * smoothstep(.52, .68, nz) * step(wp.y, .06); for (int i = 0; i < 5; i++) pud = max(pud, (1. - outdoor) * step(abs(wp.y), .06) * (1. - smoothstep(leak[i].z * .55, leak[i].z * .85, length(wp.xz - leak[i].xy) + (nz - .5) * .2))); float m = max(pud, polish * (.35 + .65 * texture2D(tNoise, wp.xz * .19).b) * step(wp.y, .03)); if (m < .02) return;
        vec2 w = (texture2D(tNoise, wp.xz * .9 + t * .012).rg - texture2D(tNoise, wp.xz * 1.3 - t * .010).rg) * mix(.05, .014 + outdoor * .05, pud); vec3 nn = normalize(up + (view * vec4(w.x, 0., w.y, 0.)).xyz);
        vec3 v = normalize(p), rd = reflect(v, nn); float fr = .035 + .965 * pow(1. - max(dot(-v, nn), 0.), 5.);
        float st = .07 * (1. + z * .12), tt = st * (.4 + ign(gl_FragCoord.xy)); vec2 hit = vec2(-1.); float fade = 0.;
        for (int i = 0; i < 34; i++) { vec3 q = p + rd * tt; vec4 c = proj * vec4(q, 1.); if (c.w <= 0.) break; vec2 uv = c.xy / c.w * .5 + .5; if (uv.x < 0. || uv.x > 1. || uv.y < 0. || uv.y > 1.) break; float dz = linZ(texture2D(tDepth, uv).x), df = -q.z - dz; if (df > 0. && df < st * 2.4 + .12 && dz > .7) { float a = tt - st, b = tt; for (int k = 0; k < 5; k++) { float mm = (a + b) * .5; vec3 q2 = p + rd * mm; vec4 c2 = proj * vec4(q2, 1.); uv = c2.xy / c2.w * .5 + .5; if (-q2.z > linZ(texture2D(tDepth, uv).x)) b = mm; else a = mm; } hit = uv; fade = 1. - smoothstep(.6, 1., float(i) / 34.); break; } tt += st; st *= 1.13; }
        if (hit.x < 0.) return; vec2 e = smoothstep(vec2(0.), vec2(.09), hit) * smoothstep(vec2(1.), vec2(.91), hit); float k = clamp(fr * 3.2 + pud * .16, 0., .92) * m * flat_ * e.x * e.y * fade;
        gl_FragColor = vec4(min(texture2D(tScene, hit).rgb, vec3(30.)) * k, k);
      }`, { ...D(), tScene: { value: null }, tNoise: { value: null }, invView: { value: new THREE.Matrix4() }, view: { value: new THREE.Matrix4() }, proj: { value: new THREE.Matrix4() }, res: { value: new THREE.Vector2() }, wet: { value: 0 }, polish: { value: 0 }, t: { value: 0 }, outdoor: { value: 0 }, leak: { value: leaks.map(l => new THREE.Vector3(l.x, l.z, l.pud)) } });
    this.mSSRBlur = mat(`uniform sampler2D tex; uniform vec2 dir; void main(){ vec4 s = vec4(0.); float w = 0.; for (int i = -2; i <= 2; i++) { float k = exp(-float(i * i) * .35); s += texture2D(tex, vUv + dir * float(i)) * k; w += k; } gl_FragColor = s / w; }`, { tex: { value: null }, dir: { value: new THREE.Vector2() } });

    this.mComp = mat(DEPTH + `
      uniform sampler2D tScene, tAO, tVol, tSSR; uniform mat4 invView, reproj; uniform vec2 res, objVel; uniform float ao, blur, fogDensity, fogHeight, beam, outdoor; uniform vec3 fogColor;
      vec3 shade(vec2 uv){ return texture2D(tScene, uv).rgb; }
      void main(){
        float d = texture2D(tDepth, vUv).x, z = linZ(d); vec4 ndc = vec4(vec3(vUv, d) * 2. - 1., 1.);
        vec4 pv = reproj * ndc; vec2 vel = (vUv - (pv.xy / pv.w * .5 + .5)) * blur; float vm = step(z, .62); vel *= 1. - vm;
        #ifdef OBJBLUR
        vec2 ov = objVel * blur; if (dot(ov, ov) > 1e-6) { float a = 0.; for (int i = -3; i <= 3; i++) { float s = texture2D(tScene, vUv + ov * float(i) / 6.).a; a = max(a, step(.35, s) * step(s, .65)); } vel = mix(vel, ov, a); }
        #endif
        float ml = length(vel * vec2(res.x / res.y, 1.)); if (ml > .075) vel *= .075 / ml;
        vec3 c = shade(vUv); 
        #if TAPS > 0
        if (ml > .0012) { float j = ign(gl_FragCoord.xy) - .5, w = 1.; for (int i = 0; i < TAPS; i++) { vec2 q = vUv + vel * ((float(i) + .5 + j) / float(TAPS) - .5); float k = step(.62, linZ(texture2D(tDepth, q).x)); c += min(shade(q), vec3(40.)) * k; w += k; } c /= w; }
        #endif
        #ifdef SSR
        vec4 rf = texture2D(tSSR, vUv); c = c * (1. - rf.a * .75) + rf.rgb;
        #endif
        float o = mix(1., texture2D(tAO, vUv).x, ao * (1. - vm)); c *= mix(vec3(o), vec3(1.), (1. - o) * .12 * c);
        vec4 wp = invProj * ndc; vec3 wv = (invView * vec4(wp.xyz / wp.w, 1.)).xyz, ro = invView[3].xyz; float L = length(wv - ro);
        float f = 1. - exp(-L * fogDensity); if (fogHeight > 0.) f = max(f, (1. - exp(-L * fogDensity * 5.)) * smoothstep(fogHeight, -.4, wv.y));
        // outside, far land and low sky melt into the same mist, so you never see where the world stops
        if (d > .99999) f = mix(.22, .97, outdoor * (1. - smoothstep(.03, .32, (wv.y - ro.y) / L))); else f = max(f, outdoor * .97 * smoothstep(28., 52., L));
        c = mix(c, fogColor, clamp(f, 0., 1.)); c += texture2D(tVol, vUv).rgb * beam;
        gl_FragColor = vec4(min(max(c, vec3(0.)), vec3(200.)), z);
      }`, { ...D(), tScene: { value: null }, tAO: { value: null }, tVol: { value: null }, tSSR: { value: null }, invView: { value: new THREE.Matrix4() }, reproj: { value: new THREE.Matrix4() }, res: { value: new THREE.Vector2() }, objVel: { value: this.objVel }, ao: { value: 1 }, blur: { value: 1 }, fogColor: { value: this.params.fogColor }, fogDensity: { value: 0 }, fogHeight: { value: 0 }, beam: { value: 1 }, outdoor: { value: 0 } }, { TAPS: 10, OBJBLUR: 1, SSR: 1 });

    this.mDown = mat(`uniform sampler2D tex; uniform vec2 px; uniform float karis;
      vec3 s(vec2 o){ return texture2D(tex, vUv + o * px).rgb; } vec3 k(vec3 c){ return karis > .5 ? c / (1. + max(c.r, max(c.g, c.b)) * .25) : c; }
      void main(){ vec3 a = k(s(vec2(-1,-1))) + k(s(vec2(1,-1))) + k(s(vec2(-1,1))) + k(s(vec2(1,1))); vec3 b = s(vec2(-2,-2)) + s(vec2(2,-2)) + s(vec2(-2,2)) + s(vec2(2,2)); vec3 c = s(vec2(0,-2)) + s(vec2(0,2)) + s(vec2(-2,0)) + s(vec2(2,0));
        if (karis > .5) { gl_FragColor = vec4(a * .25, 1.); return; } gl_FragColor = vec4(a * .125 + s(vec2(0)) * .125 + c * .0625 + b * .03125, 1.); }`, { tex: { value: null }, px: { value: new THREE.Vector2() }, karis: { value: 0 } });
    this.mUp = mat(`uniform sampler2D tex, low; uniform vec2 px; uniform float mixk;
      void main(){ vec3 c = vec3(0.); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) c += texture2D(low, vUv + vec2(x, y) * px).rgb * (x == 0 ? 2. : 1.) * (y == 0 ? 2. : 1.); gl_FragColor = vec4(mix(texture2D(tex, vUv).rgb, c / 16., mixk), 1.); }`, { tex: { value: null }, low: { value: null }, px: { value: new THREE.Vector2() }, mixk: { value: .6 } });

    this.mFinal = mat(`
      uniform sampler2D tex, tBloom, tSoft, tSoft2, tNoise; uniform vec2 res; uniform mat4 invProj, invView; uniform float glow, outdoor; uniform float t, exposure, bloom, dof, focus, focusRange, vignette, grain, ca, sat, dread, blood, fade, white, wake, warp, brightness;
      vec3 agx(vec3 v){ // filmic curve: keeps bright torch light from going neon
        const mat3 m = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104);
        const mat3 mi = mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
        v = m * v; v = clamp(log2(max(v, 1e-6)), -12.47393, 4.026069); v = (v + 12.47393) / 16.5; vec3 x2 = v * v, x4 = x2 * x2;
        v = 15.5 * x4 * x2 - 40.14 * x4 * v + 31.96 * x4 - 6.868 * x2 * v + .4298 * x2 + .1191 * v - .00232;
        v = pow(max(v, 0.), vec3(1.28)) * 1.06; float l = dot(v, vec3(.2126, .7152, .0722)); v = l + (v - l) * 1.34; v = mi * v; return clamp(v, 0., 1.); }
      float bloodH(vec2 q){ float a = texture2D(tNoise, q * .42 + .13).r, b = texture2D(tNoise, q * 1.35).g, c = texture2D(tNoise, q * 3.7 + .4).b; float wx = q.x + (a - .5) * .05 + (c - .5) * .012; float dr = texture2D(tNoise, vec2(wx * 2.6, .37 + q.y * .05)).a, ln = texture2D(tNoise, vec2(wx * 2.1 + .5, .71)).r; dr = smoothstep(.5, .9, dr) * smoothstep(ln * .9 - .1, ln * .9 + .25, q.y + t * .0); vec2 k = (vUv - .5) * vec2(1.0, 1.1); return dot(k, k) * 1.75 + a * .62 + b * .34 + c * .035 + dr * .52; }
      vec3 grab(vec2 uv){
        vec4 a = texture2D(tex, uv); float past = 0.; // indoors, anything beyond the walls is seen through a sheer drape and wet old glass, so it goes soft
        if (outdoor < .5 && invView[3].z < 30.) { /* only from inside the house: deep underground nothing is out of the window */ vec4 q = invProj * vec4(uv * 2. - 1., 1., 1.); vec3 w = (invView * vec4(q.xyz / -q.z * a.a, 1.)).xyz; past = max(max(step(17.35, abs(w.x)), step(10.35, w.z)), step(w.z, -12.35) * step(1.6, abs(w.x - 3.5))) * step(invView[3].x, 50.); }
        if (dof < .001 && past < .5) return a.rgb;
        float coc = max(clamp((abs(a.a - focus) - focusRange * .25) / focusRange, 0., 1.) * dof, past * .62); vec3 s1 = texture2D(tSoft, uv).rgb, s2 = texture2D(tSoft2, uv).rgb;
        return coc < .5 ? mix(a.rgb, s1, coc * 2.) : mix(s1, s2, coc * 2. - 1.); }
      void main(){
        vec2 c = vUv - .5; float asp = res.x / res.y, r2 = dot(c * vec2(asp, 1.) , c * vec2(asp, 1.));
        float pulse = dread * (.5 + .5 * sin(t * 5.2)); vec2 uv = vUv + c * r2 * (-.02 - warp * .5 - pulse * .02);
        uv += warp * .018 * vec2(sin(uv.y * 14. + t * 3.), cos(uv.x * 11. + t * 2.4));
        if (wake > .001) uv.x += wake * .02 * sin(t * 1.3);
        float k = (.0009 + dread * .0045 + warp * .012) * ca * (.35 + r2 * 3.); vec3 col;
        col.r = grab(uv + c * k).r; col.g = grab(uv).g; col.b = grab(uv - c * k).b;
        vec3 b = texture2D(tBloom, uv).rgb; col = mix(col, b, bloom); vec3 hb = max(b - .16, 0.); float hot = max(hb.r - hb.b * .85, 0.); col += hb * .05 + vec3(1., .46, .14) * hot * glow; /* firelight blooms warm; cool light barely does */
        #ifdef FLARE
        vec3 fl = vec3(0.); vec2 g0 = (vec2(.5) - uv); for (int i = 1; i <= 3; i++) { vec2 q = uv + g0 * (float(i) * .62); float w = smoothstep(.72, .1, length(q - .5)); vec3 gh = max(texture2D(tSoft2, q).rgb - 4., 0.); fl += min(gh, vec3(6.)) * w * (i == 1 ? vec3(.5, .8, 1.) : i == 2 ? vec3(1., .6, .35) : vec3(.6, .5, 1.)) * .010; }
        vec2 hq = uv + normalize(g0 + 1e-4) * .36; fl += min(max(texture2D(tSoft2, hq).rgb - 4., 0.), vec3(6.)) * .008 * vec3(1., .75, .5); for (int i = -4; i <= 4; i++) { float x = float(i); fl += min(max(texture2D(tSoft2, uv + vec2(x * .035, 0.)).rgb - 5., 0.), vec3(6.)) * exp(-x * x * .12) * .0022 * vec3(.5, .7, 1.); } col += fl;
        #endif
        col *= exposure;
        float vg = smoothstep(1.35, .18, sqrt(r2) * (1. + dread * .55) * mix(.7, 1.05, vignette)); col *= mix(1., vg, .92);
        col = agx(col); 
        float l = dot(col, vec3(.2126, .7152, .0722));
        col = mix(vec3(l), col, sat * (1. - dread * .55)); col += vec3(-.006, .001, .011) * (1. - smoothstep(0., .35, l)); col *= mix(vec3(1.), vec3(1.025, 1., .965), smoothstep(.3, .9, l));
        { // ---- colour timing: inky teal shadows, amber light, deep reds, faded greens, like an old film print ----
          float g0 = dot(col, vec3(.2126, .7152, .0722)); col = pow(max(col, 0.), vec3(.94)) * 1.10; col = mix(col, col * col * (3. - 2. * col), .22 * smoothstep(.02, .30, g0) + .05); // punchy in the lights, open in the shadows
          vec3 lo = mix(vec3(.70, 1.02, 1.20), vec3(.62, .96, 1.30), outdoor), hi = mix(vec3(1.13, 1.0, .80), vec3(1.05, 1.0, .92), outdoor); col *= mix(lo, hi, smoothstep(.03, .46, g0));
          float mx = max(col.r, max(col.g, col.b)), mn = min(col.r, min(col.g, col.b)), sa = (mx - mn) / max(mx, 1e-4), gr = max(0., col.g - max(col.r, col.b)); col.g -= gr * .42; col.r += gr * .20; // greens drain towards olive
          float g1 = dot(col, vec3(.2126, .7152, .0722)), warm = smoothstep(0., .25, col.r - col.b); col = mix(vec3(g1), col, mix(.86, 1.12, warm) * mix(1., .90, smoothstep(.75, 1., sa))); // skin, fire and blood keep their colour, the rest falls back
          col += vec3(.001, .0065, .0125) * (1. - smoothstep(0., .24, g1)); col = max(col, 0.); }
        col = mix(col, col * vec3(1.25, .55, .5), dread * .35 * smoothstep(.2, .8, sqrt(r2)));
        if (blood > .001) { // blood running down the inside of your eyes
          vec2 q = vUv * vec2(asp, 1.); float h = bloodH(q); float T = 1.62 - blood * 1.28, m = smoothstep(T, T + .035, h), th = clamp((h - T) * 1.5, 0., 1.); vec2 e = vec2(.006, 0.); vec2 gr = vec2(bloodH(q + e.xy) - h, bloodH(q + e.yx) - h) / e.x; vec3 n = normalize(vec3(-gr * .16 * (1. - th * .5), 1.)); float sp = pow(max(dot(n, normalize(vec3(-.35, .62, .7))), 0.), 46.) * smoothstep(T, T + .12, h);
          vec3 bc = mix(vec3(.30, .006, .004), vec3(.050, .0, .001), th) * (.55 + .45 * n.y + .25 * n.z) + sp * vec3(.62, .42, .40); col = mix(col * mix(vec3(1.), vec3(1., .45, .4), blood * .6), bc, m * mix(.9, 1., th)); }
        float g = hash(gl_FragCoord.xy + fract(t * 7.13) * 317.) - .5; col += g * .052 * grain * (1. - l * .7);
        col = pow(max(col, 0.), vec3(1. / brightness)); 
        if (wake > .001) { float lid = abs(c.y) * 2.; col *= smoothstep(1. - wake * 1.02, .97 - wake * 1.35, lid); }
        col = mix(col, vec3(1.), white); col *= fade;
        gl_FragColor = vec4(col + (hash(gl_FragCoord.xy) - .5) / 255., 1.);
      }`, { tex: { value: null }, tBloom: { value: null }, tSoft: { value: null }, tSoft2: { value: null }, tNoise: { value: null }, res: { value: new THREE.Vector2() }, t: { value: 0 }, glow: { value: .30 }, invProj: { value: null }, invView: { value: null }, outdoor: { value: 0 }, ...Object.fromEntries(['exposure', 'bloom', 'dof', 'focus', 'focusRange', 'vignette', 'grain', 'ca', 'sat', 'dread', 'blood', 'fade', 'white', 'wake', 'warp', 'brightness'].map(k => [k, { value: 0 }])) });
    this.mCopy = mat(`uniform sampler2D tex; void main(){ gl_FragColor = vec4(texture2D(tex, vUv).rgb, 1.); }`, { tex: { value: null } });
  }

  setQuality(q) {
    const Q = { low: [0, 12, 5, 0], medium: [2, 16, 8, 0], high: [4, 22, 13, 1], ultra: [4, 34, 18, 1] }[q];
    this.samples = Q[0]; this.mVol.defines.STEPS = Q[1]; this.mVol.needsUpdate = true; this.mComp.defines.TAPS = Q[2]; if (Q[3]) this.mComp.defines.OBJBLUR = 1; else delete this.mComp.defines.OBJBLUR; this.mComp.needsUpdate = true;
    if (q !== 'low') this.mFinal.defines.FLARE = 1; else delete this.mFinal.defines.FLARE; this.mFinal.needsUpdate = true; this.ssr = q !== 'low'; if (this.ssr) this.mComp.defines.SSR = 1; else delete this.mComp.defines.SSR; this.quality = q; this.build(this.w, this.h);
  }
  resize(w, h) { this.build(w, h); }
  build(w, h) {
    if (!w) return; this.w = w; this.h = h; for (const t of this.targets || []) t.dispose(); this.depth?.dispose();
    const mk = (a, b, o = {}) => new THREE.WebGLRenderTarget(Math.max(2, a | 0), Math.max(2, b | 0), { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
    this.depth = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    this.rtScene = mk(w, h, { depthBuffer: true, depthTexture: this.depth, samples: this.samples });
    this.rtComp = mk(w, h); const hw = w / 2, hh = h / 2;
    this.rtAO = mk(hw, hh); this.rtAO2 = mk(hw, hh); this.rtVol = mk(hw, hh); this.rtVol2 = mk(hw, hh); this.rtSSR = mk(hw, hh); this.rtSSR2 = mk(hw, hh);
    this.down = []; this.up = []; for (let i = 0; i < 7; i++) { const s = 2 ** (i + 1); this.down.push(mk(w / s, h / s)); if (i < 6) this.up.push(mk(w / s, h / s)); }
    this.targets = [this.rtScene, this.rtComp, this.rtAO, this.rtAO2, this.rtVol, this.rtVol2, this.rtSSR, this.rtSSR2, ...this.down, ...this.up]; this.first = true;
  }
  pass(m, target) { this.quad.material = m; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); }

  render(scene, camera, t, light) {
    const r = this.r, p = this.params, set = (m, o) => { for (const k in o) m.uniforms[k].value = o[k]; };
    r.setRenderTarget(this.rtScene); r.clear(); r.render(scene, camera);
    const sm = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
    const inv = camera.projectionMatrixInverse, D = { tDepth: this.depth, invProj: inv, near: camera.near, far: camera.far }, hw = this.rtAO.width, hh = this.rtAO.height;
    set(this.mAO, { ...D, projScale: camera.projectionMatrix.elements[5] * .5 }); this.mAO.uniforms.res.value.set(hw, hh); this.pass(this.mAO, this.rtAO);
    set(this.mAOBlur, { tex: this.rtAO.texture }); this.mAOBlur.uniforms.dir.value.set(1 / hw, 0); this.pass(this.mAOBlur, this.rtAO2);
    set(this.mAOBlur, { tex: this.rtAO2.texture }); this.mAOBlur.uniforms.dir.value.set(0, 1 / hh); this.pass(this.mAOBlur, this.rtAO);
    const sh = light?.shadow?.map?.depthTexture;
    set(this.mVol, { ...D, invView: camera.matrixWorld, t, on: sh && light.intensity > .01 ? 1 : 0 });
    if (sh) { const u = this.mVol.uniforms; u.tShadow.value = sh; u.tCookie.value = light.map; u.lightMat.value.copy(light.shadow.matrix); light.getWorldPosition(u.lightPos.value); light.target.getWorldPosition(u.lightDir.value).sub(u.lightPos.value).normalize(); u.lightCol.value.copy(light.color).multiplyScalar(light.intensity * .00034); u.cosA.value = Math.cos(light.angle); }
    this.pass(this.mVol, this.rtVol);
    set(this.mVolBlur, { tex: this.rtVol.texture }); this.mVolBlur.uniforms.dir.value.set(1.5 / hw, 0); this.pass(this.mVolBlur, this.rtVol2);
    set(this.mVolBlur, { tex: this.rtVol2.texture }); this.mVolBlur.uniforms.dir.value.set(0, 1.5 / hh); this.pass(this.mVolBlur, this.rtVol);

    if (this.ssr) { set(this.mSSR, { ...D, tScene: this.rtScene.texture, invView: camera.matrixWorld, view: camera.matrixWorldInverse, proj: camera.projectionMatrix, wet: p.wet, polish: p.polish, t: t % 500, outdoor: p.outdoor }); this.mSSR.uniforms.res.value.set(hw, hh); this.pass(this.mSSR, this.rtSSR); set(this.mSSRBlur, { tex: this.rtSSR.texture }); this.mSSRBlur.uniforms.dir.value.set(1 / hw, 0); this.pass(this.mSSRBlur, this.rtSSR2); set(this.mSSRBlur, { tex: this.rtSSR2.texture }); this.mSSRBlur.uniforms.dir.value.set(0, 1.6 / hh); this.pass(this.mSSRBlur, this.rtSSR); this.mComp.uniforms.tSSR.value = this.rtSSR.texture; }
    const vp = _m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); if (this.first) { this.prevVP.copy(vp); this.first = false; }
    this.mComp.uniforms.reproj.value.copy(this.prevVP).multiply(_m2.copy(vp).invert()); this.prevVP.copy(vp);
    set(this.mComp, { ...D, tScene: this.rtScene.texture, tAO: this.rtAO.texture, tVol: this.rtVol.texture, invView: camera.matrixWorld, ao: p.ao, blur: p.blur * Math.min(3.4, Math.max(.6, .030 / Math.max(.004, t - (this.lastT ?? t - .016)))), fogDensity: p.fogDensity, fogHeight: p.fogHeight, beam: p.beam, outdoor: p.outdoor }); this.mComp.uniforms.res.value.set(this.w, this.h);
    this.lastT = t; this.pass(this.mComp, this.rtComp);

    let src = this.rtComp; for (let i = 0; i < 7; i++) { set(this.mDown, { tex: src.texture, karis: i === 0 ? 1 : 0 }); this.mDown.uniforms.px.value.set(1 / src.width, 1 / src.height); this.pass(this.mDown, this.down[i]); src = this.down[i]; }
    for (let i = 5; i >= 0; i--) { set(this.mUp, { tex: this.down[i].texture, low: src.texture, mixk: .62 }); this.mUp.uniforms.px.value.set(1 / src.width, 1 / src.height); this.pass(this.mUp, this.up[i]); src = this.up[i]; }
    set(this.mFinal, { tex: this.rtComp.texture, tBloom: this.up[0].texture, tSoft: this.down[1].texture, tSoft2: this.up[2].texture, t: t % 100, outdoor: p.outdoor, invProj: inv, invView: camera.matrixWorld }); this.mFinal.uniforms.res.value.set(this.w, this.h);
    for (const k of ['exposure', 'bloom', 'dof', 'focus', 'focusRange', 'vignette', 'grain', 'ca', 'sat', 'dread', 'blood', 'fade', 'white', 'wake', 'warp', 'brightness']) this.mFinal.uniforms[k].value = p[k];
    this.pass(this.mFinal, null); r.shadowMap.autoUpdate = sm;
  }
}
const _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4();
