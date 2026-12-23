import { roster } from './crew.js'
import { Demo } from './demo.js'
import { agentLook } from './robot.js'
import { CH, CW, card, clipType, film, nextCaption, save } from './share.js'
import { Stage } from './stage.js'
import { W, actWord, setLang } from './words.js'
import { icons } from './icons.js'

const space = window.space, app = document.getElementById('app')
const el = (tag, cls, more = {}, ...kids) => { const n = document.createElement(tag); if (cls) n.className = cls; for (const k in more) { if (k.startsWith('on')) n.addEventListener(k.slice(2), more[k]); else if (k === 'html') n.innerHTML = more[k]; else if (more[k] !== null && more[k] !== undefined) n.setAttribute(k, more[k]) } n.append(...kids.filter(Boolean)); return n }
const btn = (cls, icon, label, on, more) => el('button', cls, { type: 'button', onclick: on, title: label, 'aria-label': label, ...more }, icon ? el('i', '', { html: icons[icon] }) : null)

setLang(!/^(en|fr|de|es|it|pt|ru|ko|ja|vi|th|id|tr|ar)/i.test(navigator.language || 'zh'))
const st = { room: 'office', light: 'auto', names: true, rows: [], demo: null, seats: 0, first: true, failed: false }
let stage = null, picked = null

// ---- the page ------------------------------------------------------------------------------------------------------
const gl = el('canvas', 'gl'), flat = el('canvas', 'flat', { 'aria-hidden': 'true' }), counts = el('div', 'counts'), demoMark = el('div', 'demo'), tools = el('div', 'tools'), bar = el('div', 'bar'), cardBox = el('div', 'who', { hidden: '' }), sheet = el('div', 'sheet', { hidden: '' }), empty = el('div', 'empty', { hidden: '' })
app.append(gl, flat, el('div', 'left', {}, counts, demoMark), tools, bar, cardBox, empty, sheet)

function drawBar() {
  const tab = (id) => el('button', 'tab' + (st.room === id ? ' on' : ''), { type: 'button', role: 'tab', 'aria-selected': String(st.room === id), onclick: () => setRoom(id) }, W(id))
  tools.replaceChildren(
    el('div', 'tabs', { role: 'tablist' }, tab('office'), tab('classroom')),
    btn('ib', { auto: 'clock', day: 'sun', night: 'moon' }[st.light], `${W('light')} · ${W(st.light)}`, () => { st.light = { auto: 'day', day: 'night', night: 'auto' }[st.light]; stage.lightMode = st.light; keep('light', st.light); drawBar() }),
    btn('ib' + (st.names ? ' on' : ''), 'tag', W('names'), () => { st.names = !st.names; stage.names = st.names; keep('names', st.names); drawBar() }, { 'aria-pressed': String(st.names) }),
  )
  const big = (cls, icon, label, on) => el('button', cls, { type: 'button', onclick: on }, el('i', '', { html: icons[icon] }), el('span', '', {}, label))
  bar.replaceChildren(big('main', st.room === 'classroom' ? 'eye' : 'cat', W(st.room === 'classroom' ? 'teacherBtn' : 'bossBtn'), boss), big('', 'camera', W('photo'), openPhoto), ...(clipType() ? [big('', 'film', W('clip'), openClip)] : []))
}
function drawCounts(c, hidden) {
  const cls = st.room === 'classroom', cell = (k, n, word) => el('button', 'count ' + k, { type: 'button', disabled: n ? null : '', onclick: () => cycle(k) }, el('b', '', {}, String(n)), el('span', '', {}, word))
  counts.replaceChildren(...[['waiting', c.waiting, W(cls ? 'cWait' : 'wait')], ['done', c.done, W(cls ? 'cDone' : 'done')], ['running', c.running, W(cls ? 'cWork' : 'work')], ['error', c.error, W(cls ? 'cErr' : 'err')], ['idle', c.idle, W(cls ? 'cSlack' : 'slack')]].filter(([k, n]) => n || k === 'running' || k === 'idle').map(a => cell(...a)), ...(hidden > 0 ? [el('span', 'hid', {}, W('more', { n: hidden }))] : []))
  demoMark.replaceChildren(...(st.demo ? [el('span', '', {}, W('demoOn')), el('button', '', { type: 'button', onclick: leaveDemo }, W('leaveDemo'))] : [])); demoMark.hidden = !st.demo
}
const keep = (k, v) => space?.storage.set('view-' + k, v).catch(() => {})

