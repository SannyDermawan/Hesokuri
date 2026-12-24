// "Same robbery": two piers robbed at the same moment, drawn by one renderer in two windows.
// Left, a normal wallet: everything is on the pier, and all of it goes into the sack.
// Right, Hesokuri: only $300 is on the pier. The rest is in the safe under the water, where we see it and he does not.
import * as THREE from "three";
import { person, clothes, gait, clamp, damp, smooth, span, type Pose } from "./people";
import { world, bundles, bundleMats, BILL, Card, font, DECK, FLOOR, pace, rng } from "./world";

export type DuelState = { left: number; right: number; done: boolean };
export const DUEL = { grab: 3.3, end: 7.2, loop: 12 };
const RX = -1.55, LX = 1.6;

function side(us: boolean) {
  const W = world({ x0: -8, x1: 2.6, safeX: 1.1, safe: us, sun: [.0, .085] }), { scene } = W; W.cut.value = 1.2; if (us) W.key.intensity *= 1.05;
  const M = clothes(), rob = person(M, "robber"), leo = person(M, "leo"); scene.add(rob.root, leo.root); leo.root.position.set(LX, DECK, 0);
  { const c = document.createElement("canvas"); c.width = 128; c.height = 256; const x = c.getContext("2d")!; x.fillStyle = "#fff1e8"; x.fillRect(0, 0, 128, 256); x.fillStyle = "#1a0604"; x.textAlign = "center"; font(x, 700, 18); x.fillText("Balance", 64, 80); font(x, 800, us ? 46 : 28); x.fillText(us ? "$300" : "$250,300", 64, 136);
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; const f = new THREE.Mesh(new THREE.PlaneGeometry(.185, .37), new THREE.MeshBasicMaterial({ map: tx, toneMapped: false })); f.rotation.y = Math.PI / 2; f.position.x = .016; leo.phone.add(f); }
  const N = us ? 3 : 66, cash = bundles(N, bundleMats()); scene.add(cash);
  // where every bundle waits on the pier
  const home: THREE.Vector3[] = [], rot: number[] = [], rd = rng(us ? 3 : 9);
  if (us) for (let i = 0; i < 3; i++) home.push(new THREE.Vector3(.06 + (i === 2 ? .02 : (i - .5) * .38), DECK + BILL.h / 2 + (i === 2 ? BILL.h : 0), .22));
  else { for (let y = 0; home.length < N; y++) for (let z = 0; z < 2; z++) for (let x = 0; x < 5 - Math.floor(y / 2.4); x++) if (home.length < N) home.push(new THREE.Vector3((x - (4 - Math.floor(y / 2.4)) / 2) * .37 + .06, DECK + BILL.h / 2 + y * (BILL.h + .004), .3 - z * .24)); }
  home.forEach(() => rot.push((rd() - .5) * .16));
  const order = home.map((h, i) => [h.y + rd() * .12, i]).sort((a, b) => b[0] - a[0]).map((x) => x[1]), when: number[] = []; order.forEach((i, k) => (when[i] = us ? DUEL.grab + .2 + k * .16 : DUEL.grab + (k / N) * 2.9));
  const say = new Card(scene, 640, 150, .0033), tag = new Card(scene, 900, 250, .0034);
  let rx = -6.5, ph = 0, face = 0, bag = 1, hop = 0;
  const A = new THREE.Vector3(), B = new THREE.Vector3(), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3();
  function reset() { rx = -6.5; bag = 1; hop = 0; face = -.4; rob.root.position.x = rx; }
  function step(T: number, t: number, dt: number, cam: THREE.PerspectiveCamera) {
    const leave = us ? 6.0 : 6.7, go = T > leave, goal = go ? -8.5 : RX, was = rx, heavy = !us && go;
    rx += clamp((goal - rx) * 4, -(heavy ? 1.25 : 2.1), 3.4) * dt * (go ? span(T, leave, leave + .5) : span(T, .1, .3)); const v = dt ? (rx - was) / dt : 0, sp = Math.abs(v), amt = smooth(sp / .7), str = heavy ? .2 : .3; ph += sp * dt / (4 * str);
    face = damp(face, go ? Math.PI - .35 : -.42, 8, dt); rob.root.position.set(rx, DECK, .05); rob.root.rotation.y = face;
    const greedy = !us && T > DUEL.grab && T < 6.7, jab = Math.max(0, Math.sin((T - 1.7) * 6));
    let st: Pose = { ax: .27, bx: -.25, hy: .7, lean: .2, nx: .62 + jab * .12, ny: 1.14, nz: .2, fx: .14, fy: 1.26, fz: -.17, point: 1, brow: 1, yaw: .15, smile: -.6, open: T > 1.6 && T < 2.9 ? .4 + .5 * Math.abs(Math.sin(t * 11)) : 0 };
    if (greedy) st = { ax: .3, bx: -.3, hy: .68 + Math.abs(Math.sin(T * 9)) * .02, lean: .1 + Math.sin(T * 9) * .1, nx: .42 + Math.sin(T * 9) * .2, ny: .95 + Math.cos(T * 9) * .22, nz: .3, fx: .14, fy: 1.28, fz: -.17, eye: 1.3, browY: 1, brow: .2, smile: 1.2, open: .7, yaw: .25 };
    if (us && T > DUEL.grab && T < 4.2) st = { ax: .3, bx: -.25, lean: .5, hx: .12, hy: .68, nx: .55, ny: .8, nz: .25, fx: .16, fy: 1.2, fz: -.17, eye: 1.2, smile: .6, brow: .5 };
    if (us && T >= 4.2) { const w = Math.sin((T - 4.2) * 5.5); st = { ax: .2, bx: -.18, hy: .72, lean: .0, nx: T < 5.1 ? .3 : .04, ny: T < 5.1 ? .85 : 1.62 + Math.sin(t * 13) * .035, nz: .45, fx: .14, fy: 1.24, fz: -.17, yaw: T < 5.1 ? w * .9 : .5, tilt: T < 5.1 ? 0 : .2, lookX: w, eye: 1.25, browY: .8, smile: -.7, open: T > 4.7 && T < 5.7 ? .5 * Math.abs(Math.sin(t * 10)) : 0 }; } // looks around: nothing else here
    const g = gait(ph, str, 1, heavy ? 0 : .4), wk: Pose = { ...g, lean: heavy ? .52 : go ? .12 : .34, hy: (g.hy ?? .7) - (heavy ? .05 : 0), nx: heavy ? .24 : .3, ny: heavy ? 1.2 : .95, nz: heavy ? .12 : .28, fx: .14, fy: 1.24, fz: -.17, brow: heavy ? .3 : 1, browY: heavy ? .8 : 0, smile: heavy ? 1.2 : go ? -.8 : .8, open: heavy ? .5 + .4 * Math.sin(t * 9) : 0, yaw: go ? 0 : .25, eye: 1.05, nod: us && go ? .25 : 0 };
    const pose: Pose = {}; for (const k of new Set([...Object.keys(st), ...Object.keys(wk)]) as Set<keyof Pose>) { const d = k === "eye" ? 1 : 0; pose[k] = (st[k] ?? d) + ((wk[k] ?? d) - (st[k] ?? d)) * amt; }

    // money: each bundle leaps off the pile, arcs over and drops into the sack
    rob.sack.getWorldPosition(B); let inBag = 0;
    for (let i = 0; i < N; i++) { const k = clamp((T - when[i]) / .62), h = home[i], pop = smooth((T - .0 - i * .004) / .35); if (k >= 1) inBag++;
      A.lerpVectors(h, B, smooth(k)); A.y += Math.sin(k * Math.PI) * (.9 + (i % 5) * .13); A.z += Math.sin(k * Math.PI) * ((i % 3) - 1) * .22; E.set(k * 7, rot[i] + k * 5, k * 6); const sc = k >= 1 ? 0 : pop * (1 - .4 * k * k); cash.setMatrixAt(i, M4.compose(A, Q.setFromEuler(E), S.setScalar(sc))); }
    cash.instanceMatrix.needsUpdate = true; const full = inBag / N;
    bag = damp(bag, 1 + (us ? .1 : 1.05) * full + (greedy ? Math.sin(t * 18) * .03 : 0), 14, dt); pose.bag = bag; if (!us) pose.bagSwing = .25 * full; rob.update(pose, dt);

    // Leo
    const seen = rx > -3.6 || T > 2, blink = (t % 3.1) < .1 ? .06 : 1, sh = Math.sin(t * 41) * .012; let L: Pose;
    if (!seen) L = { ax: .1, bx: -.08, nx: .33, ny: .98, nz: .1, fx: .3, fy: 1.0, nod: .34, smile: .8, eye: blink };
    else if (T < 2.6) { hop += dt; const j = Math.sin(clamp(hop / .32) * Math.PI) * .22; L = { hy: .74 + j, ay: j, by: j, ax: .08, bx: -.2, lean: -.16, nx: -.06, ny: 1.62 + sh, nz: .5, fx: .1, fy: 1.62 - sh, fz: -.45, eye: 1.3 * blink, browY: 1.3, brow: -1, open: hop < .5 ? 1 : .35, tilt: sh }; }
    else if (T < (us ? 6.4 : 4.6)) L = { ax: .1, bx: -.18, hy: .735, lean: -.08, nx: .5, ny: 1.08 + sh, nz: .16, phone: 1, fx: -.02, fy: 1.5 + sh, fz: -.42, eye: 1.25 * blink, browY: 1.1, brow: -1, smile: -.8, yaw: .3, tilt: sh };
    else if (!us) { const f = span(T, 6.3, 7.0); L = { hy: .735 - .36 * f, ax: .1 - .5 * f, bx: -.18 - .22 * f, ap: -1.1 * f, bp: -1.1 * f, lean: -.02 + .42 * f, arch: -.05 * f, nx: .4 - .1 * f, ny: 1.35 - .1 * f + sh * 2, nz: .2, fx: .36 - .06 * f, fy: 1.38 - .15 * f - sh * 2, fz: -.2, nod: .55 * f, eye: f > .5 ? .5 : 1.3, browY: 1, brow: -1.2, open: f < 1 ? .8 : 0, smile: -1.2, yaw: .2 }; if (f >= 1) { L.ny = .5; L.nx = .36; L.fy = .52; L.fx = .32; L.nod = .7 + Math.sin(t * 2) * .05; L.lean = .4 + Math.max(0, Math.sin(t * 8)) * .05; } } // loses everything
    else { const hap = T > 7.4, b = hap ? Math.abs(Math.sin((T - 7.4) * 4.6)) * (T > 8.4 && T < 10.4 ? .17 : .05) : 0; L = { ax: .12, bx: -.12, hy: .74 + b, ay: b, by: b, nx: .3, ny: 1.0, nz: .28, phone: 0, fx: hap ? .3 : .15, fy: hap ? .72 : .75, fz: hap ? -.5 : -.3, smile: hap ? 1.2 : 0, eye: hap ? .6 : blink, browY: .7, nod: hap ? .12 : 0, yaw: hap ? .55 : -.1 }; if (T > 8.4) { L.fy = 1.72 + Math.sin(t * 9) * .06; L.fx = .05; L.fz = -.35; L.open = .5; } }
    if (!seen) hop = 0; leo.root.rotation.y = damp(leo.root.rotation.y, Math.PI + (us && T > 7.4 ? .95 : .5), 5, dt); leo.update(L, dt, 14);

    W.who.value[0].set(rx, 0, 1); W.who.value[1].set(LX, 0, 1); W.tick(t, us ? .82 + (T > 7.2 ? .18 * (.5 + .5 * Math.sin(t * 3)) : 0) : 0);
    // words
    const line = T > 1.6 && T < 3.1 ? "Open your wallet!" : us && T > 4.6 && T < 6.1 ? "That's all?" : !us && T > 6.7 && T < 8.4 ? "Thanks!" : ""; say.on = !!line; if (line) say.draw(line, (x, w0) => { font(x, 800, 56); const w = Math.min(w0 - 10, x.measureText(line).width + 84); x.fillStyle = "#fff"; x.beginPath(); (x as any).roundRect((w0 - w) / 2, 4, w, 108, 36); x.fill(); x.beginPath(); x.moveTo(w0 / 2 - 22, 110); x.lineTo(w0 / 2 + 22, 110); x.lineTo(w0 / 2, 144); x.closePath(); x.fill(); x.fillStyle = "#150504"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(line, w0 / 2, 60); });
    rob.head.getWorldPosition(A); A.y += .36; { const hw = cam.position.z * Math.tan(cam.fov * Math.PI / 360) * cam.aspect; const need = say.on && line === "Thanks!" ? .45 : 1; A.x = Math.max(A.x, -hw + need); } say.tick(dt, A, cam);
    tag.on = us ? T > .4 : T > 7.6; tag.draw(us ? (T > 7.2 ? "safe" : "hid") : "none", (x, w0) => { x.textAlign = "center"; x.fillStyle = "#fff"; font(x, 300, 140); x.fillText(us ? "$250,000" : "$0 left", w0 / 2, 140); font(x, 700, 46); x.fillStyle = "#ffd9c4"; x.fillText(us ? (T > 7.2 ? "still safe, he never saw it" : "hidden under the water") : "nothing was hidden", w0 / 2, 214); });
    A.set(us ? 1.1 : .1, us ? FLOOR + 1.62 : -1.75, .5); tag.tick(dt, A, cam);
    return full;
  }
  reset(); return { W, step, reset };
}

