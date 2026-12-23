"use client";
// Live sea for the hero. Three still renders from Blender (closed, open, alone) are
// composited in one shader: ripples and reflections on the surface, the water line
// closing over the safe, light and bubbles under water, and a slight camera drift
// that follows the cursor. The still images stay underneath as the fallback.
import { useEffect, useRef } from "react";

export type SceneState = "all" | "pin" | "pw" | "w";
const WATER = 0.534; // water line, fraction from the top of the image

const frag = /* glsl */ `
precision highp float;
uniform sampler2D tClosed, tOpen, tSolo;
uniform float uTime, uOpen, uSolo, uWater, uAspect;
uniform vec2 uMouse;
varying vec2 vUv;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<4;i++){ v+=a*noise(p); p*=2.03; a*=.5; } return v; }
void main(){
  vec2 uv = vUv; uv.y = 1. - uv.y;                  // 0 at top, like the images
  uv += (uMouse - .5) * vec2(.006, .004);           // slight drift with the cursor
  float y = uv.y, below = y - uWater;
  // where the water surface is drawn: from uWater (open) down to 1.08 (fully closed)
  float edge = mix(1.08, uWater, uOpen);
  float wave = (fbm(vec2(uv.x * 9. * uAspect, uTime * .35)) - .5) * .018 * (1. - abs(uOpen - .5) * 1.2);
  float underwater = smoothstep(edge + wave - .002, edge + wave + .002, y);
  // ripples on the surface reflection (closed / alone images, below the horizon)
  vec2 ruv = uv;
  if (below > 0.) {
    float d = below * 6.;
    float r = fbm(vec2(uv.x * 22. * uAspect, below * 70. - uTime * .9));
    ruv.x += (r - .5) * .012 * (1. - exp(-d));
    ruv.y += (fbm(vec2(uv.x * 9., below * 30. + uTime * .5)) - .5) * .004 * (1. - exp(-d));
  }
  vec3 top = mix(texture2D(tClosed, ruv).rgb, texture2D(tSolo, ruv).rgb, uSolo);
  // under water: slow wobble, caustic light and bubbles
  vec2 wuv = uv + vec2(sin(uv.y * 40. + uTime * 1.3) * .0012, cos(uv.x * 30. + uTime) * .0009);
  vec3 deep = texture2D(tOpen, wuv).rgb;
  float caus = pow(fbm(vec2(uv.x * 14. * uAspect + uTime * .2, (y - uWater) * 18. - uTime * .25)), 3.) * 1.6;
  deep += vec3(1., .45, .3) * caus * .16 * smoothstep(.5, 0., y - uWater);
  vec2 bp = vec2(uv.x * uAspect * 24., (y - uWater) * 24. + uTime * 1.6);
  vec2 cell = floor(bp); vec2 f = fract(bp) - .5;
  float h = hash(cell);
  float bub = h > .93 ? smoothstep(.12, .06, length(f + vec2(sin(uTime * 2. + h * 6.) * .2, 0.))) : 0.;
  deep += vec3(1., .8, .7) * bub * .28 * smoothstep(.02, .15, y - uWater);
  vec3 col = mix(top, deep, underwater);
  // bright line where the surface meets the air
  float line = exp(-abs(y - (edge + wave)) * 900.) * step(.001, uOpen) * smoothstep(.3, .45, uv.x);
  col += vec3(1., .62, .47) * line * .9;
  gl_FragColor = vec4(col, 1.);
}`;
const vert = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;

export default function WaterScene({ state, srcs, onReady }: { state: SceneState; srcs: { closed: string; open: string; solo: string }; onReady?: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const target = useRef({ open: 1, solo: 0 });
  target.current = { open: state === "pin" || state === "pw" ? 0 : 1, solo: state === "w" ? 1 : 0 };

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let disposed = false;
    let cleanup = () => {};
    (async () => {
      const THREE = await import("three");
      if (disposed) return;
      let renderer: InstanceType<typeof THREE.WebGLRenderer>;
      try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: "high-performance" }); }
      catch { return; }
      const loader = new THREE.TextureLoader();
      const load = (u: string) => new Promise<any>((res, rej) => loader.load(u, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearFilter; t.flipY = false; t.needsUpdate = true; res(t); }, undefined, rej));
      let tex: any[];
      try { tex = await Promise.all([load(srcs.closed), load(srcs.open), load(srcs.solo)]); } catch { renderer.dispose(); return; }
      if (disposed) { renderer.dispose(); return; }
      const uniforms = {
        tClosed: { value: tex[0] }, tOpen: { value: tex[1] }, tSolo: { value: tex[2] },
        uTime: { value: 0 }, uOpen: { value: target.current.open }, uSolo: { value: target.current.solo },
        uWater: { value: WATER }, uAspect: { value: 1.6 }, uMouse: { value: new THREE.Vector2(.5, .5) },
      };
      const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: vert, fragmentShader: frag });
      mat.toneMapped = false;
      const scene = new THREE.Scene();
      const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
      scene.add(quad);
      const cam = new THREE.Camera();
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      const size = () => {
        const r = canvas.getBoundingClientRect();
        renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
        renderer.setSize(r.width, r.height, false);
      };
      size();
      const ro = new ResizeObserver(size); ro.observe(canvas);
      const mouse = { x: .5, y: .5 };
      const onMove = (e: PointerEvent) => { mouse.x = e.clientX / innerWidth; mouse.y = e.clientY / innerHeight; };
      addEventListener("pointermove", onMove, { passive: true });
      let visible = true;
      const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) loop(); }, { threshold: 0 });
      io.observe(canvas);
      let raf = 0, last = performance.now(), first = true;
      const loop = () => {
        cancelAnimationFrame(raf);
        if (!visible || document.hidden) return;
        raf = requestAnimationFrame((now) => {
          const dt = Math.min((now - last) / 1000, .05); last = now;
          uniforms.uTime.value += dt;
          const k = 1 - Math.exp(-dt * 2.6); // ~1.1 s ease
          uniforms.uOpen.value += (target.current.open - uniforms.uOpen.value) * k;
          uniforms.uSolo.value += (target.current.solo - uniforms.uSolo.value) * (1 - Math.exp(-dt * 3.2));
          uniforms.uMouse.value.x += (mouse.x - uniforms.uMouse.value.x) * k;
          uniforms.uMouse.value.y += (mouse.y - uniforms.uMouse.value.y) * k;
          renderer.render(scene, cam);
          if (first) { first = false; onReady?.(); }
          loop();
        });
      };
      const onVis = () => { if (!document.hidden) { last = performance.now(); loop(); } };
      document.addEventListener("visibilitychange", onVis);
      loop();
      cleanup = () => {
        cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
        removeEventListener("pointermove", onMove); document.removeEventListener("visibilitychange", onVis);
        tex.forEach((t) => t.dispose()); mat.dispose(); quad.geometry.dispose(); renderer.dispose();
      };
    })();
    return () => { disposed = true; cleanup(); };
  }, [srcs.closed, srcs.open, srcs.solo, onReady]);

  return <canvas ref={ref} className="gl" aria-hidden="true" />;
}
