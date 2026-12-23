// The family in the round. Each flat silhouette is blown up like a balloon: every point swells by as much as the shape
// is wide there, so an antenna is a rod, a star has plump arms and a circle is nearly a ball. The surface is one smooth
// skin (surface nets over an implicit field), with normals taken from the field itself, so light runs over it cleanly.
import { THREE, hash } from './kit.js'
import { FAMILY } from './family.js'

export const U = 0.0112
const PAD = 12, N = 100 + PAD * 2, PX = 3, W = N * PX
const PUFF = 0.78, DEEP = 27 // how deep a swelling is for its width, and never deeper than this
export const FACES = Object.keys(FAMILY)
const fnv = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) } return h }
/** The face an assistant wears until someone picks one — Mira's own rule, for a Mira too old to say. */
export const faceOf = (row) => { const a = row.assistant; if (a?.face && FAMILY[a.face]) return a.face; if (a) return FACES[1 + Math.abs(fnv(a.id.replace(/^ai-/, ''))) % 16]; return FACES[1 + hash(row.key) % (FACES.length - 1)] }

/** Distance to the outline in grid units, inside positive, from a drawing of the shape. */
function distance(parts) {
  const cv = document.createElement('canvas'); cv.width = cv.height = W; const c = cv.getContext('2d', { willReadFrequently: true }); c.scale(PX, PX); c.translate(PAD, PAD)
  for (const q of parts) { c.beginPath(); if (q[0] === 'p') c.fill(new Path2D(q[1])); else if (q[0] === 'c') { c.ellipse(q[1], q[2], q[3], q[4], 0, 0, 7); c.fill() } else { const [, x, y, w, h, r, t, ax, ay] = q; c.save(); if (t) { c.translate(ax, ay); c.rotate(t * Math.PI / 180); c.translate(-ax, -ay) } c.roundRect(x, y, w, h, r); c.fill(); c.restore() } }
  const a = c.getImageData(0, 0, W, W).data, INF = 1e9, run = (inside) => {
    const g = new Float32Array(W * W); for (let i = 0; i < W * W; i++) { const v = a[i * 4 + 3] / 255; g[i] = inside ? (v >= 1 ? INF : v <= 0 ? 0 : Math.max(0, v - 0.5) ** 2) : (v <= 0 ? INF : v >= 1 ? 0 : Math.max(0, 0.5 - v) ** 2) }
    const f = new Float32Array(W), d = new Float32Array(W), v = new Int16Array(W), z = new Float32Array(W + 1)
    const pass = (at) => { let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF; for (let q = 1; q < W; q++) { let s; do { const r = v[k]; s = (f[q] + q * q - f[r] - r * r) / (2 * q - 2 * r) } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = INF } k = 0; for (let q = 0; q < W; q++) { while (z[k + 1] < q) k++; const r = v[k]; d[q] = (q - r) ** 2 + f[r] } for (let q = 0; q < W; q++) g[at(q)] = d[q] }
    for (let x = 0; x < W; x++) { for (let y = 0; y < W; y++) f[y] = g[y * W + x]; pass((q) => q * W + x) }
    for (let y = 0; y < W; y++) { for (let x = 0; x < W; x++) f[x] = g[y * W + x]; pass((q) => y * W + q) }
    return g
  }
  const i = run(true), o = run(false), out = new Float32Array(W * W); for (let k = 0; k < W * W; k++) out[k] = (Math.sqrt(i[k]) - Math.sqrt(o[k])) / PX; return out
}
/** Three box blurs: close to a gaussian of `r` grid units. */
function soften(src, w, r) { let a = src; const n = Math.max(1, Math.round(r)); for (let p = 0; p < 3; p++) for (const [s, t] of [[1, w], [w, 1]]) { const b = new Float32Array(w * w); for (let j = 0; j < w; j++) { let sum = 0; const at = (i) => a[Math.min(w - 1, Math.max(0, i)) * s + j * t]; for (let i = -n; i <= n; i++) sum += at(i); for (let i = 0; i < w; i++) { b[i * s + j * t] = sum / (2 * n + 1); sum += at(i + n + 1) - at(i - n) } } a = b } return a }
const sampler = (m, w, scale) => (x, y) => { const u = Math.min(w - 1.001, Math.max(0, (x + PAD) * scale - 0.5)), v = Math.min(w - 1.001, Math.max(0, (y + PAD) * scale - 0.5)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * w + i; return (m[k] * (1 - a) + m[k + 1] * a) * (1 - b) + (m[k + w] * (1 - a) + m[k + w + 1] * a) * b }

/** How wide the shape is round each point: the radius of the largest disc inside it that covers the point. */
function breadth(d) {
  const out = new Float32Array(N * N), at = (x, y) => d[Math.min(W - 1, ((y + 0.5) * PX) | 0) * W + Math.min(W - 1, ((x + 0.5) * PX) | 0)]
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const r = at(x, y); if (r <= 0.5) continue; const q = Math.ceil(r); for (let b = -q; b <= q; b++) for (let a = -q; a <= q; a++) if (a * a + b * b <= r * r) { const X = x + a, Y = y + b; if (X >= 0 && Y >= 0 && X < N && Y < N && out[Y * N + X] < r) out[Y * N + X] = r } }
  // Beyond the outline the nearest value goes on, so the skin closes on something sensible.
  for (let p = 0; p < 8; p++) { const c = out.slice(); for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const k = y * N + x; if (!c[k]) out[k] = Math.max(c[k - 1], c[k + 1], c[k - N], c[k + N]) } }
  return out
}

