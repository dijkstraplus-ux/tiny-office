// The little workers. Every session is one of them; its key decides what it looks like, so it is the same one tomorrow.
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { U, bodyOf, faceOf } from './body.js'
import { THREE, Batch, blobTexture, clayMaterial, clamp, eyeInk, eyeWhite, glossMaterial, hash, rng, toyMaterial } from './kit.js'

/** What each agent wears. Colours only — no logos. */
export const AGENTS = {
  claude: ['Claude', '#E2795A'], codex: ['Codex', '#2FA37C'], antigravity: ['Antigravity', '#4F86F7'], gemini: ['Gemini', '#4F86F7'],
  cursor: ['Cursor', '#6E7687'], grok: ['Grok', '#3E4354'], qwen: ['Qwen', '#7A5CF0'], kimi: ['Kimi', '#2D9CDB'], opencode: ['OpenCode', '#E9A93A'],
  zcode: ['ZCode', '#27A9B8'], dsh: ['DeepSeek', '#4B66F0'], deepseek: ['DeepSeek', '#4B66F0'], pi: ['Pi', '#E56BA0'], copilot: ['Copilot', '#8A63D2'],
}
const SPARE = ['#E56BA0', '#27A9B8', '#E9A93A', '#7A5CF0', '#5FA845', '#D9566B']
export function agentLook(id) {
  const k = String(id || '').toLowerCase()
  if (AGENTS[k]) return { name: AGENTS[k][0], color: AGENTS[k][1] }
  return { name: k ? k[0].toUpperCase() + k.slice(1) : 'Agent', color: SPARE[hash(k) % SPARE.length] }
}

// ---- eyes: the family's own pair, raised and glossy, and what they do when something happens ---------------------------
const pillGeo = (w, h) => { const r = Math.min(w, h) / 2, g = new THREE.CapsuleGeometry(r, Math.max(0.01, Math.max(w, h) - r * 2), 8, 20); if (w > h) g.rotateZ(Math.PI / 2); return g }
const stroke = (pts, r) => { const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], 0)), false, 'catmullrom', 0.5), ends = [pts[0], pts[pts.length - 1]].map(p => new THREE.SphereGeometry(r, 14, 10).translate(p[0], p[1], 0)); return mergeGeometries([new THREE.TubeGeometry(curve, 24, r, 12), ...ends]) }
const arcPts = (r, a, b, dy) => Array.from({ length: 9 }, (_, i) => { const t = (a + (b - a) * i / 8) * Math.PI; return [Math.cos(t) * r, Math.sin(t) * r + dy] })
const SHAPES = {
  open: () => pillGeo(11.4, 20.4), round: () => new THREE.SphereGeometry(6.9, 24, 18), dash: () => pillGeo(14, 5.4),
  happy: () => stroke(arcPts(6.8, 0.1, 0.9, -3.4), 2.35), sleep: () => stroke(arcPts(6.8, 1.12, 1.88, 3.4), 2.35),
  cross: () => mergeGeometries([1, -1].map(d => pillGeo(5, 17).rotateZ(d * Math.PI / 4))),
  squeezeL: () => mergeGeometries([stroke([[-4.6, 5.4], [0, 2.9], [4.4, 0.2]], 2.3), stroke([[4.4, -0.2], [0, -2.9], [-4.6, -5.4]], 2.3)]),
  squeezeR: () => mergeGeometries([stroke([[4.6, 5.4], [0, 2.9], [-4.4, 0.2]], 2.3), stroke([[-4.4, -0.2], [0, -2.9], [4.6, -5.4]], 2.3)]),
}
const shapes = {}
const shape = (n) => shapes[n] || (shapes[n] = SHAPES[n]().scale(U, U, U * 0.5))
/** A look: its shape, where it glances (grid units), how big and how open. */
const LOOKS = {
  focus: { s: 'open' }, chill: { s: 'open', open: 0.86 }, look: { s: 'open', gx: 4.5 }, lookL: { s: 'open', gx: -4.5 }, wow: { s: 'open', k: 1.24 }, plead: { s: 'open', k: 1.16, gy: 2.5 },
  happy: { s: 'happy' }, game: { s: 'happy' }, sleep: { s: 'sleep' }, cross: { s: 'cross' }, sweat: { s: 'squeeze' },
}

