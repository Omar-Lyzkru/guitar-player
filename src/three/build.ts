/** Small helpers for putting solid things together. */
import * as T from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

export type Pt = [number, number, 1?];
/** A closed outline through some points. A third value of 1 makes that corner sharp. */
export function outline(pts: Pt[], steps = 9): T.Vector2[] {
  const n = pts.length, out: T.Vector2[] = [];
  for (let i = 0; i < n; i++) {
    const b = pts[i], c = pts[(i + 1) % n], a = b[2] ? b : pts[(i - 1 + n) % n], d = c[2] ? c : pts[(i + 2) % n];
    const m = b[2] && c[2] ? 1 : steps;
    for (let k = 0; k < m; k++) {
      const t = k / m, t2 = t * t, t3 = t2 * t;
      const f = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3);
      out.push(new T.Vector2(f(0), f(1)));
    }
  }
  return out;
}
export const mirror = (half: Pt[]): Pt[] => [...half, ...half.filter((p) => p[1] !== 0).reverse().map((p) => [p[0], -p[1], p[2]] as Pt)];

/** A slab with a rounded edge, front face at z = 0. */
export function slab(pts: T.Vector2[], depth: number, bevel: number, segs = 5, holes: T.Vector2[][] = []) {
  const s = new T.Shape(pts);
  s.holes.push(...holes.map((h) => new T.Path(h)));
  const g = new T.ExtrudeGeometry(s, { depth: Math.max(0.001, depth - bevel * 2), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: segs, steps: 1 });
  g.translate(0, 0, -depth + bevel);
  return smooth(g);
}
export const smooth = (g: T.BufferGeometry, angle = 0.75) => toCreasedNormals(g, angle);
/** Lay a picture flat over a shape, from edge to edge. */
export function flatUV(g: T.BufferGeometry, box?: T.Box3) {
  g.computeBoundingBox();
  const b = box ?? g.boundingBox!, p = g.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { uv[i * 2] = (p.getX(i) - b.min.x) / (b.max.x - b.min.x); uv[i * 2 + 1] = (p.getY(i) - b.min.y) / (b.max.y - b.min.y); }
  g.setAttribute('uv', new T.BufferAttribute(uv, 2));
  return g;
}
export function add(to: T.Object3D, g: T.BufferGeometry, m: T.Material, p: [number, number, number] = [0, 0, 0], r: [number, number, number] = [0, 0, 0], s: number | [number, number, number] = 1) {
  const o = new T.Mesh(g, m);
  o.position.set(...p); o.rotation.set(...r);
  if (typeof s === 'number') o.scale.setScalar(s); else o.scale.set(...s);
  o.castShadow = o.receiveShadow = true;
  to.add(o);
  return o;
}
/** A round bar between two points. */
export function bar(to: T.Object3D, a: T.Vector3, b: T.Vector3, r: number, m: T.Material, r2 = r, segs = 8, rings = 1) {
  const g = new T.CylinderGeometry(r2, r, a.distanceTo(b), segs, rings, true), o = add(to, g, m);
  o.position.copy(a).add(b).multiplyScalar(0.5);
  o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  return o;
}
export const tube = (pts: [number, number, number][], r: number, segs = 24, round = 10, closed = false) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p)), closed), segs, r, round, closed);

/** Fold everything that shares a material into one mesh, so a detailed model costs little to draw. */
export function bake(root: T.Object3D): T.Group {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert(), by = new Map<T.Material, T.BufferGeometry[]>(), out = new T.Group();
  const keep: T.Object3D[] = [];
  root.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const m = o.matrixWorld.clone().premultiply(inv);
    const g0 = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    const g = new T.BufferGeometry();
    for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, g0.attributes[k] ?? new T.BufferAttribute(new Float32Array(g0.attributes.position.count * 2), 2));
    g.applyMatrix4(m);
    if (m.determinant() < 0) for (const k of ['position', 'normal', 'uv']) { const a = g.attributes[k], z = a.itemSize, d = a.array as Float32Array; for (let i = 0; i < a.count; i += 3) for (let c = 0; c < z; c++) { const x = d[(i + 1) * z + c]; d[(i + 1) * z + c] = d[(i + 2) * z + c]; d[(i + 2) * z + c] = x; } }
    const mat = o.material as T.Material;
    by.set(mat, [...(by.get(mat) ?? []), g]);
    o.geometry.dispose();
  });
  for (const [m, gs] of by) { const o = new T.Mesh(mergeGeometries(gs), m); o.castShadow = o.receiveShadow = !m.transparent; out.add(o); gs.forEach((g) => g.dispose()); }
  keep.forEach((k) => out.add(k));
  return out;
}
export function dispose(root: T.Object3D) {
  root.traverse((o) => {
    if (!(o instanceof T.Mesh) && !(o instanceof T.Sprite) && !(o instanceof T.Points)) return;
    o.geometry.dispose();
    for (const m of [o.material].flat() as T.Material[]) { for (const v of Object.values(m)) if (v instanceof T.Texture && !v.userData.shared) v.dispose(); m.dispose(); }
  });
  root.removeFromParent();
}
