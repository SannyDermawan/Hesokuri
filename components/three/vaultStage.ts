// The vault of the 72-hour section. Its wheel turns and the bolts loosen a little as time passes. When the wait is
// over the bolts slide back, the wheel spins and the thick door swings open on the lit savings. Dragging back closes
// it, and a cancel throws the bolts home. Built in code like the other scenes.
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { BILL, bundleMats, bundles, pace, rng } from "./world";
import { clamp, damp, span } from "./people";

const HINGE = 2.42, BOLT_Z = .4; // the bolts lie on the door and reach over the frame, so everyone sees them slide back
export type VaultStage = { set: (progress: number) => void; lock: () => void; run: (seconds: number) => void; dispose: () => void };

export function createVault(el: HTMLCanvasElement, onFirst: () => void): VaultStage {
  const r = new THREE.WebGLRenderer({ canvas: el, antialias: true, alpha: true });
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(r);
  scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture;
  // The room is white; keep only a little of it so the steel picks up the warm lights instead.
  scene.environmentIntensity = .07;
  const cam = new THREE.PerspectiveCamera(15.6, 1, 1, 60); cam.position.set(0, 0, 24); // a long lens: the open door stays inside the picture

  const steel = new THREE.MeshStandardMaterial({ color: 0x6e6461, metalness: 1, roughness: .3 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2a2322, metalness: 1, roughness: .45 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xe2c7b8, metalness: 1, roughness: .18 });
  const red = new THREE.MeshStandardMaterial({ color: 0x3a0c05, metalness: .2, roughness: .8 });

  const vault = new THREE.Group(); scene.add(vault); // frame and door tilt as one, so the door stays centred in its ring
  const frame = new THREE.Mesh(new THREE.TorusGeometry(2.55, .32, 48, 160), dark); vault.add(frame);
  const wall = new THREE.Mesh(new THREE.RingGeometry(2.8, 12, 96), red); wall.position.z = -.3; vault.add(wall);
  const hinge = new THREE.Group(); hinge.position.set(-HINGE, 0, .1); vault.add(hinge);
  const door = new THREE.Group(); door.position.set(HINGE, 0, -.1); hinge.add(door);
  const slab = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.35, .5, 160), steel); slab.rotation.x = Math.PI / 2; door.add(slab);
  // the back of the door, seen only when it is open: a thick stepped plug
  for (const [rad, thick, z, m] of [[2.12, .5, -.48, steel], [1.75, .12, -.76, dark], [1.2, .1, -.86, steel]] as const) {
    const plug = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, thick, 128), m); plug.rotation.x = Math.PI / 2; plug.position.z = z; door.add(plug);
  }
  for (const y of [-1.05, 1.05]) { const k = new THREE.Mesh(new THREE.CylinderGeometry(.17, .17, .7, 32), brass); k.position.set(-HINGE - .1, y, .22); vault.add(k); }
  for (const [rad, h] of [[2.05, .06], [1.45, .05]] as const) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(rad, h, 24, 160), dark); ring.position.z = .27; door.add(ring);
  }
  const bolts: THREE.Mesh[] = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const b = new THREE.Mesh(new THREE.CylinderGeometry(.13, .13, .75, 40), brass);
    b.position.set(Math.cos(a) * 2.5, Math.sin(a) * 2.5, BOLT_Z); b.rotation.z = a - Math.PI / 2; b.userData.a = a;
    door.add(b); bolts.push(b);
  }
  const wheel = new THREE.Group(); wheel.position.z = .55; door.add(wheel);
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(1.05, .085, 32, 120), brass));
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(.34, .34, .35, 64), dark); hub.rotation.x = Math.PI / 2; wheel.add(hub);
  for (let i = 0; i < 3; i++) {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(.055, .055, 2.1, 24), brass); s.rotation.z = (i / 3) * Math.PI; wheel.add(s);
    for (const sgn of [1, -1]) {
      const k = new THREE.Mesh(new THREE.SphereGeometry(.13, 32, 16), brass);
      const a = (i / 3) * Math.PI + Math.PI / 2; k.position.set(Math.cos(a) * 1.05 * sgn, Math.sin(a) * 1.05 * sgn, 0); wheel.add(k);
    }
  }
  // the room behind the door, with the savings on two shelves
  const lining = new THREE.MeshStandardMaterial({ color: 0x8a3a1c, metalness: .3, roughness: .6, side: THREE.BackSide, emissive: 0xff5a1f, emissiveIntensity: 0 });
  const room = new THREE.Group(); room.visible = false; vault.add(room);
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(2.26, 2.26, 2.2, 96, 1, true), lining); tube.rotation.x = Math.PI / 2; tube.position.z = -1.2; room.add(tube);
  const back = new THREE.Mesh(new THREE.CircleGeometry(2.3, 96), lining.clone()); (back.material as THREE.MeshStandardMaterial).side = THREE.FrontSide; back.position.z = -2.3; room.add(back);
  const mats = bundleMats().map((x) => { const y = (x as THREE.MeshStandardMaterial).clone(); y.emissive = new THREE.Color(0xff9a5a); y.emissiveMap = y.map; return y; });
  const spots: [number, number, number][] = [], rand = rng(11), SIZE = 2.3, bw = BILL.w * SIZE, bh = BILL.h * SIZE;
  for (const [floor, high] of [[-1.5, 6], [.12, 6]] as const) {
    const half = Math.sqrt(2.2 ** 2 - floor ** 2);
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(half * 2, .09, 1.7), steel); shelf.position.set(0, floor - .05, -1.25); room.add(shelf);
    for (let y = 0; y < high; y++) for (let c = 0; c < 5; c++) for (let d = 0; d < 2; d++) {
      const x = (c - 2) * (bw + .05), top = floor + (y + 1) * bh;
      if (Math.hypot(Math.abs(x) + bw / 2, Math.max(Math.abs(top), Math.abs(floor))) > 2.18 || y >= high - (c * 5 + (floor > 0 ? 1 : 0)) % 3) continue;
      spots.push([x + (rand() - .5) * .07, floor + (y + .5) * bh, -.75 - d * .5]);
    }
  }
  const money = bundles(spots.length, mats), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
  spots.forEach(([x, y, z], i) => money.setMatrixAt(i, M4.compose(new THREE.Vector3(x, y, z), Q.setFromAxisAngle(UP, (rand() - .5) * .14), new THREE.Vector3(SIZE, SIZE, SIZE)))); room.add(money);
  const lamp = new THREE.PointLight(0xffa060, 0, 9, 1.6); lamp.position.set(-.3, .9, .5); vault.add(lamp);

  const key = new THREE.PointLight(0xff8a5c, 95, 24); key.position.set(-2.7, 2.9, 6.4); scene.add(key);
  const rim = new THREE.PointLight(0xff4b1f, 70, 20); rim.position.set(4, -2, 3); scene.add(rim);
  scene.add(new THREE.AmbientLight(0x401008, 1.2));

  const q = pace(() => size()), size = () => { const b = el.getBoundingClientRect(); r.setPixelRatio(q.ratio()); r.setSize(b.width, b.height, false); cam.aspect = b.width / b.height; cam.updateProjectionMatrix(); };
  size(); const ro = new ResizeObserver(size); ro.observe(el);
  const mouse = { x: 0, y: 0 }, mm = (e: PointerEvent) => { mouse.x = e.clientX / innerWidth - .5; mouse.y = e.clientY / innerHeight - .5; };
  addEventListener("pointermove", mm, { passive: true });

  let progress = 0, angle = 0, loose = 0, open = 0, thrown = 0, tx = 0, ty = 0;
  const step = (dt: number) => {
    // `open` runs from 0 to 1 and back at a steady pace: bolts and wheel first, then the heavy door
    const goal = progress >= 1 ? 1 : 0; open = goal ? Math.min(1, open + dt / 2.3) : Math.max(0, open - dt / 1.7);
    thrown = Math.max(0, thrown - dt / 1.1);
    const swing = span(open, .3, 1), hit = clamp(1 - Math.abs(thrown - .45) * 9);
    angle = damp(angle, -progress * Math.PI * 3, 5, dt); wheel.rotation.z = angle - span(open, 0, .45) * Math.PI * 2 + span(thrown, 0, 1) * Math.PI * 2;
    loose = damp(loose, progress * .22, 6, dt);
    const d = 2.5 - loose - span(open, 0, .3) * .4 - span(thrown, .45, .8) * .3 + hit * .07;
    for (const b of bolts) b.position.set(Math.cos(b.userData.a) * d, Math.sin(b.userData.a) * d, BOLT_Z);
    hinge.rotation.y = -swing * 1.84;
    // the view pulls back while the door comes towards us
    vault.scale.setScalar(1 - swing * .22 + hit * .012); vault.position.x = swing * .84;
    tx = damp(tx, mouse.x, 3, dt); ty = damp(ty, mouse.y, 3, dt); vault.rotation.set(ty * .1, tx * .14, 0);
    const lit = span(open, .28, .6); room.visible = open > .25; lamp.intensity = lit * 13;
    lining.emissiveIntensity = (back.material as THREE.MeshStandardMaterial).emissiveIntensity = lit * .07; for (const m of mats) m.emissiveIntensity = lit * .13;
    r.render(scene, cam);
  };
  let raf = 0, last = performance.now(), first = true;
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    q.frame((now - last) / 1000); step(Math.max(0, Math.min((now - last) / 1000, .05))); last = now;
    if (first) { first = false; onFirst(); }
  };
  const io = new IntersectionObserver(([e]) => { cancelAnimationFrame(raf); if (e.isIntersecting) { last = performance.now(); raf = requestAnimationFrame(loop); } }); io.observe(el);
  return {
    set: (p) => { progress = p; }, lock: () => { thrown = 1; },
    run: (s) => { for (let t = 0; t < s; t += 1 / 60) step(1 / 60); },
    dispose: () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); removeEventListener("pointermove", mm); pm.dispose(); r.dispose(); },
  };
}
