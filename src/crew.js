// Who stands where. Takes the session list, keeps one worker per session, and walks them between their places.
import { THREE, hash, rng } from './kit.js'
import { Robot } from './robot.js'
import { say } from './words.js'

const DAY = 864e5
// `done`: finished, and you have not looked at it yet.
const RANK = { waiting: 0, done: 1, running: 2, error: 3, idle: 4 }

/** The sessions worth a place in the room: everything live, and what moved in the last day. */
export function roster(rows, max = 24, now = Date.now()) {
  const live = rows.filter(r => r && r.key && RANK[r.status] !== undefined && (r.status === 'running' || r.status === 'waiting' || r.status === 'done' || now - (r.updatedAt || 0) < DAY))
  live.sort((a, b) => RANK[a.status] - RANK[b.status] || (b.updatedAt || 0) - (a.updatedAt || 0))
  const counts = { running: 0, waiting: 0, done: 0, error: 0, idle: 0 }; for (const r of live) counts[r.status]++
  // Leave some room for the ones having fun: a wall of desks says less than a room with both.
  const busy = live.filter(r => r.status !== 'idle').slice(0, max), idle = live.filter(r => r.status === 'idle').slice(0, Math.min(10, max - Math.min(busy.length, max)))
  return { rows: [...busy, ...idle], counts, hidden: live.length - busy.length - idle.length }
}

export class Crew {
  constructor(stage) { this.stage = stage; this.map = new Map(); this.leaving = []; this.alerted = false; this.next = 2; this.chatter = null }
  get list() { return [...this.map.values()] }

  setRoom(room, nav) {
    this.room = room; this.nav = nav
    for (const s of [...room.desks, ...room.idle, ...room.queue, ...room.corner]) s.by = null
    for (const a of [...this.leaving]) this.remove(a)
    for (const a of this.map.values()) { a.spot = null; a.path = null; a.cheer = 0; a.bubble = null; a.robot.gift = null; a.robot.scarf.visible = !!room.scarves; this.place(a, true) }
    for (const d of room.desks) d.laptop?.set('off')
    this.refreshDesks(); this.fillQueue(true)
  }

  sync(rows, first) {
    const seen = new Set(rows.map(r => r.key))
    for (const [k, a] of this.map) if (!seen.has(k)) { this.map.delete(k); this.release(a); a.later = null; a.cheer = 0; a.bubble = null; a.robot.gift = null; if (first) this.remove(a); else { this.leaving.push(a); this.go(a, { ...this.room.enter, ry: 0, pose: 'stand', seatH: 0, out: true }) } }
    let i = 0
    for (const row of rows) {
      let a = this.map.get(row.key)
      if (!a) {
        const robot = new Robot(row); robot.scarf.visible = !!this.room.scarves
        a = { key: row.key, row, robot, rand: rng(hash(row.key) ^ 77), spot: null, path: null, yaw: 0, cheer: 0, grow: first ? -i * 0.045 : 1, seed: (hash(row.key) % 997) / 997 }
        this.map.set(row.key, a); this.stage.scene.add(robot.group); robot.hit.userData.actor = a
        if (first) this.place(a, true)
        else { a.x = this.room.enter.x; a.z = this.room.enter.z; robot.group.position.set(a.x, 0, a.z); a.grow = 0; this.place(a, false) }
      } else {
        const was = a.row.status; a.row = row
        if (was !== row.status) this.changed(a, was); else this.act(a)
      }
      i++
    }
    this.unstack(first); this.fillQueue(first); this.refreshDesks()
  }

  /** Two can be given one seat while others are still on their way out of theirs: whoever lost it looks again. */
  unstack(now) { for (let k = 0; k < 3; k++) { const lost = this.list.filter(a => a.spot && a.spot.by !== a); if (!lost.length) return; for (const a of lost) { a.spot = null; a.desk = null; this.place(a, now) } } }

  changed(a, was) {
    if (this.alerted) return // sorted out when the boss has left
    if ((row(a) === 'idle' || row(a) === 'done') && (was === 'running' || was === 'waiting')) {
      a.cheer = 2.6; this.stage.fx.confetti(a.robot.crown(new THREE.Vector3())); a.bubble = { text: say('done', a.rand()), until: this.stage.t + 2.6, kind: 'good' }
      if (this.room.scarves) a.robot.gift = 'flower'
    } else this.place(a, false)
  }

