// The two places: an office cut open like a doll's house, and a classroom with a window in its back door.
import { THREE, Batch, Blobs, blobTexture, canvasTexture, clayMaterial, glossMaterial, picture, rng } from './kit.js'
import { W } from './words.js'

const SANS = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei",system-ui,sans-serif'
const basic = () => new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })
const line = (c, x, y, w, col, h = 10) => { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, h / 2); c.fill() }

/** What both rooms share: batches, lights that come on at night, a clock with the real time, a board with live counts. */
class Room {
  constructor(w, d) {
    this.w = w; this.d = d; this.group = new THREE.Group()
    this.b = new Batch(); this.gloss = new Batch(); this.glow = new Batch(); this.sky = new Batch(); this.blobs = new Blobs()
    this.blocks = []; this.desks = []; this.idle = []; this.queue = []; this.corner = []; this.pools = []; this.pics = []; this.panes = []; this.lamps = []
  }
  block(x0, z0, x1, z1) { this.blocks.push([Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)]) }
  pic(tex, w, h, x, y, z, ry = 0, o) { const p = picture(tex, w, h, o); p.position.set(x, y, z); p.rotation.y = ry; this.group.add(p); this.pics.push(p); return p }
  pool(x, z, r, color = '#FFC98A', y = 0.02) { this.pools.push([x, z, r, color, y]) }
  /** A window in the wall along x (`side` 'z') or along z (`side` 'x'), its centre at `at`. */
  window(side, at, y, w, h, frame = '#FFFFFF') {
    const f = this.b
    const put = (B, a, yy, ww, hh, dep, off, col, o) => side === 'z' ? B.box(a, yy, off, ww, hh, dep, col, o) : B.box(off, yy, a, dep, hh, ww, col, o)
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ toneMapped: false })); side === 'z' ? pane.position.set(at, y + h / 2, 0.014) : (pane.position.set(0.014, y + h / 2, at), pane.rotation.y = Math.PI / 2); const u = pane.geometry.attributes.uv, k = this.panes.length * 0.31 % 0.5; for (let i = 0; i < 4; i++) u.setX(i, k + u.getX(i) * 0.5); this.group.add(pane); this.panes.push(pane)
    put(f, at, y - 0.1, w + 0.24, 0.1, 0.24, 0.07, frame, { r: 0.03 }); put(f, at, y + h, w + 0.16, 0.08, 0.1, 0.03, frame, { r: 0.02 })
    for (const k of [-1, 0, 1]) put(f, at + k * w / 2, y, 0.07, h, 0.08, 0.03, frame, { r: 0.02 })
    put(f, at, y + h * 0.56, w, 0.05, 0.06, 0.03, frame, { r: 0.02 })
  }
  clock(x, y, z, ry, r = 0.3) {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry
    const b = new Batch(); b.cyl(0, -0.03, 0.03, r, 0.06, '#2D3550', { rx: Math.PI / 2 }); b.cyl(0, -0.03, 0.045, r * 0.86, 0.06, '#FFFDF6', { rx: Math.PI / 2 })
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; b.box(Math.sin(a) * r * 0.7, Math.cos(a) * r * 0.7 - 0.02, 0.08, 0.02, i % 3 ? 0.03 : 0.06, 0.01, '#2D3550', { r: 0.004, rz: -a }) }
    g.add(b.mesh())
    const hand = (len, wd, col) => { const p = new THREE.Group(); p.position.z = 0.09; const q = new Batch(); q.box(0, -0.02, 0, wd, len, 0.012, col, { r: 0.005 }); p.add(q.mesh(clayMaterial, { cast: false })); g.add(p); return p }
    this.hh = hand(r * 0.48, 0.035, '#2D3550'); this.mh = hand(r * 0.68, 0.025, '#E5533D'); this.group.add(g)
  }
  plant(x, z, s = 1, kind = 0) {
    const b = this.b; b.push(x, 0, z, x * 7, s)
    b.lathe([[0, 0], [0.15, 0], [0.2, 0.3], [0.22, 0.33], [0, 0.33]], 0, 0, 0, ['#F4F1EA', '#E98B6D', '#5B8DEF'][kind % 3]); b.cyl(0, 0.3, 0, 0.18, 0.04, '#6B4A36')
    if (kind === 1) { for (let i = 0; i < 3; i++) b.ball(Math.sin(i * 2.2) * 0.07, 0.52 + i * 0.17, Math.cos(i * 2.2) * 0.07, 0.24 - i * 0.045, ['#4FA564', '#5DB873', '#76CB86'][i]) }
    else for (let i = 0; i < 9; i++) { const a = i * 2.4, k = 0.35 + (i % 3) * 0.2; b.ball(Math.sin(a) * k * 0.45, 0.42 + (i % 4) * 0.14, Math.cos(a) * k * 0.45, 0.17, i % 2 ? '#4FA564' : '#68BE78', { s: [0.5, 1.35, 0.22], ry: a, rx: k }) }
    b.pop(); this.blobs.add(x, z, 0.75 * s, 0.75 * s); this.block(x - 0.18, z - 0.18, x + 0.18, z + 0.18)
  }
  finish() {
    const g = this.group
    g.add(this.b.mesh(), this.gloss.mesh(glossMaterial))
    this.glowMat = basic(); this.skyMat = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false })
    g.add(this.glow.mesh(this.glowMat, { cast: false, receive: false }), this.sky.mesh(this.skyMat, { cast: false, receive: false }), this.blobs.mesh())
    this.poolMats = this.pools.map(([x, z, r, color, y]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map: poolTexture(), color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, toneMapped: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.renderOrder = 2; g.add(m)
      // Light stops at the edge of the floor.
      const p = m.geometry.attributes.position, uv = m.geometry.attributes.uv; for (let i = 0; i < 4; i++) { const X = Math.min(this.w, Math.max(0, x + p.getX(i))) - x, Z = Math.min(this.d, Math.max(0, z - p.getY(i))) - z; p.setXY(i, X, -Z); uv.setXY(i, X / r / 2 + 0.5, 0.5 - Z / r / 2) }
      return m.material })
    return this
  }
  light(l) {
    if (l.mode !== this.mode) { this.mode = l.mode; for (const p of this.panes) { p.material.map = outside(l.mode); p.material.needsUpdate = true } }
    this.skyMat.color.set(l.window); this.glowMat.color.setScalar(l.lamp)
    for (const m of this.poolMats) m.opacity = l.pool
    for (const p of this.pics) if (p.material.isMeshBasicMaterial) p.material.opacity = l.sign
  }
  tick(t) {
    const now = this.time ? this.time() : new Date(), h = now.getHours() % 12 + now.getMinutes() / 60
    if (this.hh) { this.hh.rotation.z = -h * Math.PI / 6; this.mh.rotation.z = -now.getMinutes() * Math.PI / 30 }
    this.live?.(t)
  }
  dispose() { this.group.traverse(o => { o.geometry?.dispose(); if (o.material && o.material !== clayMaterial && o.material !== glossMaterial) { if (o.material.map && !Object.values(views).includes(o.material.map) && o.material.map !== poolTex && o.material.map !== blobTexture()) o.material.map.dispose(); o.material.dispose() } }) }
}
let poolTex = null
const poolTexture = () => poolTex || (poolTex = canvasTexture(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 2, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(0.4, 'rgba(255,255,255,.42)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128) }))

/** What is outside: a mild day, a low sun, or the lights of a town. One picture for each, shared by every window. */
const views = {}
function outside(mode) {
  return views[mode] || (views[mode] = canvasTexture(1024, 512, (c, w, h) => {
    const R = rng(23), sky = { day: ['#8FD0F5', '#DDF3FF'], dusk: ['#7D6BB5', '#FFB98A'], night: ['#141B45', '#3B4C97'] }[mode], g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, sky[0]); g.addColorStop(1, sky[1]); c.fillStyle = g; c.fillRect(0, 0, w, h)
    if (mode === 'night') { c.fillStyle = '#FFFFFF'; for (let i = 0; i < 90; i++) { c.globalAlpha = 0.25 + R() * 0.7; const r = R() * 2.4 + 0.8; c.beginPath(); c.arc(R() * w, R() * h * 0.62, r, 0, 7); c.fill() } c.globalAlpha = 1; for (const x of [260, 772]) { c.fillStyle = 'rgba(255,240,200,.16)'; c.beginPath(); c.arc(x, 130, 78, 0, 7); c.fill(); c.fillStyle = '#FFF3CF'; c.beginPath(); c.arc(x, 130, 46, 0, 7); c.fill(); c.fillStyle = '#1D2657'; c.beginPath(); c.arc(x + 22, 116, 40, 0, 7); c.fill() } }
    else { c.fillStyle = mode === 'day' ? 'rgba(255,255,255,.95)' : 'rgba(255,214,190,.75)'; for (let i = 0; i < 7; i++) { const x = i * 160 + R() * 60, y = 70 + R() * 150, s = 0.8 + R() * 0.7; for (const [a, b, r] of [[0, 0, 34], [38, -14, 44], [82, 0, 34], [40, 10, 40]]) { c.beginPath(); c.arc(x + a * s, y + b * s, r * s, 0, 7); c.fill() } } }
    for (const [far, base] of [[1, 0.62], [0, 0.74]]) for (let x = -20; x < w; x += 58 + R() * 40) { const bw = 52 + R() * 46, bh = h * (0.16 + R() * 0.2), y = h * base - bh * 0.5; c.fillStyle = { day: far ? '#A9CFE4' : '#7FB2D2', dusk: far ? '#8C6AA5' : '#5E4A86', night: far ? '#232E66' : '#161D49' }[mode]; c.beginPath(); c.roundRect(x, y, bw, h, 8); c.fill(); if (mode !== 'day') { for (let a = x + 9; a < x + bw - 12; a += 15) for (let b = y + 14; b < h; b += 20) if (R() < 0.42) { c.fillStyle = R() < 0.8 ? '#FFD88A' : '#BFE6FF'; c.fillRect(a, b, 7, 10) } } }
  }))
}

/** The laptop on a desk: a lit dot on its lid while somebody works there. */
function laptop(room, x, z, color) {
  const g = new THREE.Group(); g.position.set(x, 0, z)
  const b = new Batch(); b.box(0, 0.665, 0.47, 0.5, 0.025, 0.32, '#D5DAE6', { r: 0.01 }); b.box(0, 0.69, 0.45, 0.42, 0.006, 0.2, '#8D96AE', { r: 0.002 })
  g.add(b.mesh())
  const lid = new THREE.Group(); lid.position.set(0, 0.685, 0.63); const q = new Batch(); q.box(0, 0, 0, 0.5, 0.34, 0.022, '#E9ECF4', { r: 0.01 }); lid.add(q.mesh())
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.045, 20), new THREE.MeshBasicMaterial({ color, toneMapped: false })); dot.position.set(0, 0.18, 0.0125); lid.add(dot)
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.3), new THREE.MeshBasicMaterial({ color: '#BFE9FF', toneMapped: false })); scr.position.set(0, 0.17, -0.0125); scr.rotation.y = Math.PI; lid.add(scr)
  const wash = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.3), new THREE.MeshBasicMaterial({ map: poolTexture(), color: '#8FDBFF', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); wash.rotation.x = -Math.PI / 2; wash.position.set(0, 0.672, 0.35); wash.renderOrder = 2; g.add(wash)
  g.add(lid); room.group.add(g)
  let mode = '', open = 0, night = 0
  return {
    set(m, c) { mode = m; if (c) dot.material.color.set(m === 'error' ? '#FF5A4A' : c) },
    night(n) { night = n },
    tick(dt, t) { const want = mode === 'off' ? 1 : 0; open += (want - open) * (1 - Math.exp(-8 * dt)); lid.rotation.x = 0.28 - open * (Math.PI / 2 + 0.24); dot.visible = mode !== 'off'; scr.material.color.set(mode === 'error' ? (Math.sin(t * 9) > 0 ? '#FF6B57' : '#7A2A2A') : '#BFE9FF'); wash.material.opacity = (1 - open) * night * 0.4; wash.material.color.set(mode === 'error' ? '#FF6B57' : '#8FDBFF') },
  }
}

