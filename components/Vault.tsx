"use client";
// A vault door in Three.js. Its wheel turns as time passes on the 72-hour slider,
// the bolts slide back when the wait is over, and everything locks again on cancel.
import { useEffect, useRef, useState } from "react";

export default function Vault({ progress, cancelled }: { progress: number; cancelled: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [on, setOn] = useState(false);
  const p = useRef(progress); p.current = progress;
  const c = useRef(cancelled); c.current = cancelled;

  useEffect(() => {
    const el = canvas.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let dispose = () => {};
    let dead = false;
    (async () => {
      const THREE = await import("three");
      const { RoomEnvironment } = await import("three/examples/jsm/environments/RoomEnvironment.js");
      if (dead) return;
      let r: InstanceType<typeof THREE.WebGLRenderer>;
      try { r = new THREE.WebGLRenderer({ canvas: el, antialias: true, alpha: true }); } catch { return; }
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
      const bolts: any[] = [];
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const b = new THREE.Mesh(new THREE.CylinderGeometry(.13, .13, .9, 40), brass);
        b.position.set(Math.cos(a) * 2.25, Math.sin(a) * 2.25, 0); b.rotation.z = a - Math.PI / 2; b.userData.a = a;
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
      let vis = true; const io = new IntersectionObserver(([e]) => { vis = e.isIntersecting; if (vis) loop(); }); io.observe(el);
      const mouse = { x: 0, y: 0 };
      const mm = (e: PointerEvent) => { mouse.x = e.clientX / innerWidth - .5; mouse.y = e.clientY / innerHeight - .5; };
      addEventListener("pointermove", mm, { passive: true });
      let raf = 0, angle = 0, open = 0, last = performance.now(), lastC = c.current, spin = 0, first = true;
      const loop = () => {
        cancelAnimationFrame(raf);
        if (!vis) return;
        raf = requestAnimationFrame((now) => {
          const dt = Math.min((now - last) / 1000, .05); last = now;
          if (c.current !== lastC) { lastC = c.current; spin = 1; }
          const targetAngle = -p.current * Math.PI * 6 + spin * Math.PI * 2;
          spin = Math.max(0, spin - dt * .9);
          angle += (targetAngle - angle) * (1 - Math.exp(-dt * 5));
          wheel.rotation.z = angle;
          const tOpen = p.current >= 1 ? 1 : 0;
          open += (tOpen - open) * (1 - Math.exp(-dt * 4));
          for (const b of bolts) { const d = 2.25 - open * .55; b.position.set(Math.cos(b.userData.a) * d, Math.sin(b.userData.a) * d, 0); }
          door.rotation.y += ((mouse.x * .35) - door.rotation.y) * (1 - Math.exp(-dt * 3));
          door.rotation.x += ((mouse.y * .25) - door.rotation.x) * (1 - Math.exp(-dt * 3));
          r.render(scene, cam);
          if (first) { first = false; setOn(true); }
          loop();
        });
      };
      loop();
      dispose = () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); removeEventListener("pointermove", mm); pm.dispose(); r.dispose(); };
    })();
    return () => { dead = true; dispose(); };
  }, []);

  return (
    <div className={`vault ${on ? "gl-on" : ""}`} aria-hidden="true">
      <img src="/scene/bawah.webp" alt="" loading="lazy" />
      <canvas ref={canvas} />
    </div>
  );
}