export function createDuel(canvas: HTMLCanvasElement, panels: () => { x: number; y: number; w: number; h: number }[], onState: (s: DuelState) => void, onFirstFrame: () => void) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" }); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.12; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.setScissorTest(true);
  const S = [side(false), side(true)], cam = [0, 1].map(() => new THREE.PerspectiveCamera(26, 1, .1, 300));
  let T = 0, t = 0, lastKey = "", rects = panels(), H = 0;
  function step(dt: number) {
    t += dt; T += dt; if (T > DUEL.loop) { T = 0; S.forEach((s) => s.reset()); }
    const f = S.map((s, i) => { const c = cam[i], R = rects[i]; if (!R) return 0; c.aspect = R.w / R.h; const tn = Math.tan(c.fov * Math.PI / 360), h = Math.max(6.3, 5.1 / c.aspect), d = h / 2 / tn; c.position.set(Math.sin(t * .3) * .16, .85 + Math.sin(t * .23) * .05, d); c.lookAt(0, .42, 0); c.updateProjectionMatrix(); c.updateMatrixWorld(); s.W.px.value = R.h / (2 * tn); return s.step(T, t, dt, c); });
    const st = { left: Math.round((1 - f[0]) * 250300 / 100) * 100, right: Math.round(300 * (1 - f[1])), done: T > DUEL.end }, key = JSON.stringify(st); if (key !== lastKey) { lastKey = key; onState(st); }
  }
  const draw = (all = true) => { const top = all ? 0 : canvas.getBoundingClientRect().top; rects.forEach((R, i) => { if (!R || (!all && (top + R.y > innerHeight || top + R.y + R.h < 0))) return; /* off the screen */ r.setViewport(R.x, H - R.y - R.h, R.w, R.h); r.setScissor(R.x, H - R.y - R.h, R.w, R.h); r.render(S[i].W.scene, cam[i]); }); };
  const q = pace(() => size()), size = () => { const b = canvas.getBoundingClientRect(); if (!b.width) return; H = b.height; rects = panels(); r.setPixelRatio(q.ratio()); r.setSize(b.width, b.height, false); };
  size(); let raf = 0, last = performance.now(), vis = false, first = true;
  const loop = () => { cancelAnimationFrame(raf); if (!vis || document.hidden) return; raf = requestAnimationFrame((now) => { let el = Math.min((now - last) / 1000, .4); last = now; q.frame(el); for (; el > .05; el -= .05) step(.05); step(Math.max(0, el)); draw(false); /* a slow device drops frames, not story time */ if (first) { first = false; onFirstFrame(); } loop(); }); };
  const ro = new ResizeObserver(() => { size(); if (!first) draw(); }); ro.observe(canvas);
  const io = new IntersectionObserver(([e]) => { vis = e.isIntersecting; if (vis) { last = performance.now(); loop(); } }, { threshold: .12 }); io.observe(canvas);
  const onVis = () => { if (!document.hidden) { last = performance.now(); loop(); } }; document.addEventListener("visibilitychange", onVis);
  return {
    restart() { T = 0; S.forEach((s) => s.reset()); },
    run(sec: number) { const n = Math.max(1, Math.round(sec * 60)); for (let i = 0; i < n; i++) step(sec / n); draw(); }, info: () => r.info,
    dispose() { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); document.removeEventListener("visibilitychange", onVis); S.forEach((s) => s.W.dispose()); r.dispose(); },
  };
}