  /** At its desk, it does what its session is at. */
  act(a) { if (row(a) === 'running' && !a.path && !a.cheer && !this.alerted && a.goal && BUSY.has(a.robot.pose)) { a.robot.setPose(doing(a), a.goal.seatH || 0); this.refreshDesks() } }

  /** Give the worker the place its state asks for. */
  place(a, now) {
    const st = row(a), room = this.room
    let spot = null
    if (st === 'waiting') {
      if (room.queue.length) spot = room.queue.find(s => !s.by || s.by === a)
      if (!spot) spot = { ...this.desk(a), pose: 'raise', seatH: 0, back: 0 }
    } else if (st === 'error') {
      spot = room.corner.length ? room.corner.find(s => !s.by || s.by === a) : null
      if (!spot) spot = { ...this.desk(a), pose: 'slump' }
    } else if (st === 'done') spot = { ...this.desk(a), pose: 'present', seatH: 0 }
    else if (st === 'running') spot = { ...this.desk(a), pose: doing(a) }
    else if (room.idle.length) spot = room.idle.find(s => !s.by || s.by === a)
    else { const p = room.idlePoses[hash(a.key) % room.idlePoses.length]; spot = { ...this.desk(a), pose: p } }
    if (!spot) spot = { ...this.desk(a), pose: 'napDesk' }
    this.take(a, spot, now)
  }
  desk(a) {
    const d = this.room.desks; if (a.desk && d.includes(a.desk) && (!a.desk.by || a.desk.by === a)) return a.desk
    const start = hash(a.key) % d.length; for (let i = 0; i < d.length; i++) { const s = d[(start + i * 5) % d.length] ?? d[i]; if (!s.by || s.by === a) return s }
    return d.find(s => !s.by) || d[start]
  }
  take(a, spot, now) {
    const real = this.seatOf(spot)
    if (a.spot && a.spot !== real && a.spot.by === a) a.spot.by = null
    if (real) { real.by = a; if (this.room.desks.includes(real)) a.desk = real }
    a.spot = real; a.goal = spot
    if (now) { a.x = spot.x; a.z = spot.z; a.yaw = spot.ry; a.path = null; this.arrive(a) } else this.go(a, spot)
  }
  seatOf(s) { for (const l of [this.room.desks, this.room.idle, this.room.queue, this.room.corner]) for (const q of l) if (q === s || (q.x === s.x && q.z === s.z)) return q; return null }
  release(a) { if (a.spot?.by === a) a.spot.by = null; a.spot = null }

  go(a, spot, run = false) {
    a.goal = spot; a.run = run
    if (Math.hypot(a.x - spot.x, a.z - spot.z) < 0.05) { a.path = null; return this.arrive(a) }
    a.path = this.nav.path(a.x, a.z, spot.x, spot.z); a.robot.setPose(run ? 'run' : 'walk', 0)
  }
  arrive(a) { const s = a.goal; a.path = null; if (s.out) return this.remove(a); a.robot.setPose(s.pose, s.seatH || 0); this.refreshDesks() }
  remove(a) { const i = this.leaving.indexOf(a); if (i >= 0) this.leaving.splice(i, 1); this.stage.scene.remove(a.robot.group); a.robot.dispose() }

  /** Close the gaps in the line, in the order they came. */
  fillQueue(now) {
    const q = this.room.queue; if (!q.length) return
    for (let i = 1; i < q.length; i++) if (q[i].by && !q[i - 1].by) { const a = q[i].by; this.take(a, q[i - 1], now); i = 0 }
  }
  refreshDesks() {
    for (const d of this.room.desks) if (d.laptop) { const a = d.by, here = a && !a.path; d.laptop.set(here && a.robot.pose === 'slump' ? 'error' : here && (BUSY.has(a.robot.pose) || a.robot.pose === 'fake') ? 'on' : 'off', a?.robot.color) }
  }

