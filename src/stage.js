// The camera, the light and the loop.
import { THREE, lerp } from './kit.js'
import { Crew } from './crew.js'
import { Fx, drawOverlay } from './overlay.js'
import { Nav } from './nav.js'
import { Boss } from './robot.js'
import { classroom, office } from './rooms.js'
import { say } from './words.js'

const LIGHT = {
  day: { sky: ['#CFE9F3', '#FBEEDD'], hemi: ['#FFFFFF', '#F0D9BE', 1.75], sun: ['#FFF0D8', 2.5], window: '#CDEBFF', lamp: 0.8, pool: 0, sign: 0.85, hall: '#93A7CC', exposure: 1.0 },
  dusk: { sky: ['#FBC9A2', '#B79AC9'], hemi: ['#FFF0E6', '#D9B8CC', 1.65], sun: ['#FFC79A', 2.1], window: '#FFB37A', lamp: 1.1, pool: 0.3, sign: 1, hall: '#A97F9E', exposure: 1.0 },
  night: { sky: ['#1B2148', '#0E1128'], hemi: ['#97A3F5', '#4A4270', 1.12], sun: ['#A9B8FF', 0.95], window: '#2B3E86', lamp: 1.25, pool: 0.62, sign: 1, hall: '#3C4A80', exposure: 1.05 },
}
export const lightNow = (d = new Date()) => { const h = d.getHours() + d.getMinutes() / 60; return h >= 6.5 && h < 17 ? 'day' : (h >= 17 && h < 19) || (h >= 5.5 && h < 6.5) ? 'dusk' : 'night' }
const C = (a) => new THREE.Color(a)
const v = new THREE.Vector3()

export class Stage {
  constructor(canvas, flat) {
    this.canvas = canvas; this.flat = flat; this.fc = flat.getContext('2d')
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' })
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.NeutralToneMapping; r.setClearColor(0, 0)
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(17, 1, 1, 200)
    this.hemi = new THREE.HemisphereLight('#fff', '#ddd', 1); this.sun = new THREE.DirectionalLight('#fff', 1); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.025; this.sun.shadow.radius = 4
    this.fill = new THREE.DirectionalLight('#DDE6FF', 0.45); this.fill.position.set(-4, 6, 12)
    this.scene.add(this.hemi, this.sun, this.sun.target, this.fill)
    this.fx = new Fx(this); this.crew = new Crew(this); this.boss = new Boss(); this.scene.add(this.boss.group)
    this.t = 0; this.turn = 0; this.turnTo = 0; this.zoom = 1; this.zoomTo = 1; this.panX = 0; this.panY = 0; this.names = true; this.lightMode = 'auto'; this.lit = null; this.picked = null; this.hovered = null; this.fps = 30
    this.inset = { top: 64, bottom: 84, side: 18 }
  }

  setRoom(id, seats) {
    if (this.room) { this.scene.remove(this.room.group); this.room.dispose() }
    this.show = null; this.boss.group.visible = false; this.crew.alerted = false; this.fx.p = []
    const room = this.room = (id === 'classroom' ? classroom : office)(seats); this.scene.add(room.group)
    const { w, d } = room, s = Math.hypot(w, d) / 2 + 1.5, cam = this.sun.shadow.camera
    this.sun.position.set(w / 2 + 9, 15, d / 2 + 5); this.sun.target.position.set(w / 2, 0, d / 2); cam.left = -s; cam.right = s; cam.top = s; cam.bottom = -s; cam.near = 1; cam.far = 42; cam.updateProjectionMatrix()
    this.nav = new Nav(w, d, room.blocks); this.crew.setRoom(room, this.nav); this.lit = null; this.counts && room.counts(this.counts)
  }
  setCounts(c) { this.counts = c; this.room?.counts(c) }

