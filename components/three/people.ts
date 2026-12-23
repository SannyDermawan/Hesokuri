// Robber and Leo. Arms, legs and bodies are soft tubes rebuilt every frame from joint positions,
// so elbows, knees and backs bend without seams. Hands and feet are placed by two-bone IK.
import * as THREE from "three";

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (x: number) => { const t = clamp(x); return t * t * (3 - 2 * t); };
export const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));
/** 0..1 while t goes from a to b */
export const span = (t: number, a: number, b: number) => smooth((t - a) / (b - a));
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ---------- soft tube ----------
type Profile = [number, number][]; // [position along the tube 0..1, radius]
const at = (p: Profile, t: number) => { for (let i = 1; i < p.length; i++) if (t <= p[i][0]) { const [a, ra] = p[i - 1], [b, rb] = p[i]; return ra + (rb - ra) * smooth((t - a) / (b - a || 1)); } return p[p.length - 1][1]; };
const T1 = v3(), T2 = v3(), N = v3(), B = v3(), C = v3(), D = v3();
class Tube {
  mesh: THREE.Mesh; private pos: THREE.BufferAttribute; private nor: THREE.BufferAttribute; private r: number[] = []; private dr: number[] = []; private ts: number[] = [];
  constructor(m: THREE.Material, prof: Profile, private rings = 20, private seg = 16, private sx = 1, private sz = 1) {
    // three extra rings close each end like a dome
    const cap = [.0, .45, .8, .96]; const r0 = prof[0][1], r1 = prof[prof.length - 1][1];
    for (const c of cap) { this.ts.push(0); this.r.push(r0 * c); }
    for (let i = 0; i <= rings; i++) { const t = i / rings; this.ts.push(t); this.r.push(at(prof, t)); }
    for (const c of [...cap].reverse()) { this.ts.push(1); this.r.push(r1 * c); }
    this.dr = this.r.map((_, i) => ((this.r[Math.min(i + 1, this.r.length - 1)] - this.r[Math.max(i - 1, 0)])));
    const n = this.r.length, g = new THREE.BufferGeometry(), idx: number[] = [], uv: number[] = [];
    for (let i = 0; i < n; i++) for (let j = 0; j <= seg; j++) { uv.push(j / seg, this.ts[i]); if (i < n - 1 && j < seg) { const a = i * (seg + 1) + j, b = a + seg + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); } }
    this.pos = new THREE.BufferAttribute(new Float32Array(n * (seg + 1) * 3), 3); this.nor = new THREE.BufferAttribute(new Float32Array(n * (seg + 1) * 3), 3);
    this.pos.setUsage(THREE.DynamicDrawUsage); this.nor.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute("position", this.pos); g.setAttribute("normal", this.nor); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, m); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
  }
  /** a → b → c, bending softly around b. `side` keeps the flat side of a body facing the right way. */
  set(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, side?: THREE.Vector3) {
    const kx = 1.5 * b.x - .25 * (a.x + c.x), ky = 1.5 * b.y - .25 * (a.y + c.y), kz = 1.5 * b.z - .25 * (a.z + c.z);
    const n = this.r.length, P = this.pos.array as Float32Array, Q = this.nor.array as Float32Array; let o = 0;
    const pt = (t: number, out: THREE.Vector3) => { const u = 1 - t; out.set(u * u * a.x + 2 * u * t * kx + t * t * c.x, u * u * a.y + 2 * u * t * ky + t * t * c.y, u * u * a.z + 2 * u * t * kz + t * t * c.z); };
    const tan = (t: number, out: THREE.Vector3) => { const u = 1 - t; out.set(u * (kx - a.x) + t * (c.x - kx), u * (ky - a.y) + t * (c.y - ky), u * (kz - a.z) + t * (c.z - kz)).normalize(); };
    tan(0, T1); if (side) N.copy(side); else N.set(Math.abs(T1.x) > .8 ? 0 : 1, 0, Math.abs(T1.x) > .8 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const t = this.ts[i], R = this.r[i]; tan(t, T2); pt(t, C);
      const capN = i < 4 ? -1 : i >= n - 4 ? 1 : 0;
      if (capN) { const base = capN < 0 ? this.r[4] : this.r[n - 5]; C.addScaledVector(T2, capN * Math.sqrt(Math.max(0, base * base - R * R)) * .9); }
      N.addScaledVector(T2, -N.dot(T2)).normalize(); B.crossVectors(T2, N);
      const ax = capN ? capN * Math.sqrt(Math.max(0, 1 - (R / (capN < 0 ? this.r[4] : this.r[n - 5])) ** 2)) : -this.dr[i] * 3;
      for (let j = 0; j <= this.seg; j++) {
        const th = j / this.seg * Math.PI * 2, cs = Math.cos(th), sn = Math.sin(th);
        P[o] = C.x + (N.x * cs * this.sz + B.x * sn * this.sx) * R; P[o + 1] = C.y + (N.y * cs * this.sz + B.y * sn * this.sx) * R; P[o + 2] = C.z + (N.z * cs * this.sz + B.z * sn * this.sx) * R;
        const w = capN ? Math.min(1, R / (capN < 0 ? this.r[4] : this.r[n - 5])) : 1;
        D.set(N.x * cs * w + B.x * sn * w + T2.x * ax, N.y * cs * w + B.y * sn * w + T2.y * ax, N.z * cs * w + B.z * sn * w + T2.z * ax).normalize();
        Q[o] = D.x; Q[o + 1] = D.y; Q[o + 2] = D.z; o += 3;
      }
    }
    this.pos.needsUpdate = this.nor.needsUpdate = true;
  }
}

