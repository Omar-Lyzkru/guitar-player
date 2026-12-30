/** Lights, reflections, and the two ways to show a model: one still picture, or a live view you can turn. */
import * as T from 'three';
import { dispose } from './build.ts';

/** A dark room with softboxes, so gloss and chrome have something to reflect. */
function room() {
  const s = new T.Scene();
  const box = (c: string, power: number, p: [number, number, number], size: [number, number, number]) => { const m = new T.Mesh(new T.BoxGeometry(...size), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(power) })); m.position.set(...p); m.lookAt(0, 0, 0); s.add(m); };
  s.add(new T.Mesh(new T.SphereGeometry(20, 24, 16), new T.ShaderMaterial({ side: T.BackSide, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;void main(){float h=p.y*.5+.5;gl_FragColor=vec4(mix(vec3(.10,.075,.06),vec3(.34,.38,.44),smoothstep(.2,1.,h)),1.);}' })));
  box('#fff6e8', 9, [-7, 7, 8], [6, 3, 0.1]); box('#ffffff', 5, [8, 5, 6], [2, 7, 0.1]); box('#ffd9b0', 3, [0, 10, -4], [12, 2, 0.1]); box('#bfe0ff', 3, [-10, 0, -2], [1.5, 9, 0.1]); box('#ffffff', 2.5, [3, -8, 7], [8, 1, 0.1]); box('#f4f1ea', 1.1, [1, 1.5, 12], [9, 5, 0.1]);
  return s;
}
const envs = new WeakMap<T.WebGLRenderer, T.Texture>();
export function envFor(r: T.WebGLRenderer) {
  let t = envs.get(r);
  if (!t) { const p = new T.PMREMGenerator(r), s = room(); t = p.fromScene(s, 0.02).texture; dispose(s); p.dispose(); envs.set(r, t); }
  return t;
}
export function makeRenderer(alpha = true) {
  const r = new T.WebGLRenderer({ antialias: true, alpha, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  r.toneMapping = T.NeutralToneMapping; r.toneMappingExposure = 1.0;
  r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap;
  return r;
}

let checked: 'gpu' | 'slow' | 'none' | null = null;
/** Is there a graphics chip, or is the processor pretending to be one? */
export function gpu(): 'gpu' | 'slow' | 'none' {
  if (checked) return checked;
  try {
    const g = document.createElement('canvas').getContext('webgl2');
    if (!g) return (checked = 'none');
    const x = g.getExtension('WEBGL_debug_renderer_info'), name = String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER));
    g.getExtension('WEBGL_lose_context')?.loseContext();
    return (checked = /swiftshader|llvmpipe|software|basic render/i.test(name) ? 'slow' : 'gpu');
  } catch { return (checked = 'none'); }
}

export function lit(o: { key?: string; rim?: string; power?: number; size?: number } = {}) {
  const s = new T.Scene(), size = o.size ?? 7;
  const key = new T.DirectionalLight(o.key ?? '#fff1dc', 2.6 * (o.power ?? 1)); key.position.set(-5, 8, 9);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 5; key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02;
  Object.assign(key.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 0.5, far: 40 });
  const rim = new T.DirectionalLight(o.rim ?? '#9fd8ff', 1.7 * (o.power ?? 1)); rim.position.set(7, 4, -7);
  const fill = new T.DirectionalLight('#ffd9c0', 0.5); fill.position.set(6, -3, 6);
  s.add(key, rim, fill);
  return s;
}

/** Point the camera so the model fills the frame. */
export function frame(cam: T.PerspectiveCamera, box: T.Box3, dir: T.Vector3, pad = 1.06) {
  const c = box.getCenter(new T.Vector3()), f = Math.tan((cam.fov * Math.PI) / 360);
  cam.position.copy(c).addScaledVector(dir.clone().normalize(), 10); cam.lookAt(c); cam.updateMatrixWorld();
  const right = new T.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), up = new T.Vector3().setFromMatrixColumn(cam.matrixWorld, 1), out = dir.clone().normalize();
  let d = 0;
  for (let i = 0; i < 8; i++) { const v = new T.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).sub(c), z = v.dot(out); d = Math.max(d, z + Math.abs(v.dot(up)) * pad / f, z + Math.abs(v.dot(right)) * pad / (f * cam.aspect)); }
  cam.position.copy(c).addScaledVector(out, d); cam.near = Math.max(0.05, d / 60); cam.far = d * 8; cam.updateProjectionMatrix();
  return { center: c, dist: d };
}

