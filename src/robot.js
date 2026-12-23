// The little workers. Every session is one of them; its key decides what it looks like, so it is the same one tomorrow.
import { THREE, Batch, blobTexture, canvasTexture, clayMaterial, clamp, glossMaterial, hash, rng } from './kit.js'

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

// ---- faces: one shared texture per expression ---------------------------------------------------------------------
const GLOW = '#DDFDFF'
const FACES = {
  focus(c) { eye(c, 72, 58, 24, 62); eye(c, 184, 58, 24, 62) },
  look(c) { eye(c, 96, 58, 24, 62); eye(c, 208, 58, 24, 62) },
  lookL(c) { eye(c, 48, 58, 24, 62); eye(c, 160, 58, 24, 62) },
  blink(c) { bar(c, 72, 94, 58, 15); bar(c, 184, 94, 58, 15) },
  chill(c) { eye(c, 66, 60, 24, 46); eye(c, 190, 60, 24, 46); smile(c, 128, 112, 24, 17) },
  happy(c) { arch(c, 66, 90, 33); arch(c, 190, 90, 33); smile(c, 128, 108, 28, 24); blush(c) },
  sleep(c) { arch(c, 70, 74, 32, true); arch(c, 186, 74, 32, true) },
  cross(c) { x(c, 68, 76, 27); x(c, 188, 76, 27); wave(c, 128, 136) },
  wow(c) { ring(c, 68, 76, 29); ring(c, 188, 76, 29); ring(c, 128, 134, 15) },
  sweat(c) { chev(c, 66, 78, 27, 1); chev(c, 190, 78, 27, -1); wave(c, 128, 136) },
  plead(c) { ring(c, 66, 78, 38, true); ring(c, 190, 78, 38, true); smile(c, 128, 134, 16, 11) },
  game(c) { star(c, 68, 80); star(c, 188, 80); smile(c, 128, 116, 26, 20) },
}
const pen = (c, w) => { c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = GLOW; c.fillStyle = GLOW; c.shadowColor = '#5FE6FF'; c.shadowBlur = 14 }
const eye = (c, cx, y, r, h) => { pen(c, 1); c.beginPath(); c.roundRect(cx - r, y, r * 2, h, r); c.fill() }
const bar = (c, cx, cy, w, h) => { pen(c, 1); c.beginPath(); c.roundRect(cx - w / 2, cy - h / 2, w, h, h / 2); c.fill() }
const arch = (c, cx, cy, r, down) => { pen(c, 17); c.beginPath(); down ? c.arc(cx, cy, r, 0.15 * Math.PI, 0.85 * Math.PI) : c.arc(cx, cy + 6, r, 1.15 * Math.PI, 1.85 * Math.PI); c.stroke() }
const smile = (c, cx, cy, w, h) => { pen(c, 13); c.beginPath(); c.moveTo(cx - w, cy); c.quadraticCurveTo(cx, cy + h * 2, cx + w, cy); c.stroke() }
const x = (c, cx, cy, r) => { pen(c, 18); c.beginPath(); c.moveTo(cx - r, cy - r); c.lineTo(cx + r, cy + r); c.moveTo(cx + r, cy - r); c.lineTo(cx - r, cy + r); c.stroke() }
const chev = (c, cx, cy, r, d) => { pen(c, 18); c.beginPath(); c.moveTo(cx - r * d, cy - r); c.lineTo(cx + r * d, cy); c.lineTo(cx - r * d, cy + r); c.stroke() }
const ring = (c, cx, cy, r, fill) => { pen(c, 14); c.beginPath(); c.arc(cx, cy, r, 0, 7); if (fill) { c.fill(); c.shadowBlur = 0; c.fillStyle = '#1C2236'; c.beginPath(); c.arc(cx + 6, cy + 5, r * 0.42, 0, 7); c.fill() } else c.stroke() }
const wave = (c, cx, cy) => { pen(c, 12); c.beginPath(); for (let i = -26; i <= 26; i += 2) c.lineTo(cx + i, cy + Math.sin(i / 4.6) * 6); c.stroke() }
const star = (c, cx, cy) => { pen(c, 1); c.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 17 : 39, a = i * Math.PI / 5 - Math.PI / 2; c.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r) } c.closePath(); c.fill() }
const blush = (c) => { c.shadowBlur = 0; c.fillStyle = 'rgba(255,140,160,.85)'; for (const cx of [38, 218]) { c.beginPath(); c.ellipse(cx, 124, 17, 10, 0, 0, 7); c.fill() } }
const faceMats = {}
const face = (name) => faceMats[name] || (faceMats[name] = new THREE.MeshBasicMaterial({ map: canvasTexture(256, 176, (c) => FACES[name](c)), transparent: true, toneMapped: false, depthWrite: false }))

