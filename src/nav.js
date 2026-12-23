// Walking without passing through desks: A* on a small grid, then the corners pulled straight.
const CELL = 0.25
export class Nav {
  constructor(w, d, blocks, pad = 0.17) {
    this.nx = Math.ceil(w / CELL); this.nz = Math.ceil(d / CELL); this.g = new Uint8Array(this.nx * this.nz)
    for (let i = 0; i < this.nx; i++) for (let j = 0; j < this.nz; j++) {
      const x = (i + 0.5) * CELL, z = (j + 0.5) * CELL
      if (x < 0.3 || z < 0.3 || x > w - 0.2 || z > d - 0.2 || blocks.some(b => x > b[0] - pad && x < b[2] + pad && z > b[1] - pad && z < b[3] + pad)) this.g[i + j * this.nx] = 1
    }
  }
  free(i, j) { return i >= 0 && j >= 0 && i < this.nx && j < this.nz && !this.g[i + j * this.nx] }
  near(x, z) {
    const ci = Math.floor(x / CELL), cj = Math.floor(z / CELL)
    for (let r = 0; r < 14; r++) { let best = null, bd = 1e9; for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r || !this.free(ci + i, cj + j)) continue; const d = i * i + j * j; if (d < bd) { bd = d; best = [ci + i, cj + j] } } if (best) return best }
    return [ci, cj]
  }
  clear(a, b) {
    const n = Math.ceil(Math.hypot(a[0] - b[0], a[1] - b[1]) * 3)
    for (let k = 0; k <= n; k++) if (!this.free(Math.round(a[0] + (b[0] - a[0]) * k / n), Math.round(a[1] + (b[1] - a[1]) * k / n))) return false
    return true
  }
  /** World points from one place to another, ending exactly there. */
  path(ax, az, bx, bz) {
    const s = this.near(ax, az), e = this.near(bx, bz), nx = this.nx, id = (i, j) => i + j * nx
    const open = [[0, s[0], s[1]]], cost = new Map([[id(...s), 0]]), from = new Map()
    let found = false
    while (open.length) {
      let bi = 0; for (let k = 1; k < open.length; k++) if (open[k][0] < open[bi][0]) bi = k
      const [, i, j] = open.splice(bi, 1)[0]
      if (i === e[0] && j === e[1]) { found = true; break }
      const c0 = cost.get(id(i, j))
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
        if (!di && !dj) continue
        const a = i + di, b = j + dj
        if (!this.free(a, b) || (di && dj && (!this.free(a, j) || !this.free(i, b)))) continue
        const c = c0 + (di && dj ? 1.414 : 1), k = id(a, b)
        if (c < (cost.get(k) ?? 1e9)) { cost.set(k, c); from.set(k, id(i, j)); open.push([c + Math.hypot(a - e[0], b - e[1]), a, b]) }
      }
    }
    const out = [[bx, bz]]
    if (found) {
      const cells = []; let k = id(...e); while (k !== undefined) { cells.push([k % nx, Math.floor(k / nx)]); k = from.get(k) }
      cells.reverse()
      const keep = [cells[0]]; let at = 0
      while (at < cells.length - 1) { let far = at + 1; for (let q = cells.length - 1; q > at + 1; q--) if (this.clear(cells[at], cells[q])) { far = q; break } keep.push(cells[far]); at = far }
      out.unshift(...keep.map(([i, j]) => [(i + 0.5) * CELL, (j + 0.5) * CELL]))
    }
    return out
  }
}