  // ---- light ----
  applyLight(dt) {
    const want = LIGHT[this.lightMode === 'auto' ? lightNow() : this.lightMode]
    if (!this.lit) this.lit = { top: C(want.sky[0]), bot: C(want.sky[1]), hs: C(want.hemi[0]), hg: C(want.hemi[1]), hi: want.hemi[2], sc: C(want.sun[0]), si: want.sun[1], w: C(want.window), h: C(want.hall), lamp: want.lamp, pool: want.pool, sign: want.sign, ex: want.exposure }
    const l = this.lit, k = dt ? 1 - Math.exp(-3.5 * dt) : 1
    l.top.lerp(C(want.sky[0]), k); l.bot.lerp(C(want.sky[1]), k); l.hs.lerp(C(want.hemi[0]), k); l.hg.lerp(C(want.hemi[1]), k); l.sc.lerp(C(want.sun[0]), k); l.w.lerp(C(want.window), k); l.h.lerp(C(want.hall), k)
    l.hi = lerp(l.hi, want.hemi[2], k); l.si = lerp(l.si, want.sun[1], k); l.lamp = lerp(l.lamp, want.lamp, k); l.pool = lerp(l.pool, want.pool, k); l.sign = lerp(l.sign, want.sign, k); l.ex = lerp(l.ex, want.exposure, k)
    this.hemi.color.copy(l.hs); this.hemi.groundColor.copy(l.hg); this.hemi.intensity = l.hi; this.sun.color.copy(l.sc); this.sun.intensity = l.si; this.fill.intensity = 0.2 + l.si * 0.16; this.renderer.toneMappingExposure = l.ex
    this.room.light({ window: l.w, lamp: l.lamp, pool: l.pool, sign: l.sign, hall: l.h }); for (const d of this.room.desks) d.laptop?.night(l.pool / 0.62)
    const css = `linear-gradient(180deg, #${l.top.getHexString()}, #${l.bot.getHexString()})`; if (css !== this.css) { this.css = css; this.canvas.style.background = css; this.onLight?.(l.pool > 0.45) }
  }