// =====================================================================================================================
export function office(seats) {
  const [cols, rows] = seats <= 9 ? [3, 3] : seats <= 12 ? [4, 3] : seats <= 16 ? [4, 4] : seats <= 20 ? [5, 4] : [6, 4]
  const L = 4.9, w = L + 0.5 + cols * 1.95 + 1.15, d = 1.2 + rows * 1.9 + 1.95, r = new Room(w, d), b = r.b, R = rng(7)
  r.id = 'office'; r.capacity = cols * rows; r.walls = 2.55

  // The slab, two floors, two walls.
  b.box(w / 2, -0.42, d / 2, w + 0.5, 0.3, d + 0.5, '#C9A67C', { r: 0.12 })
  b.box(w / 2, -0.14, d / 2, w + 0.3, 0.13, d + 0.3, '#F3E2C7', { r: 0.05 })
  const planks = ['#EBD3AE', '#E7CDA5', '#EFD9B7', '#E9D0AA']
  for (let i = 0; i < Math.ceil((w - L) / 0.62); i++) { const pw = Math.min(0.62, w - L - i * 0.62); if (pw > 0.05) b.box(L + i * 0.62 + pw / 2, -0.03, d / 2, pw - 0.012, 0.03, d, planks[i % 4], { r: 0.004, seg: 1 }) }
  b.box(L / 2, -0.03, d / 2, L, 0.03, d, '#B9DCCB', { r: 0.004, seg: 1 })
  const wall = '#F8EFE2', skirt = '#E6CFB0', H = r.walls
  b.box(w / 2, 0, -0.1, w + 0.2, H, 0.2, wall, { r: 0.04 }); b.box(-0.1, 0, d / 2, 0.2, H, d + 0.2, '#F2E4D3', { r: 0.04 })
  b.box(w / 2, 0, 0.02, w, 0.14, 0.05, skirt, { r: 0.015 }); b.box(0.02, 0, d / 2, 0.05, 0.14, d, skirt, { r: 0.015 })
  b.box(w / 2, H, -0.1, w + 0.26, 0.07, 0.26, '#FFFFFF', { r: 0.03 }); b.box(-0.1, H, d / 2, 0.26, 0.07, d + 0.26, '#FFFFFF', { r: 0.03 })

  // ---- desks ----
  const names = ['#FF7F6E', '#5B8DEF', '#3FBF9B', '#FFC53D', '#B57BEE']
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const x = L + 0.5 + 0.98 + i * 1.95, z = 1.2 + j * 1.9
    b.push(x, 0, z)
    b.box(0, 0.6, 0.68, 1.5, 0.065, 0.78, '#FFFFFF', { r: 0.03 }); b.box(0, 0.575, 0.68, 1.42, 0.03, 0.7, '#D9C3A2', { r: 0.01 })
    for (const s of [-1, 1]) b.box(s * 0.66, 0, 0.68, 0.07, 0.6, 0.66, '#DDB98A', { r: 0.02 })
    b.box(0.42, 0.18, 0.7, 0.36, 0.4, 0.55, ['#FFB7A8', '#A9C6FF', '#A8E0CB', '#FFE09A'][(i + j) % 4], { r: 0.03 }); b.box(0.42, 0.42, 0.985, 0.12, 0.03, 0.02, '#FFFFFF', { r: 0.008 })
    // chair
    b.cyl(0, 0.0, -0.04, 0.2, 0.035, '#454D66', { n: 5 }); b.cyl(0, 0.03, -0.04, 0.03, 0.3, '#8A93AB', { n: 8 }); b.box(0, 0.32, -0.02, 0.5, 0.085, 0.48, names[(i * 2 + j) % 5], { r: 0.04 }); b.box(0, 0.46, -0.29, 0.46, 0.42, 0.07, names[(i * 2 + j) % 5], { r: 0.035, rx: -0.1 })
    // what people keep on a desk
    const k = Math.floor(R() * 5)
    if (k === 0) { b.cyl(-0.55, 0.665, 0.72, 0.05, 0.1, '#FF7F6E', { rt: 0.06 }); b.cyl(-0.55, 0.75, 0.72, 0.05, 0.01, '#6B3F28') }
    if (k === 1) { b.cyl(-0.55, 0.665, 0.82, 0.06, 0.09, '#F4F1EA', { rt: 0.07 }); b.ball(-0.55, 0.82, 0.82, 0.09, '#68BE78'); b.ball(-0.5, 0.88, 0.8, 0.06, '#7FD166') }
    if (k === 2) for (let q = 0; q < 4; q++) b.box(-0.53 + (R() - 0.5) * 0.03, 0.665 + q * 0.035, 0.76, 0.25, 0.032, 0.2, names[q], { r: 0.008, ry: (R() - 0.5) * 0.4 })
    if (k === 3) { b.ball(-0.52, 0.74, 0.76, 0.075, '#FFD34D'); b.ball(-0.52, 0.84, 0.77, 0.052, '#FFD34D'); b.cone(-0.52, 0.825, 0.82, 0.02, 0.05, '#FF8A3D', { rx: Math.PI / 2, n: 8 }) }
    if (k === 4) { b.box(-0.5, 0.665, 0.8, 0.2, 0.2, 0.02, '#8A5A3B', { r: 0.008, rx: -0.25 }); b.box(-0.5, 0.685, 0.812, 0.15, 0.15, 0.01, '#A9D8FF', { r: 0.004, rx: -0.25 }) }
    b.pop()
    r.blobs.add(x, z + 0.68, 1.85, 1.15, 0.9).add(x, z - 0.05, 0.85, 0.85, 0.8)
    r.block(x - 0.75, z + 0.3, x + 0.75, z + 1.06)
    r.desks.push({ x, z, ry: 0, pose: 'type', seatH: 0.4, kind: 'desk', laptop: laptop(r, x, z, '#7FE0FF') })
    // a lamp over every other pair, lit at night
    if ((i + j) % 2 === 0) { b.cyl(x + 0.6, 0.665, z + 0.92, 0.075, 0.02, '#454D66'); b.cyl(x + 0.6, 0.68, z + 0.92, 0.012, 0.3, '#454D66', { n: 8 }); b.cone(x + 0.6, 0.94, z + 0.92, 0.12, 0.12, '#FFC53D'); r.glow.ball(x + 0.6, 0.95, z + 0.92, 0.05, '#FFE9B8'); r.pool(x + 0.4, z + 0.8, 0.8, '#FFB868', 0.671) }
  }
  r.pool(L + cols * 0.98, d * 0.45, 4.2, '#5A78D8')

  // ---- the slack-off quarter ----
  // coffee bar
  b.box(1.45, 0, 0.36, 2.1, 0.82, 0.55, '#FFFFFF', { r: 0.04 }); b.box(1.45, 0.82, 0.37, 2.2, 0.07, 0.65, '#C98E55', { r: 0.03 })
  for (let i = 0; i < 3; i++) b.box(0.78 + i * 0.67, 0.1, 0.645, 0.58, 0.62, 0.02, '#F0E6D6', { r: 0.01 })
  b.box(0.85, 0.89, 0.34, 0.46, 0.46, 0.38, '#E5533D', { r: 0.06 }); b.box(0.85, 1.0, 0.54, 0.3, 0.2, 0.03, '#2D3550', { r: 0.01 }); b.cyl(0.85, 0.89, 0.6, 0.12, 0.02, '#8A93AB'); b.cyl(0.85, 0.91, 0.6, 0.05, 0.09, '#FFFFFF', { rt: 0.06 }); r.glow.ball(1.0, 1.27, 0.535, 0.022, '#9BFF9B')
  for (let i = 0; i < 4; i++) b.cyl(1.35 + i * 0.16, 0.89, 0.3, 0.05, 0.1, ['#FFC53D', '#5B8DEF', '#FF7F6E', '#3FBF9B'][i], { rt: 0.06 })
  b.lathe([[0, 0], [0.18, 0], [0.24, 0.12], [0.2, 0.12], [0, 0.03]], 2.2, 0.89, 0.36, '#A9D8FF'); for (let i = 0; i < 4; i++) b.ball(2.2 + Math.cos(i * 1.7) * 0.09, 0.99, 0.36 + Math.sin(i * 1.7) * 0.09, 0.075, ['#FF6B57', '#FFC53D', '#8FD15C', '#FF9A3D'][i])
  r.blobs.add(1.45, 0.45, 2.7, 1.1); r.block(0.35, 0, 2.55, 0.7)
  r.idle.push({ x: 1.0, z: 1.22, ry: 0.55, pose: 'coffee', seatH: 0, order: 2 }, { x: 1.95, z: 1.28, ry: -0.2, pose: 'coffee', seatH: 0, order: 9 })
  // speaker
  b.box(3.6, 0, 0.42, 0.5, 0.95, 0.42, '#3B4360', { r: 0.05 }); for (const [y, q] of [[0.3, 0.17], [0.7, 0.1]]) { b.cyl(3.6, y - 0.02, 0.63, q, 0.03, '#8A93AB', { rx: Math.PI / 2 }); b.cyl(3.6, y - 0.02, 0.645, q * 0.55, 0.03, '#20263A', { rx: Math.PI / 2 }) }
  r.blobs.add(3.6, 0.45, 0.9, 0.8); r.block(3.35, 0, 3.85, 0.65)
  r.idle.push({ x: 3.55, z: 1.5, ry: 0.5, pose: 'dance', seatH: 0, order: 4 })
  // sofa + rug + low table
  b.cyl(2.05, -0.005, 3.75, 1.45, 0.02, '#F6D98F', { n: 40 }); b.cyl(2.05, 0.0, 3.75, 1.15, 0.022, '#FBE8B8', { n: 40 })
  b.push(0.62, 0, 3.75, Math.PI / 2)
  b.box(0, 0.08, 0, 2.6, 0.28, 0.86, '#4E7DD9', { r: 0.1 }); b.box(0, 0.2, -0.36, 2.6, 0.68, 0.26, '#4E7DD9', { r: 0.11 }); for (const s of [-1, 1]) b.box(s * 1.24, 0.14, 0.02, 0.24, 0.46, 0.86, '#436DC2', { r: 0.1 })
  for (const s of [-1, 0, 1]) b.box(s * 0.76, 0.3, 0.06, 0.74, 0.13, 0.66, '#6A95EA', { r: 0.06 }); b.box(0.92, 0.42, -0.12, 0.38, 0.36, 0.14, '#FFC53D', { r: 0.06, rx: -0.3, rz: 0.2 }); b.box(-0.95, 0.42, -0.12, 0.34, 0.34, 0.14, '#FF8E7D', { r: 0.06, rx: -0.3, rz: -0.25 })
  b.pop(); r.blobs.add(0.65, 3.75, 1.5, 3.1); r.block(0.1, 2.4, 1.1, 5.1)
  r.idle.push({ x: 0.72, z: 4.5, ry: Math.PI / 2, pose: 'nap', seatH: 0.38, order: 0 }, { x: 0.72, z: 3.0, ry: Math.PI / 2, pose: 'phone', seatH: 0.38, order: 6 }, { x: 0.72, z: 3.75, ry: Math.PI / 2, pose: 'nap', seatH: 0.38, order: 10 })
  b.cyl(1.95, 0.26, 3.85, 0.46, 0.05, '#FFFFFF', { n: 36 }); for (let i = 0; i < 3; i++) b.cyl(1.95 + Math.cos(i * 2.1) * 0.27, 0, 3.85 + Math.sin(i * 2.1) * 0.27, 0.025, 0.27, '#C98E55', { n: 8 })
  b.box(1.85, 0.31, 3.8, 0.42, 0.05, 0.42, '#D9A066', { r: 0.01, ry: 0.4 }); b.cyl(1.85, 0.35, 3.8, 0.17, 0.02, '#FFC857'); for (let i = 0; i < 5; i++) b.cyl(1.85 + Math.cos(i * 1.3) * 0.09, 0.365, 3.8 + Math.sin(i * 1.3) * 0.09, 0.028, 0.012, '#E5402F', { n: 10 }); b.cyl(2.2, 0.31, 4.0, 0.045, 0.14, '#FF6B57', { rt: 0.055 })
  r.blobs.add(1.95, 3.85, 1.2, 1.2); r.block(1.55, 3.45, 2.35, 4.25)
  // beanbag
  const bean = (x, z, c) => { b.ball(x, 0.2, z, 0.44, c, { s: [1, 0.62, 1] }); b.ball(x - 0.1, 0.42, z - 0.22, 0.3, c, { s: [1.1, 0.75, 0.7] }); r.blobs.add(x, z, 1.25, 1.25); r.block(x - 0.32, z - 0.32, x + 0.32, z + 0.32) }
  bean(2.75, 2.5, '#FF8E7D'); r.idle.push({ x: 2.75, z: 2.6, ry: 0.35, pose: 'phone', seatH: 0.34, order: 3 })
  // the pond: slacking off is "feeling for fish" in Chinese, so there is a pond to do it in
  const px = 3.55, pz = 5.3
  b.lathe([[0.72, 0], [0.98, 0], [1.02, 0.12], [0.98, 0.26], [0.86, 0.28], [0.78, 0.2], [0.76, 0.1]], px, 0, pz, '#5BB8E8', { n: 80 }); b.ring(px, 0.24, pz, 0.92, 0.075, '#FFFFFF', { rx: Math.PI / 2 }); for (let i = 0; i < 8; i++) b.ball(px + Math.cos(i * 0.785) * 0.99, 0.14, pz + Math.sin(i * 0.785) * 0.99, 0.055, i % 2 ? '#FF7F6E' : '#FFD34D', { s: [1, 1.4, 1] })
  r.gloss.cyl(px, 0.02, pz, 0.86, 0.15, '#7AD3F2', { n: 36 }); for (const [x, z, c] of [[-0.3, 0.3, '#68BE78'], [0.42, -0.2, '#7FD166']]) b.cyl(px + x, 0.172, pz + z, 0.15, 0.012, c, { n: 14 }); b.ball(px + 0.42, 0.21, pz - 0.2, 0.05, '#FF9CB5')
  r.blobs.add(px, pz, 2.7, 2.7); r.block(px - 0.9, pz - 0.9, px + 0.9, pz + 0.9)
  const stool = (x, z) => { b.cyl(x, 0.28, z, 0.2, 0.07, '#C98E55'); for (let i = 0; i < 3; i++) b.cyl(x + Math.cos(i * 2.1) * 0.12, 0, z + Math.sin(i * 2.1) * 0.12, 0.022, 0.29, '#A8733F', { n: 6 }); r.blobs.add(x, z, 0.7, 0.7) }
  stool(px - 0.35, pz - 1.3); stool(px - 1.35, pz - 0.15)
  r.idle.push({ x: px - 0.35, z: pz - 1.3, ry: 0.2, pose: 'fish', seatH: 0.35, order: 1 }, { x: px - 1.35, z: pz - 0.15, ry: 1.45, pose: 'fish', seatH: 0.35, order: 5 })
  r.fish = [0, 1, 2].map(i => { const f = new Batch(); f.ball(0, 0, 0, 0.09, ['#FF7F3D', '#FFFFFF', '#FFC53D'][i], { s: [0.55, 0.5, 1.3] }); f.cone(0, -0.04, -0.15, 0.06, 0.09, ['#FF7F3D', '#FF7F3D', '#FFC53D'][i], { rx: Math.PI / 2, n: 4 }); const m = f.mesh(); r.group.add(m); return m })
  // table tennis
  const ty = d - 1.75; b.box(2.35, 0.56, ty, 1.95, 0.06, 1.08, '#2FA37C', { r: 0.015 }); b.box(2.35, 0.617, ty, 1.95, 0.006, 0.03, '#FFFFFF', { r: 0.002 }); b.box(2.35, 0.617, ty, 0.012, 0.14, 1.16, '#FFFFFF', { r: 0.004 }); for (const s of [-1, 1]) for (const q of [-1, 1]) b.box(2.35 + s * 0.8, 0, ty + q * 0.42, 0.06, 0.56, 0.06, '#3B4360', { r: 0.02 })
  r.blobs.add(2.35, ty, 2.5, 1.6); r.block(1.35, ty - 0.55, 3.35, ty + 0.55)
  r.idle.push({ x: 0.95, z: ty, ry: Math.PI / 2, pose: 'pong', seatH: 0, order: 7, tag: 'pongA' }, { x: 3.75, z: ty, ry: -Math.PI / 2, pose: 'pong', seatH: 0, order: 8, tag: 'pongB' })
  r.ball = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.5 })); r.ball.castShadow = true; r.group.add(r.ball)
  r.idle.sort((p, q) => p.order - q.order)
  // floor lamp by the sofa
  b.cyl(0.5, 0, 2.05, 0.16, 0.03, '#454D66'); b.cyl(0.5, 0.02, 2.05, 0.02, 1.35, '#454D66', { n: 8 }); r.glow.cyl(0.5, 1.33, 2.05, 0.24, 0.3, '#FFDFA0', { rt: 0.15 }); r.pool(1.0, 2.5, 2.4, '#FFAE5C'); r.block(0.3, 1.9, 0.7, 2.2)
  r.pool(px, pz, 1.7, '#4FC3FF', 0.19)
  r.plant(4.55, 0.45, 1.05, 1); r.plant(0.5, 5.6, 1.05, 0); r.plant(4.55, d - 0.55, 1.0, 2)

  // ---- the boss's desk, front and nearest you; the ones who need a yes queue here ----
  const bx = w - 1.55, bz = d - 1.02
  b.box(bx, 0, bz, 0.8, 0.72, 1.5, '#8A5638', { r: 0.05 }); b.box(bx, 0.72, bz, 0.96, 0.08, 1.7, '#A66B45', { r: 0.03 }); b.box(bx - 0.41, 0.12, bz, 0.02, 0.48, 1.2, '#75472D', { r: 0.008 })
  b.box(bx + 0.85, 0.36, bz, 0.62, 0.14, 0.66, '#2D3550', { r: 0.06 }); b.box(bx + 1.12, 0.42, bz, 0.14, 1.0, 0.68, '#2D3550', { r: 0.06 }); b.cyl(bx + 0.85, 0, bz, 0.05, 0.38, '#8A93AB'); b.cyl(bx + 0.85, 0, bz, 0.26, 0.05, '#454D66', { n: 6 }); b.ball(bx + 1.12, 1.47, bz, 0.07, '#FFC53D')
  for (let i = 0; i < 6; i++) b.box(bx + 0.05 + (R() - 0.5) * 0.04, 0.8 + i * 0.022, bz - 0.5, 0.3, 0.02, 0.4, i % 3 ? '#FFFFFF' : '#FFF3C9', { r: 0.004, ry: (R() - 0.5) * 0.35 })
  b.cyl(bx - 0.1, 0.8, bz + 0.45, 0.07, 0.03, '#2D3550'); b.cyl(bx - 0.1, 0.83, bz + 0.45, 0.035, 0.14, '#E5402F'); b.ball(bx - 0.1, 0.99, bz + 0.45, 0.05, '#E5402F')
  r.pic(canvasTexture(256, 96, (c) => { c.fillStyle = '#2D3550'; c.beginPath(); c.roundRect(4, 4, 248, 88, 14); c.fill(); c.fillStyle = '#FFD98A'; c.font = `700 50px ${SANS}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(W('bossPlate'), 128, 51) }), 0.6, 0.225, bx - 0.36, 0.93, bz + 0.02, -Math.PI / 2 + 0.0).rotation.set(0, -Math.PI / 2, 0)
  // the same plate turned to the camera
  r.pic(canvasTexture(256, 96, (c) => { c.fillStyle = '#2D3550'; c.beginPath(); c.roundRect(4, 4, 248, 88, 14); c.fill(); c.fillStyle = '#FFD98A'; c.font = `700 50px ${SANS}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(W('bossPlate'), 128, 51) }), 0.66, 0.25, bx, 0.44, bz + 0.756, 0)
  r.blobs.add(bx + 0.2, bz, 2.6, 2.3); r.block(bx - 0.48, bz - 0.85, bx + 1.3, bz + 0.85); r.pool(bx - 0.6, bz, 2.6, '#FFAE5C')
  b.box(bx - 2.6, -0.002, bz, 4.2, 0.016, 0.95, '#E5533D', { r: 0.006 }); b.box(bx - 2.6, 0.0, bz, 4.0, 0.018, 0.78, '#F0745F', { r: 0.006 })
  const qn = Math.min(7, Math.floor((bx - 1.1 - L - 0.2) / 0.98)); for (let i = 0; i < qn; i++) r.queue.push({ x: bx - 1.0 - i * 0.98, z: bz, ry: Math.PI / 2 - 0.35, pose: 'queue', seatH: 0, kind: 'queue' })

  // ---- walls ----
  r.window('z', L + 1.5, 1.05, 1.7, 1.1); r.window('z', L + 1.5 + (cols - 1.05) * 1.95, 1.05, 1.5, 1.1); r.window('x', 3.75, 1.15, 2.2, 1.05)
  r.clock(L + 1.5 + (cols - 1.05) * 0.975, 1.85, 0.02, 0, 0.29)
  // live board over the coffee bar
  r.board = canvasTexture(512, 288, () => {}); r.pic(r.board, 1.75, 0.985, 1.5, 1.95, 0.035, 0); b.box(1.5, 1.42, 0.0, 1.87, 1.09, 0.05, '#C98E55', { r: 0.03 })
  r.counts = (n) => r.board.redraw((c) => {
    c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, 512, 288); c.fillStyle = '#2D3550'; c.font = `700 40px ${SANS}`; c.textBaseline = 'middle'; c.fillText(W('boardTitle'), 30, 48); line(c, 30, 80, 452, '#E3E7F0', 5)
    const rowsOf = [[W('work'), n.running, '#3FA7F0'], [W('wait'), n.waiting, '#FFB020'], [W('slack'), n.idle, '#43B97F']]
    rowsOf.forEach(([t, v, col], i) => { const y = 122 + i * 62; c.fillStyle = col; c.beginPath(); c.arc(46, y, 13, 0, 7); c.fill(); c.fillStyle = '#3B4360'; c.font = `600 34px ${SANS}`; c.fillText(t, 76, y + 2); c.textAlign = 'right'; c.font = `800 46px ${SANS}`; c.fillStyle = col; c.fillText(String(v), 478, y + 2); c.textAlign = 'left' })
  })
  // poster and neon on the lounge wall
  r.pic(canvasTexture(300, 400, (c) => { c.fillStyle = '#FFC53D'; c.fillRect(0, 0, 300, 400); c.fillStyle = '#E5533D'; c.beginPath(); c.arc(150, 150, 86, 0, 7); c.fill(); c.fillStyle = '#FFFFFF'; c.beginPath(); c.moveTo(118, 100); c.lineTo(208, 150); c.lineTo(118, 200); c.fill(); c.fillStyle = '#2D3550'; c.textAlign = 'center'; c.font = `800 44px ${SANS}`; W('poster').split('\n').forEach((s, i) => c.fillText(s, 150, 298 + i * 54)) }), 0.72, 0.96, 0.03, 1.72, 5.75, Math.PI / 2); b.box(0.0, 1.2, 5.75, 0.04, 1.04, 0.8, '#FFFFFF', { r: 0.012 })
  r.pic(canvasTexture(640, 180, (c) => { c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 96px ${SANS}`; c.shadowColor = '#FF4FA0'; c.shadowBlur = 34; c.fillStyle = '#FFD9EC'; for (let i = 0; i < 3; i++) c.fillText(W('neon'), 320, 92) }), 1.9, 0.534, 0.05, 2.08, d - 1.75, Math.PI / 2, { glow: true }); r.pool(0.9, d - 1.75, 1.6, '#FF5FA8')
  // door
  const dx = w - 0.72
  b.box(dx, 0, 0.02, 1.06, 2.0, 0.07, '#FFFFFF', { r: 0.02 }); r.door = new THREE.Group(); r.door.position.set(dx + 0.45, 0, 0.07); const dl = new Batch(); dl.box(-0.45, 0.02, 0, 0.9, 1.9, 0.06, '#5B8DEF', { r: 0.02 }); dl.box(-0.45, 1.05, 0.03, 0.5, 0.6, 0.02, '#CFE6FF', { r: 0.02 }); dl.ball(-0.8, 0.95, 0.06, 0.045, '#FFC53D'); r.door.add(dl.mesh()); r.group.add(r.door)
  b.box(dx, 2.12, 0.03, 0.66, 0.24, 0.05, '#2FA37C', { r: 0.03 }); r.pic(canvasTexture(256, 92, (c) => { c.fillStyle = '#FFFFFF'; c.font = `800 52px ${SANS}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(W('exit'), 128, 48) }), 0.6, 0.216, dx, 2.24, 0.06, 0)
  r.enter = { x: dx, z: 0.55 }

  // The boss walks in, down the aisle, along the front, and out again.
  const front = d - 2.08; r.bossRoute = [[dx, 0.5], [dx - 0.05, front], [L + 1.2, front], [L + 1.2, front], [dx - 0.05, front], [dx, 0.4]]
  r.bossTimes = [0.5, 2.6, 5.2, 7.2, 9.4, 11.2]
  r.alert = [0.35, 10.2]; r.bossLen = 11.6
  r.bossShow = (boss, tau) => {
    const T = r.bossTimes, P = r.bossRoute; boss.group.scale.setScalar(1.12); boss.group.visible = tau > 0.3 && tau < T[5]
    let i = 0; while (i < 4 && tau > T[i + 1]) i++
    const k = Math.min(1, Math.max(0, (tau - T[i]) / (T[i + 1] - T[i]))), a = P[i], c = P[i + 1]
    boss.group.position.set(a[0] + (c[0] - a[0]) * k, 0, a[1] + (c[1] - a[1]) * k); boss.moving = i !== 2 && tau > T[0]
    const want = i === 2 ? (tau < T[2] + 0.85 ? Math.PI * 0.92 : 0.6) : Math.atan2(c[0] - a[0], c[1] - a[1]); let q = want - boss.group.rotation.y; q = Math.atan2(Math.sin(q), Math.cos(q)); boss.group.rotation.y += q * 0.16
    r.doorTo = tau < 1.6 || (tau > 9.8 && tau < T[5] + 0.1) ? 1 : 0
  }
  // [in from, in by, out from, out by, x, y, z, zoom] — a clip opens on the ones slacking off, then finds the boss.
  r.shots = [[-9, -8, 0.7, 1.9, 2.5, 0.7, 3.4, 2.1], [4.7, 5.8, 7.2, 8.4, L + 1.6, 1.0, front - 0.6, 1.75]]
  r.doorTo = 0
  r.live = (t) => {
    r.door.rotation.y += (r.doorTo * 1.5 - r.door.rotation.y) * 0.12
    r.fish.forEach((f, i) => { const a = t * (0.5 + i * 0.17) + i * 2.1, q = 0.5 - i * 0.1; f.position.set(px + Math.cos(a) * q, 0.165, pz + Math.sin(a) * q); f.rotation.y = -a; f.rotation.z = Math.sin(t * 8 + i) * 0.1 })
    const A = r.idle.find(s => s.tag === 'pongA')?.by, B = r.idle.find(s => s.tag === 'pongB')?.by; r.ball.visible = !!(A || B)
    if (A && B) { const s = Math.sin(t * 5.2), k = s; r.ball.position.set(2.35 + k * 1.05, 0.72 + Math.abs(Math.cos(t * 5.2)) * 0.34, ty + Math.sin(t * 1.3) * 0.22) } else { const x = A ? 1.32 : 3.38; r.ball.position.set(x, 0.86 + Math.abs(Math.sin(t * 5.2)) * 0.4, ty + 0.05) }
  }
  r.lamps = [[1.0, 1.9, 2.6], [bx - 0.4, 2.0, bz - 0.4], [L + cols * 1.0, 2.4, d * 0.42]]
  r.pretend = 'desk'
  return r.finish()
}

