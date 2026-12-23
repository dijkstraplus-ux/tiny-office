// The family in the round: every silhouette becomes a soft, thick body, and its eyes find the surface they sit on.
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { THREE, hash } from './kit.js'
import { FAMILY } from './family.js'

const U = 0.0112, DEPTH = 0.5
/** How far the rounding reaches in from the outline, in grid units: less where a shape is thin. */
const SOFT = { arch: 7, star: 7, ghost: 6, drop: 7, cat: 5, bloom: 11, clover: 11, shield: 10, gem: 14 }
export const FACES = Object.keys(FAMILY)
/** The face an assistant wears until someone picks one — Mira's own rule, for a Mira too old to say. */
export const faceOf = (row) => { const a = row.assistant; if (a?.face && FAMILY[a.face]) return a.face; if (a) return FACES[1 + Math.abs(fnv(a.id.replace(/^ai-/, ''))) % 16]; return FACES[1 + hash(row.key) % (FACES.length - 1)] }
const fnv = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) } return h }

function outline(d, soft) {
  const shapes = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${d}"/></svg>`).paths.flatMap(p => SVGLoader.createShapes(p))
  const t = Math.min(0.2, soft * U * 1.25) / U
  const g = new THREE.ExtrudeGeometry(shapes, { depth: DEPTH / U - 2 * t, bevelThickness: t, bevelSize: soft, bevelOffset: -soft, bevelSegments: 6, curveSegments: 10 })
  g.translate(0, 0, -(DEPTH / U - 2 * t) / 2); return g
}
function part(q, soft) {
  if (q[0] === 'p') return outline(q[1], soft)
  if (q[0] === 'c') { const g = new THREE.SphereGeometry(1, 32, 24); g.scale(q[3], q[4], Math.min(q[3], q[4]) * 0.74); return g.translate(q[1], q[2], 0) }
  const [, x, y, w, h, r, turn, ax, ay] = q, depth = Math.min(DEPTH / U, Math.min(w, h) * 0.95), g = new RoundedBoxGeometry(w, h, depth, 6, Math.min(r, depth / 2.02))
  g.translate(x + w / 2, y + h / 2, 0)
  if (turn) g.translate(-ax, -ay, 0).rotateZ(turn * Math.PI / 180).translate(ax, ay, 0)
  return g
}
const made = new Map()
/** One member: its body standing on y = 0, where its eyes go, and how tall and wide it is. Shared by all who wear it. */
export function bodyOf(id) {
  if (made.has(id)) return made.get(id)
  const m = FAMILY[id], soft = SOFT[id] ?? 12
  const g = mergeGeometries(m.parts.map(q => { let p = part(q, soft); p.deleteAttribute('uv'); p.deleteAttribute('normal'); if (p.index) p = p.toNonIndexed(); p = mergeVertices(p, 0.01); p.computeVertexNormals(); return p.toNonIndexed() }))
  g.scale(U, -U, U); const pos = g.attributes.position, nor = g.attributes.normal
  for (let i = 0; i < pos.count; i += 3) { for (const a of [pos, nor]) { const x = a.getX(i + 1), y = a.getY(i + 1), z = a.getZ(i + 1); a.setXYZ(i + 1, a.getX(i + 2), a.getY(i + 2), a.getZ(i + 2)); a.setXYZ(i + 2, x, y, z) } } // the flip turned the faces inside out
  for (let i = 0; i < nor.count; i++) { const n = new THREE.Vector3().fromBufferAttribute(nor, i).normalize(); nor.setXYZ(i, n.x, n.y, n.z) }
  g.translate(-50 * U, 0, 0); const under = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), up = new THREE.Raycaster()
  // It stands where its legs are, not on its lowest tip: a magnifying glass's handle hangs beside them.
  const foot = (x) => { up.set(new THREE.Vector3(x, -5, 0), new THREE.Vector3(0, 1, 0)); return up.intersectObject(under)[0]?.point.y ?? 9 }
  g.computeBoundingBox(); const low = Math.max(g.boundingBox.min.y, Math.min(foot(-0.13), foot(0.13)) - 0.03), high = g.boundingBox.max.y; g.translate(0, -low, 0); g.computeBoundingBox(); g.computeBoundingSphere()
  const c = new THREE.Color(m.color), col = new Float32Array(pos.count * 3); for (let i = 0; i < pos.count; i++) col.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  const probe = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), ray = new THREE.Raycaster(), hit = (from, dir) => { ray.set(from, dir); return ray.intersectObject(probe)[0]?.point }
  const e = m.eyes, s = e.scale ?? 1, ex = ((e.x ?? 50) - 50) * U, ey = -e.y * U - low, gap = (e.gap ?? 21) * s * U, front = (x, y) => hit(new THREE.Vector3(x, y, 3), new THREE.Vector3(0, 0, -1))?.z ?? DEPTH / 2
  const tall = high - low, at = tall * 0.4, side = (d) => Math.abs(hit(new THREE.Vector3(d * 3, at, 0), new THREE.Vector3(-d, 0, 0))?.x ?? 0.3)
  const b = { id, geometry: g, color: m.color, eyes: { x: ex, y: ey, z: Math.max(front(ex - gap / 2, ey), front(ex + gap / 2, ey)) + 0.012, scale: s, gap: (e.gap ?? 21), tilt: e.tilt || 0, ink: !!e.ink, kind: e.kind || 'open' }, tall, armY: at, left: side(-1), right: side(1), chest: front(0, ey - 0.27), brow: front(ex, Math.min(tall - 0.1, ey + 0.2)) }
  made.set(id, b); return b
}