// ---------- materials ----------
const std = (color: string, rough = .7, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
/** cloth whose colour depends on the position along the tube (stripes, sleeves) */
function banded(a: string, b: string, expr: string) {
  const m = std("#ffffff", .85); (m as any).defines = { ...(m as any).defines, USE_UV: "" };
  const ca = new THREE.Color(a), cb = new THREE.Color(b);
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace("vec4 diffuseColor = vec4( diffuse, opacity );",
      `float bv = vUv.y; float bw = fwidth(bv) + 1e-4; float bk = ${expr};
       vec4 diffuseColor = vec4(mix(vec3(${ca.r.toFixed(4)},${ca.g.toFixed(4)},${ca.b.toFixed(4)}), vec3(${cb.r.toFixed(4)},${cb.g.toFixed(4)},${cb.b.toFixed(4)}), bk), opacity);`);
  };
  m.customProgramCacheKey = () => a + b + expr; return m;
}
const stripes = (n: number) => `clamp(.5 + (abs(fract(bv*${n.toFixed(1)}) - .5) - .25) / (bw*${n.toFixed(1)}), 0., 1.)`;
export function clothes() {
  return {
    rBody: banded("#f1e4dc", "#17110f", stripes(5)), rArm: banded("#f1e4dc", "#17110f", stripes(6)),
    rLeg: std("#1b181c", .85), dark: std("#120d0e", .8), rSkin: std("#d79a77", .6), stub: std("#8a5b48", .8), sack: std("#8b6a50", .95), rope: std("#d9b48f", .9),
    lBody: std("#fff5ee", .85), lArm: banded("#fff5ee", "#eab08c", "smoothstep(.40-bw,.40+bw,bv)"), lLeg: std("#4a3a42", .85), lSkin: std("#eab08c", .6), hair: std("#2a1510", .75),
    shoe: std("#fff0e6", .6), sole: std("#ff4b1f", .6), eye: new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: .25, emissive: "#ffffff", emissiveIntensity: .25 }), pupil: std("#0a0505", .15),
    mouth: std("#3a0a08", .6), tooth: std("#fff6ee", .4), phone: std("#0b090a", .3, .3),
  };
}
export type Clothes = ReturnType<typeof clothes>;