/** A carton is a block, not a cushion: a flat front with round edges, the lid standing proud. [edge, half depth, lid depth, where the lid ends] */
const BLOCK = { box: [11, 23, 26.5, 41] }

function skin(id) {
  const m = FAMILY[id], raw = distance(m.parts), block = BLOCK[id], D = sampler(soften(raw, W, PX * (block ? 1 : 1.5)), W, PX), B = block ? () => block[0] : sampler(soften(breadth(raw), N, 3.2), N, 1)
  const deep = (x, y) => block ? block[1] + (block[2] - block[1]) * Math.min(1, Math.max(0, (block[3] + 1.5 - y) / 3)) : Math.min(DEEP, Math.max(3, B(x, y)) * PUFF), G = (x, y, z) => { const b = Math.max(3, B(x, y)), t = 1 - Math.min(1, D(x, y) / b); return t * t + (z / deep(x, y)) ** 2 - 1 }
  // --- surface nets ---
  const S = 2, n = Math.ceil(N / S), nz = Math.ceil((DEEP * 2 + 8) / S), X = (i) => i * S - PAD, Z = (k) => (k - nz / 2) * S, nx = n + 1, f = new Float32Array(nx * nx * (nz + 1)), I = (i, j, k) => i + nx * (j + nx * k)
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = X(i), y = X(j), b = Math.max(3, B(x, y)), t = 1 - Math.min(1, D(x, y) / b), h = deep(x, y), q = t * t - 1; for (let k = 0; k <= nz; k++) f[I(i, j, k)] = q + (Z(k) / h) ** 2 }
  const cell = new Int32Array(nx * nx * (nz + 1)).fill(-1), pos = [], idx = [], C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]
  for (let k = 0; k < nz; k++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const v = C.map(([a, b, c]) => f[I(i + a, j + b, k + c)]); let neg = 0; for (const q of v) if (q < 0) neg++; if (!neg || neg === 8) continue
    let x = 0, y = 0, z = 0, c = 0; for (const [a, b] of E) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); x += C[a][0] + (C[b][0] - C[a][0]) * t; y += C[a][1] + (C[b][1] - C[a][1]) * t; z += C[a][2] + (C[b][2] - C[a][2]) * t; c++ }
    cell[I(i, j, k)] = pos.length / 3; pos.push(X(i) + x / c * S, X(j) + y / c * S, Z(k) + z / c * S)
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? idx.push(a, b, c, a, c, d) : idx.push(a, c, b, a, d, c) }
  for (let k = 1; k < nz; k++) for (let j = 1; j < n; j++) for (let i = 1; i < n; i++) { const v = f[I(i, j, k)] < 0
    if (v !== f[I(i + 1, j, k)] < 0) quad(cell[I(i, j - 1, k - 1)], cell[I(i, j, k - 1)], cell[I(i, j, k)], cell[I(i, j - 1, k)], !v)
    if (v !== f[I(i, j + 1, k)] < 0) quad(cell[I(i - 1, j, k - 1)], cell[I(i - 1, j, k)], cell[I(i, j, k)], cell[I(i, j, k - 1)], !v)
    if (v !== f[I(i, j, k + 1)] < 0) quad(cell[I(i - 1, j - 1, k)], cell[I(i, j - 1, k)], cell[I(i, j, k)], cell[I(i - 1, j, k)], !v) }
  // Settle each point onto the true surface and take the light from the field.
  const nor = new Float32Array(pos.length), e = 0.6
  for (let i = 0; i < pos.length; i += 3) { let gx = 0, gy = 0, gz = 0; for (let r = 0; r < 3; r++) { const x = pos[i], y = pos[i + 1], z = pos[i + 2]; gx = (G(x + e, y, z) - G(x - e, y, z)) / (2 * e); gy = (G(x, y + e, z) - G(x, y - e, z)) / (2 * e); gz = (G(x, y, z + e) - G(x, y, z - e)) / (2 * e); const q = gx * gx + gy * gy + gz * gz + 1e-9, s = Math.max(-1.2, Math.min(1.2, G(x, y, z) / Math.sqrt(q))) / Math.sqrt(q); if (r < 2) { pos[i] -= gx * s * 0.8; pos[i + 1] -= gy * s * 0.8; pos[i + 2] -= gz * s * 0.8 } } const l = Math.hypot(gx, gy, gz) || 1; nor[i] = gx / l; nor[i + 1] = -gy / l; nor[i + 2] = gz / l }
  return { pos, nor, idx, front: (x, y) => { const b = Math.max(3, B(x, y)), t = 1 - Math.min(1, D(x, y) / b); return deep(x, y) * Math.sqrt(Math.max(0, 1 - t * t)) }, inside: (x, y) => D(x, y) > 0 }
}

