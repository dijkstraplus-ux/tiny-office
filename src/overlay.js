// Everything flat on top of the room: name tags, speech bubbles and the comic-book bits (zzz, sweat, confetti, smoke).
import { THREE } from './kit.js'
import { agentLook } from './robot.js'
import { W, say } from './words.js'

const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei",system-ui,-apple-system,"Segoe UI",sans-serif'
const v = new THREE.Vector3()

export class Fx {
  constructor(stage) { this.stage = stage; this.p = [] }
  add(o) { if (this.p.length < 260) this.p.push({ age: 0, life: 1, vx: 0, vy: 0, vz: 0, g: 0, size: 0.2, spin: 0, rot: 0, ...o }) }
  every(a, key, gap, t) { const k = '_' + key; if (t - (a[k] ?? -9) < gap) return false; a[k] = t; return true }
  from(a, t) {
    const f = a.robot.fx, c = a.robot.crown(v); if (!f || a.grow < 0.6) return
    if (f.dots && this.every(a, 'd', 1.5, t)) for (let i = 0; i < 3; i++) this.add({ type: 'think', x: c.x + 0.5 + i * 0.12, y: c.y - 0.12 + i * 0.12, z: c.z, vy: 0.05, life: 1.3, size: 0.06 + i * 0.035 })
    if (f.zzz && this.every(a, 'z', 0.95, t)) this.add({ type: 'z', x: c.x + 0.18, y: c.y - 0.1, z: c.z, vx: 0.16, vy: 0.42, life: 2, size: 0.2 + Math.random() * 0.1, rot: -0.2 })
    if (f.note && this.every(a, 'n', 0.62, t)) this.add({ type: Math.random() < 0.5 ? 'note' : 'note2', x: c.x + (Math.random() - 0.5) * 0.7, y: c.y, z: c.z, vx: (Math.random() - 0.5) * 0.3, vy: 0.55, life: 1.4, size: 0.26, color: ['#FF7F6E', '#5B8DEF', '#FFC53D', '#3FBF9B'][Math.floor(Math.random() * 4)] })
    if (f.sweat && this.every(a, 's', 0.26, t)) this.add({ type: 'drop', x: c.x + (Math.random() - 0.5) * 0.5, y: c.y - 0.1, z: c.z, vx: (Math.random() - 0.5) * 1.4, vy: 1.3, g: -4.6, life: 0.6, size: 0.13 })
    if (a.robot.pose === 'slump' && this.every(a, 'k', 0.2, t)) { const s = a.goal; this.add({ type: 'smoke', x: s.x + (Math.random() - 0.5) * 0.2, y: 0.95, z: s.z + 0.55, vx: 0.05, vy: 0.6, life: 1.7, size: 0.2 }) }
    if (a.robot.heldName === 'cup' && this.every(a, 'c', 0.5, t)) this.add({ type: 'steam', x: a.x + Math.sin(a.yaw) * 0.32 - Math.cos(a.yaw) * -0.22, y: 0.72, z: a.z + Math.cos(a.yaw) * 0.32, vy: 0.3, life: 1.1, size: 0.1 })
  }
  puff(a) { for (let i = 0; i < 5; i++) this.add({ type: 'smoke', x: a.x + (Math.random() - 0.5) * 0.5, y: 0.4, z: a.z + 0.3, vx: (Math.random() - 0.5) * 1.2, vy: 0.4, life: 0.45, size: 0.14, light: true }) }
  confetti(c) { for (let i = 0; i < 34; i++) { const a = Math.random() * 6.28, s = 0.8 + Math.random() * 1.8; this.add({ type: 'bit', x: c.x, y: c.y, z: c.z, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: 2.4 + Math.random() * 2, g: -5.2, life: 1.5 + Math.random() * 0.6, size: 0.09 + Math.random() * 0.05, spin: (Math.random() - 0.5) * 16, color: ['#FF6B57', '#FFC53D', '#3FBF9B', '#5B8DEF', '#E56BA0'][i % 5] }) } }
  update(dt) { for (const p of this.p) { p.age += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rot += p.spin * dt; if (p.g && p.y < 0.03) { p.y = 0.03; p.vx = p.vz = p.spin = 0 } } this.p = this.p.filter(p => p.age < p.life) }
  draw(c, view) {
    for (const p of this.p) {
      const q = view.at(p.x, p.y, p.z), s = p.size * view.ppu, k = p.age / p.life, fade = k < 0.12 ? k / 0.12 : 1 - Math.max(0, (k - 0.6) / 0.4)
      c.save(); c.globalAlpha = fade; c.translate(q.x, q.y); c.rotate(p.rot || 0)
      if (p.type === 'z') { c.font = `800 ${s * (1 + k * 0.7)}px ${FONT}`; c.lineWidth = s * 0.22; c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineJoin = 'round'; c.strokeText('Z', 0, 0); c.fillStyle = '#6A7BD8'; c.fillText('Z', 0, 0) }
      else if (p.type === 'note' || p.type === 'note2') { c.font = `800 ${s * 1.2}px ${FONT}`; c.lineWidth = s * 0.16; c.strokeStyle = '#fff'; c.lineJoin = 'round'; const g = p.type === 'note' ? '♪' : '♫'; c.strokeText(g, 0, 0); c.fillStyle = p.color; c.fillText(g, 0, 0) }
      else if (p.type === 'drop') { c.fillStyle = '#6CCBFF'; c.strokeStyle = '#fff'; c.lineWidth = s * 0.14; c.beginPath(); c.moveTo(0, -s * 0.75); c.quadraticCurveTo(s * 0.62, s * 0.2, 0, s * 0.45); c.quadraticCurveTo(-s * 0.62, s * 0.2, 0, -s * 0.75); c.fill(); c.stroke() }
      else if (p.type === 'smoke') { c.globalAlpha = fade * (p.light ? 0.8 : 0.5); c.fillStyle = p.light ? '#ffffff' : '#5A5F70'; c.beginPath(); c.arc(0, 0, s * (0.5 + k * 1.1), 0, 7); c.fill() }
      else if (p.type === 'think') { c.fillStyle = '#ffffff'; c.strokeStyle = 'rgba(45,53,80,.35)'; c.lineWidth = Math.max(1, s * 0.12); c.beginPath(); c.arc(0, 0, s, 0, 7); c.fill(); c.stroke() }
      else if (p.type === 'steam') { c.globalAlpha = fade * 0.55; c.fillStyle = '#ffffff'; c.beginPath(); c.arc(Math.sin(p.age * 6) * s * 0.4, 0, s * (0.5 + k * 0.5), 0, 7); c.fill() }
      else if (p.type === 'bit') { c.fillStyle = p.color; c.fillRect(-s / 2, -s / 3, s, s * 0.62) }
      c.restore()
    }
  }
}