// ---- shared props a worker may hold --------------------------------------------------------------------------------
const props = {}
function prop(name) {
  if (!props[name]) {
    const b = new Batch()
    if (name === 'paper') { b.box(0, 0, 0, 0.36, 0.46, 0.012, '#FFFFFF', { r: 0.005 }); for (let i = 0; i < 4; i++) b.box(-0.03, 0.12 + i * 0.075, 0.009, 0.22, 0.02, 0.006, '#B9C0D0', { r: 0.002 }); b.box(0.08, 0.04, 0.009, 0.11, 0.05, 0.006, '#FF6B57', { r: 0.002 }) }
    if (name === 'result') { b.box(0, 0, 0, 0.5, 0.36, 0.02, '#2FB37E', { r: 0.03 }); b.box(0, 0.03, 0.012, 0.44, 0.3, 0.01, '#FFFFFF', { r: 0.02 }); b.box(-0.07, 0.1, 0.022, 0.13, 0.05, 0.01, '#2FB37E', { r: 0.004, rz: -0.8 }); b.box(0.045, 0.13, 0.022, 0.24, 0.05, 0.01, '#2FB37E', { r: 0.004, rz: 0.85 }) }
    if (name === 'glass') { b.ring(0, -0.2, 0, 0.12, 0.024, '#2D3550'); b.cyl(0, -0.21, 0, 0.11, 0.012, '#BFE9FF', { rx: Math.PI / 2 }); b.cyl(0, -0.06, 0, 0.022, 0.13, '#C98E55', { n: 10 }) }
    if (name === 'cup') { b.cyl(0, 0, 0, 0.065, 0.12, '#FFFFFF', { rt: 0.08 }); b.cyl(0, 0.105, 0, 0.066, 0.01, '#7A4B2E'); b.ring(0.09, 0.06, 0, 0.035, 0.012, '#FFFFFF') }
    if (name === 'rod') { b.pill(0, 0.0, 0.5, 0.014, 1.05, '#B9793F', { rx: Math.PI / 2 - 0.5 }) }
    if (name === 'phone') { b.box(0, 0, 0, 0.14, 0.24, 0.03, '#FF7FA8', { r: 0.03 }); b.ball(-0.035, 0.195, 0.017, 0.014, '#20263A'); b.ball(-0.035, 0.155, 0.017, 0.014, '#20263A'); b.box(0, 0.02, -0.014, 0.115, 0.2, 0.006, '#8FE3FF', { r: 0.01 }) }
    if (name === 'paddle') { b.cyl(0, 0.06, 0, 0.11, 0.025, '#E5533D', { rx: Math.PI / 2 }); b.box(0, -0.12, 0, 0.035, 0.12, 0.03, '#C98E55') }
    if (name === 'book') { b.box(-0.12, 0, 0, 0.25, 0.32, 0.03, '#4C7DF0', { r: 0.01, ry: 0.35 }); b.box(0.12, 0, 0, 0.25, 0.32, 0.03, '#4C7DF0', { r: 0.01, ry: -0.35 }); b.box(-0.11, 0.015, -0.03, 0.22, 0.29, 0.02, '#FFFDF5', { r: 0.005, ry: 0.35 }); b.box(0.11, 0.015, -0.03, 0.22, 0.29, 0.02, '#FFFDF5', { r: 0.005, ry: -0.35 }) }
    if (name === 'comic') { b.box(-0.09, 0, 0, 0.19, 0.24, 0.02, '#FFC53D', { r: 0.01, ry: 0.35 }); b.box(0.09, 0, 0, 0.19, 0.24, 0.02, '#FF6B57', { r: 0.01, ry: -0.35 }) }
    if (name === 'pencil') { b.cyl(0, 0, 0, 0.016, 0.2, '#FFC53D', { n: 8 }); b.cone(0, -0.05, 0, 0.016, 0.05, '#F2D9B0', { rx: Math.PI, n: 8 }) }
    if (name === 'carton') { b.box(0, 0, 0, 0.86, 0.72, 0.8, '#C99A66', { r: 0.02 }); b.box(0, 0.15, 0.4, 0.86, 0.09, 0.02, '#E3C08F', { r: 0.003 }); b.box(0, 0.705, 0, 0.09, 0.02, 0.8, '#E3C08F', { r: 0.003 }); for (const s of [-1, 1]) { b.box(s * 0.17, 0.4, 0.4, 0.2, 0.11, 0.012, '#2A2030', { r: 0.004 }); b.ball(s * 0.17, 0.455, 0.41, 0.04, '#E8FDFF', { s: [1, 1, 0.3] }) } }
    if (name === 'flower') { for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; b.ball(Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0, 0.075, '#F0433A', { s: [1, 1, 0.5] }) } b.ball(0, 0, 0.02, 0.06, '#FFD34D', { s: [1, 1, 0.7] }) }
    if (name === 'badmark') { b.box(0, 0, 0, 0.4, 0.3, 0.012, '#FFFFFF', { r: 0.005 }); b.box(0, 0.14, 0.01, 0.26, 0.035, 0.008, '#E5402F', { r: 0.004, rz: 0.7 }); b.box(0, 0.14, 0.01, 0.26, 0.035, 0.008, '#E5402F', { r: 0.004, rz: -0.7 }) }
    props[name] = b.geometry()
  }
  const m = new THREE.Mesh(props[name], clayMaterial); m.castShadow = true; m.name = name; return m
}

const tint = (hex, k) => '#' + new THREE.Color(hex).lerp(new THREE.Color(k > 0 ? '#ffffff' : '#141a2e'), Math.abs(k)).getHexString()

