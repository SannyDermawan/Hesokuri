// The place both sections share: sunset, sea, pier, and what lies under the water.
// The sea can be cut open at the front (`cut`), which shows the safe on the sea floor.
import * as THREE from "three";
import { clamp, smooth } from "./people";

export const DECK = .42, FLOOR = -2.75;
const std = (color: string, rough = .7, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
/** repeatable pseudo random numbers, so every visit shows the same scene */
export const rng = (s: number) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };

const NOISE = `
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float ns(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*ns(p); p=p*2.03+vec2(1.7,9.2); a*=.5; } return s; }`;
// colour of the sky in a direction: the sea uses the same function for its reflections
const SKY = `
uniform vec2 uSun; uniform float uTime;
vec3 sky(vec3 d, float detail){
  vec2 p = vec2(d.x / max(.05,-d.z), d.y / max(.05,-d.z));
  vec2 q = p - uSun; float r = length(q * vec2(.8, 1.12));
  float cl = detail > .5 ? fbm(vec2(p.x*3.4 + uTime*.012, p.y*15. - uTime*.008)) : .5;
  float cf = smoothstep(.42, .74, cl);
  float g = r*1.55 + (cl-.5)*.24;
  vec3 c = mix(vec3(1.,.50,.22), vec3(.93,.20,.045), smoothstep(.02,.20,g));
  c = mix(c, vec3(.50,.062,.018), smoothstep(.15,.42,g));
  c = mix(c, vec3(.10,.016,.014), smoothstep(.36,.85,g));
  c = mix(c, c*vec3(.42,.28,.3), cf*smoothstep(.1,.3,p.y)*.9);
  c += vec3(1.,.30,.10)*smoothstep(.5,.62,cl)*(1.-smoothstep(.62,.75,cl))*.30*smoothstep(.75,.1,r);
  c += vec3(1.,.34,.12)*exp(-abs(p.y)*20.)*.26*smoothstep(1.,.0,abs(q.x));
  float disc = smoothstep(.094,.089,length(q));
  c = mix(c, mix(vec3(1.,.60,.32), vec3(1.,.87,.70), smoothstep(-.1,.1,q.y)), disc);
  c += vec3(1.,.40,.16)*exp(-max(0.,length(q)-.085)*11.)*.42*(1.-disc);
  return c;
}`;
// colours in these shaders are written as they should appear on screen, so nothing is converted
const OUT = ``;