// ---- shared props a worker may hold --------------------------------------------------------------------------------
const props = {}
function prop(name) {
  if (!props[name]) {
    const b = new Batch()
    if (name === 'paper') { b.box(0, 0, 0, 0.36, 0.46, 0.012, '#FFFFFF', { r: 0.005 }); for (let i = 0; i < 4; i++) b.box(-0.03, 0.12 + i * 0.075, 0.009, 0.22, 0.02, 0.006, '#B9C0D0', { r: 0.002 }); b.box(0.08, 0.04, 0.009, 0.11, 0.05, 0.006, '#FF6B57', { r: 0.002 }) }
    if (name === 'cup') { b.cyl(0, 0, 0, 0.065, 0.12, '#FFFFFF', { rt: 0.08 }); b.cyl(0, 0.105, 0, 0.066, 0.01, '#7A4B2E'); b.ring(0.09, 0.06, 0, 0.035, 0.012, '#FFFFFF') }
    if (name === 'rod') { b.pill(0, 0.0, 0.5, 0.014, 1.05, '#B9793F', { rx: Math.PI / 2 - 0.5 }) }
    if (name === 'phone') { b.box(0, 0, 0, 0.14, 0.24, 0.025, '#20263A', { r: 0.02 }); b.box(0, 0.02, -0.014, 0.115, 0.2, 0.006, '#8FE3FF', { r: 0.01 }) }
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
// The coat says which agent it is; the head is its own.
const SHELLS = ['#F7F4EE', '#F7F4EE', '#CFEBDD', '#DCD3F7', '#C9E2FA', '#FBE7B2', '#FBD3DA', '#D9DEE8']
const HATS = ['sprout', 'antenna', 'phones', 'beanie', 'cat', 'bow', 'cap', 'bun', 'bolt', 'halo', 'party', 'frog']

function headGeometry(color, shell, hat, accent) {
  const b = new Batch()
  b.box(0, 0, 0, 0.66, 0.54, 0.56, shell, { r: 0.2, seg: 6 })
  if (hat !== 'phones') for (const s of [-1, 1]) b.cyl(s * 0.335, 0.2, 0, 0.085, 0.05, color, { rz: Math.PI / 2 })
  if (hat === 'sprout') { b.cyl(0, 0.52, 0, 0.014, 0.13, '#5BA84A', { n: 8 }); b.ball(-0.07, 0.68, 0, 0.09, '#6CC257', { s: [1, 0.4, 0.6], rz: -0.5 }); b.ball(0.07, 0.69, 0, 0.09, '#7FD166', { s: [1, 0.4, 0.6], rz: 0.5 }) }
  if (hat === 'antenna') { b.cyl(0, 0.52, 0, 0.016, 0.17, '#8C94A8', { n: 8 }); b.ball(0, 0.73, 0, 0.055, accent) }
  if (hat === 'phones') { b.ring(0, 0.27, 0, 0.345, 0.035, '#2C334A', { arc: Math.PI }); for (const s of [-1, 1]) b.cyl(s * 0.35, 0.17, 0, 0.12, 0.09, accent, { rz: Math.PI / 2 }) }
  if (hat === 'beanie') { b.ball(0, 0.45, -0.005, 0.33, accent, { s: [1, 0.72, 0.9] }); b.ring(0, 0.485, -0.005, 0.3, 0.052, tint(accent, 0.35), { rx: Math.PI / 2, s: [1.02, 0.9, 1] }); b.ball(0, 0.73, 0, 0.08, '#FFFFFF') }
  if (hat === 'cat') for (const s of [-1, 1]) { b.cone(s * 0.2, 0.44, 0, 0.12, 0.2, shell, { n: 4, rz: -s * 0.22, ry: Math.PI / 4 }); b.cone(s * 0.2, 0.45, 0.035, 0.07, 0.13, '#FFB1B8', { n: 4, rz: -s * 0.22, ry: Math.PI / 4 }) }
  if (hat === 'bow') { for (const s of [-1, 1]) b.ball(0.2 + s * 0.09, 0.54, 0.05, 0.085, '#FF7FA5', { s: [1, 0.8, 0.5], rz: s * 0.3 }); b.ball(0.2, 0.54, 0.07, 0.045, '#FF5C8A') }
  if (hat === 'cap') { b.ball(0, 0.4, 0, 0.3, accent, { s: [1.08, 0.66, 1] }); b.box(0, 0.42, 0.33, 0.4, 0.035, 0.26, accent, { r: 0.015, rx: 0.12 }) }
  if (hat === 'bun') { b.ball(0, 0.62, -0.05, 0.13, color); b.ring(0, 0.53, -0.05, 0.09, 0.025, accent, { rx: Math.PI / 2 }) }
  if (hat === 'bolt') { for (const s of [-1, 1]) { b.cyl(s * 0.42, 0.225, 0, 0.045, 0.08, '#A9B0C2', { rz: Math.PI / 2, n: 12 }) } b.box(0, 0.5, 0, 0.12, 0.08, 0.42, accent, { r: 0.04 }) }
  if (hat === 'halo') { b.ring(0, 0.72, 0, 0.19, 0.028, '#FFD34D', { rx: Math.PI / 2 }) }
  if (hat === 'party') { b.cone(0, 0.5, 0, 0.16, 0.34, accent); b.ball(0, 0.86, 0, 0.055, '#FFD34D'); b.ring(0, 0.52, 0, 0.15, 0.025, '#FFFFFF', { rx: Math.PI / 2 }) }
  if (hat === 'frog') for (const s of [-1, 1]) { b.ball(s * 0.18, 0.56, 0.08, 0.1, '#7CC760'); b.ball(s * 0.18, 0.585, 0.155, 0.05, '#FFFFFF'); b.ball(s * 0.18, 0.59, 0.195, 0.025, '#20263A') }
  return b.geometry()
}
let screenGeo = null
const screen = () => screenGeo || (screenGeo = new Batch().box(0, 0, 0, 0.53, 0.37, 0.07, '#232B4A', { r: 0.034, seg: 4 }).geometry())

const J = ['y', 'lean', 'roll', 'hx', 'hy', 'hz', 'alx', 'alz', 'arx', 'arz', 'llx', 'lrx', 'sy', 'dz', 'al', 'ar']
const REST = { y: 0, lean: 0, roll: 0, hx: 0, hy: 0, hz: 0, alx: 0, alz: -0.22, arx: 0, arz: 0.22, llx: 0, lrx: 0, sy: 1, dz: 0, al: 1, ar: 1 }
const SIT = -1.5

/** pose(t, r) → joint targets, the face, and what the hands hold. `r` is the worker's own random phase. */
export const POSES = {
  stand: (t) => ({ sy: 1 + Math.sin(t * 2) * 0.012, hz: Math.sin(t * 0.7) * 0.05, face: 'chill' }),
  walk: (t) => { const s = Math.sin(t * 11); return { y: Math.abs(s) * 0.045, roll: s * 0.06, llx: s * 0.75, lrx: -s * 0.75, alx: -s * 0.6, arx: s * 0.6, hz: -s * 0.04, face: 'focus' } },
  run: (t) => { const s = Math.sin(t * 21); return { y: Math.abs(s) * 0.09, lean: 0.22, roll: s * 0.08, llx: s * 1.05, lrx: -s * 1.05, alx: -2.75 + s * 0.35, arx: -2.75 - s * 0.35, alz: -0.62, arz: 0.62, al: 1.5, ar: 1.5, face: 'sweat', sweat: true } },
  type: (t, r) => { const a = t * 15 + r * 9, rest = Math.sin(t * 0.55 + r * 20) > 0.93; return { sit: 1, lean: 0.07, hx: 0.13 + Math.sin(t * 1.7 + r) * 0.025, hy: Math.sin(t * 0.8 + r * 7) * 0.12, alx: -1.12 + (rest ? 0 : Math.sin(a) * 0.13), arx: -1.12 + (rest ? 0 : Math.sin(a + 2.2) * 0.13), alz: 0.2, arz: -0.2, face: Math.sin(t * 0.8 + r * 7) > 0.75 ? 'look' : 'focus' } },
  fake: (t, r) => { const a = t * 34 + r; return { sit: 1, lean: 0.12, hx: 0.1, hy: Math.sin(t * 7 + r * 5) > 0 ? 0.32 : -0.32, alx: -1.12 + Math.sin(a) * 0.3, arx: -1.12 + Math.sin(a + 2) * 0.3, alz: 0.2, arz: -0.2, face: 'sweat', sweat: true } },
  slump: (t) => ({ sit: 1, lean: 0.42, hx: 0.42 + Math.sin(t * 1.4) * 0.02, hz: 0.12, alx: -1.5, arx: -1.5, alz: -0.5, arz: 0.5, face: 'cross' }),
  queue: (t, r) => { const h = Math.max(0, Math.sin(t * 3.1 + r * 9)); const hop = Math.sin(t * 0.9 + r * 9) > 0.6 ? h : 0; return { y: hop * 0.1, alx: -1.3 - hop * 0.5, arx: -1.3 - hop * 0.5, alz: 0.34, arz: -0.34, hx: -0.1, hz: Math.sin(t * 1.6 + r) * 0.07, llx: 0, lrx: Math.max(0, Math.sin(t * 7)) * -0.18, face: 'plead', hold: 'paper' } },
  // Up on the chair, so the hand is seen.
  raise: (t, r) => ({ y: 0.4 + Math.max(0, Math.sin(t * 5 + r)) * 0.06, arx: -3.0 + Math.sin(t * 6 + r) * 0.1, arz: 0.34 + Math.sin(t * 6 + r) * 0.13, ar: 2.9, alx: -0.3, hx: -0.12, face: 'plead' }),
  nap: (t) => ({ sit: 1, lean: -0.24, hz: 0.42 + Math.sin(t * 1.3) * 0.03, hx: 0.12, sy: 1 + Math.sin(t * 1.3) * 0.025, alx: -0.5, arx: -0.5, alz: 0.25, arz: -0.25, face: 'sleep', zzz: true }),
  napDesk: (t) => ({ sit: 1, lean: 0.62, hx: 0.5, hz: 0.5, sy: 1 + Math.sin(t * 1.3) * 0.02, alx: -1.75, arx: -1.75, alz: 0.55, arz: -0.55, face: 'sleep', zzz: true }),
  fish: (t, r) => { const bite = Math.sin(t * 0.7 + r * 6) > 0.86 ? Math.sin(t * 24) * 0.06 : 0; return { sit: 1, lean: 0.05, hx: 0.1, hz: Math.sin(t * 0.6) * 0.06, arx: -1.05 + Math.sin(t * 1.1 + r) * 0.04 + bite, alx: -0.95, alz: 0.35, arz: -0.12, face: bite ? 'wow' : 'chill', hold: 'rod' } },
  coffee: (t, r) => { const s = Math.max(0, Math.sin(t * 0.8 + r * 6)) ** 3; return { arx: -1.05 - s * 0.95, arz: -0.15 * s, alx: 0.1, hx: -s * 0.18, hz: Math.sin(t * 0.9) * 0.06, sy: 1 + Math.sin(t * 2) * 0.012, face: s > 0.3 ? 'happy' : 'chill', hold: 'cup' } },
  phone: (t, r) => ({ sit: 1, lean: -0.3, hx: 0.36, hz: 0.06, alx: -1.35, arx: -1.35 + Math.max(0, Math.sin(t * 3 + r)) * 0.08, alz: 0.42, arz: -0.42, face: Math.sin(t * 0.7 + r * 4) > 0.6 ? 'happy' : 'chill', hold: 'phone' }),
  dance: (t, r) => { const b = t * 7.2 + r, s = Math.sin(b); return { y: Math.abs(s) * 0.09, roll: s * 0.13, hz: -s * 0.18, alx: -2.2 + s * 0.7, arx: -2.2 - s * 0.7, alz: -0.62, arz: 0.62, al: 1.4, ar: 1.4, llx: s * 0.2, lrx: -s * 0.2, sy: 1 - Math.abs(Math.cos(b)) * 0.05, face: 'happy', note: true } },
  pong: (t, r) => { const s = Math.sin(t * 5.2 + (r > 0.5 ? Math.PI : 0)); return { arx: -1.3 - Math.max(0, s) * 0.7, arz: -0.3 + Math.max(0, s) * 0.5, alx: -0.4, lean: 0.08, dz: 0, y: Math.abs(Math.sin(t * 5.2)) * 0.025, hy: s * 0.08, face: s > 0.7 ? 'game' : 'focus', hold: 'paddle' } },
  cheer: (t) => { const s = Math.abs(Math.sin(t * 6.5)); return { y: s * 0.34, alx: -2.95, arx: -2.95, alz: -0.55 - s * 0.2, arz: 0.55 + s * 0.2, al: 2.3, ar: 2.3, sy: 0.96 + s * 0.08, face: 'happy' } },
  hide: () => ({ y: -0.22, sy: 0.7, alx: -0.5, arx: -0.5, face: 'sweat', hold: 'carton' }),
  punish: (t) => ({ hx: 0.28, alx: 0.05, arx: 0.05, alz: -0.12, arz: 0.12, roll: Math.sin(t * 1.2) * 0.02, face: 'cross', hold: 'badmark' }),
  write: (t, r) => { const a = t * 11 + r * 8; return { sit: 1, lean: 0.14, hx: 0.24, hy: Math.sin(t * 0.7 + r * 6) * 0.1, alx: -1.15, alz: 0.3, arx: -1.12 + Math.sin(a) * 0.07, arz: -0.24 + Math.cos(a * 0.7) * 0.12, face: 'focus', hold: 'pencil' } },
  comic: (t, r) => ({ sit: 1, lean: 0.03, hx: 0.24, alx: -1.42, arx: -1.42, alz: 0.4, arz: -0.4, hz: Math.sin(t * 1.1 + r) * 0.05, face: Math.sin(t * 0.8 + r * 5) > 0.3 ? 'game' : 'happy', hold: 'comic' }),
  study: (t, r) => ({ sit: 1, lean: 0, hx: 0.12, hy: Math.sin(t * 8 + r * 5) * 0.05, alx: -1.45, arx: -1.45, alz: 0.42, arz: -0.42, face: 'sweat', hold: 'book', flip: true, sweat: true }),
  chat: (t, r) => ({ sit: 1, lean: 0, hy: r > 0.5 ? 0.75 : -0.75, hz: Math.sin(t * 2.4 + r * 9) * 0.1, arx: -1.0 + Math.sin(t * 3.3 + r) * 0.3, alx: -0.9, alz: 0.2, arz: -0.2, face: Math.sin(t * 1.4 + r * 7) > 0 ? 'happy' : 'chill' }),
}
const RIGHT_HAND = { cup: 1, rod: 1, paddle: 1, pencil: 1 }
const FAST = { alx: 1, arx: 1, alz: 1, arz: 1, llx: 1, lrx: 1, y: 1 }

export class Robot {
  constructor(key, agent) {
    const r = rng(hash(key)), look = agentLook(agent)
    this.color = look.color; this.phase = r()
    const accents = ['#FFC53D', '#5B8DEF', '#FF7F6E', '#3FBF9B', '#B57BEE', '#F5F2EA'].filter(c => c !== look.color)
    const accent = accents[Math.floor(r() * accents.length)], hat = HATS[Math.floor(r() * HATS.length)]
    const shell = SHELLS[Math.floor(r() * SHELLS.length)]
    const g = this.group = new THREE.Group()
    this.hip = new THREE.Group(); g.add(this.hip)
    this.torso = new THREE.Group(); this.hip.add(this.torso)

    const body = new Batch()
    body.lathe([[0, 0], [0.2, 0.01], [0.255, 0.07], [0.262, 0.17], [0.235, 0.31], [0.17, 0.42], [0, 0.45]], 0, 0, 0, look.color)
    body.ring(0, 0.38, 0, 0.165, 0.045, tint(look.color, 0.25), { rx: Math.PI / 2 })
    body.box(0, 0.09, 0.225, 0.24, 0.13, 0.06, tint(look.color, -0.12), { r: 0.03 })
    this.torso.add(this.shade(new THREE.Mesh(body.geometry(), clayMaterial)))
    // A red scarf, on in the classroom.
    const scarf = new Batch(); scarf.ring(0, 0.4, 0, 0.17, 0.05, '#E5402F', { rx: Math.PI / 2 }); scarf.box(-0.05, 0.2, 0.235, 0.08, 0.19, 0.03, '#E5402F', { r: 0.012, rz: -0.25 }); scarf.box(0.05, 0.2, 0.235, 0.08, 0.19, 0.03, '#CE3425', { r: 0.012, rz: 0.25 })
    this.scarf = this.shade(new THREE.Mesh(scarf.geometry(), clayMaterial)); this.scarf.visible = false; this.torso.add(this.scarf)

    this.head = new THREE.Group(); this.head.position.y = 0.43; this.torso.add(this.head)
    this.head.add(this.shade(new THREE.Mesh(headGeometry(look.color, shell, hat, accent), clayMaterial)))
    const scr = new THREE.Mesh(screen(), glossMaterial); scr.position.set(0, 0.075, 0.262); this.head.add(scr)
    this.faceMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.47, 0.323), face('focus')); this.faceMesh.position.set(0, 0.262, 0.302); this.faceMesh.renderOrder = 3; this.head.add(this.faceMesh)

    const arm = (side) => { const p = new THREE.Group(); p.position.set(side * 0.245, 0.33, 0); const b = new Batch(); b.pill(0, -0.12, 0, 0.066, 0.15, look.color); p.sleeve = this.shade(new THREE.Mesh(b.geometry(), clayMaterial)); const q = new Batch(); q.ball(0, 0, 0, 0.082, shell); p.hand = this.shade(new THREE.Mesh(q.geometry(), clayMaterial)); p.hand.position.y = -0.25; p.add(p.sleeve, p.hand); this.torso.add(p); return p }
    this.armL = arm(-1); this.armR = arm(1)
    const leg = (side) => { const p = new THREE.Group(); p.position.set(side * 0.115, 0.05, 0); const b = new Batch(); b.pill(0, -0.09, 0, 0.075, 0.1, '#3B4360'); b.ball(0, -0.2, 0.035, 0.1, accent === '#F5F2EA' ? '#FFFFFF' : accent, { s: [0.92, 0.62, 1.3] }); p.add(this.shade(new THREE.Mesh(b.geometry(), clayMaterial))); this.hip.add(p); return p }
    this.legL = leg(-1); this.legR = leg(1)

    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), new THREE.MeshBasicMaterial({ map: blobTexture(), color: '#3a2a4a', transparent: true, opacity: 0.42, depthWrite: false })); this.blob.rotation.x = -Math.PI / 2; this.blob.position.y = 0.016; this.blob.renderOrder = 1; g.add(this.blob)
    // A ring on the floor under the one that is picked or needs you.
    this.halo = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.5, 40), new THREE.MeshBasicMaterial({ color: '#FFC53D', transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); this.halo.rotation.x = -Math.PI / 2; this.halo.position.y = 0.022; this.halo.renderOrder = 2; g.add(this.halo)

    this.hit = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.7, 3, 8), new THREE.MeshBasicMaterial({ visible: false })); this.hit.position.y = 0.72; g.add(this.hit)
    this.held = null; this.heldName = ''
    this.now = { ...REST }; this.seat = 0; this.seatTarget = 0; this.pose = 'stand'; this.expr = ''; this.nextBlink = 1 + r() * 4; this.blinkFor = 0; this.fx = {}
    this.legsLen = 0.27
  }
  shade(m) { m.castShadow = true; m.receiveShadow = true; return m }

  setPose(name, seatHeight = 0) { this.pose = name; this.seatTarget = seatHeight }

  hold(name) {
    if (this.heldName === (name || '')) return
    if (this.held) this.held.parent.remove(this.held)
    this.held = null; this.heldName = name || ''
    if (!name) return
    const m = this.held = prop(name)
    if (RIGHT_HAND[name]) { this.armR.add(m); m.position.set(0, -0.28, 0.04); if (name === 'cup') m.rotation.x = 1.05; if (name === 'rod') m.rotation.x = 1.05; if (name === 'paddle') m.rotation.x = 1.4; if (name === 'pencil') { m.rotation.x = 0.7; m.position.set(0, -0.3, 0.06) } }
    else if (name === 'carton') { this.group.add(m); m.position.set(0, 0, 0) }
    else if (name === 'flower') { this.torso.add(m); m.position.set(0.12, 0.24, 0.27) }
    else if (name === 'badmark') { this.head.add(m); m.position.set(0, 0.42, 0.22); m.rotation.x = -0.3 }
    else { this.torso.add(m); m.position.set(0, name === 'paper' ? 0.06 : 0.26, name === 'paper' ? 0.4 : 0.4); m.rotation.x = name === 'paper' ? -0.18 : -0.5; if (name === 'comic' || name === 'book') m.position.set(0, 0.2, 0.44) }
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
    this.torso.rotation.set(n.lean, 0, n.roll)
    this.head.rotation.set(n.hx, n.hy, n.hz)
    this.armL.rotation.set(n.alx, 0, n.alz); this.armR.rotation.set(n.arx, 0, n.arz); for (const [p, k] of [[this.armL, n.al], [this.armR, n.ar]]) { p.sleeve.scale.y = k; p.hand.position.y = -0.25 * k }
    this.hip.visible = !(this.pose === 'hide' && n.y < -0.12)
    this.legL.rotation.x = n.llx + SIT * this.sitK; this.legR.rotation.x = n.lrx + SIT * this.sitK
    this.hold(this.gift || p.hold)
    if (p.flip && this.held) this.held.rotation.z = Math.PI; else if (this.held && this.heldName === 'book') this.held.rotation.z = 0
    this.nextBlink -= dt
    if (this.nextBlink < 0) { this.blinkFor = 0.13; this.nextBlink = 2 + (hash(String(t)) % 100) / 28 }
    this.blinkFor -= dt
    const e = this.blinkFor > 0 && (p.face === 'focus' || p.face === 'chill' || p.face === 'look') ? 'blink' : p.face
    if (e !== this.expr) { this.expr = e; this.faceMesh.material = face(e) }
    this.fx = p
    this.blob.material.opacity = clamp(0.42 - n.y * 0.7, 0.1, 0.42) * (this.sitK > 0.5 ? 0.5 : 1)
  }
  /** Where a bubble hangs. */
  crown(out) { return out.set(0, 0.98, 0).applyMatrix4(this.hip.matrixWorld) }
  dispose() { this.hold(null); this.blob.material.dispose(); this.halo.material.dispose(); this.group.traverse(o => { if (o.geometry && o.geometry !== screenGeo) o.geometry.dispose() }) }
}