const J = ['y', 'lean', 'roll', 'hx', 'hy', 'hz', 'alx', 'alz', 'arx', 'arz', 'llx', 'lrx', 'sy', 'dz', 'al', 'ar']
const REST = { y: 0, lean: 0, roll: 0, hx: 0, hy: 0, hz: 0, alx: 0, alz: -0.22, arx: 0, arz: 0.22, llx: 0, lrx: 0, sy: 1, dz: 0, al: 1, ar: 1 }
const SIT = -1.5

/** Both hands over the keyboard, below the eyes, tapping by turns. */
const keys = (b, a, lift) => [-1, 1].map(d => [d * 0.15, 0.2 + Math.max(0, Math.sin(a + (d > 0 ? 2.2 : 0))) * lift, Math.max(b.chest, 0.24) + 0.14])

/** pose(t, r) → joint targets, the face, and what the hands hold. `r` is the worker's own random phase. */
export const POSES = {
  stand: (t) => ({ sy: 1 + Math.sin(t * 2) * 0.012, hz: Math.sin(t * 0.7) * 0.05, face: 'chill' }),
  walk: (t) => { const s = Math.sin(t * 11); return { y: Math.abs(s) * 0.045, roll: s * 0.06, llx: s * 0.75, lrx: -s * 0.75, alx: -s * 0.6, arx: s * 0.6, hz: -s * 0.04, face: 'focus' } },
  run: (t) => { const s = Math.sin(t * 21); return { y: Math.abs(s) * 0.09, lean: 0.22, roll: s * 0.08, llx: s * 1.05, lrx: -s * 1.05, alx: -2.75 + s * 0.35, arx: -2.75 - s * 0.35, alz: -0.62, arz: 0.62, al: 1.4, ar: 1.4, face: 'sweat', sweat: true } },
  type: (t, r) => { const a = t * 15 + r * 9, rest = Math.sin(t * 0.55 + r * 20) > 0.93; return { sit: 1, y: 0.09, lean: 0.07, hx: 0.13 + Math.sin(t * 1.7 + r) * 0.025, hy: Math.sin(t * 0.8 + r * 7) * 0.12, alx: -1.12 + (rest ? 0 : Math.sin(a) * 0.13), arx: -1.12 + (rest ? 0 : Math.sin(a + 2.2) * 0.13), alz: 0.2, arz: -0.2, face: Math.sin(t * 0.8 + r * 7) > 0.75 ? 'look' : 'focus', grip: (b) => keys(b, a, rest ? 0 : 0.045) } },
  // What it is at, when Mira tells: chin in hand, a glass over the page, hammering at a command.
  think: (t, r) => ({ sit: 1, y: 0.09, lean: 0.02, hx: -0.12, hy: Math.sin(t * 0.5 + r * 6) * 0.35, hz: 0.14, alx: -1.05, alz: 0.3, arx: -1.5, arz: -0.75 + Math.sin(t * 3) * 0.05, ar: 1.0, face: Math.sin(t * 0.5 + r * 6) > 0 ? 'look' : 'focus', dots: true }),
  hunt: (t, r) => ({ sit: 1, y: 0.09, lean: 0.12, hx: 0.12, hy: Math.sin(t * 1.3 + r * 6) * 0.4, alx: -1.1, alz: 0.2, arx: -1.7, arz: -0.25 + Math.sin(t * 1.3 + r * 6) * 0.35, ar: 1.35, face: 'wow', hold: 'glass' }),
  hammer: (t, r) => { const a = t * 24 + r * 9; return { sit: 1, y: 0.09 + Math.abs(Math.sin(a / 2)) * 0.02, lean: 0.12, hx: 0.12, alx: -1.12 + Math.sin(a) * 0.24, arx: -1.12 + Math.sin(a + 2.4) * 0.24, alz: 0.2, arz: -0.2, face: 'focus', grip: (b) => keys(b, a, 0.11) } },
  fake: (t, r) => { const a = t * 34 + r; return { sit: 1, y: 0.09, lean: 0.12, hx: 0.1, hy: Math.sin(t * 7 + r * 5) > 0 ? 0.32 : -0.32, alx: -1.12 + Math.sin(a) * 0.3, arx: -1.12 + Math.sin(a + 2) * 0.3, alz: 0.2, arz: -0.2, face: 'sweat', sweat: true, grip: (b) => keys(b, a, 0.12) } },
  slump: (t) => ({ sit: 1, lean: 0.42, hx: 0.42 + Math.sin(t * 1.4) * 0.02, hz: 0.12, alx: -1.5, arx: -1.5, alz: -0.5, arz: 0.5, face: 'cross' }),
  queue: (t, r) => { const h = Math.max(0, Math.sin(t * 3.1 + r * 9)); const hop = Math.sin(t * 0.9 + r * 9) > 0.6 ? h : 0; return { y: hop * 0.1, alx: -1.3 - hop * 0.5, arx: -1.3 - hop * 0.5, alz: 0.34, arz: -0.34, hx: -0.1, hz: Math.sin(t * 1.6 + r) * 0.07, llx: 0, lrx: Math.max(0, Math.sin(t * 7)) * -0.18, face: 'plead', hold: 'paper' } },
  // Finished: up on the chair with the work held high.
  present: (t, r) => { const h = Math.max(0, Math.sin(t * 2.6 + r * 7)); return { y: 0.4 + h * 0.05, alx: -2.75, arx: -2.75, alz: -0.3, arz: 0.3, al: 2.3, ar: 2.3, hz: Math.sin(t * 1.8 + r) * 0.08, face: 'happy', hold: 'result' } },
  // Up on the chair, so the hand is seen.
  raise: (t, r) => ({ y: 0.4 + Math.max(0, Math.sin(t * 5 + r)) * 0.06, arx: -3.0 + Math.sin(t * 6 + r) * 0.1, arz: 0.34 + Math.sin(t * 6 + r) * 0.13, alx: -0.3, hx: -0.12, face: 'plead', grip: (b) => { const s = Math.sin(t * 6 + r); return [null, [b.crownR + 0.12 + s * 0.05, b.tall - 0.04 - Math.abs(s) * 0.03, 0.08]] } }),
  nap: (t) => ({ sit: 1, lean: -0.24, hz: 0.42 + Math.sin(t * 1.3) * 0.03, hx: 0.12, sy: 1 + Math.sin(t * 1.3) * 0.025, alx: -0.5, arx: -0.5, alz: 0.25, arz: -0.25, face: 'sleep', zzz: true }),
// Cheek on the desk, face to the room.
  napDesk: (t) => ({ sit: 1, y: 0.2 + Math.sin(t * 1.3) * 0.012, dz: 0.24, lean: -0.05, hy: 0.25, roll: 1.0, sy: 1 + Math.sin(t * 1.3) * 0.02, alx: -1.3, arx: -1.2, alz: 0.4, arz: -0.4, face: 'sleep', zzz: true, grip: (b) => [[-b.left - 0.03, b.eyeY + 0.1, 0.02], [0.02, 0.1, b.chest + 0.05]] }),
  fish: (t, r) => { const bite = Math.sin(t * 0.7 + r * 6) > 0.86 ? Math.sin(t * 24) * 0.06 : 0; return { sit: 1, lean: 0.05, hx: 0.1, hz: Math.sin(t * 0.6) * 0.06, arx: -1.05 + Math.sin(t * 1.1 + r) * 0.04 + bite, alx: -0.95, alz: 0.35, arz: -0.12, face: bite ? 'wow' : 'chill', hold: 'rod' } },
  coffee: (t, r) => { const s = Math.max(0, Math.sin(t * 0.8 + r * 6)) ** 3; return { arx: -1.05 - s * 0.95, arz: -0.15 * s, alx: 0.1, hx: -s * 0.18, hz: Math.sin(t * 0.9) * 0.06, sy: 1 + Math.sin(t * 2) * 0.012, face: s > 0.3 ? 'happy' : 'chill', hold: 'cup' } },
  phone: (t, r) => ({ sit: 1, lean: -0.3, hx: 0.36, hz: 0.06, alx: -1.35, arx: -1.35 + Math.max(0, Math.sin(t * 3 + r)) * 0.08, alz: 0.42, arz: -0.42, face: Math.sin(t * 0.7 + r * 4) > 0.6 ? 'happy' : 'chill', hold: 'phone' }),
  dance: (t, r) => { const b = t * 7.2 + r, s = Math.sin(b); return { y: Math.abs(s) * 0.09, roll: s * 0.13, hz: -s * 0.18, alx: -2.2 + s * 0.7, arx: -2.2 - s * 0.7, alz: -0.62, arz: 0.62, al: 1.4, ar: 1.4, llx: s * 0.2, lrx: -s * 0.2, sy: 1 - Math.abs(Math.cos(b)) * 0.05, face: 'happy', note: true } },
  pong: (t, r) => { const s = Math.sin(t * 5.2 + (r > 0.5 ? Math.PI : 0)); return { arx: -1.3 - Math.max(0, s) * 0.7, arz: -0.3 + Math.max(0, s) * 0.5, alx: -0.4, lean: 0.08, dz: 0, y: Math.abs(Math.sin(t * 5.2)) * 0.025, hy: s * 0.08, face: s > 0.7 ? 'game' : 'focus', hold: 'paddle' } },
  cheer: (t) => { const s = Math.abs(Math.sin(t * 6.5)); return { y: s * 0.34, alx: -2.95, arx: -2.95, alz: -0.55 - s * 0.2, arz: 0.55 + s * 0.2, al: 1.7, ar: 1.7, sy: 0.96 + s * 0.08, face: 'happy', grip: (b) => [[-b.crownR - 0.12, b.tall * 0.86 + s * 0.12, 0.08], [b.crownR + 0.12, b.tall * 0.86 + s * 0.12, 0.08]] } },
  hide: () => ({ y: -0.22, sy: 0.7, alx: -0.5, arx: -0.5, face: 'sweat', hold: 'carton' }),
  punish: (t) => ({ hx: 0.28, alx: 0.05, arx: 0.05, alz: -0.12, arz: 0.12, roll: Math.sin(t * 1.2) * 0.02, face: 'cross', hold: 'badmark' }),
  write: (t, r) => { const a = t * 11 + r * 8; return { sit: 1, lean: 0.14, hx: 0.24, hy: Math.sin(t * 0.7 + r * 6) * 0.1, alx: -1.15, alz: 0.3, arx: -1.12 + Math.sin(a) * 0.07, arz: -0.24 + Math.cos(a * 0.7) * 0.12, face: 'focus', hold: 'pencil' } },
  comic: (t, r) => ({ sit: 1, lean: 0.03, hx: 0.24, alx: -1.42, arx: -1.42, alz: 0.4, arz: -0.4, hz: Math.sin(t * 1.1 + r) * 0.05, face: Math.sin(t * 0.8 + r * 5) > 0.3 ? 'game' : 'happy', hold: 'comic' }),
  study: (t, r) => ({ sit: 1, lean: 0, hx: 0.12, hy: Math.sin(t * 8 + r * 5) * 0.05, alx: -1.45, arx: -1.45, alz: 0.42, arz: -0.42, face: 'sweat', hold: 'book', flip: true, sweat: true }),
  chat: (t, r) => ({ sit: 1, lean: 0, hy: r > 0.5 ? 0.75 : -0.75, hz: Math.sin(t * 2.4 + r * 9) * 0.1, arx: -1.0 + Math.sin(t * 3.3 + r) * 0.3, alx: -0.9, alz: 0.2, arz: -0.2, face: Math.sin(t * 1.4 + r * 7) > 0 ? 'happy' : 'chill' }),
}
/** Where the hands go on a thing held in both: half the width between them, height, distance out. A pose may name a spot per hand itself. */
// Something to read is held under the eyes; with a school desk in front, it stands on the desk.
const READ = { phone: 1, comic: 1, book: 1 }, readY = (b, desk) => Math.max(desk ? 0.27 : 0.02, b.eyeY - 0.36), readZ = (b) => Math.max(b.chest, b.eyes[0].z) + 0.17
const GRIPS = { result: (b) => [0.28, b.tall + 0.16, 0.12], paper: () => [0.17, 0.06, 0.43], phone: (b, d) => [0.12, readY(b, d) - 0.04, readZ(b) + 0.02], comic: (b, d) => [0.21, readY(b, d), readZ(b)], book: (b, d) => [0.25, readY(b, d) + 0.02, readZ(b)] }
const hand = new THREE.Vector3(), back = new THREE.Euler()
const RIGHT_HAND = { glass: 1, cup: 1, rod: 1, paddle: 1, pencil: 1 }
const FAST = { alx: 1, arx: 1, alz: 1, arz: 1, llx: 1, lrx: 1, y: 1 }

