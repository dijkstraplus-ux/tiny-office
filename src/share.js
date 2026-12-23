// The picture and the clip people take away: portrait 3:4, one line of words, the count, no task names unless asked.
import { W, captions } from './words.js'

const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei",system-ui,-apple-system,"Segoe UI",sans-serif'
export const CW = 1080, CH = 1440, STAGE_H = 1130
const pad = (n) => String(n).padStart(2, '0')

export function summary(stage) {
  const n = stage.counts, c = stage.room.id === 'classroom' ? 'c' : ''
  return [[n.running, 'sum'], [n.waiting, 'sumW'], [n.done, 'sumD'], [n.idle, 'sumI'], [n.error, 'sumE']].filter(([v]) => v).map(([v, k]) => W(c + k, { a: v })).join('  ·  ')
}
const fit = (c, text, size, weight, max) => { let s = size; do { c.font = `${weight} ${s}px ${FONT}`; s -= 2 } while (s > 24 && c.measureText(text).width > max); return s + 2 }

/** Draws one card into a CW×CH context. */
export function card(c, stage, { caption, names, filming = false }) {
  c.fillStyle = '#FFFDF8'; c.fillRect(0, 0, CW, CH)
  stage.paintInto(c, 0, 0, CW, STAGE_H, { inset: { top: 170, bottom: 26, side: 14 }, names, fs: 27, turn: 0, el: 0.76, zoom: 1.06, film: filming })
  // the time, where a camera prints it
  const dark = stage.lit.pool > 0.3, veil = c.createLinearGradient(0, 0, 0, 210), top = [stage.lit.top].map(q => parseInt(q.getHexString(), 16)).map(q => `${q >> 16},${q >> 8 & 255},${q & 255}`)[0]; veil.addColorStop(0, `rgba(${top},.92)`); veil.addColorStop(0.6, `rgba(${top},.62)`); veil.addColorStop(1, `rgba(${top},0)`); c.fillStyle = veil; c.fillRect(0, 0, CW, 210)
  const d = new Date(); c.textBaseline = 'alphabetic'; c.textAlign = 'left'; c.fillStyle = dark ? 'rgba(255,255,255,.94)' : '#2D3550'
  c.font = `800 92px ${FONT}`; c.fillText(`${pad(d.getHours())}:${pad(d.getMinutes())}`, 58, 132)
  const x = 58 + c.measureText(`${pad(d.getHours())}:${pad(d.getMinutes())}`).width + 24; c.font = `600 30px ${FONT}`; c.globalAlpha = 0.8; c.fillText(`${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`, x, 130); c.globalAlpha = 1
  c.fillStyle = '#FFFDF8'; c.fillRect(0, STAGE_H, CW, CH - STAGE_H)
  c.fillStyle = '#20263A'; fit(c, caption, 66, 800, CW - 116); c.fillText(caption, 58, STAGE_H + 112)
  c.fillStyle = '#5B647C'; fit(c, summary(stage), 34, 600, CW - 116); c.fillText(summary(stage), 58, STAGE_H + 178)
  c.fillStyle = '#E4DFD2'; c.fillRect(58, STAGE_H + 216, CW - 116, 2); c.fillStyle = '#8B92A5'; c.font = `600 28px ${FONT}`; c.fillText(W('footer'), 58, STAGE_H + 268)
}

const TYPES = ['video/mp4;codecs=avc1.42E01F', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm']
export const clipType = () => (typeof MediaRecorder === 'function' ? TYPES.find(t => MediaRecorder.isTypeSupported(t)) : null) || null

/** Films the boss walking in. `onFrame(k)` 0..1. Resolves a Blob, or null when called off. */
export function film(stage, canvas, o, onFrame) {
  const type = clipType(); if (!type) return Promise.reject(Object.assign(new Error('no recorder'), { code: 'no_recorder' }))
  const c = canvas.getContext('2d', { alpha: false }); canvas.width = CW; canvas.height = CH
  const len = 1.1 + stage.room.bossLen + 0.7; let t = 0, off = false, played = false
  return new Promise((resolve, reject) => {
    stage.filmed = false; card(c, stage, o); const stream = canvas.captureStream(30), rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 9e6 }), parts = []
    rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data) }
    const end = () => { stage.elsewhere = false; stage.onTick = o.tick || null; stage.restore() }
    rec.onerror = (e) => { end(); reject(e.error || new Error('recorder')) }
    rec.onstop = () => { end(); stream.getTracks().forEach(k => k.stop()); resolve(off ? null : new Blob(parts, { type: type.split(';')[0] })) }
    stage.elsewhere = true; stage.filmed = false; rec.start(500)
    stage.onTick = (dt) => { if (rec.state !== 'recording') return; o.tick?.(dt); t += dt; if (!played && t > 1.1) { played = true; stage.playBoss() } card(c, stage, o); onFrame(Math.min(1, t / len)); if (t >= len) rec.stop() }
    film.cancel = () => { off = true; if (rec.state === 'recording') rec.stop() }
  })
}

export function save(blob, ext) {
  const d = new Date(), a = document.createElement('a'); a.href = URL.createObjectURL(blob)
  a.download = `tiny-office-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.${ext}`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60_000)
}
let turn = Math.floor(Math.random() * 7)
export const nextCaption = (kind) => { const l = captions(kind); return l[turn++ % l.length] }