  // ---- the boss is coming -------------------------------------------------------------------------------------------
  alarm() {
    this.alerted = true; let k = 0
    for (const a of this.map.values()) {
      if (row(a) !== 'idle') continue
      a.cheer = 0; a.robot.gift = null; a.before = a.goal; const wait = 0.05 + (k++ % 6) * 0.09
      if (this.room.pretend === 'seat') { a.later = [wait, () => { a.robot.setPose('study', a.goal.seatH); this.stage.fx.puff(a) }]; continue }
      const free = this.room.desks.filter(d => !d.by).sort((p, q) => Math.hypot(p.x - a.x, p.z - a.z) - Math.hypot(q.x - a.x, q.z - a.z))[0]
      if (free) { if (a.spot?.by === a) a.spot.by = null; free.by = a; a.spot = free; a.later = [wait, () => this.go(a, { ...free, pose: 'fake' }, true)] }
      else a.later = [wait, () => { a.path = null; a.robot.setPose('hide', 0) }]
      a.bubble = { text: '!', until: this.stage.t + 0.9, kind: 'bang' }
    }
    const idle = this.list.filter(a => row(a) === 'idle'); this.panicSay = idle.length ? [2.6, idle[Math.floor(idle.length / 2)]] : null
  }
  relax() {
    this.alerted = false; let k = 0
    this.settle = 1.6
    for (const a of this.map.values()) { a.later = [0.15 + (k++ % 7) * 0.16, () => this.place(a, false)] }
  }

  update(t, dt) {
    for (const a of [...this.map.values(), ...this.leaving]) {
      if (a.later && (a.later[0] -= dt) <= 0) { const f = a.later[1]; a.later = null; f() }
      if (a.cheer > 0) { a.cheer -= dt; a.robot.setPose('cheer', 0); if (a.cheer <= 0) { a.robot.gift = null; if (!this.alerted) this.place(a, false) } }
      else if (a.path) {
        let step = (a.run ? 4.3 : 1.55) * dt
        while (step > 0 && a.path.length) { const [x, z] = a.path[0], dx = x - a.x, dz = z - a.z, len = Math.hypot(dx, dz); if (len > 0.001) a.want = Math.atan2(dx, dz); if (len <= step) { a.x = x; a.z = z; step -= len; a.path.shift() } else { a.x += dx / len * step; a.z += dz / len * step; step = 0 } }
        if (!a.path.length) this.arrive(a)
      } else a.want = a.goal?.ry ?? 0
      const turn = Math.atan2(Math.sin(a.want - a.yaw), Math.cos(a.want - a.yaw)); a.yaw += turn * (1 - Math.exp(-12 * dt))
      a.grow = Math.min(1, a.grow + dt * 2.6); const g = a.grow <= 0 ? 0.0001 : 1 + 2.2 * (a.grow - 1) ** 3 + 1.2 * (a.grow - 1) ** 2
      const R = a.robot; R.group.position.set(a.x, 0, a.z); R.group.rotation.y = a.yaw; R.group.scale.setScalar(Math.max(0.0001, g)); R.update(t, dt)
      const lit = this.stage.picked === a ? 1 : (row(a) === 'waiting' || row(a) === 'done') && !a.path ? 0.42 + Math.sin(t * 4) * 0.2 : this.stage.hovered === a ? 0.5 : 0
      R.halo.material.opacity += (lit - R.halo.material.opacity) * 0.2
      this.stage.fx.from(a, t, dt)
    }
    if (this.settle > 0 && (this.settle -= dt) <= 0) { this.unstack(false); this.fillQueue(false) }
    for (const d of this.room.desks) d.laptop?.tick(dt, t)
    if (this.panicSay && this.alerted && (this.panicSay[0] -= dt) <= 0) { const a = this.panicSay[1]; a.bubble = { text: say('panic', a.rand()), until: t + 2.6, kind: 'warn' }; this.panicSay = null }
    // One of them says something now and then.
    this.next -= dt
    if (this.next < 0 && !this.alerted) {
      this.next = 3.2 + Math.random() * 2.4; const c = !!this.room.scarves
      const pool = this.list.filter(a => !a.path && !a.cheer && !(a.bubble && a.bubble.until > t) && row(a) !== 'waiting' && row(a) !== 'done' && a !== this.chatter)
      const a = pool[Math.floor(Math.random() * pool.length)]
      if (a) { this.chatter = a; const s = row(a); a.bubble = { text: say(s === 'error' ? (c ? 'punish' : 'error') : s === 'running' ? (c ? 'runningC' : 'running') : c ? 'idleC' : 'idle', Math.random()), until: t + 2.8, kind: s === 'error' ? 'bad' : 'plain' } }
    }
  }
}
const row = (a) => a.row.status
const DOES = { thinking: 'think', search: 'hunt', web: 'hunt', command: 'hammer' }, BUSY = new Set(['type', 'write', 'think', 'hunt', 'hammer'])
/** Without a word from Mira (or in one it does not know), plain work: typing, or writing in class. */
function doing(a) { return DOES[a.row.activity] || (a.robot.scarf.visible ? 'write' : 'type') }