/** The kind of thing it is at, as a small mark in a 10-unit box round (x, y). */
const MARKS = {
  thinking: (c) => { for (const d of [-3.4, 0, 3.4]) { c.beginPath(); c.arc(d, 0, 1.15, 0, 7); c.fill() } },
  files: (c) => { c.beginPath(); c.moveTo(1.4, -4.6); c.lineTo(-3.4, -4.6); c.lineTo(-3.4, 4.6); c.lineTo(3.6, 4.6); c.lineTo(3.6, -2.2); c.lineTo(1.4, -4.6); c.moveTo(-1.4, 0); c.lineTo(1.6, 0); c.moveTo(-1.4, 2.3); c.lineTo(1.6, 2.3); c.stroke() },
  command: (c) => { c.beginPath(); c.moveTo(-4, -3.2); c.lineTo(-0.8, 0); c.lineTo(-4, 3.2); c.moveTo(0.6, 3.4); c.lineTo(4.4, 3.4); c.stroke() },
  search: (c) => { c.beginPath(); c.arc(-0.8, -0.8, 3.3, 0, 7); c.moveTo(1.7, 1.7); c.lineTo(4.4, 4.4); c.stroke() },
  web: (c) => { c.beginPath(); c.arc(0, 0, 4.5, 0, 7); c.moveTo(-4.5, 0); c.lineTo(4.5, 0); c.stroke(); c.beginPath(); c.ellipse(0, 0, 2, 4.5, 0, 0, 7); c.stroke() },
  tool: (c) => { c.beginPath(); c.moveTo(-4, 4); c.lineTo(0.6, -0.6); c.moveTo(4.4, -2.6); c.arc(2.2, -2.2, 2.3, -0.2, 4.9); c.stroke() },
  agents: (c) => { for (const d of [-2.4, 2.4]) { c.beginPath(); c.arc(d, -2, 1.7, 0, 7); c.stroke(); c.beginPath(); c.arc(d, 4.4, 2.6, Math.PI * 1.08, Math.PI * 1.92); c.stroke() } },
}
function mark(c, k, x, y, s) { c.save(); c.translate(x, y); c.scale(s / 10, s / 10); c.lineWidth = 1.5; c.lineCap = c.lineJoin = 'round'; c.strokeStyle = c.fillStyle = '#1F7FD0'; MARKS[k](c); c.restore() }