let still: T.WebGLRenderer | null = null;
/** One picture, drawn once. */
export async function snapshot(make: () => T.Object3D | Promise<T.Object3D>, w: number, h: number, dir: [number, number, number] = [0, 0, 1], o: { fov?: number; pad?: number; type?: string } = {}): Promise<Blob> {
  const m = await make();
  still ??= makeRenderer();
  still.setPixelRatio(1); still.setSize(w, h, false);
  const s = lit(); s.environment = envFor(still); s.environmentIntensity = 0.75; s.add(m);
  const cam = new T.PerspectiveCamera(o.fov ?? 26, w / h);
  frame(cam, new T.Box3().setFromObject(m), new T.Vector3(...dir), o.pad);
  still.render(s, cam);
  const out = new Promise<Blob>((ok, no) => still!.domElement.toBlob((b) => (b ? ok(b) : no(new Error('No picture'))), o.type ?? 'image/webp', 0.9));
  const b = await out;
  dispose(m);
  return b;
}

export type View = { set: (m: T.Object3D & { tick?: (now: number, dt: number) => unknown }) => void; stop: () => void; scene: T.Scene; cam: T.PerspectiveCamera; draw: () => void; turn: { x: number; y: number }; canvas: HTMLCanvasElement };
/** A live view. Drag to turn, scroll to zoom. Sleeps when hidden or off screen. */
export function view(canvas: HTMLCanvasElement, o: { dir?: [number, number, number]; fov?: number; pad?: number; drag?: boolean; idle?: number; moving?: boolean; power?: number } = {}): View {
  const r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  r.toneMapping = T.NeutralToneMapping; r.toneMappingExposure = 1.0; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap;
  const s = lit({ power: o.power }), cam = new T.PerspectiveCamera(o.fov ?? 26, 1), pivot = new T.Group();
  s.environment = envFor(r); s.environmentIntensity = 0.75; s.add(pivot);
  const turn = { x: 0, y: 0 }, spin = { x: 0, y: 0 };
  let zoom = 1, raf = 0, model: (T.Object3D & { tick?: (now: number, dt: number) => unknown }) | null = null, on = true, last = 0, dirty = true, base = { center: new T.Vector3(), dist: 10 };
  const dir = new T.Vector3(...(o.dir ?? [0, 0, 1]));
  const fit = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); r.setSize(w, h, false); cam.aspect = w / h; if (model) { const keep = pivot.rotation.clone(); pivot.rotation.set(0, 0, 0); pivot.updateMatrixWorld(true); base = frame(cam, new T.Box3().setFromObject(model), dir, o.pad); pivot.rotation.copy(keep); } dirty = true; };
  const ro = new ResizeObserver(fit); ro.observe(canvas);
  const io = new IntersectionObserver(([e]) => { on = e.isIntersecting; }); io.observe(canvas);
  const draw = () => {
    pivot.rotation.set(turn.x, turn.y, 0);
    cam.position.copy(base.center).addScaledVector(dir.clone().normalize(), base.dist / zoom); cam.lookAt(base.center);
    r.render(s, cam); dirty = false;
  };
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    if (!on || document.hidden || !model) return;
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (!held && (Math.abs(spin.x) > 1e-4 || Math.abs(spin.y) > 1e-4)) { turn.x = Math.max(-1.2, Math.min(1.2, turn.x + spin.x)); turn.y += spin.y; spin.x *= 0.93; spin.y *= 0.93; dirty = true; }
    if (o.idle && !held && o.moving !== false) { turn.y += (Math.sin(now * 0.0005) * o.idle - turn.y) * 0.004; dirty = true; }
    if (model.tick?.(now, dt) && o.moving !== false) dirty = true;
    if (dirty) draw();
  };
  let held: { x: number; y: number } | null = null;
  const down = (e: PointerEvent) => { held = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); };
  const move = (e: PointerEvent) => { if (!held) return; const dx = (e.clientX - held.x) * 0.008, dy = (e.clientY - held.y) * 0.008; held = { x: e.clientX, y: e.clientY }; turn.y += dx; turn.x = Math.max(-1.2, Math.min(1.2, turn.x + dy)); spin.x = dy; spin.y = dx; dirty = true; };
  const up = () => { held = null; };
  const wheel = (e: WheelEvent) => { e.preventDefault(); zoom = Math.max(0.8, Math.min(5, zoom * (e.deltaY > 0 ? 0.92 : 1.08))); dirty = true; };
  if (o.drag) { canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('wheel', wheel, { passive: false }); }
  raf = requestAnimationFrame(loop);
  return {
    scene: s, cam, turn, canvas, draw: () => { dirty = true; },
    set: (m) => { if (model) dispose(model); model = m; pivot.add(m); fit(); },
    stop: () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); if (model) dispose(model); r.dispose(); r.forceContextLoss(); },
  };
}