export class Robot {
  constructor(row) {
    const r = rng(hash(row.key)), b = this.build = bodyOf(faceOf(row)), { r: cr, g: cg, b: cb } = new THREE.Color(b.color), limb = tint(b.color, cr * 0.2126 + cg * 0.7152 + cb * 0.0722 < 0.07 ? 0.1 : -0.1)
    this.color = agentLook(row.agent).color; this.phase = r(); this.wears = b.id
    const g = this.group = new THREE.Group()
    this.hip = new THREE.Group(); g.add(this.hip); this.torso = new THREE.Group(); this.hip.add(this.torso)
    this.torso.add(this.shade(new THREE.Mesh(b.geometry, toyMaterial)))
    this.eyes = b.eyes.map((e) => { const p = new THREE.Group(); p.position.set(e.x, e.y, e.z); p.rotation.set(e.pitch, e.yaw, 0, 'YXZ'); const m = new THREE.Mesh(shape('open'), b.look.ink ? eyeInk : eyeWhite); m.rotation.z = -b.look.tilt * Math.PI / 180; p.add(m); this.torso.add(p); return m })
    this.gaze = { x: 0, y: 0, k: 1, open: 1 }
    // A red scarf, on in the classroom.
    const sc = new Batch(); sc.ball(0, 0, 0.01, 0.05, '#E5402F', { s: [1.1, 0.9, 0.7] }); sc.box(-0.05, -0.17, 0, 0.075, 0.16, 0.03, '#E5402F', { r: 0.012, rz: -0.3 }); sc.box(0.05, -0.17, 0, 0.075, 0.16, 0.03, '#CE3425', { r: 0.012, rz: 0.3 })
    this.scarf = this.shade(new THREE.Mesh(sc.geometry(), clayMaterial)); this.scarf.position.set(b.eyeX * 0.5, b.eyeY - 0.22, b.chest + 0.015); this.scarf.visible = false; this.torso.add(this.scarf)

    // Hands and feet only: round, close to the body, and never in front of the face.
    const nub = (r, sx, sy, sz) => { const q = new Batch(); q.ball(0, 0, 0, r, limb, { s: [sx, sy, sz], n: 26 }); return this.shade(new THREE.Mesh(q.geometry(), toyMaterial)) }
    const arm = (side, reach) => { const p = new THREE.Group(); p.position.set(side * (reach + 0.005), b.armY, 0.1); p.hand = nub(0.092, 0.9, 1.04, 0.98); p.hand.position.y = -0.15; p.add(p.hand); this.torso.add(p); return p }
    this.armL = arm(-1, b.left); this.armR = arm(1, b.right)
    const leg = (side) => { const p = new THREE.Group(); p.position.set(side * 0.135, 0.04, 0); const f = nub(0.1, 0.9, 0.66, 1.25); f.position.set(0, -0.12, 0.03); p.add(f); this.hip.add(p); return p }
    this.legL = leg(-1); this.legR = leg(1)

    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.95), new THREE.MeshBasicMaterial({ map: blobTexture(), color: '#3a2a4a', transparent: true, opacity: 0.42, depthWrite: false })); this.blob.rotation.x = -Math.PI / 2; this.blob.position.y = 0.016; this.blob.renderOrder = 1; g.add(this.blob)
    // A ring on the floor under the one that is picked or needs you.
    this.halo = new THREE.Mesh(new THREE.RingGeometry(0.44, 0.54, 40), new THREE.MeshBasicMaterial({ color: '#FFC53D', transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); this.halo.rotation.x = -Math.PI / 2; this.halo.position.y = 0.022; this.halo.renderOrder = 2; g.add(this.halo)

    this.hit = new THREE.Mesh(new THREE.CapsuleGeometry(0.46, 0.5, 3, 8), new THREE.MeshBasicMaterial({ visible: false })); this.hit.position.y = 0.72; g.add(this.hit)
    this.held = null; this.heldName = ''; this.reach = 0
    this.now = { ...REST }; this.seat = 0; this.seatTarget = 0; this.pose = 'stand'; this.expr = ''; this.nextBlink = 1 + r() * 4; this.blinkFor = 0; this.fx = {}
    this.legsLen = 0.15
  }
  shade(m) { m.castShadow = true; m.receiveShadow = true; return m }

  setPose(name, seatHeight = 0) { this.pose = name; this.seatTarget = seatHeight }

  hold(name) {
    if (this.heldName === (name || '')) return
    if (this.held) this.held.parent.remove(this.held)
    this.held = null; this.heldName = name || ''
    if (!name) return
    const m = this.held = prop(name)
    if (RIGHT_HAND[name]) { this.armR.add(m); m.position.set(0, -0.28, 0.04); if (name === 'cup') m.rotation.x = 1.05; if (name === 'glass') { m.rotation.x = -1.25; m.position.set(0, -0.3, 0.02) } if (name === 'rod') m.rotation.x = 1.05; if (name === 'paddle') m.rotation.x = 1.4; if (name === 'pencil') { m.rotation.x = 0.7; m.position.set(0, -0.3, 0.06) } }
    else if (name === 'result') { this.torso.add(m); m.position.set(0, this.build.tall + 0.04, 0.08); m.rotation.x = -0.08 }
    else if (name === 'carton') { this.group.add(m); m.position.set(0, 0, 0) }
    else if (name === 'flower') { this.torso.add(m); m.position.set(0.17, 0.22, this.build.chest + 0.05) }
    else if (name === 'badmark') { this.torso.add(m); const y = Math.min(this.build.tall - 0.2, this.build.eyeY + 0.14); m.position.set(this.build.eyeX, y, this.build.brow + 0.03); m.rotation.x = -0.2; m.scale.setScalar(0.8) }
    else { this.torso.add(m); m.position.set(0, name === 'paper' ? -0.1 : readY(this.build), name === 'paper' ? 0.42 : readZ(this.build)); m.rotation.x = name === 'paper' ? -0.18 : -0.5; if (name === 'paper') m.scale.setScalar(0.78); if (name === 'phone') m.scale.setScalar(1.12); if (name === 'comic' || name === 'book') m.scale.setScalar(0.85) }
  }

  update(t, dt) {
    const p = POSES[this.pose](t, this.phase), n = this.now
    const slow = 1 - Math.exp(-11 * dt), quick = 1 - Math.exp(-30 * dt)
    for (const k of J) n[k] += ((p[k] ?? REST[k]) - n[k]) * (FAST[k] ? quick : slow)
    const sit = p.sit ? 1 : 0
    this.sitK = (this.sitK ?? sit) + (sit - (this.sitK ?? sit)) * slow
    this.seat += (this.seatTarget - this.seat) * slow
    const base = this.legsLen + (this.seat - this.legsLen + 0.06) * this.sitK
    this.hip.position.set(0, base + n.y, n.dz)
    this.hip.scale.set(2 - n.sy, n.sy, 2 - n.sy)
    // Head and body are one: a nod is a small bow, a glance a small turn.
    this.torso.rotation.set(n.lean + n.hx * 0.4, n.hy * 0.75, n.roll + n.hz * 0.62)
    this.armL.rotation.set(n.alx, 0, n.alz); this.armR.rotation.set(n.arx, 0, n.arz); for (const [p, k] of [[this.armL, n.al], [this.armR, n.ar]]) p.hand.position.set(0, -0.15 - 0.23 * (k - 1) - this.reach * 0.09, 0)
    // Both hands on what they carry, wherever the pose swings the arms.
    const held = GRIPS[this.heldName]?.(this.build, this.scarf.visible), grip = p.grip?.(this.build) || (held && [[-held[0], held[1], held[2]], held]); this.gripK = (this.gripK || 0) + ((grip ? 1 : 0) - (this.gripK || 0)) * quick; if (grip) this.lastGrip = grip
    if (this.gripK > 0.01 && this.lastGrip) for (const [p, at] of [[this.armL, this.lastGrip[0]], [this.armR, this.lastGrip[1]]]) { if (!at) continue; hand.set(...at).sub(p.position).applyEuler(back.set(-p.rotation.x, -p.rotation.y, -p.rotation.z, 'ZYX')); p.hand.position.lerp(hand, this.gripK) }
    this.reach = clamp((Math.abs(n.alx) + Math.abs(n.arx)) / 2, 0, 1)
    this.hip.visible = !(this.pose === 'hide' && n.y < -0.12)
    this.legL.rotation.x = n.llx + SIT * this.sitK; this.legR.rotation.x = n.lrx + SIT * this.sitK
    this.hold(this.gift || p.hold)
    if (READ[this.heldName]) { this.held.rotation.z = p.flip ? Math.PI : 0; this.held.position.y = readY(this.build, this.scarf.visible) + (p.flip ? 0.24 : 0) }
    this.nextBlink -= dt
    if (this.nextBlink < 0) { this.blinkFor = 0.13; this.nextBlink = 2 + (hash(String(t)) % 100) / 28 }
    this.blinkFor -= dt
    const L = LOOKS[p.face] || LOOKS.focus, kind = this.build.look.kind, g = this.gaze, blink = this.blinkFor > 0 && L.s === 'open'
    const s = L.s === 'open' ? (kind === 'closed' && !L.k ? 'dash' : kind === 'round' ? 'round' : 'open') : L.s
    if (s !== this.expr) { this.expr = s; this.eyes.forEach((m, i) => { m.geometry = shape(s === 'squeeze' ? (i ? 'squeezeR' : 'squeezeL') : s) }) }
    g.x += ((L.gx || 0) - g.x) * slow; g.y += ((L.gy || 0) - g.y) * slow; g.k += ((L.k || 1) - g.k) * slow; g.open += ((blink ? 0.12 : s === 'dash' ? 1 : L.open || 1) - g.open) * (1 - Math.exp(-45 * dt))
    for (const m of this.eyes) { const k = this.build.look.scale * g.k; m.position.set(g.x * U, g.y * U, 0); m.scale.set(k, k * g.open, k) }
    this.fx = p
    this.blob.material.opacity = clamp(0.42 - n.y * 0.7, 0.1, 0.42) * (this.sitK > 0.5 ? 0.5 : 1)
  }
  /** Where a bubble hangs. */
  crown(out) { return out.set(0, this.build.tall + (this.heldName === 'result' ? 0.46 : 0.06), 0).applyMatrix4(this.hip.matrixWorld) }
  dispose() { this.hold(null); this.blob.material.dispose(); this.halo.material.dispose(); this.group.traverse(o => { if (o.geometry && o.geometry !== this.build.geometry && !Object.values(shapes).includes(o.geometry)) o.geometry.dispose() }) }
}