  // ---- camera: the whole room, always, whatever the shape of the pane ----
  frame(w, h, inset, { turn = this.turn, zoom = this.zoom, panX = this.panX, panY = this.panY, el = w / h < 0.9 ? 0.8 : 0.6, look = null, crop = 1 } = {}) {
    const cam = this.camera, room = this.room, az = Math.PI / 4 + turn, dir = v.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).clone()
    const uw = Math.max(80, w - inset.side * 2), uh = Math.max(80, h - inset.top - inset.bottom)
    cam.aspect = w / h; const right = new THREE.Vector3(Math.cos(az), 0, -Math.sin(az)), up = new THREE.Vector3().crossVectors(dir, right)
    const pts = []; for (const x of [-0.25, room.w + 0.25]) for (const z of [-0.25, room.d + 0.25]) { pts.push([x, -0.42, z]); if (x < 1 || z < 1) pts.push([x, room.walls, z]); else pts.push([x, 1.1, z]) }
    const target = new THREE.Vector3(room.w / 2, 0.8, room.d / 2); let dist = 40
    cam.near = 1; cam.far = 260
    for (let i = 0; i < 7; i++) {
      cam.position.copy(target).addScaledVector(dir, dist); cam.lookAt(target); cam.updateProjectionMatrix(); cam.updateMatrixWorld()
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const p of pts) { const q = new THREE.Vector3(...p).project(cam); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y) }
      const unit = dist * Math.tan(cam.fov * Math.PI / 360); target.addScaledVector(right, (x0 + x1) / 2 * unit * cam.aspect).addScaledVector(up, (y0 + y1) / 2 * unit)
      dist *= Math.max((x1 - x0) / 2 / (uw / w), (y1 - y0) / 2 / (uh / h))
    }
    if (look && look.k > 0.001) { target.lerp(v.set(look.x, look.y, look.z), look.k); dist /= 1 + (look.zoom - 1) * look.k }
    dist /= zoom * crop; const unit = dist * Math.tan(cam.fov * Math.PI / 360)
    target.addScaledVector(up, ((inset.top - inset.bottom) / h) * unit * 1).addScaledVector(right, -panX * unit * cam.aspect * 2).addScaledVector(up, panY * unit * 2)
    cam.position.copy(target).addScaledVector(dir, dist); cam.lookAt(target); cam.updateProjectionMatrix(); cam.updateMatrixWorld()
    this.ppuOf = h / (2 * unit)
  }
  view(w, h) { const cam = this.camera, out = { x: 0, y: 0 }, q = new THREE.Vector3(); return { w, h, ppu: this.ppuOf, at: (x, y, z) => { q.set(x, y, z).project(cam); out.x = (q.x + 1) / 2 * w; out.y = (1 - q.y) / 2 * h; return { x: out.x, y: out.y } } } }

  /** A tall, narrow pane lets the two empty corners of the diamond run off its sides. */
  get crop() { return this.w / this.h < 0.62 ? 1.24 : this.w / this.h < 0.85 ? 1.12 : 1 }
  resize(w, h) { this.w = w; this.h = h; const dpr = this.dpr = Math.min(2, window.devicePixelRatio || 1); this.renderer.setPixelRatio(dpr); this.renderer.setSize(w, h, false); this.flat.width = Math.round(w * dpr); this.flat.height = Math.round(h * dpr) }

  // ---- the loop ----
  start() { if (this.raf) return; let last = performance.now(), acc = 0; const step = (n) => { this.raf = requestAnimationFrame(step); acc += n - last; last = n; const gap = 1000 / this.fps - 2; if (acc < gap) return; const dt = Math.min(0.08, acc / 1000); acc = 0; this.advance(dt); if (!this.elsewhere) this.paint() }; this.raf = requestAnimationFrame(step) }
  stop() { cancelAnimationFrame(this.raf); this.raf = 0 }
  advance(dt) {
    this.t += dt; const k = 1 - Math.exp(-9 * dt); this.turn += (this.turnTo - this.turn) * k; this.zoom += (this.zoomTo - this.zoom) * k
    this.applyLight(dt); this.crew.update(this.t, dt); this.runShow(dt); this.boss.update(this.t); this.fx.update(dt); this.room.tick(this.t); this.onTick?.(dt)
  }
  paint() {
    this.frame(this.w, this.h, this.inset, { look: this.look(), crop: this.crop }); this.renderer.render(this.scene, this.camera)
    const c = this.fc; c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); c.clearRect(0, 0, this.w, this.h)
    drawOverlay(c, this.view(this.w, this.h), this, { names: this.names, fs: Math.max(11, Math.min(14, this.ppuOf * 0.2)) })
  }
  /** One frame at another size, room and flat layer together, drawn into `ctx` at (x, y). */
  paintInto(ctx, x, y, w, h, o) {
    const r = this.renderer; if (this.sized !== `${w}x${h}`) { r.setPixelRatio(1); r.setSize(w, h, false); this.sized = `${w}x${h}` }
    this.frame(w, h, o.inset, { turn: o.turn ?? this.turn, zoom: o.zoom ?? 1, panX: 0, panY: 0, el: o.el, look: o.film ? this.look(true) : o.look || null }); r.render(this.scene, this.camera)
    const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#' + this.lit.top.getHexString()); g.addColorStop(1, '#' + this.lit.bot.getHexString()); ctx.fillStyle = g; ctx.fillRect(x, y, w, h)
    ctx.drawImage(r.domElement, x, y, w, h); ctx.save(); ctx.translate(x, y); ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip(); drawOverlay(ctx, this.view(w, h), this, { names: o.names, fs: o.fs }); ctx.restore()
  }
  restore() { this.sized = ''; this.resize(this.w, this.h); if (this.raf) this.paint() }

  // ---- the boss is coming ----
  /** Where the camera leans while the boss is about: all the way in a clip, half as far on the page, not at all once you have zoomed yourself. */
  look(film) {
    if (!film && (!this.show || this.zoomTo > 1.05 || this.fps < 20)) return null
    const tau = this.show ? this.show.tau : this.filmed ? 99 : -1; let out = null
    for (const [a, b, c, d, x, y, z, zoom] of this.room.shots) { const s = (q) => { q = Math.min(1, Math.max(0, q)); return q * q * (3 - 2 * q) }, k = s((tau - a) / (b - a)) * (1 - s((tau - c) / (d - c))); if (k > 0.001) out = { x, y, z, zoom, k: film ? k : k * 0.5 } }
    return out
  }
  playBoss() { if (this.show) return false; this.show = { tau: 0, on: false, off: false }; this.filmed = true; return true }
  runShow(dt) {
    const s = this.show; if (!s) return; s.tau += dt; this.room.bossShow(this.boss, s.tau)
    if (!s.on && s.tau >= this.room.alert[0]) { s.on = true; this.crew.alarm() }
    const teacher = this.room.id === 'classroom'; if (!s.said && s.tau > (teacher ? 2.4 : 6.2)) { s.said = true; s.say = { text: say(teacher ? 'teacher' : 'boss', Math.random()), until: this.t + 1.8 } }
    if (!s.off && s.tau >= this.room.alert[1]) { s.off = true; this.crew.relax() }
    if (s.tau >= this.room.bossLen) { this.show = null; this.boss.group.visible = false; this.onShowEnd?.() }
  }

  pick(px, py) { const rc = this.rc || (this.rc = new THREE.Raycaster()); this.frame(this.w, this.h, this.inset, { look: this.look(), crop: this.crop }); rc.setFromCamera(new THREE.Vector2(px / this.w * 2 - 1, 1 - py / this.h * 2), this.camera); const hit = rc.intersectObjects(this.crew.list.map(a => a.robot.hit), false)[0]; return hit ? hit.object.userData.actor : null }
  screenOf(a) { const w = a.robot.crown(new THREE.Vector3()); return this.view(this.w, this.h).at(w.x, w.y, w.z) }
}