// =====================================================================================================================
export function classroom(seats) {
  const [cols, rows] = seats <= 9 ? [3, 3] : seats <= 12 ? [4, 3] : seats <= 16 ? [4, 4] : seats <= 20 ? [5, 4] : [6, 4]
  const w = 1.15 + cols * 1.85 + 0.55, d = 2.0 + rows * 1.72 + 1.75, r = new Room(w, d), b = r.b, R = rng(11)
  r.id = 'classroom'; r.capacity = cols * rows; r.walls = 2.75; r.scarves = true
  b.box(w / 2, -0.42, d / 2, w + 0.5, 0.3, d + 0.5, '#8FA79B', { r: 0.12 }); b.box(w / 2, -0.14, d / 2, w + 0.3, 0.13, d + 0.3, '#E9EDE4', { r: 0.05 })
  const tiles = ['#E4E1D3', '#DAD8C8']; const n = Math.ceil(w / 0.9), m = Math.ceil(d / 0.9)
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const tw = Math.min(0.9, w - i * 0.9), td = Math.min(0.9, d - j * 0.9); b.box(i * 0.9 + tw / 2, -0.03, j * 0.9 + td / 2, tw - 0.012, 0.03, td - 0.012, tiles[(i + j) % 2], { r: 0.004, seg: 1 }) }
  const H = r.walls, up = '#FBF8F0', low = '#8CC7AE'
  // back wall
  b.box(w / 2, 0, -0.1, w + 0.2, H, 0.2, up, { r: 0.04 }); b.box(w / 2, 0, 0.012, w, 0.95, 0.03, low, { r: 0.008 }); b.box(w / 2, 0.95, 0.02, w, 0.05, 0.05, '#5FA58A', { r: 0.01 })
  b.box(w / 2, H, -0.1, w + 0.26, 0.07, 0.26, '#FFFFFF', { r: 0.03 })
  // side wall, with the back door cut out of it
  const dz = 1.05, dw = 1.2, dh = 2.15, z0 = dz - dw / 2, z1 = dz + dw / 2
  const side = (za, zb, y, h, col, x = -0.1, t = 0.2) => b.box(x, y, (za + zb) / 2, t, h, zb - za, col, { r: 0.02 })
  side(-0.1, z0, 0, H, up); side(z1, d + 0.1, 0, H, up); side(z0, z1, dh, H - dh, up); side(z1 + 0.06, d, 0, 0.95, low, 0.012, 0.03); side(z1 + 0.06, d, 0.95, 0.05, '#5FA58A', 0.02, 0.05); side(0, z0 - 0.06, 0, 0.95, low, 0.012, 0.03)
  b.box(-0.1, H, d / 2, 0.26, 0.07, d + 0.26, '#FFFFFF', { r: 0.03 })
  // the door itself: a wooden leaf with THE window in it
  const wood = '#C98A4B', leaf = (za, zb, y, h, col = wood, t = 0.09, x = -0.05) => b.box(x, y, (za + zb) / 2, t, h, zb - za, col, { r: 0.015 })
  leaf(z0, z1, 0, 1.12); leaf(z0, z1, 1.86, dh - 1.86); leaf(z0, z0 + 0.17, 1.1, 0.8); leaf(z1 - 0.17, z1, 1.1, 0.8); leaf(z0 + 0.13, z1 - 0.13, 1.09, 0.06, '#8F5D2F', 0.13); leaf(z0 + 0.13, z1 - 0.13, 1.84, 0.06, '#8F5D2F', 0.13); leaf(z0 + 0.13, z0 + 0.19, 1.09, 0.8, '#8F5D2F', 0.13); leaf(z1 - 0.19, z1 - 0.13, 1.09, 0.8, '#8F5D2F', 0.13)
  for (const [a, h0, h1] of [[z0 - 0.04, 0, dh], [z1 + 0.04, 0, dh]]) b.box(0.0, h0, a, 0.24, h1, 0.09, '#FFFFFF', { r: 0.02 }); b.box(0, dh, dz, 0.24, 0.09, dw + 0.17, '#FFFFFF', { r: 0.02 }); b.ball(0.03, 1.0, z1 - 0.12, 0.05, '#FFC53D'); leaf(z0 + 0.2, z1 - 0.2, 0.3, 0.55, '#B67A3E', 0.02, 0.0)
  // the corridor behind it
  const hall = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.75), new THREE.MeshBasicMaterial({ color: '#7F93B8', toneMapped: false })); hall.position.set(-0.95, 0.9, 0.2); hall.rotation.y = Math.PI / 2; r.group.add(hall); r.hall = hall
  r.enter = { x: 0.65, z: dz }

  const colours = ['#FF7F6E', '#5B8DEF', '#3FBF9B', '#FFC53D', '#B57BEE']
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const x = 1.15 + 0.92 + i * 1.85, z = 2.05 + j * 1.72
    b.push(x, 0, z)
    b.box(0, 0.6, 0.62, 1.16, 0.055, 0.62, '#E8B777', { r: 0.02 }); b.box(0, 0.46, 0.62, 1.08, 0.14, 0.54, '#D19D5D', { r: 0.015 }); for (const s of [-1, 1]) for (const q of [-1, 1]) b.cyl(s * 0.5, 0, 0.62 + q * 0.24, 0.028, 0.48, '#7C8AA3', { n: 8 })
    b.box(0, 0.34, -0.02, 0.5, 0.05, 0.42, '#E8B777', { r: 0.02 }); b.box(0, 0.56, -0.25, 0.48, 0.24, 0.045, '#E8B777', { r: 0.02, rx: -0.08 }); for (const s of [-1, 1]) { b.cyl(s * 0.2, 0, 0.13, 0.022, 0.35, '#7C8AA3', { n: 8 }); b.cyl(s * 0.2, 0, -0.22, 0.022, 0.6, '#7C8AA3', { n: 8 }) }
    // schoolbag on the side hook, books, a pencil case
    const c = colours[(i * 2 + j) % 5]; b.box(0.66, 0.14, 0.6, 0.16, 0.4, 0.34, c, { r: 0.06 }); b.box(0.75, 0.2, 0.6, 0.05, 0.18, 0.24, colours[(i + j + 2) % 5], { r: 0.02 })
    for (let q = 0, k = 1 + Math.floor(R() * 4); q < k; q++) b.box(-0.42 + (R() - 0.5) * 0.03, 0.655 + q * 0.04, 0.66, 0.24, 0.037, 0.31, colours[(q + i) % 5], { r: 0.008, ry: (R() - 0.5) * 0.3 })
    b.box(0.4, 0.655, 0.78, 0.26, 0.05, 0.09, colours[(j + 3 + i) % 5], { r: 0.022 })
    b.box(0.03, 0.655, 0.52, 0.42, 0.012, 0.3, '#FFFFFF', { r: 0.004 }); for (let q = 0; q < 3; q++) b.box(0.0, 0.667, 0.44 + q * 0.07, 0.3, 0.003, 0.014, '#A9B6D6', { r: 0.001 })
    b.pop()
    r.blobs.add(x, z + 0.62, 1.5, 1.0, 0.8).add(x, z, 0.8, 0.8, 0.7)
    r.block(x - 0.58, z + 0.3, x + 0.62, z + 0.93)
    r.desks.push({ x, z, ry: 0, pose: 'write', seatH: 0.38, kind: 'desk' })
  }
  for (let i = 0; i < 6; i++) if (1.95 + i * 0.85 < w - 0.5) r.corner.push({ x: 1.95 + i * 0.85, z: 0.5, ry: 0.15, pose: 'punish', seatH: 0, kind: 'corner' })

  // the teacher's desk, front and nearest you
  const tx = w / 2 + 0.2, tz = d - 0.85
  b.box(tx, 0, tz, 1.7, 0.78, 0.66, '#B67A3E', { r: 0.03 }); b.box(tx, 0.78, tz, 1.86, 0.07, 0.8, '#D19D5D', { r: 0.03 }); b.box(tx, -0.01, tz, 3.4, 0.07, 1.45, '#D9BE93', { r: 0.02 })
  for (let i = 0; i < 9; i++) b.box(tx - 0.55 + (R() - 0.5) * 0.04, 0.85 + i * 0.024, tz, 0.4, 0.022, 0.3, i % 4 === 1 ? '#FFD98A' : '#FFFFFF', { r: 0.004, ry: (R() - 0.5) * 0.4 })
  b.ball(tx + 0.05, 0.94, tz + 0.1, 0.095, '#E5402F'); b.cyl(tx + 0.05, 1.02, tz + 0.1, 0.01, 0.06, '#6B4A36', { n: 6 }); b.ball(tx + 0.09, 1.06, tz + 0.1, 0.04, '#68BE78', { s: [1.2, 0.4, 0.7] })
  b.cyl(tx + 0.55, 0.85, tz - 0.05, 0.08, 0.17, '#5B8DEF', { rt: 0.095 }); for (let i = 0; i < 6; i++) { const a = i * 1.05; b.cyl(tx + 0.55 + Math.cos(a) * 0.05, 1.0, tz - 0.05 + Math.sin(a) * 0.05, 0.009, 0.16, '#4FA564', { n: 6 }); b.ball(tx + 0.55 + Math.cos(a) * 0.1, 1.19 + (i % 2) * 0.05, tz - 0.05 + Math.sin(a) * 0.1, 0.06, ['#FF9CB5', '#FFD34D', '#FFFFFF'][i % 3]) }
  r.pic(canvasTexture(420, 130, (c) => { c.fillStyle = '#FFFFFF'; c.beginPath(); c.roundRect(4, 4, 412, 122, 16); c.fill(); c.fillStyle = '#C0392B'; c.font = `800 60px ${SANS}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(W('teacherPlate'), 210, 68) }), 0.9, 0.28, tx, 0.42, tz + 0.336, 0)
  r.blobs.add(tx, tz, 2.6, 1.5); r.block(tx - 0.95, tz - 0.42, tx + 0.95, tz + 0.42); r.pool(tx, tz - 0.4, 2.4, '#FFC98A')

  // back wall: the class board, live; a slogan; the clock
  const bw = Math.min(4.4, w - 3.0), bcx = Math.min(w / 2 + 0.55, w - bw / 2 - 0.4)
  b.box(bcx, 1.12, 0.03, bw + 0.14, 1.12, 0.05, '#B67A3E', { r: 0.02 }); r.board = canvasTexture(1024, Math.round(1024 / bw), () => {}); const bh = 1.0
  r.pic(r.board, bw, bh, bcx, 1.68, 0.062, 0); b.box(bcx, 1.08, 0.09, bw, 0.04, 0.12, '#D19D5D', { r: 0.01 })
  r.counts = (q) => r.board.redraw((c, W0, H0) => {
    c.fillStyle = '#2E5A4B'; c.fillRect(0, 0, W0, H0); c.globalAlpha = 0.06; c.fillStyle = '#fff'; for (let i = 0; i < 40; i++) c.fillRect((i * 137) % W0, (i * 61) % H0, 150, 5); c.globalAlpha = 1
    const k = H0 / 233; c.textBaseline = 'middle'; c.font = `800 ${46 * k}px ${SANS}`; c.fillStyle = '#FFE27A'; c.fillText(W('classBoard'), 34 * k, 48 * k)
    c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 3 * k; c.setLineDash([10 * k, 9 * k]); c.beginPath(); c.moveTo(34 * k, 86 * k); c.lineTo(W0 - 34 * k, 86 * k); c.stroke(); c.setLineDash([])
    const col = [[W('cWork'), q.running, '#9BE3FF'], [W('cWait'), q.waiting, '#FFD37A'], [W('cSlack'), q.idle, '#A9F0B5'], [W('cErr'), q.error, '#FFA79B']], step = (W0 - 60 * k) / 4
    col.forEach(([t, v, cc], i) => { const x = 30 * k + step * (i + 0.5); c.textAlign = 'center'; c.fillStyle = cc; c.font = `800 ${70 * k}px ${SANS}`; c.fillText(String(v), x, 136 * k); c.font = `600 ${27 * k}px ${SANS}`; c.fillStyle = '#F3FBF5'; c.fillText(t, x, 196 * k) }); c.textAlign = 'left'
  })
  const slogan = W('slogan'), sw = Math.min(bw, 3.6); r.pic(canvasTexture(1024, 120, (c) => { c.fillStyle = '#D9382A'; c.beginPath(); c.roundRect(2, 2, 1020, 116, 12); c.fill(); c.fillStyle = '#FFE27A'; c.font = `800 66px ${SANS}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(slogan, 512, 64) }), sw, sw * 0.117, bcx, 2.45, 0.04, 0)
  r.clock(Math.max(0.75, bcx - bw / 2 - 0.55), 2.15, 0.02, 0, 0.27)
  // side wall windows, a broom corner, plants
  for (let z = 2.9; z < d - 0.7; z += 2.05) r.window('x', z, 1.25, 1.5, 1.05)
  r.pool(1.4, d / 2, 3.2, '#5A78D8'); r.pool(w * 0.65, d * 0.5, 3.8, '#FFC98A')
  r.plant(w - 0.4, 0.42, 1.0, 1); r.plant(0.5, d - 0.5, 1.05, 0); r.plant(w - 0.45, d - 0.5, 0.95, 2)
  b.cyl(0.42, 0, 2.05, 0.15, 0.32, '#5B8DEF', { rt: 0.18 }); b.cyl(0.24, 0.05, 2.32, 0.018, 1.1, '#D19D5D', { n: 6, rz: 0.08 }); b.box(0.28, 0, 2.32, 0.1, 0.22, 0.34, '#FFC53D', { r: 0.03 }); r.block(0.1, 1.85, 0.6, 2.5)

  // The teacher's face comes up in the back-door window.
  r.alert = [0.85, 6.6]; r.bossLen = 7.4
  r.bossShow = (boss, tau) => {
    const up = Math.min(1, Math.max(0, (tau - 0.3) / 0.55)), down = Math.min(1, Math.max(0, (tau - 6.6) / 0.5)), k = (1 - (1 - up) ** 3) * (1 - down ** 2)
    boss.group.visible = k > 0.001; boss.moving = false; boss.group.scale.setScalar(0.7); boss.group.position.set(-0.52, -1.0 + k * 1.14, dz - 0.5 + Math.sin(tau * 1.3) * 0.07); boss.group.rotation.y = Math.PI / 4 + Math.sin(tau * 1.7) * 0.12
  }
  r.shots = [[-9, -8, -0.2, 0.0, w * 0.45, 0.6, d * 0.5, 1.6], [0.15, 0.9, 3.4, 4.4, 0.4, 1.3, dz + 0.5, 2.7]]
  r.lamps = [[tx, 2.2, tz - 0.8], [w * 0.55, 2.6, d * 0.42]]
  r.pretend = 'seat'
  r.idlePoses = ['napDesk', 'comic', 'phone', 'chat', 'napDesk', 'comic']
  const base = r.light; r.light = function (l) { base.call(this, l); hall.material.color.set(l.hall) }
  return r.finish()
}