const clip = (c, s, max) => { if (c.measureText(s).width <= max) return s; let a = 0, b = s.length; while (a < b) { const m = (a + b + 1) >> 1; if (c.measureText(s.slice(0, m) + '…').width <= max) a = m; else b = m - 1 } return s.slice(0, a).trimEnd() + '…' }

function bubble(c, x, y, text, kind, fs, k, shift = 0) {
  c.font = `700 ${fs}px ${FONT}`; const w = c.measureText(text).width + fs * 1.5, h = fs * 1.95, r = h / 2, by = y - h - fs * 0.62
  const [bg, fg] = { need: ['#FFC53D', '#3A2A05'], bad: ['#FF6B57', '#FFFFFF'], good: ['#2FB37E', '#FFFFFF'], warn: ['#FFFFFF', '#D9483A'], boss: ['#20263A', '#FFFFFF'], plain: ['#FFFFFF', '#2D3550'], bang: ['#FF5A4A', '#FFFFFF'] }[kind]
  c.save(); c.translate(x, y); c.scale(k, k); c.translate(-x, -y); c.shadowColor = 'rgba(25,20,60,.26)'; c.shadowBlur = fs * 0.7; c.shadowOffsetY = fs * 0.2; c.fillStyle = bg
  const cx = x + shift * (w / 2 - fs * 1.3)
  c.beginPath(); c.roundRect(cx - w / 2, by, w, h, r); c.moveTo(x - fs * 0.42, by + h - 1); c.quadraticCurveTo(x - fs * 0.1, by + h + fs * 0.1, x, y - fs * 0.02); c.quadraticCurveTo(x + fs * 0.12, by + h + fs * 0.1, x + fs * 0.42, by + h - 1); c.fill()
  c.shadowColor = 'transparent'; c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, cx, by + h / 2 + fs * 0.05); c.restore()
}

/** The assistant's name goes first: whose work it is, then what. */
const tagOf = (a) => [a.row.assistant?.name, (a.row.title || W('untitled')).replace(/\s+/g, ' ')].filter(Boolean).join(' · ')

