// Shared 3D building blocks: a vertex-coloured batch that turns hundreds of little props into one draw call.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export { THREE }

const colour = new THREE.Color()
const mat4 = () => new THREE.Matrix4()
const quat = new THREE.Quaternion()
const euler = new THREE.Euler()
const v = new THREE.Vector3()
const one = new THREE.Vector3(1, 1, 1)

export const clayMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0 })
/** The characters: smooth vinyl, a soft shine and a little light of their own so a dark room does not muddy them. */
export const toyMaterial = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.46, clearcoat: 0.45, clearcoatRoughness: 0.32, emissive: '#FFFFFF', emissiveIntensity: 0 })
// Its own colour is what glows, not white.
toyMaterial.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= vColor;') }
export const eyeWhite = new THREE.MeshPhysicalMaterial({ color: '#FFFFFF', roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.12, emissive: '#FFFFFF', emissiveIntensity: 0.28 })
export const eyeInk = new THREE.MeshPhysicalMaterial({ color: '#1C1917', roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08 })
export const glossMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.02 })

const cache = new Map()
const once = (key, make) => { let g = cache.get(key); if (!g) { g = make(); g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); g.deleteAttribute('uv1'); cache.set(key, g) } return g }

/** Collects primitives in world (or pushed) space; `mesh()` merges them. `y` is always the BOTTOM of a shape. */
export class Batch {
  constructor() { this.parts = []; this.stack = [mat4()] }
  get top() { return this.stack[this.stack.length - 1] }
  push(x = 0, y = 0, z = 0, ry = 0, s = 1) {
    const m = mat4().compose(v.set(x, y, z), quat.setFromEuler(euler.set(0, ry, 0)), new THREE.Vector3(s, s, s))
    this.stack.push(mat4().multiplyMatrices(this.top, m)); return this
  }
  pop() { this.stack.pop(); return this }
  add(geo, color, x, y, z, o = {}) {
    const g = geo.clone()
    const m = mat4().compose(v.set(x, y, z), quat.setFromEuler(euler.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), o.s ? new THREE.Vector3(...o.s) : one)
    g.applyMatrix4(mat4().multiplyMatrices(this.top, m))
    colour.set(color)
    const n = g.attributes.position.count, c = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) { c[i * 3] = colour.r; c[i * 3 + 1] = colour.g; c[i * 3 + 2] = colour.b }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3))
    this.parts.push(g); return this
  }
  box(x, y, z, w, h, d, color, o = {}) {
    const r = Math.min(o.r ?? 0.03, w / 2.01, h / 2.01, d / 2.01)
    const k = `b${w.toFixed(3)},${h.toFixed(3)},${d.toFixed(3)},${r.toFixed(3)}`
    return this.add(once(k, () => new RoundedBoxGeometry(w, h, d, o.seg ?? (r < 0.013 ? 1 : 2), r)), color, x, y + h / 2, z, o)
  }
  cyl(x, y, z, r, h, color, o = {}) {
    const rt = o.rt ?? r
    return this.add(once(`c${r},${rt},${h},${o.n || 24}`, () => new THREE.CylinderGeometry(rt, r, h, o.n || 24)), color, x, y + h / 2, z, o)
  }
  ball(x, y, z, r, color, o = {}) {
    return this.add(once(`s${r},${o.n || 20}`, () => new THREE.SphereGeometry(r, o.n || 20, Math.round((o.n || 20) * 0.7))), color, x, y, z, o)
  }
  pill(x, y, z, r, len, color, o = {}) {
    return this.add(once(`p${r},${len}`, () => new THREE.CapsuleGeometry(r, len, 6, 14)), color, x, y, z, o)
  }
  cone(x, y, z, r, h, color, o = {}) {
    return this.add(once(`k${r},${h},${o.n || 20}`, () => new THREE.ConeGeometry(r, h, o.n || 20)), color, x, y + h / 2, z, o)
  }
  ring(x, y, z, r, t, color, o = {}) {
    return this.add(once(`t${r},${t},${o.arc || 0}`, () => new THREE.TorusGeometry(r, t, r > 0.5 ? 16 : 10, r > 0.5 ? 80 : 28, o.arc || Math.PI * 2)), color, x, y, z, o)
  }
  lathe(points, x, y, z, color, o = {}) {
    return this.add(once(`l${o.n || 36}:${points.join()}`, () => new THREE.LatheGeometry(points.map(p => new THREE.Vector2(p[0], p[1])), o.n || 36)), color, x, y, z, o)
  }
  geometry() { return mergeGeometries(this.parts, false) }
  mesh(material = clayMaterial, { cast = true, receive = true } = {}) {
    if (!this.parts.length) return new THREE.Group()
    const m = new THREE.Mesh(this.geometry(), material)
    m.castShadow = cast; m.receiveShadow = receive; m.matrixAutoUpdate = true
    return m
  }
}

/** Soft contact shadows: one merged quad mesh over a radial-gradient texture. */
export class Blobs {
  constructor() { this.q = [] }
  add(x, z, w, d, a = 1, y = 0.012) { this.q.push([x, z, w, d, a, y]); return this }
  mesh() {
    const pos = [], uv = [], col = [], idx = []
    this.q.forEach(([x, z, w, d, a, y], i) => {
      for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(x + sx * w / 2, y, z + sz * d / 2); uv.push((sx + 1) / 2, (sz + 1) / 2); col.push(1, 1, 1, a) }
      const b = i * 4; idx.push(b, b + 2, b + 1, b, b + 3, b + 2)
    })
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(idx)
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: blobTexture(), color: '#3a2a4a', transparent: true, depthWrite: false, opacity: 0.34, vertexColors: true }))
    m.renderOrder = 1; return m
  }
}
let blobTex = null
export function blobTexture() {
  if (blobTex) return blobTex
  blobTex = canvasTexture(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 4, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.55, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128) })
  return blobTex
}

export function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  draw(c.getContext('2d'), w, h)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  t.redraw = (fn) => { const x = c.getContext('2d'); x.clearRect(0, 0, w, h); fn(x, w, h); t.needsUpdate = true }
  return t
}

/** A flat picture standing in the scene (posters, boards, signs). Lit like paper, or glowing. */
export function picture(tex, w, h, { glow = false } = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glow
    ? new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false })
    : new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, transparent: true }))
  m.receiveShadow = !glow
  return m
}

export const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) } return h >>> 0 }
export const rng = (seed) => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
export const lerp = (a, b, k) => a + (b - a) * k
