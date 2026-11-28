import { NPCS } from '../../game/story'
import { type HubShell } from '../hub-upgrade'
import { heightAt, type Site } from '../terrain'
import { type Gap, type Rnd, type Spec } from './types'

export class B {
  specs: Spec[] = []
  hubShells: HubShell[] = []
  n = 0
  constructor(
    public s: Site,
    public r: Rnd,
  ) {}
  id(t = 's') {
    return `${this.s.id}:${t}${this.n++}`
  }
  add(sp: Omit<Spec, 'id'> & { id?: string }) {
    this.specs.push({ id: sp.id ?? this.id(), ...sp } as Spec)
    return this
  }
  box(lx: number, ly: number, lz: number, sx: number, sy: number, sz: number, mat: string, o: any = {}) {
    return this.add({
      k: 'box',
      x: this.s.x + lx,
      y: this.s.y0 + ly,
      z: this.s.z + lz,
      sx,
      sy,
      sz,
      mat,
      ry: o.ry ?? 0,
      solid: o.solid !== false,
      tilt: o.tilt,
    })
  }
  /** стена вдоль оси с проёмами; axis 'x': вдоль X при фикс. z */
  wall(axis: 'x' | 'z', fixed: number, from: number, to: number, h: number, t: number, mat: string, gaps: Gap[] = []) {
    const gs = [...gaps].sort((a, b) => a.c - b.c)
    let cur = from
    const seg = (a: number, b: number, y0: number, y1: number) => {
      if (b - a < 0.05 || y1 - y0 < 0.05) return
      const cx = (a + b) / 2,
        cy = (y0 + y1) / 2
      if (axis === 'x') this.box(cx, cy, fixed, b - a, y1 - y0, t, mat)
      else this.box(fixed, cy, cx, t, y1 - y0, b - a, mat)
    }
    for (const g of gs) {
      seg(cur, g.c - g.w / 2, 0, h)
      if ((g.bottom ?? 0) > 0) seg(g.c - g.w / 2, g.c + g.w / 2, 0, g.bottom!)
      if ((g.top ?? 2.8) < h) seg(g.c - g.w / 2, g.c + g.w / 2, g.top ?? 2.8, h)
      cur = g.c + g.w / 2
    }
    seg(cur, to, 0, h)
  }
  building(lx: number, lz: number, w: number, d: number, h: number, door: 'n' | 's' | 'e' | 'w' | null, mat = 'concrete', o: any = {}) {
    const start = this.specs.length
    const t = o.t ?? 0.5,
      dw = o.doorW ?? 2.6,
      dh = o.doorH ?? 2.8
    const gapFor = (side: string): Gap[] => {
      const g: Gap[] = door === side ? [{ c: side === 'n' || side === 's' ? lx : lz, w: dw, top: dh }] : []
      for (const x of o.gaps?.[side] ?? []) g.push(x)
      return g
    }
    if (!o.skip?.n) this.wall('x', lz - d / 2, lx - w / 2, lx + w / 2, h, t, mat, gapFor('n'))
    if (!o.skip?.s) this.wall('x', lz + d / 2, lx - w / 2, lx + w / 2, h, t, mat, gapFor('s'))
    if (!o.skip?.w) this.wall('z', lx - w / 2, lz - d / 2, lz + d / 2, h, t, mat, gapFor('w'))
    if (!o.skip?.e) this.wall('z', lx + w / 2, lz - d / 2, lz + d / 2, h, t, mat, gapFor('e'))
    if (o.roof !== false) this.box(lx, h + 0.15, lz, w + 0.6, 0.3, d + 0.6, o.roofMat ?? 'concrete2')
    if (o.floor !== false) this.box(lx, 0.05, lz, w, 0.1, d, 'concrete2')
    if (this.s.type === 'hub')
      this.hubShells.push({ x: lx, z: lz, w, d, h, door, material: mat, options: o, specs: this.specs.slice(start) })
  }
  /** мебель: статичная геометрия, сливается в чанк. ry — поворот вокруг Y */
  furn(kind: string, lx: number, lz: number, ly = 0, ry = 0) {
    return this.add({ k: 'furn', kind, x: this.s.x + lx, y: this.s.y0 + ly, z: this.s.z + lz, ry })
  }
  crate(lx: number, lz: number, ly = 0.5, size = 1) {
    return this.add({ k: 'prop', type: 'crate', x: this.s.x + lx, y: this.s.y0 + ly, z: this.s.z + lz, size })
  }
  barrel(lx: number, lz: number, ly = 0.5, kind = 'rust') {
    return this.add({ k: 'prop', type: 'barrel', x: this.s.x + lx, y: this.s.y0 + ly, z: this.s.z + lz, kind })
  }
  lamp(lx: number, lz: number, kind: 'hub' | 'amber' | 'red' | 'green' | 'white' = 'amber', h = 4.4) {
    this.box(lx, h / 2, lz, 0.18, h, 0.18, 'dark')
    this.box(lx + 0.0, h + 0.1, lz, 0.9, 0.12, 0.4, 'dark')
    return this.add({ k: 'lamp', x: this.s.x + lx, y: this.s.y0 + h - 0.1, z: this.s.z + lz, kind })
  }
  ceilLamp(lx: number, lz: number, ly: number, kind: 'hub' | 'amber' | 'red' | 'green' | 'white' = 'amber') {
    return this.add({ k: 'lamp', x: this.s.x + lx, y: this.s.y0 + ly, z: this.s.z + lz, kind, ceil: true })
  }
  container(lx: number, lz: number, ly: number, ry: number, name: string, loot: [string, number][], o: any = {}) {
    return this.add({ k: 'container', x: this.s.x + lx, y: this.s.y0 + ly, z: this.s.z + lz, ry, name, loot, ...o })
  }
  terminal(lx: number, lz: number, ry: number, term: string, ly = 0) {
    return this.add({ k: 'terminal', x: this.s.x + lx, y: this.s.y0 + ly, z: this.s.z + lz, ry, term })
  }
  door(lx: number, lz: number, w: number, h: number, ry: number, o: any = {}) {
    return this.add({ k: 'door', x: this.s.x + lx, y: this.s.y0, z: this.s.z + lz, w, h, ry, ...o })
  }
  device(lx: number, lz: number, dev: string, ry = 0, o: any = {}) {
    return this.add({ k: 'device', dev, x: this.s.x + lx, y: this.s.y0 + (o.ly ?? 0), z: this.s.z + lz, ry, ...o })
  }
  npc(npc: string, lx = 0, lz = 0) {
    const n = NPCS[npc]
    return this.add({ id: 'npc:' + npc, k: 'npc', npc, x: n ? n.post[0] : this.s.x + lx, y: this.s.y0, z: n ? n.post[1] : this.s.z + lz })
  }
  enemy(type: string, lx: number, lz: number, o: any = {}) {
    return this.add({
      k: 'enemy',
      type,
      x: this.s.x + lx,
      y: this.s.y0,
      z: this.s.z + lz,
      ...o,
      patrol: o.patrol?.map((p: number[]) => [this.s.x + p[0], this.s.z + p[1]]),
    })
  }
  pickup(item: string, n: number, lx: number, lz: number, ly = 0.3) {
    return this.add({ k: 'pickup', item, n, x: this.s.x + lx, y: this.s.y0 + ly, z: this.s.z + lz })
  }
  secret(lx: number, lz: number, ly: number, w: number, h: number, ry: number, o: any = {}) {
    return this.add({ k: 'secret', x: this.s.x + lx, y: this.s.y0 + ly, z: this.s.z + lz, w, h, ry, ...o })
  }
  rock(lx: number, lz: number, r: number) {
    const x = this.s.x + lx,
      z = this.s.z + lz
    return this.add({ k: 'rock', x, y: heightAt(x, z) + r * 0.25, z, r, sq: 0.6 + this.r() * 0.5, seed: this.r() })
  }
  tent(lx: number, lz: number, ry: number) {
    this.box(lx, 1.0, lz, 3.2, 0.12, 3.6, 'cloth', { ry, solid: false })
    this.box(lx, 0.55, lz - 1.9, 3.0, 1.0, 0.1, 'cloth', { ry: 0, solid: true })
    this.box(lx - 1.5, 0.5, lz, 0.1, 1.0, 3.4, 'cloth')
    this.box(lx + 1.5, 0.5, lz, 0.1, 1.0, 3.4, 'cloth')
  }
}
