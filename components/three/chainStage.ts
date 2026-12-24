// "He checks the blockchain": the same robber at two public pages, drawn by one renderer in two windows.
// The pages, bubbles and text are HTML (components/Chain.tsx). This file only moves the robber,
// the notes that rain when he can read the balance, and the question marks when he cannot.
import * as THREE from "three";
import { person, clothes, clamp, damp, smooth, type Pose } from "./people";
import { font, pace, rng } from "./world";

export type Mood = "hide" | "type" | "glad" | "read" | "lost" | "shrug"
  | "win" | "tap" | "shake" | "jolt"; // with a stolen phone: he shows it off, tries it, shakes it, and is shut out
export type Box = { x: number; y: number; w: number; h: number };
export type Window3D = { card: Box; who: Box }; // the whole card, and where the robber stands inside it
const NOTES = 34, DIST = 5.6, SHOW = 1.6; // metres of robber that fit in his box

export type Prop = "phone" | "paper"; // what he has stolen, held up in his free hand

function booth(locked: boolean, prop?: Prop) {
  const scene = new THREE.Scene(); scene.add(new THREE.HemisphereLight("#ffd0b8", "#3a0d08", 1.1));
  const key = new THREE.DirectionalLight("#ffe8d8", 2.3); key.position.set(2, 3, 5); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.normalBias = .02; Object.assign(key.shadow.camera, { left: -1.5, right: 1.5, top: 2.5, bottom: -.5 }); scene.add(key);
  const rim = new THREE.DirectionalLight("#ff5a22", 5); rim.position.set(-2, 2, -4); scene.add(rim);
  const M = clothes(), rob = person(M, "robber"); scene.add(rob.root); rob.root.rotation.y = -.55;

  // a magnifying glass, with his eye large behind it
  const mag = new THREE.Group(), brass = new THREE.MeshStandardMaterial({ color: "#ffb48a", roughness: .3, metalness: .35 });
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, p: THREE.Object3D, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); p.add(o); return o; };
  mesh(new THREE.TorusGeometry(.135, .017, 14, 48), brass, mag).castShadow = true; mesh(new THREE.CapsuleGeometry(.021, .17, 6, 14), M.dark, mag, 0, -.245, 0);
  mesh(new THREE.CircleGeometry(.13, 40), new THREE.MeshStandardMaterial({ color: "#1c1210", roughness: .4 }), mag, 0, 0, -.004);
  const white = mesh(new THREE.SphereGeometry(.112, 32, 20), M.eye, mag, 0, 0, 0), dot = mesh(new THREE.SphereGeometry(.052, 24, 16), M.pupil, mag, 0, 0, .03); white.scale.z = .3; dot.scale.z = .3;
  const shine = mesh(new THREE.CircleGeometry(.13, 40), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: .1, depthWrite: false }), mag, 0, 0, .06); shine.renderOrder = 2;
  scene.add(mag); mag.scale.setScalar(.001);

  const loot = new THREE.Group(), lit = new THREE.Group(); // `lit` is the phone's screen before it is locked
  if (prop === "phone") { mesh(new THREE.BoxGeometry(.2, .37, .026), M.phone, loot).castShadow = true; mesh(new THREE.PlaneGeometry(.17, .33), new THREE.MeshBasicMaterial({ color: "#5a1206" }), loot, 0, 0, .015); mesh(new THREE.PlaneGeometry(.17, .33), new THREE.MeshBasicMaterial({ color: "#ffc7a3" }), lit, 0, 0, .021); const k = new THREE.MeshBasicMaterial({ color: "#a5330f" }); for (let i = 0; i < 9; i++) mesh(new THREE.CircleGeometry(.016, 16), k, lit, (i % 3 - 1) * .048, .05 - Math.floor(i / 3) * .05, .023); mesh(new THREE.PlaneGeometry(.1, .016), k, lit, 0, .115, .023); loot.add(lit); const l = new THREE.MeshBasicMaterial({ color: "#ff9d78" }); mesh(new THREE.BoxGeometry(.07, .055, .004), l, loot, 0, -.02, .017); mesh(new THREE.TorusGeometry(.024, .007, 8, 20, Math.PI), l, loot, 0, .008, .017); }
  if (prop === "paper") { const pg = new THREE.MeshStandardMaterial({ color: "#fff1e6", roughness: .9 }), ink = new THREE.MeshBasicMaterial({ color: "#8a4a34" }); mesh(new THREE.BoxGeometry(.29, .38, .008), pg, loot).castShadow = true; for (let i = 0; i < 12; i++) mesh(new THREE.BoxGeometry(.09, .016, .002), ink, loot, i % 2 ? .065 : -.065, .13 - Math.floor(i / 2) * .05, .006); }
  if (prop) scene.add(loot);

  const rd = rng(7), seed = Array.from({ length: NOTES }, () => [rd(), rd(), rd(), rd()]);
  const notes = new THREE.InstancedMesh(new THREE.PlaneGeometry(.2, .1), new THREE.MeshStandardMaterial({ color: "#ffe2cc", side: THREE.DoubleSide, roughness: .8 }), NOTES); notes.frustumCulled = false; if (!locked) scene.add(notes);
  const marks: THREE.Sprite[] = [];
  if (locked) { const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d")!; x.textAlign = "center"; x.textBaseline = "middle"; font(x, 800, 104); x.fillStyle = "#ff7a4d"; x.fillText("?", 64, 70); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    for (let i = 0; i < 3; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false })); scene.add(s); marks.push(s); } }

  let mood: Mood = "hide", age = 0, up = 0, upV = 0, lens = 0, lx = .5, ly = .5, gx = .5, gy = .5, rain = 9, q = 0;
  const M4 = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(1, 1, 1);
  function step(t: number, dt: number, half: { l: number; r: number; top: number }) {
    age += dt; lx = damp(lx, gx, 9, dt); ly = damp(ly, gy, 9, dt); if (rain < 9) rain += dt;
    // he pops up from below the card, a little too far, then settles
    { const goal = mood === "hide" ? 0 : 1, n = 4; for (let i = 0; i < n; i++) { upV += ((goal - up) * 120 - upV * 14) * dt / n; up += upV * dt / n; } }
    const br = Math.sin(t * 2.1) * .006, blink = (t % 3.7) < .1 ? .06 : 1, tap = Math.sin(t * 17), look = { lookX: clamp(lx, -1, 1), lookY: clamp(ly, -1, 1) };
    let p: Pose;
    if (mood === "hide" || mood === "type") p = { hy: .74 + br, lean: .13, nx: .5 + tap * .025, ny: 1.02 + Math.max(0, tap) * .07, nz: .17, fx: .5 - tap * .025, fy: 1.02 + Math.max(0, -tap) * .07, fz: -.17, yaw: .3, nod: .1, smile: .9, brow: .8, eye: blink, lookX: .3, lookY: -.4 };
    else if (mood === "glad") { const wow = age < .55, hop = age > .55 && age < 2.3 ? Math.abs(Math.sin((age - .55) * 7.2)) * .1 : 0, jab = Math.max(0, Math.sin(t * 3.2)) * .05;
      p = { hy: .74 + br + hop, ay: hop, by: hop, lean: wow ? -.1 : .1, nx: wow ? .3 : .6 + jab, ny: wow ? 1.42 : 1.24, nz: .3, point: wow ? 0 : 1, fx: .14, fy: 1.24, fz: -.17, smile: 1.2, open: wow ? 1.1 : hop ? .9 : .55 + .2 * Math.sin(t * 3.2), eye: 1.3 * blink, browY: wow ? 1.4 : 1, brow: .5, yaw: .32, bagSwing: hop, ...look }; }
    else if (mood === "win") { const hop = age > .25 && age < 1.5 ? Math.abs(Math.sin((age - .25) * 7.6)) * .09 : 0, up = smooth(age / .35);
      p = { hy: .74 + br + hop, ay: hop, by: hop, lean: -.05, nx: .16, ny: .98, nz: .42, fx: .3, fy: 1.18 + .34 * up, fz: -.2, smile: 1.2, open: .35 + .55 * Math.abs(Math.sin(age * 6)) * (age < 1.4 ? 1 : .4), eye: 1.15 * blink, browY: .9, yaw: .4, bagSwing: hop, lookX: -.2, lookY: .5 }; }
    else if (mood === "tap") { const poke = Math.max(0, Math.sin(t * 13)) * .07; p = { hy: .74 + br, lean: .12, nx: .55 - poke * .6, ny: 1.24 + Math.sin(t * 5) * .035, nz: .3 - poke, point: 1, fx: .42, fy: 1.14, fz: -.04, yaw: .3, nod: .16, tilt: Math.sin(t * 2.2) * .07, smile: .6, brow: .8, eye: .95 * blink, lookX: .1, lookY: -.5 }; }
    else if (mood === "shake") { const s = Math.sin(t * 25), sway = Math.sin(t * 6.5); p = { hy: .735 + Math.abs(sway) * .03, lean: .08 + sway * .09, nx: .5 + s * .03, ny: 1.2 + s * .06, nz: .16, fx: .42 + s * .03, fy: 1.2 + s * .06, fz: -.08, yaw: .3 + sway * .12, nod: .06, tilt: sway * .1, brow: 1.1, browY: -.2, smile: -.9, open: .3 + .3 * Math.abs(s), eye: 1.1 * blink, bagSwing: sway * .12, lookX: .1, lookY: -.3 }; }
    else if (mood === "jolt") { const j = age < .4 ? Math.sin(age / .4 * Math.PI) * .16 : 0; p = { hy: .74 + br + j, ay: j, by: j, lean: -.17, nx: .16, ny: 1.58 + Math.sin(t * 30) * .015, nz: .5, fx: .44, fy: 1.24, fz: -.3, eye: 1.35, browY: 1.5, brow: -.9, open: 1.05, yaw: .36, bagSwing: -j, lookX: .2, lookY: -.3 }; }
    else if (mood === "read") p = { hy: .74 + br, lean: .16, nx: .37, ny: 1.31, nz: .2, fx: .14, fy: 1.24, fz: -.17, yaw: .42 + look.lookX * .18, nod: -.06 - look.lookY * .12, tilt: Math.sin(t * 1.3) * .06, brow: .9, browY: -.2, eye: .8 * blink, smile: -.3, ...look };
    else if (mood === "lost") p = { hy: .74 + br, nx: .05, ny: 1.64 + Math.sin(t * 12) * .022 * (Math.sin(t * 1.1) > -.2 ? 1 : 0), nz: .3, fx: .14, fy: 1.24, fz: -.17, smile: -1, eye: 1.2 * blink, browY: .9, brow: -.6, yaw: .35, tilt: .2 + Math.sin(t * .9) * .05, lookX: look.lookX, lookY: look.lookY };
    else { const no = Math.sin(age * 9) * Math.exp(-age * .9), l = smooth(age / .3); p = { hy: .74 + br + .025 * l, lean: -.04, nx: .42, ny: 1.12 + .08 * l, nz: .52, fx: .4, fy: 1.12 + .08 * l, fz: -.46, smile: -1, eye: 1.15 * blink, browY: 1.2, brow: -.8, yaw: .4 + no * .4, tilt: .12, open: age > .3 && age < 1.5 ? .45 * Math.abs(Math.sin(age * 11)) : 0, lookX: look.lookX * .5, lookY: 0 }; }
    rob.root.position.y = (up - 1) * 2.1; rob.update(p, dt, mood === "read" ? 9 : 12);

    // the loot sits in the hand that is not busy, turned to the camera
    lit.visible = mood !== "lost" && mood !== "jolt" && mood !== "shrug";
    if (prop) { rob.root.updateMatrixWorld(); const c = rob.cur, far = mood !== "shrug"; loot.position.copy(rob.root.localToWorld(P.set((far ? c.fx : c.nx) + .06, (far ? c.fy : c.ny) + .15, (far ? c.fz : c.nz) * rob.near))); loot.rotation.set(-.08, -.18, -.12 + Math.sin(t * 1.7) * .03); }
    lens = damp(lens, mood === "read" ? 1 : 0, 11, dt); mag.visible = lens > .02;
    if (mag.visible) { rob.root.updateMatrixWorld(); rob.head.localToWorld(P.set(.33, .03, .1)); P.y -= (1 - lens) * .35; mag.position.copy(P); mag.rotation.set(0, .16, -.1 + Math.sin(t * 1.6) * .04); mag.scale.setScalar(lens); dot.position.set(lx * .048, ly * .045, .03); white.scale.y = blink < 1 ? .1 : 1; dot.visible = blink === 1; }

    if (!locked) for (let i = 0; i < NOTES; i++) { const [a, b, c, d] = seed[i], T = rain - b * 1.5, y = half.top + .2 - T * (.75 + c * .5), on = T > 0 && rain < 9; P.set(half.l + (half.r - half.l) * a + Math.sin(T * 2.4 + d * 6) * .16, y, -.7 - d * .5); E.set(T * 2.6 + a * 6, T * 1.7 + b * 6, Math.sin(T * 3 + c * 6) * .7); notes.setMatrixAt(i, M4.compose(P, Q.setFromEuler(E), S.setScalar(on ? 1.15 : 0))); }
    notes.instanceMatrix.needsUpdate = true;
    q = damp(q, mood === "lost" || mood === "shrug" ? 1 : 0, 6, dt);
    marks.forEach((s, i) => { const u = (t * .3 + i / 3) % 1; s.position.set(-.52 + i * .09 + Math.sin(t * 1.4 + i * 2) * .035, 1.42 + u * .42, -.3); s.scale.setScalar(.15 + .07 * ((i * 2) % 3)); s.material.opacity = q * Math.sin(u * Math.PI); s.visible = s.material.opacity > .01; });
  }
  return { scene, step, set(m: Mood) { if (m === "glad" && mood !== "glad") rain = 0; if (m !== mood || m === "shrug") age = 0; mood = m; }, look(x: number, y: number) { gx = x; gy = y; }, loot(show: boolean) { loot.visible = show; } };
}