/** A smooth profile through a few points. */
const round = (pts) => new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], 0)), false, 'catmullrom', 0.5).getPoints(40).map(p => [Math.max(0, p.x), p.y])

// ---- the boss: a large orange cat --------------------------------------------------------------------------------
export class Boss {
  constructor() {
    const g = this.group = new THREE.Group(), fur = '#F2994A', cream = '#FFF1DC', suit = '#2D3550'
    this.body = new THREE.Group(); g.add(this.body)
    const b = new Batch()
b.lathe(round([[0, 0], [0.3, 0.0], [0.47, 0.12], [0.53, 0.36], [0.46, 0.66], [0.32, 0.88], [0.12, 0.97], [0, 0.98]]), 0, 0.2, 0, suit, { n: 56 })
    b.ball(0, 0.62, 0.23, 0.33, cream, { s: [0.8, 1.05, 0.72] })
    b.box(0, 0.6, 0.455, 0.1, 0.34, 0.05, '#E5402F', { r: 0.02 }); b.box(0, 0.9, 0.4, 0.13, 0.09, 0.07, '#CE3425', { r: 0.03 })
    for (const s of [-1, 1]) b.box(s * 0.2, 0.55, 0.4, 0.09, 0.42, 0.06, suit, { r: 0.02, rz: s * 0.24, rx: -0.1 })
    this.body.add(this.shade(b.mesh(toyMaterial)))
    this.head = new THREE.Group(); this.head.position.y = 1.05; this.body.add(this.head)
    const h = new Batch()
    h.ball(0, 0.32, 0, 0.44, fur, { s: [1.12, 0.92, 0.95], n: 48 })
    for (const s of [-1, 1]) { h.cone(s * 0.29, 0.58, 0, 0.17, 0.28, fur, { n: 28, rz: -s * 0.25, s: [1, 1, 0.62] }); h.cone(s * 0.285, 0.59, 0.06, 0.1, 0.19, '#FFB1B8', { n: 24, rz: -s * 0.25, s: [1, 1, 0.55] }) }
    h.ball(-0.1, 0.2, 0.38, 0.13, cream, { s: [1, 0.8, 0.7] }); h.ball(0.1, 0.2, 0.38, 0.13, cream, { s: [1, 0.8, 0.7] }); h.ball(0, 0.27, 0.46, 0.045, '#FF8C97')
    for (const s of [-1, 0, 1]) h.box(s * 0.12, 0.62, 0.22, 0.055, 0.13, 0.06, '#C96F26', { r: 0.02, rx: -0.75 })
    for (const s of [-1, 1]) for (const k of [0, 1]) h.pill(s * 0.4, 0.22 - k * 0.07, 0.3, 0.008, 0.22, '#FFFFFF', { rz: Math.PI / 2 + s * (0.15 - k * 0.25), ry: s * 0.4 })
    this.head.add(this.shade(h.mesh(toyMaterial)))
    const sh = new Batch()
    for (const s of [-1, 1]) sh.box(s * 0.175, 0.3, 0.4, 0.27, 0.17, 0.06, '#12162A', { r: 0.028, ry: s * 0.24 })
    sh.box(0, 0.4, 0.425, 0.12, 0.035, 0.05, '#12162A', { r: 0.015 })
    this.head.add(sh.mesh(glossMaterial))
    const limb = (x, y, len, color, foot) => { const p = new THREE.Group(); p.position.set(x, y, 0); const q = new Batch(); q.pill(0, -len / 2, 0, 0.11, len, color); q.ball(0, -len - 0.05, foot ? 0.05 : 0, 0.13, foot ? '#FFFFFF' : fur, { s: foot ? [1, 0.7, 1.35] : [1, 1, 1] }); p.add(this.shade(q.mesh(toyMaterial))); this.body.add(p); return p }
    this.armL = limb(-0.47, 0.88, 0.32, suit); this.armR = limb(0.47, 0.88, 0.32, suit)
    this.legL = limb(-0.2, 0.3, 0.14, suit, true); this.legR = limb(0.2, 0.3, 0.14, suit, true)
    this.tail = new THREE.Group(); this.tail.position.set(0, 0.4, -0.42); const tq = new Batch(); tq.pill(0, 0.3, -0.1, 0.085, 0.55, fur, { rx: -0.35 }); tq.ball(0, 0.63, -0.21, 0.1, cream); this.tail.add(this.shade(tq.mesh(toyMaterial))); this.body.add(this.tail)
    const blob = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), new THREE.MeshBasicMaterial({ map: blobTexture(), color: '#3a2a4a', transparent: true, opacity: 0.5, depthWrite: false })); blob.rotation.x = -Math.PI / 2; blob.position.y = 0.017; blob.renderOrder = 1; g.add(blob)
    g.scale.setScalar(1.12); g.visible = false; this.moving = false
    // Lit even behind the back door.
    g.traverse(o => { o.receiveShadow = false })
  }
  shade(m) { m.castShadow = true; m.receiveShadow = true; return m }
  update(t) {
    const s = this.moving ? Math.sin(t * 7) : 0
    this.body.position.y = Math.abs(s) * 0.05; this.body.rotation.z = s * 0.07
    this.legL.rotation.x = s * 0.6; this.legR.rotation.x = -s * 0.6
    this.armL.rotation.set(0.55 + s * 0.05, 0, 0.35); this.armR.rotation.set(0.55 - s * 0.05, 0, -0.35)
    this.head.rotation.y = this.moving ? Math.sin(t * 1.6) * 0.45 : Math.sin(t * 1.9) * 0.75
    this.tail.rotation.z = Math.sin(t * 3) * 0.35
  }
  crown(out) { return out.set(0, 1.95, 0).applyMatrix4(this.group.matrixWorld) }
}