// ---------- pose ----------
// All numbers are in the person's own space: they face +x, y is up, z+ is the side nearest the camera.
const BASE = {
  hx: 0, hy: .745, lean: 0, arch: 0, twist: 0,                       // hips, back
  nx: .1, ny: .62, nz: .3, fx: .1, fy: .62, fz: -.3,                // near and far hand
  ax: .06, ay: 0, ap: 0, bx: -.06, by: 0, bp: 0,                    // near and far foot (x, height, pitch)
  yaw: 0, nod: 0, tilt: 0,                                          // head: turn to the camera, look down, tilt
  eye: 1, brow: 0, browY: 0, open: 0, smile: 0, lookX: 0, lookY: 0,  // face
  point: 0, phone: 0, bag: 1, bagSwing: 0,                          // finger, phone turned outwards, sack
};
export type Pose = Partial<typeof BASE>;
type Full = typeof BASE;
const FAST = new Set(["ax", "ay", "ap", "bx", "by", "bp"]);

export function person(M: Clothes, kind: "robber" | "leo") {
  const R = kind === "robber", near = R ? 1 : -1;
  const root = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, p: THREE.Object3D, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o; };
  const body = new Tube(R ? M.rBody : M.lBody, [[0, .165], [.25, .175], [.62, .19], [.84, .165], [1, .085]], 26, 26, .92, 1.2);
  const armP: Profile = R ? [[0, .082], [.5, .07], [1, .052]] : [[0, .092], [.36, .088], [.42, .066], [1, .046]];
  const legP: Profile = [[0, .125], [.5, .095], [.9, .083], [1, .08]];
  const armN = new Tube(R ? M.rArm : M.lArm, armP), armF = new Tube(R ? M.rArm : M.lArm, armP);
  const legN = new Tube(R ? M.rLeg : M.lLeg, legP), legF = new Tube(R ? M.rLeg : M.lLeg, legP);
  root.add(body.mesh, armN.mesh, armF.mesh, legN.mesh, legF.mesh);
  const belt = add(new THREE.SphereGeometry(.172, 26, 14), R ? M.rLeg : M.lLeg, root); belt.scale.set(.96, .8, 1.16);

  // shoes
  const shoe = () => { const g = new THREE.Group(); const u = add(new THREE.SphereGeometry(.1, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), R ? M.dark : M.shoe, g, .05, -.045); u.scale.set(1.5, 1.15, .95); const s = add(new THREE.CylinderGeometry(.1, .1, .035, 24), R ? M.dark : M.sole, g, .05, -.055); s.scale.set(1.55, 1, 1); root.add(g); return g; };
  const shN = shoe(), shF = shoe();

  // hands
  const hand = () => { const g = new THREE.Group(), m = R ? M.rSkin : M.lSkin; const p = add(new THREE.SphereGeometry(.066, 18, 14), m, g, 0, -.035); p.scale.set(.85, 1.15, 1);
    const th = add(new THREE.CapsuleGeometry(.02, .045, 4, 10), m, g, .05, -.03, 0); th.rotation.z = -.7; const f = add(new THREE.CapsuleGeometry(.021, .1, 4, 10), m, g, .01, -.13); root.add(g); return { g, f }; };
  const hN = hand(), hF = hand();

  // head
  const head = new THREE.Group(); root.add(head);
  const skin = R ? M.rSkin : M.lSkin, HR = .215;
  add(new THREE.CylinderGeometry(.062, .075, .16, 16), skin, head, -.02, -.2);
  const skull = add(new THREE.SphereGeometry(HR, 36, 26), skin, head); skull.scale.set(.96, 1.04, .96);
  for (const s of [-1, 1]) { const e = add(new THREE.SphereGeometry(.045, 14, 10), skin, head, -.01, -.02, s * .205); e.scale.set(.8, 1.2, .55); }
  const nose = add(new THREE.SphereGeometry(R ? .045 : .034, 16, 12), skin, head, .215, -.035, 0); nose.scale.set(1, .85, 1);
  if (R) {
    const cap = add(new THREE.SphereGeometry(.232, 36, 18, 0, Math.PI * 2, 0, Math.PI * .43), M.dark, head, -.012, .02); cap.rotation.z = .16; cap.scale.y = 1.12;
    const rim = add(new THREE.TorusGeometry(.22, .036, 12, 40), M.dark, head, -.02, .088); rim.rotation.set(Math.PI / 2, 0, 0); rim.rotation.y = .16;
    const mask = add(new THREE.SphereGeometry(.2215, 36, 12, 0, Math.PI * 2, Math.PI * .38, Math.PI * .19), M.dark, head, 0, .005); mask.scale.set(.97, 1.04, .97);
    const st = add(new THREE.SphereGeometry(.2185, 36, 12, 0, Math.PI * 2, Math.PI * .64, Math.PI * .3), M.stub, head, 0, 0); st.scale.set(.955, 1.03, .955);
  } else {
    const h = add(new THREE.SphereGeometry(.224, 36, 20, 0, Math.PI * 2, 0, Math.PI * .5), M.hair, head, -.012, .02); h.rotation.z = .5; h.scale.set(1, 1.06, 1); const nape = add(new THREE.SphereGeometry(.17, 24, 16), M.hair, head, -.075, -.03); nape.scale.set(.85, 1, 1.02);
    for (const [x, y, z, r] of [[.13, .2, .05, .07], [.09, .225, -.05, .075], [.0, .24, .02, .08], [.165, .165, -.04, .05], [.02, .06, .2, .06], [.02, .06, -.2, .06], [-.06, -.03, .185, .06], [-.06, -.03, -.185, .06], [-.15, -.1, 0, .1]]) add(new THREE.SphereGeometry(r, 16, 12), M.hair, head, x, y, z);
  }
  const eyes: THREE.Group[] = [], pupils: THREE.Mesh[] = [], brows: THREE.Mesh[] = [];
  for (const s of [1, -1]) {
    const g = new THREE.Group(); g.position.set(.187, .028, s * .078); g.rotation.y = -s * .36; head.add(g);
    const w = add(new THREE.SphereGeometry(R ? .043 : .05, 20, 14), M.eye, g); w.scale.set(.6, 1.1, 1); w.castShadow = false;
    const p = add(new THREE.SphereGeometry(.024, 14, 10), M.pupil, g, .024, 0, 0); p.scale.set(.5, 1, 1); p.castShadow = false; eyes.push(g); pupils.push(p);
    const b = add(new THREE.CapsuleGeometry(R ? .0165 : .0135, .075, 4, 10), R ? M.dark : M.hair, head, .213, .1, s * .078); b.rotation.x = Math.PI / 2; brows.push(b);
  }
  const mouthO = add(new THREE.SphereGeometry(.045, 18, 12), M.mouth, head, .185, -.115, 0); mouthO.castShadow = false;
  const teeth = add(new THREE.BoxGeometry(.01, .016, .055), M.tooth, head, .206, -.1, 0); teeth.castShadow = false;
  const arc = new THREE.QuadraticBezierCurve3(v3(-.012, 0, -.058), v3(.012, -.05, 0), v3(-.012, 0, .058));
  const mouthL = add(new THREE.TubeGeometry(arc, 14, .0085, 8), M.mouth, head, .197, -.105, 0); mouthL.castShadow = false;

  // sack for the robber, phone for Leo
  const sack = new THREE.Group(), sackBody = new THREE.Group(), phone = new THREE.Group();
  if (R) {
    const pr = [[0, -.62], [.16, -.61], [.29, -.52], [.345, -.38], [.32, -.24], [.22, -.12], [.09, -.045], [.055, -.01], [.09, .05], [.07, .075], [0, .06]].map(([x, y]) => new THREE.Vector2(x, y));
    const g = new THREE.LatheGeometry(new THREE.SplineCurve(pr).getPoints(40), 36); const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + (y < -.08 ? .045 * Math.sin(a * 3 + y * 9) + .025 * Math.sin(a * 7 - y * 5) : 0); p.setXYZ(i, x * k, y, z * k); } g.computeVertexNormals();
    // the $ is painted on the cloth, on the side that faces the camera
    const c = document.createElement("canvas"); c.width = 1024; c.height = 640; const x = c.getContext("2d")!; x.fillStyle = "#8b6a50"; x.fillRect(0, 0, 1024, 640); x.strokeStyle = "rgba(60,34,22,.35)"; x.lineWidth = 3; for (let i = 0; i < 9; i++) { x.beginPath(); x.moveTo(i * 120 + 30, 0); x.quadraticCurveTo(i * 120 + 60, 200, i * 120 + 20, 420); x.stroke(); }
    x.translate(512, 390); x.rotate(-.5); x.fillStyle = "#1a0c08"; x.font = "800 250px Mulish, system-ui, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("$", 0, 10);
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; g.rotateY(Math.PI + .1);
    add(g, new THREE.MeshStandardMaterial({ map: tx, roughness: .95 }), sackBody); const kn = add(new THREE.TorusGeometry(.06, .02, 10, 20), M.rope, sackBody, 0, -.005); kn.rotation.x = Math.PI / 2;
    sack.add(sackBody); root.add(sack);
  } else {
    add(new THREE.BoxGeometry(.028, .4, .21), M.phone, phone); root.add(phone);
  }

  const cur: Full = { ...BASE }, vel: Record<string, number> = {};
  const pel = v3(), mid = v3(), nk = v3(), side = v3(), S = v3(), E = v3(), H = v3(), K = v3(), pole = v3(), dir = v3();
  const Y = v3(0, -1, 0), q = new THREE.Quaternion();
  const ik = (a: THREE.Vector3, h: THREE.Vector3, l1: number, l2: number, p: THREE.Vector3) => {
    dir.copy(h).sub(a); let d = dir.length(); const mx = (l1 + l2) * .995; if (d > mx) { h.copy(a).addScaledVector(dir, mx / d); d = mx; } dir.normalize();
    const x = (d * d + l1 * l1 - l2 * l2) / (2 * d), y = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    p.addScaledVector(dir, -p.dot(dir)).normalize(); return E.copy(a).addScaledVector(dir, x).addScaledVector(p, y);
  };
  let swing = 0, swingV = 0, lastX = 0, lastV = 0;

  /** move towards a pose with a springy follow-through; `w` is how quick the person is */
  function update(tgt: Pose, dt: number, w = 13) {
    for (const k in BASE) {
      const key = k as keyof Full, t = tgt[key] ?? BASE[key], f = FAST.has(k) ? 42 : k === "eye" ? 40 : w, z = FAST.has(k) ? 1 : .72;
      const n = Math.max(1, Math.ceil(dt * f * 1.5)), h = dt / n;
      for (let i = 0; i < n; i++) { const a = f * f * (t - cur[key]) - 2 * z * f * (vel[k] ?? 0); vel[k] = (vel[k] ?? 0) + a * h; cur[key] += vel[k] * h; }
    }
    // sack swings when he starts and stops
    if (dt > 0) { const vx = (root.position.x - lastX) / dt; const acc = clamp((vx - lastV) / dt, -12, 12); lastX = root.position.x; lastV = vx; swingV += (-swing * 60 - swingV * 5 - acc * 3.2 * Math.cos(root.rotation.y)) * dt; swing = clamp(swing + swingV * dt, -.5, .5); }
    draw();
  }
  function draw() {
    const p = cur;
    pel.set(p.hx, p.hy, 0); nk.set(p.hx + Math.sin(p.lean) * .55, p.hy + Math.cos(p.lean) * .55, 0);
    mid.copy(pel).lerp(nk, .5); mid.x += p.arch * Math.cos(p.lean); mid.y -= p.arch * Math.sin(p.lean);
    side.set(Math.sin(p.twist), 0, Math.cos(p.twist)); body.set(pel, mid, nk, side); belt.position.copy(pel); belt.position.y += .01; belt.rotation.z = -p.lean * .5;
    for (const n of [1, -1]) {
      const zs = n * near, foot = n > 0 ? [p.ax, p.ay, p.ap] : [p.bx, p.by, p.bp];
      S.copy(pel).add(K.set(0, -.03, zs * .095)); H.set(foot[0], .1 + foot[1], zs * .12); pole.set(1, .12, zs * .12);
      ik(S, H, .33, .33, pole); (n > 0 ? legN : legF).set(S, E, H); const sh = n > 0 ? shN : shF; sh.position.set(H.x, H.y - .025, H.z); sh.rotation.z = foot[2];
      const hp = n > 0 ? [p.nx, p.ny, p.nz] : [p.fx, p.fy, p.fz];
      S.copy(nk).lerp(mid, .3).addScaledVector(side, zs * .185); H.set(hp[0], hp[1], hp[2] * near); pole.set(-.55, -1, zs * .55);
      ik(S, H, .3, .29, pole); (n > 0 ? armN : armF).set(S, E, H); const h = n > 0 ? hN : hF; h.g.position.copy(H);
      dir.copy(H).sub(E).normalize(); q.setFromUnitVectors(Y, dir); h.g.quaternion.copy(q);
      h.f.scale.setScalar(n > 0 ? clamp(p.point, .01, 1.3) : .01);
    }
    head.position.copy(nk).add(K.set(Math.sin(p.lean) * .1 + .03, .235, 0)); head.rotation.set(0, 0, 0); head.rotation.order = "YZX"; head.rotation.y = -p.yaw * near; head.rotation.z = -p.nod; head.rotation.x = p.tilt * near;
    eyes.forEach((e, i) => { e.scale.set(1, clamp(p.eye, .06, 1.35), clamp(.75 + p.eye * .25, .8, 1.1)); pupils[i].position.set(.024, p.lookY * .02, -p.lookX * near * .02); });
    brows.forEach((b, i) => { b.position.y = (R ? .092 : .104) + p.browY * .035; b.rotation.x = Math.PI / 2 + (i ? -1 : 1) * -p.brow * .5; });
    mouthO.scale.set(.5, clamp(p.open, .01, 1.2), .75 + p.open * .25); mouthO.visible = p.open > .08; teeth.visible = R && p.open > .3; mouthL.visible = p.open <= .08; mouthL.scale.y = Math.abs(p.smile) < .12 ? .12 : p.smile;
    if (R) { sack.position.copy(nk).add(K.set(-.1, -.02, -.1)); const b = p.bag; sackBody.scale.set(b, b * .5 + .5 * Math.min(b, 1.35), b); sack.rotation.set(0, 0, -.62 - p.bagSwing - swing + p.lean * .2); }
    else { phone.position.set(p.nx + .05, p.ny + .16, p.nz * near); phone.rotation.set(0, Math.PI * (1 - p.phone) - near * .25 * p.phone, .12 - .3 * (1 - p.phone)); }
  }
  draw();
  return { root, head, sack, phone, cur, update, near };
}
export type Person = ReturnType<typeof person>;

// ---------- walking ----------
/** feet and body for a walk; `ph` counts steps, `amt` 0..1 fades the walk out */
export function gait(ph: number, stride: number, amt: number, sneaky = 0): Pose {
  const foot = (u: number) => { u = u - Math.floor(u); if (u < .5) return [stride * (1 - 4 * u), 0, 0]; const k = (u - .5) * 2; return [stride * (-1 + 2 * smooth(k)), Math.sin(Math.PI * k) * (.13 + sneaky * .12), -.5 * Math.sin(Math.PI * k * 1.1) + .25 * k]; };
  const a = foot(ph), b = foot(ph + .5), c = Math.cos(ph * 4 * Math.PI);
  return { ax: a[0] * amt, ay: a[1] * amt, ap: a[2] * amt, bx: b[0] * amt, by: b[1] * amt, bp: b[2] * amt, hy: .735 - .03 * c * amt - .05 * sneaky * amt };
}