export type World = ReturnType<typeof world>;
export function world(opt: { x0: number; x1: number; safeX: number; safe: boolean; sun?: [number, number] }) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color("#0a0405");
  const sun = { value: new THREE.Vector2(...(opt.sun ?? [0, .12])) }, time = { value: 0 }, cut = { value: 1.25 }, lit = { value: 1 };
  const rand = rng(11);

  // ---- sky ----
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(260, 130), new THREE.ShaderMaterial({ depthWrite: false, uniforms: { uSun: sun, uTime: time },
    vertexShader: `varying vec3 vW; void main(){ vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
    fragmentShader: `varying vec3 vW; ${NOISE}${SKY} void main(){ gl_FragColor=vec4(sky(normalize(vW-cameraPosition),1.),1.); ${OUT} }` }));
  sky.position.set(0, 20, -90); sky.renderOrder = -10; scene.add(sky);

  // ---- sea: ripples, the sun's path, and the dark reflections of the pier and the people ----
  const who = { value: [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 0)] }; // x, height, on
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(260, 100), new THREE.ShaderMaterial({ uniforms: { uSun: sun, uTime: time, uCut: cut, uWho: who, uPier: { value: new THREE.Vector2(opt.x0, opt.x1) } },
    vertexShader: `varying vec3 vW; void main(){ vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
    fragmentShader: `varying vec3 vW; uniform float uCut; uniform vec3 uWho[2]; uniform vec2 uPier; ${NOISE}${SKY}
      float cap(vec2 p, vec2 a, vec2 b, float r){ vec2 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h)-r; }
      float wv(vec2 p){ return ns(p*vec2(1.1,2.6)+vec2(uTime*.35,uTime*.7))*.6 + ns(p*vec2(2.7,6.)+vec2(-uTime*.5,uTime*.9))*.3 + ns(p*vec2(6.,14.)+uTime*1.1)*.13; }
      void main(){
        if (vW.z > uCut) discard;
        vec3 v = vW - cameraPosition; float dist = length(v); v /= dist;
        float e = .03; vec2 p = vW.xz; float a = wv(p);
        vec2 g = vec2(wv(p+vec2(e,0.))-a, wv(p+vec2(0.,e))-a)/e; float am = .085/(1.+dist*.035);
        vec3 n = normalize(vec3(-g.x*am, 1., -g.y*am)); vec3 r = reflect(v, n); r.y = abs(r.y);
        vec3 c = sky(normalize(r), 0.)*.82;
        // what stands between the water and the sky
        float t = (0. - vW.z)/min(r.z,-.02);
        if (t > 0.) { vec2 h = vW.xy + r.xy*t; float dk = smoothstep(.05,-.02, max(abs(h.y-${(DECK - .05).toFixed(2)})-.07, max(uPier.x-h.x, h.x-uPier.y)));
          for (int i=0;i<2;i++) { float x=uWho[i].x; float b = min(cap(h, vec2(x,.9), vec2(x,1.45), .2), length(h-vec2(x,1.95))-.23); b=min(b, cap(h, vec2(x-.1,.45), vec2(x,1.), .13)); dk=max(dk, smoothstep(.05,-.03,b)*uWho[i].z); }
          c = mix(c, vec3(.045,.012,.012), dk*.88); }
        float f = .30+.70*pow(1.-max(0.,dot(-v,n)),3.);
        c = mix(vec3(.085,.014,.012), c, f);
        c += vec3(1.,.62,.36)*pow(max(0.,1.-length((r.xy/max(.05,-r.z)-uSun)*vec2(1.,.62))*3.4),3.)*.55*smoothstep(.62,.8,a+.2);
        c += vec3(1.,.62,.42)*smoothstep(.035,.0,uCut-vW.z)*.75;
        gl_FragColor=vec4(c,1.); ${OUT} }` }));
  sea.rotation.x = -Math.PI / 2; sea.position.z = -50 + 13; sea.renderOrder = -5; scene.add(sea);

  // ---- lights: a warm key so faces read, and the sunset as a rim ----
  scene.add(new THREE.HemisphereLight("#ffb594", "#3a0d08", .75));
  const key = new THREE.DirectionalLight("#ffe2cf", 1.85); key.position.set(-2.4, 5.2, 6.5); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -.0006; key.shadow.normalBias = .02;
  Object.assign(key.shadow.camera, { left: -4.5, right: 4.5, top: 4, bottom: -4, near: 1, far: 18 }); scene.add(key, key.target);
  const rim = new THREE.DirectionalLight("#ff5a22", 4.2); rim.position.set(1.4, 2.4, -5); scene.add(rim);
  const rim2 = new THREE.DirectionalLight("#ff8a55", 1.5); rim2.position.set(-5, 2, -3); scene.add(rim2);

  // ---- pier ----
  const wood = [std("#5e3524", .85), std("#6d3f2b", .85), std("#4d2a1d", .9)], post = std("#3a2018", .9);
  const pier = new THREE.Group(); scene.add(pier);
  const pw = .3, n = Math.round((opt.x1 - opt.x0) / pw), bx = new THREE.BoxGeometry(pw - .025, .08, 1.5);
  for (let k = 0; k < 3; k++) { const im = new THREE.InstancedMesh(bx, wood[k], Math.ceil(n / 3)); let c = 0; const m = new THREE.Matrix4(); for (let i = k; i < n; i += 3) { m.makeRotationY((rand() - .5) * .03); m.setPosition(opt.x0 + pw * (i + .5), DECK - .04 + (rand() - .5) * .012, (rand() - .5) * .06); im.setMatrixAt(c++, m); } im.count = c; im.castShadow = im.receiveShadow = true; pier.add(im); }
  const beam = new THREE.BoxGeometry(opt.x1 - opt.x0 - .1, .1, .1); for (const z of [-.55, .6]) { const b = new THREE.Mesh(beam, post); b.position.set((opt.x0 + opt.x1) / 2, DECK - .13, z); pier.add(b); }
  const pg = new THREE.CylinderGeometry(.085, .1, DECK - FLOOR, 14);
  for (let x = opt.x1 - .25; x > opt.x0; x -= 2.45) for (const z of [-.62, .68]) { const p = new THREE.Mesh(pg, post); p.position.set(x, (DECK + FLOOR) / 2 + (z < 0 ? .16 : -.03), z); p.castShadow = true; pier.add(p); }

  // ---- under water ----
  const uw = new THREE.Group(); scene.add(uw);
  const glow = { value: 0 }, gx = { value: opt.safeX };
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(40, 3.4), new THREE.ShaderMaterial({ uniforms: { uTime: time, uGlow: glow, uGx: gx, uLit: lit },
    vertexShader: `varying vec3 vW; void main(){ vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
    fragmentShader: `varying vec3 vW; uniform float uTime,uGlow,uGx,uLit; ${NOISE} void main(){
      float dp = clamp(-vW.y/3.,0.,1.); vec3 c = mix(vec3(.40,.062,.026), vec3(.062,.013,.014), pow(dp,.62));
      float s = vW.x + vW.y*.35; float ry = pow(ns(vec2(s*1.5+uTime*.12, uTime*.16)),2.6)*1.7 + pow(ns(vec2(s*4.-uTime*.2, 3.)),4.); c += vec3(1.,.32,.14)*ry*.17*pow(1.-dp,1.3)*uLit;
      float d = length((vW.xy-vec2(uGx,${(FLOOR + .8).toFixed(2)}))*vec2(.62,.95)); c += vec3(1.,.36,.13)*uGlow*exp(-d*1.45)*.62;
      gl_FragColor=vec4(c,1.); ${OUT} }` }));
  wall.position.set(0, -1.62, -2.6); uw.add(wall);
  const sand = std("#54231a", 1); sand.onBeforeCompile = (s) => { s.uniforms.uTime = time; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWp;").replace("#include <project_vertex>", "#include <project_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vWp; uniform float uTime;
      float ca(vec2 p){ float t=uTime*.6; float c=1.; for(int i=0;i<3;i++){ p+=vec2(sin(p.y*2.1+t),cos(p.x*2.3-t*1.2))*.45; c=min(c,abs(sin(p.x*2.4)+cos(p.y*2.4))*.5); } return pow(1.-c,7.); }`)
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.,.30,.13)*ca(vWp.xz*1.1)*.13;"); };
  const fg = new THREE.PlaneGeometry(40, 5.4, 160, 20); fg.rotateX(-Math.PI / 2); { const p = fg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, Math.sin(x * 1.3 + z) * .04 + Math.sin(x * .55) * .05 + Math.sin(z * 5 + x * .7) * .014); } fg.computeVertexNormals(); }
  const floor = new THREE.Mesh(fg, sand); floor.position.set(0, FLOOR, -.05); floor.receiveShadow = true; uw.add(floor);
  const rock = std("#3b1a14", .95), rg = new THREE.IcosahedronGeometry(1, 2); { const p = rg.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + .16 * Math.sin(p.getX(i) * 5 + p.getY(i) * 3) * Math.cos(p.getZ(i) * 4); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } rg.computeVertexNormals(); }
  for (const [x, z, s] of [[-2.1, -.9, .34], [-1.7, -.5, .2], [2.0, -1.1, .42], [2.45, -.5, .22], [-2.7, .2, .16], [3.4, -.8, .5], [-4, -.9, .5]]) { const r = new THREE.Mesh(rg, rock); r.position.set(opt.safeX + x, FLOOR + s * .3, z); r.scale.set(s * 1.3, s * .85, s); r.rotation.y = x * 3; r.castShadow = r.receiveShadow = true; uw.add(r); }
  // weed that sways
  const weedM = std("#5a1c14", .9); weedM.side = THREE.DoubleSide; weedM.onBeforeCompile = (s) => { s.uniforms.uTime = time; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform float uTime;").replace("#include <begin_vertex>", `vec3 transformed=vec3(position); float wy=position.y; vec4 wo=instanceMatrix*vec4(0.,0.,0.,1.); transformed.x += sin(uTime*1.3+wo.x*4.+wy*2.4)*.16*wy*wy;`); };
  const wg = new THREE.PlaneGeometry(.075, 1, 1, 10); wg.translate(0, .5, 0); { const p = wg.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) * (1 - y * .85) * (1 + .25 * Math.sin(y * 18))); } }
  const weed = new THREE.InstancedMesh(wg, weedM, 26); { const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0); for (let i = 0; i < 26; i++) { const c = [-2.35, -1.45, 1.75, 2.75, -3.6][i % 5]; q.setFromAxisAngle(up, (rand() - .5) * 1.2); m.compose(new THREE.Vector3(opt.safeX + c + (rand() - .5) * .5, FLOOR, -1.2 + rand() * .7), q, new THREE.Vector3(1, .5 + rand() * .75, 1)); weed.setMatrixAt(i, m); } } weed.frustumCulled = false; uw.add(weed);
  // fish
  const fs = new THREE.Shape(); fs.moveTo(.16, 0); fs.quadraticCurveTo(.05, .075, -.09, .012); fs.lineTo(-.17, .06); fs.quadraticCurveTo(-.135, 0, -.17, -.06); fs.lineTo(-.09, -.012); fs.quadraticCurveTo(.05, -.075, .16, 0);
  const fish = new THREE.InstancedMesh(new THREE.ShapeGeometry(fs, 8), new THREE.MeshBasicMaterial({ color: "#2a0a08", side: THREE.DoubleSide }), 7); fish.frustumCulled = false; uw.add(fish);
  // bubbles
  const bn = 46, bg = new THREE.BufferGeometry(), bp = new Float32Array(bn * 3), bs = new Float32Array(bn); for (let i = 0; i < bn; i++) { bp[i * 3] = opt.safeX - 3 + rand() * 6; bp[i * 3 + 1] = rand(); bp[i * 3 + 2] = -1.6 + rand() * 2.4; bs[i] = .35 + rand(); }
  bg.setAttribute("position", new THREE.BufferAttribute(bp, 3)); bg.setAttribute("aS", new THREE.BufferAttribute(bs, 1)); const px = { value: 1 };
  const bub = new THREE.Points(bg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: time, uPx: px },
    vertexShader: `attribute float aS; uniform float uTime,uPx; varying float vA; void main(){ vec3 p=position; float y=fract(p.y+uTime*.075*(.5+aS)); p.y=mix(${FLOOR.toFixed(2)},-.05,y); p.x+=sin(uTime*1.7*aS+y*12.)*.05; vA=smoothstep(1.,.9,y)*smoothstep(0.,.1,y); vec4 mv=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; gl_PointSize=max(2.,aS*.055*uPx/-mv.z); }`,
    fragmentShader: `varying float vA; void main(){ vec2 c=gl_PointCoord-.5; float r=length(c); float a=smoothstep(.5,.42,r)*(.18+.65*smoothstep(.28,.44,r)) + smoothstep(.12,.05,length(c-vec2(-.16,-.16)))*.7; gl_FragColor=vec4(1.,.72,.55,a*vA*.6); ${OUT} }` })); bub.frustumCulled = false; uw.add(bub);

  // the front face of the water: a thin tint and a bright line
  const face = new THREE.Mesh(new THREE.PlaneGeometry(40, 3.2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: time },
    vertexShader: `varying vec2 vP; void main(){ vP=position.xy; vec3 p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
    fragmentShader: `varying vec2 vP; uniform float uTime; void main(){ float y=1.55-vP.y; float w=sin(vP.x*3.1+uTime*1.5)*.011+sin(vP.x*7.3-uTime*2.1)*.006; float d=y-w; if(d<-.0) discard;
      float line=smoothstep(.028,.006,d); float a=.10+.22*exp(-d*3.2); gl_FragColor=vec4(mix(vec3(.75,.13,.05), vec3(1.,.70,.50), line), max(a,line)); ${OUT} }` }));
  face.position.y = -1.55 + .02; face.renderOrder = 5; scene.add(face);

  // ---- safe ----
  const S = opt.safe ? safe() : null; if (S) { S.g.position.set(opt.safeX, FLOOR + .74, -.45); uw.add(S.g); }

  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), SC = new THREE.Vector3(), EU = new THREE.Euler();
  function tick(t: number, open: number) {
    time.value = t; face.position.z = cut.value; face.visible = cut.value < 9;
    for (let i = 0; i < 7; i++) { const dir = i % 2 ? 1 : -1, sp = .16 + i * .025, L = 9, u = ((t * sp + i * 1.7) % L) / L; P.set(opt.safeX + (u - .5) * L * dir, -.75 - (i * .37 % 1.25) + Math.sin(t * .8 + i) * .07, -1.5 + i * .1); EU.set(0, dir > 0 ? Math.sin(t * 7 + i) * .25 : Math.PI + Math.sin(t * 7 + i) * .25, 0); Q.setFromEuler(EU); SC.setScalar(.8 + (i % 3) * .3); fish.setMatrixAt(i, M4.compose(P, Q, SC)); } fish.instanceMatrix.needsUpdate = true;
    glow.value = open; S?.set(open, t);
  }
  return { scene, sea, cut, who, sun, lit, uw, tick, safe: S, px, key,
    dispose() { scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose?.(); const a = m.material as any; (Array.isArray(a) ? a : [a]).forEach((x) => { x?.map?.dispose?.(); x?.dispose?.(); }); }); } };
}

// ---------- money ----------
export const BILL = { w: .34, h: .1, d: .17 };
export function bundleMats() {
  const mk = (f: (x: CanvasRenderingContext2D) => void) => { const c = document.createElement("canvas"); c.width = 128; c.height = 64; const x = c.getContext("2d")!; f(x); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshStandardMaterial({ map: t, roughness: .75 }); };
  const side = mk((x) => { x.fillStyle = "#efe0d3"; x.fillRect(0, 0, 128, 64); x.fillStyle = "#c9b3a4"; for (let i = 0; i < 64; i += 7) x.fillRect(0, i, 128, 2); x.fillStyle = "#e2360f"; x.fillRect(46, 0, 36, 64); });
  const top = mk((x) => { x.fillStyle = "#f7ebdf"; x.fillRect(0, 0, 128, 64); x.strokeStyle = "#c08f77"; x.lineWidth = 4; x.strokeRect(6, 6, 116, 52); x.fillStyle = "#e2360f"; x.fillRect(46, 0, 36, 64); x.fillStyle = "#fff4ea"; x.font = "800 34px Mulish, system-ui, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("$", 64, 34); });
  return [side, side, top, top, side, side];
}
export const bundles = (n: number, mats: THREE.Material[]) => { const m = new THREE.InstancedMesh(new THREE.BoxGeometry(BILL.w, BILL.h, BILL.d), mats, n); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; return m; };

// ---------- safe ----------
function safe() {
  const g = new THREE.Group(), W = 1.75, H = 1.4, D = 1.05, t = .1;
  const steel = std("#7d5a4f", .42, .55), dark = std("#33201c", .55, .5), brass = std("#ffc79f", .3, .75), inner = std("#2a100c", .9);
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, p: THREE.Object3D = g) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; p.add(b); return b; };
  box(W, t, D, 0, H / 2 - t / 2, 0, steel); box(W, t, D, 0, -H / 2 + t / 2, 0, steel); box(t, H, D, -W / 2 + t / 2, 0, 0, steel); box(t, H, D, W / 2 - t / 2, 0, 0, steel); box(W, H, t, 0, 0, -D / 2, inner);
  for (const x of [-.7, .7]) box(.18, .12, .8, x, -H / 2 - .05, 0, dark);
  const hinge = new THREE.Group(); hinge.position.set(W / 2 - .02, 0, D / 2 + .01); g.add(hinge);
  const dw = W - .06, dh = H - .06; box(dw, dh, .1, -dw / 2, 0, .05, steel, hinge); box(dw - .2, dh - .2, .05, -dw / 2, 0, .11, dark, hinge);
  const rv = new THREE.InstancedMesh(new THREE.SphereGeometry(.022, 10, 8), brass, 28); const m = new THREE.Matrix4(); let k = 0;
  for (let i = 0; i < 8; i++) for (const y of [dh / 2 - .05, -dh / 2 + .05]) { m.setPosition(-.06 - i * (dw - .12) / 7, y, .105); rv.setMatrixAt(k++, m); } for (let i = 1; i < 7; i++) for (const x of [-.05, -dw + .05]) { m.setPosition(x, -dh / 2 + .05 + i * (dh - .1) / 7, .105); rv.setMatrixAt(k++, m); } hinge.add(rv);
  const wheel = new THREE.Group(); wheel.position.set(-dw / 2, 0, .2); hinge.add(wheel); wheel.add(new THREE.Mesh(new THREE.TorusGeometry(.26, .03, 14, 48), brass));
  for (let i = 0; i < 3; i++) { const s = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, .62, 10), brass); s.rotation.z = i * Math.PI / 3; wheel.add(s); } for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(.036, 12, 10), brass); b.position.set(Math.sin(i * Math.PI / 3) * .31, Math.cos(i * Math.PI / 3) * .31, 0); wheel.add(b); }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(.075, .085, .1, 24), brass); hub.rotation.x = Math.PI / 2; wheel.add(hub);
  // the savings, stacked inside
  const mats = bundleMats().map((x) => { const y = (x as THREE.MeshStandardMaterial).clone(); y.emissive = new THREE.Color("#ff7a3a"); y.emissiveMap = y.map; y.emissiveIntensity = 0; return y; });
  const cols = 4, rows = 9, deep = 2, im = bundles(cols * rows * deep, mats); g.add(im);
  { let i = 0; const r = rng(5); for (let z = 0; z < deep; z++) for (let c = 0; c < cols; c++) for (let y = 0; y < rows; y++) { const on = y < [9, 7, 8, 6][c] + z; m.makeRotationY((r() - .5) * .12); m.setPosition(-.57 + c * .38, -H / 2 + t + .055 + y * .105, .2 - z * .3); if (on) im.setMatrixAt(i++, m); } im.count = i; }
  const lamp = new THREE.PointLight("#ff9a5c", 0, 4.5, 1.6); lamp.position.set(0, .1, .75); g.add(lamp);
  // light that pours out of the door
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 3.4), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 }, t: { value: 0 } }, vertexShader: `varying vec2 u; void main(){ u=uv-.5; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec2 u; uniform float k,t; void main(){ vec2 p=u*vec2(1.5,1.); float r=length(p), a=atan(p.y,p.x); float ray=.62+.38*sin(a*9.+t*.5)*sin(a*5.-t*.35); float f=smoothstep(.5,.0,r); gl_FragColor=vec4(vec3(1.,.40,.15)*f*f*ray*k*.5,1.); }` })); beam.position.set(0, 0, .3); g.add(beam);
  // sparks that drift up out of the money
  const mn = 34, mg = new THREE.BufferGeometry(), mp = new Float32Array(mn * 3); { const r = rng(21); for (let i = 0; i < mn; i++) { mp[i * 3] = (r() - .5) * 1.5; mp[i * 3 + 1] = r(); mp[i * 3 + 2] = .45 + r() * .6; } } mg.setAttribute("position", new THREE.BufferAttribute(mp, 3));
  const motes = new THREE.Points(mg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 }, t: { value: 0 } }, vertexShader: `uniform float t; varying float a; void main(){ vec3 p=position; float u=fract(p.y+t*(.14+.1*fract(p.x*7.))); p.y=-.45+u*2.1; p.x=p.x*(1.+u*.7)+sin(t*1.5+p.z*20.+u*5.)*.09; a=smoothstep(0.,.12,u)*smoothstep(1.,.55,u); vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; gl_PointSize=clamp(90./-mv.z*(.6+fract(position.z*13.)),3.,16.); }`,
    fragmentShader: `uniform float k; varying float a; void main(){ float r=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vec3(1.,.66,.36)*pow(max(0.,1.-r),1.6)*a*k*1.3,1.); }` })); motes.frustumCulled = false; g.add(motes);
  return { g, W, H, set(o: number, time: number) { const e = smooth(o * 1.25 - .2); hinge.rotation.y = 1.95 * e; wheel.rotation.z = -smooth(o * 3) * 5; lamp.intensity = 5.5 * e; mats.forEach((x) => (x.emissiveIntensity = .34 * e)); (beam.material as THREE.ShaderMaterial).uniforms.k.value = e; (beam.material as THREE.ShaderMaterial).uniforms.t.value = time; motes.visible = e > .01; (motes.material as THREE.ShaderMaterial).uniforms.k.value = e; (motes.material as THREE.ShaderMaterial).uniforms.t.value = time; hinge.position.y = o > 0 && o < .2 ? Math.sin(time * 60) * .006 : 0; } };
}

// ---------- speech bubbles and the phone card: flat cards in the scene, so they stay with the people ----------
export class Card {
  mesh: THREE.Mesh; private c = document.createElement("canvas"); private tex: THREE.CanvasTexture; private key = ""; private s = 0; private v = 0; h = 1; on = false; w = 1;
  constructor(scene: THREE.Scene, private W: number, private H: number, private unit: number, private tailX = .5) {
    this.c.width = W; this.c.height = H; this.tex = new THREE.CanvasTexture(this.c); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.generateMipmaps = true; this.tex.anisotropy = 4;
    this.w = W * unit; this.h = H * unit; const g = new THREE.PlaneGeometry(this.w, this.h); g.translate((.5 - tailX) * this.w, this.h / 2, 0);
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })); this.mesh.renderOrder = 50; this.mesh.visible = false; scene.add(this.mesh);
  }
  /** redraws only when `key` changes */
  draw(key: string, f: (x: CanvasRenderingContext2D, W: number, H: number) => void) { if (key === this.key) return; this.key = key; const x = this.c.getContext("2d")!; x.clearRect(0, 0, this.W, this.H); f(x, this.W, this.H); this.tex.needsUpdate = true; }
  box(x: CanvasRenderingContext2D, fill: string, r = 34, tail = 30, pad = 4) { const W = this.W - pad, H = this.H - tail - pad, tx = this.tailX * this.W; x.fillStyle = fill; x.beginPath(); (x as any).roundRect(pad, pad, W - pad, H - pad, r); x.fill(); x.beginPath(); x.moveTo(tx - 22, H - 2); x.lineTo(tx + 22, H - 2); x.lineTo(tx, H + tail - 2); x.closePath(); x.fill(); }
  tick(dt: number, pos: THREE.Vector3, cam: THREE.Camera, k = 1) { const n = 3; for (let i = 0; i < n; i++) { this.v += ((this.on ? 1 : 0) - this.s) * 260 * dt / n - this.v * 19 * dt / n; this.s += this.v * dt / n; } this.mesh.visible = this.s > .02; this.mesh.position.copy(pos); this.mesh.quaternion.copy(cam.quaternion); this.mesh.scale.setScalar(clamp(this.s, 0, 1.3) * k); }
}
/** Keeps the 3D smooth: phones start with fewer pixels, and a device that still cannot keep up gets fewer again. */
export function pace(resize: () => void) {
  let cap = matchMedia("(max-width: 900px), (max-height: 500px)").matches || matchMedia("(pointer: coarse)").matches ? 1.5 : 1.75, skip = 12, n = 0, sum = 0;
  return {
    ratio: () => Math.min(devicePixelRatio, cap),
    /** `s` is how long the last frame took */
    frame(s: number) { if (skip) { skip--; return; } sum += s; if (++n < 40) return; const slow = sum / n > 1 / 27; n = sum = 0; if (slow && cap > 1 && devicePixelRatio > 1) { cap = Math.max(1, cap - .25); skip = 8; resize(); } },
  };
}

export const font = (x: CanvasRenderingContext2D, w: number, px: number) => { x.font = `${w} ${px}px Mulish, system-ui, sans-serif`; };