const made = new Map()
/** One member: its body standing on y = 0, where its eyes go, and how tall and wide it is. Shared by all who wear it. */
export function bodyOf(id) {
  if (made.has(id)) return made.get(id)
  const m = FAMILY[id], s = skin(id), count = s.pos.length / 3
  // It stands where its feet are, not on its lowest tip: a magnifying glass's handle hangs beside them.
  let low = -9e9, high = 9e9; for (let y = 110; y > 0; y -= 0.5) if (s.inside(50 - 11, y) || s.inside(50 + 11, y)) { low = y; break } for (let y = -8; y < 100; y += 0.5) { let hit = false; for (let x = 0; x <= 100 && !hit; x += 2) hit = s.inside(x, y); if (hit) { high = y; break } }
  const pos = new Float32Array(count * 3), col = new Float32Array(count * 3), c = new THREE.Color(m.color), tall = (low - high) * U
  for (let i = 0; i < count; i++) { pos[i * 3] = (s.pos[i * 3] - 50) * U; const y = pos[i * 3 + 1] = (low - s.pos[i * 3 + 1]) * U; pos[i * 3 + 2] = s.pos[i * 3 + 2] * U; const k = 0.84 + 0.2 * Math.min(1, Math.max(0, y / tall + 0.1)); col.set([c.r * k, c.g * k, c.b * k], i * 3) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(s.nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(s.idx); g.computeBoundingSphere()
  const e = m.eyes, k = e.scale ?? 1, gap = (e.gap ?? 21) * k, eyes = [-1, 1].map(d => { const x = (e.x ?? 50) + d * gap / 2, y = e.y, q = 1.5, z = s.front(x, y), nx = -(s.front(x + q, y) - s.front(x - q, y)) / (2 * q), ny = (s.front(x, y + q) - s.front(x, y - q)) / (2 * q); return { x: (x - 50) * U, y: (low - y) * U, z: z * U, yaw: Math.atan(nx) * 0.75, pitch: -Math.atan(ny) * 0.75 } })
  const at = tall * 0.42, row = low - at / U, side = (d) => { let x = 50; while (x > -PAD && x < 100 + PAD && s.inside(x, row)) x += d; return Math.abs(x - 50) * U }
  const top = (q) => { let x = 100; while (x > 50 && !s.inside(x, low - tall * q / U)) x--; return (x - 50) * U }
  const b = { id, geometry: g, color: m.color, eyes, look: { scale: k, tilt: e.tilt || 0, ink: !!e.ink, kind: e.kind || 'open' }, tall, armY: at, left: side(-1), right: side(1), crownR: Math.max(...[0.7, 0.8, 0.9].map(top)), chest: s.front(50, Math.min(low - 6, e.y + 22)) * U, brow: s.front(50, Math.max(high + 8, e.y - 18)) * U, eyeY: (low - e.y) * U, eyeX: ((e.x ?? 50) - 50) * U }
  made.set(id, b); return b
}
