// The vault door of the 72-hour section. Its wheel turns as time passes, the bolts slide back when the wait is
// over, and everything locks again on cancel. Built in code like the other scenes.
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

const BOLT_Z = .4; // the bolts lie on the door and reach over the frame, so everyone sees them slide back
export type VaultStage = { set: (progress: number) => void; cancel: () => void; run: (seconds: number) => void; dispose: () => void };

export function createVault(el: HTMLCanvasElement, onFirst: () => void): VaultStage {
  const r = new THREE.WebGLRenderer({ canvas: el, antialias: true, alpha: true });
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(r);
  scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture;
  // The room is white; keep only a little of it so the steel picks up the warm lights instead.
  scene.environmentIntensity = .07;
  const cam = new THREE.PerspectiveCamera(32, 1, .1, 50); cam.position.set(0, 0, 11.5);

  const steel = new THREE.MeshStandardMaterial({ color: 0x6e6461, metalness: 1, roughness: .3 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2a2322, metalness: 1, roughness: .45 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xe2c7b8, metalness: 1, roughness: .18 });
  const red = new THREE.MeshStandardMaterial({ color: 0x3a0c05, metalness: .2, roughness: .8 });

  const frame = new THREE.Mesh(new THREE.TorusGeometry(2.55, .32, 48, 160), dark); scene.add(frame);
  const wall = new THREE.Mesh(new THREE.RingGeometry(2.8, 6, 96), red); wall.position.z = -.3; scene.add(wall);
  const door = new THREE.Group(); scene.add(door);
  const slab = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.35, .5, 160), steel); slab.rotation.x = Math.PI / 2; door.add(slab);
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
  const key = new THREE.PointLight(0xff8a5c, 60, 20); key.position.set(-3, 3, 5); scene.add(key);
  const rim = new THREE.PointLight(0xff4b1f, 70, 20); rim.position.set(4, -2, 3); scene.add(rim);
  scene.add(new THREE.AmbientLight(0x401008, 1.2));

  const size = () => { const b = el.getBoundingClientRect(); r.setPixelRatio(Math.min(devicePixelRatio, 1.75)); r.setSize(b.width, b.height, false); cam.aspect = b.width / b.height; cam.updateProjectionMatrix(); };
  size(); const ro = new ResizeObserver(size); ro.observe(el);
  const mouse = { x: 0, y: 0 }, mm = (e: PointerEvent) => { mouse.x = e.clientX / innerWidth - .5; mouse.y = e.clientY / innerHeight - .5; };
  addEventListener("pointermove", mm, { passive: true });

  let progress = 0, spin = 0, angle = 0, open = 0;
  const step = (dt: number) => {
    const targetAngle = -progress * Math.PI * 6 + spin * Math.PI * 2, ease = (k: number) => 1 - Math.exp(-dt * k);
    spin = Math.max(0, spin - dt * .9);
    angle += (targetAngle - angle) * ease(5); wheel.rotation.z = angle;
    open += ((progress >= 1 ? 1 : 0) - open) * ease(4);
    for (const b of bolts) { const d = 2.5 - open * .62; b.position.set(Math.cos(b.userData.a) * d, Math.sin(b.userData.a) * d, BOLT_Z); }
    door.rotation.y += (mouse.x * .35 - door.rotation.y) * ease(3);
    door.rotation.x += (mouse.y * .25 - door.rotation.x) * ease(3);
    r.render(scene, cam);
  };
  let raf = 0, last = performance.now(), first = true;
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    step(Math.max(0, Math.min((now - last) / 1000, .05))); last = now;
    if (first) { first = false; onFirst(); }
  };
  const io = new IntersectionObserver(([e]) => { cancelAnimationFrame(raf); if (e.isIntersecting) { last = performance.now(); raf = requestAnimationFrame(loop); } }); io.observe(el);
  return {
    set: (p) => { progress = p; }, cancel: () => { spin = 1; },
    run: (s) => { for (let t = 0; t < s; t += 1 / 60) step(1 / 60); },
    dispose: () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); removeEventListener("pointermove", mm); pm.dispose(); r.dispose(); },
  };
}