/** Draws the flat layer for one view. `o.names`: task names on; `o.fs`: base font size in this canvas's own pixels. */
export function drawOverlay(c, view, stage, o) {
  const t = stage.t, fs = o.fs; stage.fx.draw(c, view)
  const items = stage.crew.list.map(a => { const w = a.robot.crown(v), p = view.at(w.x, w.y, w.z); return { a, x: p.x, y: p.y } }).filter(i => i.a.grow > 0.5).sort((p, q) => p.y - q.y)
  const boxes = []; const free = (b) => !boxes.some(q => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1])
  // Tags first, bubbles over them.
  if (o.names) for (const { a, x, y } of items) {
    if (a.path || a.row.status === 'idle' && stage.hovered !== a) continue
    const title = tagOf(a); c.font = `600 ${fs * 0.86}px ${FONT}`
    const text = clip(c, title, fs * (stage.hovered === a ? 22 : 8.2)), does = a.row.status === 'running' && MARKS[a.row.activity] ? a.row.activity : null, w = c.measureText(text).width + fs * (stage.faces?.get(a.row.assistant?.id) ? 2 : 1.75) + (does ? fs * 1.3 : 0), h = fs * 1.6, b = [x - w / 2, y - h - fs * 0.1, x + w / 2, y - fs * 0.1]
    if (a.bubble && a.bubble.until > t || a.row.status === 'waiting') continue
    const face = stage.faces?.get(a.row.assistant?.id)
    if (!free(b) && stage.hovered !== a) continue
    boxes.push(b); c.save(); c.shadowColor = 'rgba(25,20,60,.2)'; c.shadowBlur = fs * 0.5; c.shadowOffsetY = 1; c.fillStyle = 'rgba(255,255,255,.94)'; c.beginPath(); c.roundRect(b[0], b[1], w, h, h / 2); c.fill(); c.shadowColor = 'transparent'
    c.fillStyle = a.row.status === 'error' ? '#FF5A4A' : agentLook(a.row.agent).color; c.beginPath(); c.arc(b[0] + fs * 0.78, b[1] + h / 2, fs * (face ? 0.58 : 0.27), 0, 7); c.fill()
    if (face) { c.save(); c.clip(); c.drawImage(face, b[0] + fs * 0.2, b[1] + h / 2 - fs * 0.58, fs * 1.16, fs * 1.16); c.restore() }
    c.fillStyle = '#2D3550'; c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillText(text, b[0] + fs * (face ? 1.5 : 1.26), b[1] + h / 2 + fs * 0.04); if (does) mark(c, does, b[2] - fs * 1.05, b[1] + h / 2, fs * 1.02); c.restore()
  }
  const asks = []
  for (const { a, x, y } of items) {
    if (a.bubble && a.bubble.until > t) { const left = a.bubble.until - t; a.bubble.from ??= t; const k = Math.min(1, (t - a.bubble.from) / 0.16) * Math.min(1, left / 0.12); bubble(c, x, y, a.bubble.text, a.bubble.kind, a.bubble.kind === 'bang' ? fs * 1.35 : fs, Math.max(0.01, k)) }
    else if (a.row.status === 'waiting' && !a.path && !a.cheer) {
      // In the line only the first one talks; the others show a mark.
      const front = !stage.room.queue.length || stage.room.queue[0].by === a, pop = 1 + Math.max(0, Math.sin(t * 3 + a.seed * 9)) * 0.05
      c.font = `700 ${fs}px ${FONT}`; const line = o.names ? clip(c, tagOf(a), fs * 12) : say(stage.room.queue.length ? 'waiting' : 'raise', a.seed), half = c.measureText(line).width / 2 + fs, room = !asks.some(q => Math.abs(q[0] - x) < q[2] + half && Math.abs(q[1] - y) < fs * 2.1)
      if (stage.hovered === a || front && room) { asks.push([x, y, half]); bubble(c, x, y, line, 'need', fs, pop, stage.room.queue.length ? 1 : 0) }
      else bubble(c, x, y, '!', 'need', fs, pop)
    }
  }
  for (const { a, x, y } of items) if (a.row.status === 'done' && !a.path && !a.cheer && !(a.bubble && a.bubble.until > t) && !o.names) bubble(c, x, y - fs * 0.9, say('ready', a.seed), 'good', fs, 1)
  if (stage.show && stage.boss.group.visible && stage.show.say && stage.show.say.until > t) { const w = stage.boss.crown(v), p = view.at(w.x, w.y, w.z); bubble(c, p.x, p.y, stage.show.say.text, 'boss', fs * 1.1, 1) }
}