// ---- who's in ------------------------------------------------------------------------------------------------------
const seatsFor = (rows) => { const n = st.room === 'classroom' ? rows.length : rows.filter(r => r.status !== 'idle').length; return [9, 12, 16, 20, 24].find(s => n <= s) || 24 }
let late = false
function apply() {
  if (stage.show || stage.elsewhere) { late = true; return } // nobody moves the furniture while the boss is in
  late = false
  const r = roster(st.demo ? st.demo.rows : st.rows), need = seatsFor(r.rows)
  if (need > st.seats || need < st.seats - 7) { st.seats = need; stage.setRoom(st.room, need) } // grow at once, shrink reluctantly
  const shown = { ...r.counts }; stage.setCounts(shown); stage.crew.sync(r.rows, st.first); st.first = false; drawCounts(shown, r.hidden)
  const none = !r.rows.length; empty.hidden = !none; if (none) empty.replaceChildren(el('p', '', {}, W(st.failed ? 'loadFail' : 'empty')), el('button', '', { type: 'button', onclick: st.failed ? load : enterDemo }, W(st.failed ? 'retry' : 'tryDemo')))
  if (picked) { const a = stage.crew.map.get(picked.key); a ? showWho(a) : hideWho() }
}
// The assistants' own pictures, asked for once each. A Mira that has none to give answers with a refusal, and the dot stays.
const faces = new Map(), asked = new Set()
function meet() { for (const { assistant: a } of st.rows) { if (!a || asked.has(a.id) || !space.sessions.avatar) continue; asked.add(a.id); space.sessions.avatar(a.id).then(src => { if (!src) return; const i = new Image(); i.onload = () => faces.set(a.id, i); i.src = src }).catch(() => {}) } }
let busy = false, again = false
async function load() {
  if (busy) { again = true; return } busy = true
  try { const r = await space.sessions.list({ limit: 100 }); st.rows = (r?.sessions || []).map(x => x.unread && x.status === 'idle' ? { ...x, status: 'done' } : x); st.failed = false; meet() } catch (e) { st.failed = !st.rows.length; console.warn('sessions', e?.code || e) }
  busy = false; if (stage && !st.demo) apply(); else if (!stage) drawList()
  if (again) { again = false; setTimeout(load, 400) }
}
const enterDemo = () => { st.demo = new Demo(); st.first = true; apply() }
const leaveDemo = () => { st.demo = null; hideWho(); apply() }
function setRoom(id) { if (st.room === id || stage.elsewhere) return; stage.show = null; st.room = id; keep('room', id); hideWho(); st.seats = 0; stage.t += 0; apply(); drawBar() }