export function createChain(canvas: HTMLCanvasElement, windows: () => Window3D[], onFirstFrame: () => void, props?: [Prop, Prop]) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" }); r.setClearColor(0, 0); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.15; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.setScissorTest(true);
  const B = props ? [booth(true, props[0]), booth(true, props[1])] : [booth(false), booth(true)], cam = [0, 1].map(() => new THREE.PerspectiveCamera(20, 1, .1, 50)), half = [0, 1].map(() => ({ l: -1, r: 1, top: 2 }));
  let win = windows(), H = 0, t = 0, raf = 0, last = performance.now(), vis = false, first = true;
  const q = pace(() => size());
  const size = () => {
    const b = canvas.getBoundingClientRect(); if (!b.width) return; H = b.height; win = windows(); r.setPixelRatio(q.ratio()); r.setSize(b.width, b.height, false);
    // the camera always looks straight at the robber; the card is a window that is moved over that view
    win.forEach(({ card: c, who: w }, i) => { const k = SHOW / w.h, ox = c.x + c.w / 2 - (w.x + w.w / 2), oy = c.y + c.h / 2 - (w.y + w.h / 2), v = cam[i]; v.fov = Math.atan(c.h * k / 2 / DIST) * 360 / Math.PI; v.aspect = c.w / c.h; v.position.set(0, 1.4, DIST); v.lookAt(0, 1.22, 0); v.setViewOffset(c.w, c.h, ox, oy, c.w, c.h); v.updateProjectionMatrix(); half[i] = { l: (ox - c.w / 2) * k * 1.15, r: (ox + c.w / 2) * k * 1.15, top: 1.22 + (c.h / 2 - oy) * k * 1.15 }; });
  };
  const step = (dt: number) => { t += dt; B.forEach((b, i) => b.step(t, dt, half[i])); };
  // stacked on a phone, one of the two cards is often off the screen: that one is not drawn
  const draw = (all = true) => { const top = all ? 0 : canvas.getBoundingClientRect().top; win.forEach(({ card: c }, i) => { if (!all && (top + c.y > innerHeight || top + c.y + c.h < 0)) return; r.setViewport(c.x, H - c.y - c.h, c.w, c.h); r.setScissor(c.x, H - c.y - c.h, c.w, c.h); r.render(B[i].scene, cam[i]); }); };
  size();
  const loop = () => { cancelAnimationFrame(raf); if (!vis || document.hidden) return; raf = requestAnimationFrame((now) => { let el = Math.min((now - last) / 1000, .4); last = now; q.frame(el); for (; el > .05; el -= .05) step(.05); step(Math.max(0, el)); draw(false); /* a slow device drops frames, not story time */ if (first) { first = false; onFirstFrame(); } loop(); }); };
  const ro = new ResizeObserver(() => { size(); if (!first) draw(); }); ro.observe(canvas);
  const io = new IntersectionObserver(([e]) => { vis = e.isIntersecting; if (vis) { last = performance.now(); loop(); } }, { threshold: .08 }); io.observe(canvas);
  const onVis = () => { if (!document.hidden) { last = performance.now(); loop(); } }; document.addEventListener("visibilitychange", onVis);
  return {
    mood(i: number, m: Mood) { B[i].set(m); }, look(i: number, x: number, y: number) { B[i].look(x, y); }, loot(i: number, show: boolean) { B[i].loot(show); },
    run(sec: number) { const n = Math.max(1, Math.round(sec * 60)); for (let i = 0; i < n; i++) step(sec / n); draw(); }, info: () => r.info,
    dispose() { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); document.removeEventListener("visibilitychange", onVis); B.forEach((b) => b.scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); const a = m.material as any; (Array.isArray(a) ? a : a ? [a] : []).forEach((x: any) => { x.map?.dispose(); x.dispose(); }); })); r.dispose(); },
  };
}
