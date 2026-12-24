// The hero story, in four beats:
//  all : the robber runs in along the pier and points at Leo. Leo jumps and puts his hands up.
//  pin : Leo types his PIN and turns the phone round: $300. The robber leans in to look.
//  pw  : "Now the password!" Leo types his everyday 5 words. Same $300. The robber stamps, grabs the $300 and it lands in his sack.
//  w   : he leaves. Leo types the 5 secret words, the sea opens in front of the pier, and the safe under it lights up.
import * as THREE from "three";
import { person, clothes, gait, clamp, damp, smooth, span, type Pose } from "./people";
import { world, bundles, bundleMats, Card, font, DECK, FLOOR, pace } from "./world";

export type Beat = "all" | "pin" | "pw" | "w";
export type Money = { pin: string; pw: string; w: string };
const LX = .82, RX = -.72; // where Leo and the robber stand

export function createHero(canvas: HTMLCanvasElement, onFirstFrame: () => void) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.12;
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
  const Wd = world({ x0: -12, x1: 2.3, safeX: .82, safe: true, sun: [.02, .1] }), { scene } = Wd;
  const cam = new THREE.PerspectiveCamera(28, 1.6, .1, 300);
  const M = clothes(), rob = person(M, "robber"), leo = person(M, "leo"); scene.add(rob.root, leo.root);
  rob.root.position.set(-4.6, DECK, 0); leo.root.position.set(LX, DECK, 0); leo.root.rotation.y = Math.PI + .5;

  // phone screen, and the same thing large above Leo so everybody can read it
  const ps = document.createElement("canvas"); ps.width = 128; ps.height = 256; const pt = new THREE.CanvasTexture(ps); pt.colorSpace = THREE.SRGBColorSpace;
  const pf = new THREE.Mesh(new THREE.PlaneGeometry(.185, .37), new THREE.MeshBasicMaterial({ map: pt, toneMapped: false })); pf.rotation.y = Math.PI / 2; pf.position.x = .016; leo.phone.add(pf);
  const say = new Card(scene, 640, 150, .0024, .5), card = new Card(scene, 560, 250, .0022, .5), sav = new Card(scene, 900, 250, .0033, .5);
  const plight = new THREE.PointLight("#ffd8c2", 0, 1.8, 1.5); scene.add(plight);

  // the $300: three bundles that fly into the sack, and loose notes that flutter after them
  const cash = bundles(3, bundleMats()); scene.add(cash);
  const note = new THREE.InstancedMesh(new THREE.PlaneGeometry(.2, .1), new THREE.MeshStandardMaterial({ color: "#ffeedd", side: THREE.DoubleSide, roughness: .8 }), 12); note.frustumCulled = false; scene.add(note);
  // the spark that runs from the phone down to the safe
  const spark = new THREE.Mesh(new THREE.PlaneGeometry(.7, .7), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 } }, vertexShader: `varying vec2 u; void main(){ u=uv-.5; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`, fragmentShader: `varying vec2 u; uniform float k; void main(){ float r=length(u)*2.; gl_FragColor=vec4(vec3(1.,.62,.36)*(pow(max(0.,1.-r),2.5)*1.4+smoothstep(.16,.08,r))*k,1.); }` })); spark.renderOrder = 40; scene.add(spark);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1, .02, 6, 48), new THREE.MeshBasicMaterial({ color: "#ffb58c", transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); ring.rotation.x = Math.PI / 2; scene.add(ring);

  let money: Money = { pin: "$300", pw: "$300", w: "$250,000" };
  let beat: Beat = "all", tb = 0, t = 0, rx = -5, ph = 0, face = 0, open = 0, cutK = 0, camK = 0, bag = 1, hop = 0, paid = false;
  const setBeat = (b: Beat) => { if (b === beat && tb > 0) { tb = 0; return; } if (b === "all") rx = -5; else if (b !== "w") rx = Math.max(rx, -3.2); if (b !== "w") bag = 1; paid = false; beat = b; tb = 0; };
  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  const onMove = (e: PointerEvent) => { mouse.x = e.clientX / innerWidth - .5; mouse.y = e.clientY / innerHeight - .5; }; addEventListener("pointermove", onMove, { passive: true });
  let asp = 1.6, narrow = false, shift = 0;
  const A = new THREE.Vector3(), B = new THREE.Vector3(), Cc = new THREE.Vector3(), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), EU = new THREE.Euler(), SC = new THREE.Vector3(1, 1, 1), ZERO = new THREE.Vector3();

  const dots = (x: CanvasRenderingContext2D, n: number, of: number, cx: number, y: number, gap: number, rad: number, on: string, off: string) => { for (let i = 0; i < of; i++) { x.beginPath(); x.arc(cx + (i - (of - 1) / 2) * gap, y, rad, 0, Math.PI * 2); x.fillStyle = i < n ? on : off; x.fill(); } };
  function screens() {
    // what the phone shows right now
    const typed = beat === "pin" ? Math.floor(clamp((tb - .35) / .16, 0, 6)) : beat === "pw" ? Math.floor(clamp((tb - 1.5) / .17, 0, 5)) : beat === "w" ? Math.floor(clamp((tb - 1.9) / .34, 0, 5)) : 0;
    const of = beat === "pin" ? 6 : 5, done = beat === "pin" ? tb > 1.55 : beat === "pw" ? tb > 2.45 : beat === "w" ? tb > 3.85 : false;
    const label = beat === "pin" ? "PIN" : beat === "pw" ? "Everyday password" : "5 secret words", val = beat === "all" ? "" : money[beat], hot = beat === "w";
    const spent = beat === "pw" && paid;
    card.on = beat !== "all" && (beat === "pin" ? tb > .15 : beat === "pw" ? tb > 1.4 && !(paid && tb > 5) : tb > 1.6 && tb < 5.1);
    card.draw([beat, typed, done, val, spent].join(), (x, W) => {
      card.box(x, "#150706", 40, 30); { x.strokeStyle = "rgba(255,190,160,.38)"; x.lineWidth = 3; x.beginPath(); (x as any).roundRect(6, 6, W - 14, 206, 38); x.stroke(); }
      x.textAlign = "center"; x.fillStyle = "rgba(255,255,255,.72)"; font(x, 700, 36); x.fillText(done ? (hot ? "Savings" : "Balance") : label, W / 2, 62);
      if (done) { x.fillStyle = hot ? "#ff8a5c" : "#fff"; font(x, 800, val.length > 6 ? 104 : 122); x.fillText(val, W / 2, 174); }
      else if (beat !== "pin") { for (let i = 0; i < 5; i++) { x.fillStyle = i < typed ? (hot ? "#ff4b1f" : "#fff") : "rgba(255,255,255,.16)"; x.beginPath(); (x as any).roundRect(34 + i * 100, 106, 88, 58, 16); x.fill(); if (i < typed) dots(x, 4, 4, 78 + i * 100, 135, 17, 5, "#1a0604", ""); } }
      else dots(x, typed, of, W / 2, 138, of > 6 ? 46 : 62, of > 6 ? 14 : 18, "#fff", "rgba(255,255,255,.2)");
    });
    const x = ps.getContext("2d")!, key = [beat, typed, done, val, tb > 1.4].join(); if ((ps as any).k !== key) { (ps as any).k = key; x.fillStyle = hot && tb > 1.4 ? "#ff4b1f" : "#fff1e8"; x.fillRect(0, 0, 128, 256); x.fillStyle = "#1a0604"; x.textAlign = "center"; font(x, 700, 17); x.fillText(done ? (hot ? "Savings" : "Balance") : beat === "all" ? "Hesokuri" : label, 64, 74); if (done) { font(x, 800, val.length > 6 ? 27 : 46); x.fillText(val, 64, 138); } else if (beat !== "all") dots(x, typed, of, 64, 128, of > 6 ? 11 : 18, of > 6 ? 4 : 6, "#1a0604", "rgba(26,6,4,.2)"); pt.needsUpdate = true; }
    // the robber's words
    const line = beat === "all" ? (tb > 1.75 ? "Open your wallet!" : "") : beat === "pin" ? (tb > 2.5 ? `Only ${money.pin}?` : "") : beat === "pw" ? (tb < 1.3 ? "Now the password!" : tb > 2.9 && tb < 4.2 ? `Same ${money.pw}?!` : "") : "";
    say.on = !!line && rx > -2; if (line) say.draw(line, (x2, W) => { font(x2, 800, 56); const w = Math.min(W - 10, x2.measureText(line).width + 84); x2.save(); x2.fillStyle = "#fff"; x2.beginPath(); (x2 as any).roundRect((W - w) / 2, 4, w, 108, 36); x2.fill(); x2.beginPath(); x2.moveTo(W / 2 - 22, 110); x2.lineTo(W / 2 + 22, 110); x2.lineTo(W / 2, 144); x2.closePath(); x2.fill(); x2.fillStyle = "#150504"; x2.textAlign = "center"; x2.textBaseline = "middle"; x2.fillText(line, W / 2, 60); x2.restore(); });
    return { typing: typed > 0 && !done || (beat === "pin" && tb > .2 && !done), done };
  }

  function step(dt: number) {
    t += dt; tb += dt; const scr = screens();
    // ---------------- robber ----------------
    const leaving = beat === "w", goal = leaving ? -10.5 : RX, was = rx;
    const vmax = leaving ? 2.2 : 2.9; rx += clamp((goal - rx) * 4, -vmax, vmax) * dt * (leaving ? span(tb, .15, .5) : 1);
    const v = dt ? (rx - was) / dt : 0, sp = Math.abs(v), amt = smooth(sp / .8); ph += sp * dt / (4 * .3);
    face = damp(face, leaving && tb > .1 ? Math.PI - .3 : -.42, 9, dt);
    rob.root.position.set(rx, DECK, .05); rob.root.rotation.y = face;
    const beatS = Math.sin(t * 7), breathe = Math.sin(t * 3.1);
    const stand: Pose = { ax: .27, bx: -.25, hx: .02, hy: .7 + breathe * .006, lean: .2, arch: -.02, nx: .66, ny: 1.14, nz: .2, fx: .14, fy: 1.26, fz: -.17, point: 1, brow: 1, browY: -.2, yaw: .15, smile: -.7, lookX: 0 };
    if (beat === "all" && amt < .3) { const j = Math.max(0, Math.sin((tb - 1.8) * 5.2)); Object.assign(stand, { nx: .6 + j * .13, ny: 1.14 + j * .05, lean: .2 + j * .1, open: tb > 1.7 && tb < 3.5 ? .45 + .5 * Math.abs(Math.sin(t * 11)) : 0, eye: 1.05 }); }
    if (beat === "pin") {
      if (tb < 1.6) Object.assign(stand, { nx: .5, ny: .95 + Math.max(0, beatS) * .09, point: 0, lean: .12, smile: .7, brow: .6, browY: .2, ax: .24 + Math.max(0, Math.sin(t * 9)) * .0, ap: .32 * Math.max(0, Math.sin(t * 9)) }); // taps his foot, beckons
      else if (tb < 2.5) Object.assign(stand, { hx: .2, lean: .5, nx: .3, ny: .72, point: 0, yaw: .05, eye: 1.3, brow: 0, browY: 1, smile: .2, lookX: 0 }); // leans in to read it
      else Object.assign(stand, { lean: .04, nx: .04, ny: 1.62 + Math.sin(t * 13) * .035, nz: .24, point: 0, tilt: .22, yaw: .5, brow: -.2, browY: .7, open: tb < 3.6 ? .25 + .3 * Math.abs(Math.sin(t * 10)) : 0, smile: -.6, lookY: 1 }); // scratches his head
    }
    if (beat === "pw") {
      if (tb < 1.1) { const j = Math.max(0, Math.sin(tb * 9)); Object.assign(stand, { nx: .62 + j * .12, ny: 1.2, lean: .3, open: .4 + .5 * Math.abs(Math.sin(t * 11)) }); }
      else if (tb < 2.45) Object.assign(stand, { nx: .42, ny: .85, point: 0, lean: .32, hx: .1, eye: 1.2, smile: .75, brow: .7 });
      else if (tb < 4.15) { const s = Math.max(0, Math.sin((tb - 2.5) * 10)), sh = Math.sin(tb * 15); Object.assign(stand, { lean: .1 + s * .06, nx: .34 + sh * .08, ny: 1.58 + s * .12, nz: .42, point: 0, ay: s * .2, ap: .2 * s, hy: .7 + s * .03, yaw: .15 + sh * .35, open: .85, brow: 1.2, browY: -.4, eye: 1.25 }); } // stamps and shakes his fist
      else { const g = span(tb, 4.15, 4.4) - span(tb, 4.6, 5.0); Object.assign(stand, { nx: .2 + g * .42, ny: 1.05 + g * .1, lean: .12 + g * .3, hx: g * .14, point: 0, smile: -.8, brow: .9, bagSwing: g * .2 }); } // takes the $300
    }
    const sneak = beat === "all" ? 1 : 0;
    const walk: Pose = { ...gait(ph, .3, 1, sneak * .5), lean: leaving ? .16 : .34, nx: leaving ? .1 + Math.sin(ph * 6.28) * .22 : .32, ny: leaving ? .74 : .98 + Math.sin(ph * 12.56) * .05, nz: .28, fx: .14, fy: 1.24, fz: -.17, brow: leaving ? .8 : 1, smile: leaving ? -.7 : .8, yaw: leaving ? 0 : .25, eye: 1.05 };
    const pose: Pose = {}; for (const k of new Set([...Object.keys(stand), ...Object.keys(walk)]) as Set<keyof Pose>) { const a = stand[k] ?? (k === "eye" ? 1 : 0), b = walk[k] ?? (k === "eye" ? 1 : 0); pose[k] = a + (b - a) * amt; }
    bag = damp(bag, paid ? 1.13 : 1, 12, dt); pose.bag = bag;
    rob.update(pose, dt);

    // ---------------- Leo ----------------
    const seen = beat !== "all" || rx > -2.7, blink = (t % 3.3) < .1 ? .06 : 1, shake = Math.sin(t * 41) * .012 + Math.sin(t * 27) * .01;
    let L: Pose; let fast = 13;
    if (beat === "all" && !seen) L = { ax: .1, bx: -.08, nx: .33, ny: .98, nz: .1, fx: .3 , fy: 1.0 + Math.max(0, Math.sin(t * 9)) * .04, fz: .02, nod: .34, yaw: .25, smile: .8, eye: blink, lean: .02 + breathe * .01 }; // reading, unaware
    else if (beat === "all") { hop += dt; const j = Math.sin(clamp(hop / .32) * Math.PI) * .22; const up = tb > 1.75; fast = 20;
      L = { hy: .74 + j, ay: j, by: j, ax: .08, bx: -.2, lean: -.16, arch: -.03, nx: up ? -.06 : .3, ny: up ? 1.62 : 1.1, nz: up ? .5 : .3, fx: up ? .12 : .2, fy: up ? 1.62 : 1.2, fz: up ? -.42 : -.35, eye: 1.32 * blink, browY: 1.3, brow: -1, open: up ? .35 + Math.abs(shake) * 6 : 1, yaw: .2, tilt: shake }; for (const k of ["nx", "fx", "ny", "fy"] as const) L[k]! += shake; }
    else if (beat !== "w") {
      const show = scr.done && !(beat === "pw" && tb > 4.2), tap = Math.max(0, Math.sin(t * 19)) * .045;
      L = { ax: .1, bx: -.18, hy: .735, lean: show ? -.06 : .04, arch: -.02, nx: show ? .52 : .33, ny: (show ? 1.1 : 1.0) + shake, nz: .14, phone: show ? 1 : 0,
        fx: show ? .1 : .27, fy: show ? 1.5 + shake : 1.06 + (scr.typing ? tap : 0), fz: show ? -.4 : .0, nod: show ? 0 : .3, eye: 1.25 * blink, browY: 1.1, brow: -1, smile: -.8, yaw: show ? .35 : .1, tilt: shake };
      if (beat === "pw" && paid) Object.assign(L, { fy: .95, fx: .2, eye: 1.05 * blink, lookX: 0 });
    } else {
      const typing = tb > 1.5 && tb < 3.9, happy = tb > 4.6, jump = happy ? Math.abs(Math.sin((tb - 4.6) * 4.6)) * (tb < 6.7 ? .17 : .045) : 0;
      L = tb < 1.3 ? { lean: .06, ax: .1, bx: -.16, nx: .3, ny: .85, nz: .2, fx: .12, fy: .7, fz: -.3, yaw: 0, eye: 1.15 * blink, browY: .8, smile: -.2 } // watches him go
        : typing ? { ax: .1, bx: -.1, nx: .33, ny: 1.0, nz: .12, fx: .27, fy: 1.06 + Math.max(0, Math.sin(t * 17)) * .045, fz: 0, nod: .28, yaw: .35, smile: .5, eye: blink, browY: .2 }
        : { ax: .12, bx: -.12, hy: .74 + jump, ay: jump, by: jump, lean: .02, nx: .4, ny: .92, nz: .34, phone: 1, fx: .1, fy: happy ? 1.72 + Math.sin(t * 9) * .06 : .9, fz: -.32, nod: happy ? 0 : .3, yaw: .7, smile: 1.1, eye: happy ? .55 : blink, browY: .8, open: happy && tb < 6 ? .5 : 0 };
    }
    if (!(beat === "all" && seen)) hop = 0;
    leo.root.rotation.y = damp(leo.root.rotation.y, Math.PI + (beat === "w" && tb > 1.3 ? .95 : .5), 5, dt); leo.update(L, dt, fast);
    pf.getWorldPosition(A); plight.position.copy(A).add(B.set(-.1, .05, .3)); plight.intensity = damp(plight.intensity, beat === "all" ? .25 : .9, 5, dt);

    // ---------------- the $300 goes into the sack ----------------
    const fly = beat === "pw" ? tb - 4.4 : -1; if (fly > .75) paid = true;
    rob.sack.getWorldPosition(B); B.y += .02;
    for (let i = 0; i < 3; i++) { const k = clamp((fly - i * .1) / .6), on = k > 0 && k < 1; Cc.lerpVectors(A, B, smooth(k)); Cc.y += Math.sin(k * Math.PI) * .75; EU.set(k * 6 + i, k * 4 + i * 2, k * 5); M4.compose(Cc, Q.setFromEuler(EU), SC.setScalar(on ? .95 * (1 - .45 * k * k) : 0)); cash.setMatrixAt(i, M4); } cash.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < 12; i++) { const k = clamp((fly - .1 - i * .02) / (1 + (i % 4) * .25)), on = k > 0 && k < 1; Cc.lerpVectors(A, B, .25 + (i / 12) * .6 * k); Cc.y += .3 + Math.sin(k * 2.6) * (.5 + (i % 3) * .2) - k * .5; Cc.x += Math.sin(i * 2.4 + k * 5) * .22; Cc.z += Math.cos(i * 1.7) * .35 * k + .1; EU.set(k * 9 + i, i, k * 7); M4.compose(Cc, Q.setFromEuler(EU), SC.setScalar(on ? Math.min(1, (1 - k) * 4) : 0)); note.setMatrixAt(i, M4); } note.instanceMatrix.needsUpdate = true;

    // ---------------- the sea opens ----------------
    camK = damp(camK, beat === "w" && tb > .7 ? 1 : 0, beat === "w" ? 2 : 3.2, dt); cutK = damp(cutK, beat === "w" && tb > .7 ? 1 : 0, beat === "w" ? 2.2 : 3.6, dt); open = damp(open, beat === "w" && tb > 4.35 ? 1 : 0, beat === "w" ? 2.2 : 7, dt); if (open < .002) open = 0;
    Wd.cut.value = 1.2 + 11 * Math.pow(1 - cutK, 1.6);
    const sk = clamp((tb - 3.85) / .7), sOn = beat === "w" && sk > 0 && sk < 1; spark.visible = sOn; if (sOn) { const e = sk * sk; B.set(Wd.safe!.g.position.x, FLOOR + .75, .5); spark.position.lerpVectors(A, B, e); spark.position.x += Math.sin(sk * 9) * .1; (spark.material as THREE.ShaderMaterial).uniforms.k.value = 1; spark.quaternion.copy(cam.quaternion); }
    const rg = beat === "w" ? clamp((tb - 4.15) / 1.1) : 0; ring.visible = rg > 0 && rg < 1; ring.position.set(.55, .015, .55); ring.scale.setScalar(.08 + rg * .9); (ring.material as THREE.MeshBasicMaterial).opacity = (1 - rg) * .8;
    Wd.who.value[0].set(rx, 0, 1); Wd.who.value[1].set(LX, 0, 1); Wd.tick(t, open);

    // ---------------- camera ----------------
    const k = smooth(camK), tn = Math.tan(cam.fov * Math.PI / 360), needW = narrow ? 3.35 : 5.6; // world width that must stay clear of the text
    mouse.sx = damp(mouse.sx, mouse.x, 3, dt); mouse.sy = damp(mouse.sy, mouse.y, 3, dt);
    const push = beat === "pin" ? .25 * span(tb, 1.4, 2.4) : beat === "pw" ? .3 * span(tb, 2.3, 3.2) - .3 * span(tb, 4.3, 5) : 0;
    const hA = Math.max(4.0, needW / asp) - push, hB = Math.max(6.7, needW / asp); const hh = hA + (hB - hA) * k, d = hh / 2 / tn;
    const cx = .06 + .12 * k, ly = (narrow ? 1.62 : 1.72) + ((narrow ? -.02 : .16) - (narrow ? 1.62 : 1.72)) * k;
    cam.position.set(cx + Math.sin(t * .35) * .1 + mouse.sx * .5, ly + (1 - k) * d * .075 + k * .35 + Math.sin(t * .27) * .04 - mouse.sy * .25, d); cam.lookAt(cx, ly, 0); cam.updateMatrixWorld();
    Wd.px.value = cv.h / (2 * tn);

    // ---------------- words ----------------
    rob.head.getWorldPosition(A); A.y += .36; say.tick(dt, A, cam, narrow ? 1.08 : 1);
    leo.head.getWorldPosition(A); A.x += .1; A.y += beat === "w" ? .4 : .4 + .06 * smooth((leo.cur.fy - 1.2) * 4); card.tick(dt, A, cam, beat === "w" ? 1.15 : 1);
    sav.on = beat === "w" && tb > 4.75; const n = Math.round(span(tb, 4.75, 5.9) * 40);
    sav.draw(money.w + n, (x, W) => { const full = Number(money.w.replace(/[^0-9.]/g, "")) || 0; x.textAlign = "center"; x.fillStyle = "#fff"; font(x, 300, 150); x.fillText("$" + Math.round(full * n / 40).toLocaleString("en-US"), W / 2, 140); font(x, 700, 44); x.fillStyle = "#ffd9c4"; x.fillText("savings he never saw", W / 2, 212); });
    A.set(Wd.safe!.g.position.x, FLOOR + 1.62, .5); sav.tick(dt, A, cam);
  }

  // ---------------- loop ----------------
  const cv = { w: 0, h: 0 }, q = pace(() => size());
  const size = () => {
    const b = canvas.getBoundingClientRect(); if (!b.width || !b.height) return; cv.w = b.width; cv.h = b.height; asp = b.width / b.height; narrow = matchMedia("(max-width: 900px), (max-height: 500px)").matches; // the page stacks text and scene below this width
    r.setPixelRatio(q.ratio()); r.setSize(cv.w, cv.h, false); cam.aspect = asp;
    // on wide screens the text is on the left, so the action moves to the right
    shift = narrow ? 0 : asp < 1.5 ? .2 : .165; if (shift) cam.setViewOffset(cv.w, cv.h, -shift * cv.w, 0, cv.w, cv.h); else cam.clearViewOffset(); cam.updateProjectionMatrix();
  };
  size(); let raf = 0, last = performance.now(), vis = true, first = true;
  const draw = () => r.render(scene, cam);
  const loop = () => { cancelAnimationFrame(raf); if (!vis || document.hidden) return; raf = requestAnimationFrame((now) => { let el = Math.min((now - last) / 1000, .4); last = now; q.frame(el); for (; el > .05; el -= .05) step(.05); step(Math.max(0, el)); draw(); /* a slow device drops frames, not story time */ if (first) { first = false; onFirstFrame(); } loop(); }); };
  const ro = new ResizeObserver(() => { size(); if (!first) draw(); }); ro.observe(canvas);
  const io = new IntersectionObserver(([e]) => { vis = e.isIntersecting; if (vis) { last = performance.now(); loop(); } }); io.observe(canvas);
  const onVis = () => { if (!document.hidden) { last = performance.now(); loop(); } }; document.addEventListener("visibilitychange", onVis);
  loop();
  return {
    setBeat, setMoney(m: Money) { money = m; },
    /** used by the frame checker: advance by hand and draw */
    run(sec: number) { const n = Math.max(1, Math.round(sec * 60)); for (let i = 0; i < n; i++) step(sec / n); draw(); },
    info: () => r.info,
    dispose() { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); removeEventListener("pointermove", onMove); document.removeEventListener("visibilitychange", onVis); Wd.dispose(); r.dispose(); },
  };
}