// ---- picking one ---------------------------------------------------------------------------------------------------
const ago = (at) => { const m = Math.floor((Date.now() - (at || 0)) / 6e4); return m < 1 ? W('justNow') : m < 60 ? W('minAgo', { n: m }) : W('hourAgo', { n: Math.floor(m / 60) }) }
function showWho(a) {
  picked = a; stage.picked = a; const r = a.row, look = agentLook(r.agent), demo = r.key.startsWith('demo-')
  cardBox.replaceChildren(...[
    el('div', 'wt', {}, r.title || W('untitled')),
    el('div', 'wm', {}, faces.get(r.assistant?.id) ? el('img', 'av', { src: faces.get(r.assistant.id).src, alt: '' }) : el('i', 'dot', { style: `background:${look.color}` }), el('span', '', {}, [r.assistant?.name, look.name, r.folder].filter(Boolean).join(' · '))),
    el('div', 'ws ' + r.status, {}, el('b', '', {}, (r.status === 'running' && actWord(r.activity)) || W({ running: 'stRunning', waiting: 'stWaiting', error: 'stError', idle: 'stIdle', done: 'stDone' }[r.status])), el('span', '', {}, ago(r.updatedAt))),
    demo ? null : el('button', 'go', { type: 'button', onclick: () => { space.ui.openSession(r.key); hideWho() } }, W({ waiting: 'goAnswer', done: 'goLook' }[r.status] || 'openSession')),
    btn('x', 'x', W('close'), hideWho)].filter(Boolean))
  cardBox.hidden = false; placeWho()
}
function hideWho() { picked = null; if (stage) stage.picked = null; cardBox.hidden = true }
function placeWho() {
  if (!picked || cardBox.hidden) return; const p = stage.screenOf(picked), w = cardBox.offsetWidth, h = cardBox.offsetHeight
  let x = p.x + 34, y = p.y - 20; if (x + w > stage.w - 12) x = p.x - w - 34; x = Math.max(12, Math.min(stage.w - w - 12, x)); y = Math.max(60, Math.min(stage.h - h - 76, y)); cardBox.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`
}
let lastOf = {}
function cycle(k) { const l = stage.crew.list.filter(a => a.row.status === k); if (!l.length) return; lastOf[k] = ((lastOf[k] ?? -1) + 1) % l.length; showWho(l[lastOf[k]]) }
function boss() { hideWho(); stage.playBoss() }

let drag = null
flat.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, turn: stage.turnTo, px: stage.panX, py: stage.panY, moved: false }; flat.setPointerCapture(e.pointerId) })
flat.addEventListener('pointermove', (e) => {
  if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) > 5) drag.moved = true; if (drag.moved) { if (stage.zoomTo > 1.05) { stage.panX = drag.px + dx / stage.w; stage.panY = drag.py + dy / stage.h } else stage.turnTo = Math.max(-0.62, Math.min(0.62, drag.turn - dx * 0.004)) } return }
  const r = flat.getBoundingClientRect(), a = stage.pick(e.clientX - r.left, e.clientY - r.top); stage.hovered = a; flat.style.cursor = a ? 'pointer' : 'grab'
})
flat.addEventListener('pointerup', (e) => { const d = drag; drag = null; if (d?.moved) return; const r = flat.getBoundingClientRect(), a = stage.pick(e.clientX - r.left, e.clientY - r.top); a ? showWho(a) : hideWho() })
flat.addEventListener('pointerleave', () => { if (stage) stage.hovered = null })
flat.addEventListener('wheel', (e) => { e.preventDefault(); stage.zoomTo = Math.max(1, Math.min(3.2, stage.zoomTo * Math.exp(-e.deltaY * 0.0022))); if (stage.zoomTo < 1.04) { stage.panX = stage.panY = 0 } }, { passive: false })
flat.addEventListener('dblclick', () => { stage.zoomTo = 1; stage.panX = stage.panY = 0; stage.turnTo = 0 })
addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (!sheet.hidden) closeSheet(); else hideWho() } })

// ---- photo and clip ------------------------------------------------------------------------------------------------
let shareNames = false, clipBlob = null
const shot = el('canvas', 'shot', { width: CW, height: CH })
function closeSheet() { film.cancel?.(); film.cancel = null; sheet.hidden = true; sheet.replaceChildren(); clipBlob = null }
function captionRow(kind, onChange) {
  const input = el('input', '', { type: 'text', maxlength: 40, value: nextCaption(kind), 'aria-label': W('caption'), oninput: () => onChange() })
  return { input, node: el('div', 'cap', {}, input, btn('ib', 'dice', W('another'), () => { input.value = nextCaption(kind); onChange() })) }
}
const say = (t) => space?.ui.toast(t)
function openPhoto() {
  hideWho(); const kind = st.room, c = shot.getContext('2d', { alpha: false }); shot.width = CW; shot.height = CH
  const draw = () => { card(c, stage, { caption: cap.input.value || ' ', names: shareNames }); stage.restore() }
  const cap = captionRow(kind, draw), blob = () => new Promise(r => shot.toBlob(r, 'image/png'))
  const names = el('label', 'sw', {}, el('input', '', { type: 'checkbox', onchange: (e) => { shareNames = e.target.checked; draw() } }), el('span', '', {}, W('withNames'))); names.firstChild.checked = shareNames
  sheet.replaceChildren(el('div', 'panel', { role: 'dialog', 'aria-label': W('photo') }, shot, el('div', 'side', {}, cap.node, names, el('div', 'acts', {},
    el('button', 'main', { type: 'button', onclick: async () => { try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob() })]); say(W('copied')) } catch { say(W('copyFail')) } } }, W('copyImg')),
    el('button', '', { type: 'button', onclick: async () => { save(await blob(), 'png'); say(W('saved')) } }, W('saveImg')))), btn('x', 'x', W('close'), closeSheet)))
  sheet.hidden = false; draw()
}
function openClip() {
  hideWho(); const cap = captionRow(st.room + 'Clip', () => {}), prog = el('div', 'prog', {}, el('i')), acts = el('div', 'acts'), box = el('div', 'vbox', {}, shot)
  sheet.replaceChildren(el('div', 'panel', { role: 'dialog', 'aria-label': W('clip') }, box, el('div', 'side', {}, cap.node, prog, acts), btn('x', 'x', W('close'), closeSheet))); sheet.hidden = false
  const run = async () => {
    clipBlob = null; box.replaceChildren(shot); prog.hidden = false; acts.replaceChildren(el('p', 'rec', {}, W('recording')))
    const o = { get caption() { return cap.input.value || ' ' }, names: false, filming: true, tick }
    try {
      const b = await film(stage, shot, o, (k) => { prog.firstChild.style.width = `${k * 100}%` }); if (!b || sheet.hidden) return
      clipBlob = b; prog.hidden = true; const v = el('video', 'shot', { autoplay: '', loop: '', playsinline: '', src: URL.createObjectURL(b) }); v.muted = true; box.replaceChildren(v); v.play?.().catch(() => {})
      acts.replaceChildren(el('button', 'main', { type: 'button', onclick: () => { save(clipBlob, clipBlob.type.includes('mp4') ? 'mp4' : 'webm'); say(W('saved')) } }, W('saveClip')), el('button', '', { type: 'button', onclick: run }, W('again')))
    } catch (e) { console.warn('film', e); acts.replaceChildren(el('p', 'rec', {}, W('noRec'))) }
  }
  run()
}

// ---- no 3D: the same facts as a list ---------------------------------------------------------------------------------
function drawList() {
  const r = roster(st.rows, 60); app.replaceChildren(el('div', 'plain', {}, el('p', '', {}, W('noGl')), ...r.rows.map(x => el('button', x.status, { type: 'button', onclick: () => space.ui.openSession(x.key) }, el('i', 'dot', { style: `background:${agentLook(x.agent).color}` }), el('b', '', {}, x.title || W('untitled')), el('span', '', {}, W({ running: 'stRunning', waiting: 'stWaiting', error: 'stError', idle: 'stIdle', done: 'stDone' }[x.status]))))))
}

// ---- go ------------------------------------------------------------------------------------------------------------
function tick(dt) { if (late && !stage.show && !stage.elsewhere) apply(); else if (!stage.show && !stage.elsewhere && st.demo?.tick(dt)) apply(); placeWho() }
async function boot() {
  const get = (k) => Promise.race([space ? space.storage.get('view-' + k).catch(() => null) : null, new Promise(r => setTimeout(r, 900, null))])
  const [room, light, names] = await Promise.all([get('room'), get('light'), get('names')])
  if (room === 'classroom') st.room = room; if (light === 'day' || light === 'night') st.light = light; if (names === false) st.names = false
  document.title = W('name')
  try { stage = new Stage(gl, flat) } catch (e) { console.warn('webgl', e); stage = null; await load(); space?.sessions.watch(load); return }
  if (location.hash.includes('debug')) window.__office = { stage, st, apply, enterDemo, film, card }
  stage.lightMode = st.light; stage.names = st.names; stage.faces = faces; stage.onTick = tick; stage.onLight = (night) => app.classList.toggle('night', night)
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) stage.fps = 12
  const size = () => { const r = app.getBoundingClientRect(); if (r.width < 10 || r.height < 10) return; app.classList.toggle('narrow', r.width < 560); stage.inset = r.width < 560 ? { top: 104, bottom: 84, side: 8 } : { top: 60, bottom: 84, side: 18 }; stage.resize(Math.round(r.width), Math.round(r.height)); if (stage.room && !stage.elsewhere) stage.paint() }
  size(); st.seats = 0; st.rows = []
  // Watch first: what a session is at is told only to a page that is watching.
  space?.sessions.watch(() => { if (!st.demo) load() })
  if (space) await load(); else enterDemo()
  size(); drawBar(); stage.start(); new ResizeObserver(size).observe(app)
  const run = (on) => { if (on) { stage.start(); if (!st.demo) load() } else if (!stage.elsewhere) stage.stop() }
  space?.ui.onVisible(run); if (space && space.ui.visible() === false) run(false)
  setInterval(() => { if (stage.raf && !st.demo) load() }, 60_000)
  gl.addEventListener('webglcontextlost', (e) => { e.preventDefault(); stage.stop() }); gl.addEventListener('webglcontextrestored', () => stage.start())
}
boot()