// ---- the boss: a large orange cat --------------------------------------------------------------------------------
export class Boss {
  constructor() {
    const g = this.group = new THREE.Group(), fur = '#F2994A', cream = '#FFF1DC', suit = '#2D3550'
    this.body = new THREE.Group(); g.add(this.body)
    const b = new Batch()
    b.lathe([[0, 0], [0.36, 0.02], [0.5, 0.16], [0.52, 0.4], [0.44, 0.7], [0.3, 0.9], [0, 0.95]], 0, 0.2, 0, suit)
    b.ball(0, 0.62, 0.23, 0.33, cream, { s: [0.8, 1.05, 0.72] })
    b.box(0, 0.6, 0.455, 0.1, 0.34, 0.05, '#E5402F', { r: 0.02 }); b.box(0, 0.9, 0.4, 0.13, 0.09, 0.07, '#CE3425', { r: 0.03 })
    for (const s of [-1, 1]) b.box(s * 0.2, 0.55, 0.4, 0.09, 0.42, 0.06, suit, { r: 0.02, rz: s * 0.24, rx: -0.1 })
    this.body.add(this.shade(b.mesh()))
    this.head = new THREE.Group(); this.head.position.y = 1.05; this.body.add(this.head)
    const h = new Batch()
    h.ball(0, 0.32, 0, 0.44, fur, { s: [1.12, 0.92, 0.95] })
    for (const s of [-1, 1]) { h.cone(s * 0.29, 0.58, 0, 0.17, 0.28, fur, { n: 4, ry: Math.PI / 4, rz: -s * 0.25 }); h.cone(s * 0.285, 0.59, 0.05, 0.1, 0.19, '#FFB1B8', { n: 4, ry: Math.PI / 4, rz: -s * 0.25 }) }
    h.ball(-0.1, 0.2, 0.38, 0.13, cream, { s: [1, 0.8, 0.7] }); h.ball(0.1, 0.2, 0.38, 0.13, cream, { s: [1, 0.8, 0.7] }); h.ball(0, 0.27, 0.46, 0.045, '#FF8C97')
    for (const s of [-1, 0, 1]) h.box(s * 0.12, 0.62, 0.22, 0.055, 0.13, 0.06, '#C96F26', { r: 0.02, rx: -0.75 })
    for (const s of [-1, 1]) for (const k of [0, 1]) h.pill(s * 0.4, 0.22 - k * 0.07, 0.3, 0.008, 0.22, '#FFFFFF', { rz: Math.PI / 2 + s * (0.15 - k * 0.25), ry: s * 0.4 })
    this.head.add(this.shade(h.mesh()))
    const sh = new Batch()
    for (const s of [-1, 1]) sh.box(s * 0.175, 0.3, 0.4, 0.27, 0.17, 0.06, '#12162A', { r: 0.028, ry: s * 0.24 })
    sh.box(0, 0.4, 0.425, 0.12, 0.035, 0.05, '#12162A', { r: 0.015 })
    this.head.add(sh.mesh(glossMaterial))
    const limb = (x, y, len, color, foot) => { const p = new THREE.Group(); p.position.set(x, y, 0); const q = new Batch(); q.pill(0, -len / 2, 0, 0.11, len, color); q.ball(0, -len - 0.05, foot ? 0.05 : 0, 0.13, foot ? '#FFFFFF' : fur, { s: foot ? [1, 0.7, 1.35] : [1, 1, 1] }); p.add(this.shade(q.mesh())); this.body.add(p); return p }
    this.armL = limb(-0.47, 0.88, 0.32, suit); this.armR = limb(0.47, 0.88, 0.32, suit)
    this.legL = limb(-0.2, 0.3, 0.14, suit, true); this.legR = limb(0.2, 0.3, 0.14, suit, true)
    this.tail = new THREE.Group(); this.tail.position.set(0, 0.4, -0.42); const tq = new Batch(); tq.pill(0, 0.3, -0.1, 0.085, 0.55, fur, { rx: -0.35 }); tq.ball(0, 0.63, -0.21, 0.1, cream); this.tail.add(this.shade(tq.mesh())); this.body.add(this.tail)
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
