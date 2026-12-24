import { siteWall, siteBuilding } from './builder-methods/shell'
import { siteFurn, siteCrate, siteBarrel, siteRock, siteTent } from './builder-methods/props'
import { siteLamp, siteCeilLamp } from './builder-methods/lighting'
import { siteContainer, siteTerminal, siteDoor, siteDevice, sitePickup, siteSecret } from './builder-methods/interactives'
import { siteNpc, siteEnemy } from './builder-methods/actors'
import { type HubShell } from '../hub-upgrade'
import type { Site } from '../terrain'
import { type Gap, type Rnd, type Spec } from './types'

// Делегаты сохраняют полиморфный this цепочек и вызовы переопределяемых методов.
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
    return siteWall.call(this, axis, fixed, from, to, h, t, mat, gaps)
  }
  building(lx: number, lz: number, w: number, d: number, h: number, door: 'n' | 's' | 'e' | 'w' | null, mat = 'concrete', o: any = {}) {
    return siteBuilding.call(this, lx, lz, w, d, h, door, mat, o)
  }
  /** мебель: статичная геометрия, сливается в чанк. ry — поворот вокруг Y */
  furn(kind: string, lx: number, lz: number, ly = 0, ry = 0) {
    return siteFurn.call(this, kind, lx, lz, ly, ry) as this
  }
  crate(lx: number, lz: number, ly = 0.5, size = 1) {
    return siteCrate.call(this, lx, lz, ly, size) as this
  }
  barrel(lx: number, lz: number, ly = 0.5, kind = 'rust') {
    return siteBarrel.call(this, lx, lz, ly, kind) as this
  }
  lamp(lx: number, lz: number, kind: 'hub' | 'amber' | 'red' | 'green' | 'white' = 'amber', h = 4.4) {
    return siteLamp.call(this, lx, lz, kind, h) as this
  }
  ceilLamp(lx: number, lz: number, ly: number, kind: 'hub' | 'amber' | 'red' | 'green' | 'white' = 'amber', circuit?: string, room = false) {
    return siteCeilLamp.call(this, lx, lz, ly, kind, circuit, room) as this
  }
  container(lx: number, lz: number, ly: number, ry: number, name: string, loot: [string, number][], o: any = {}) {
    return siteContainer.call(this, lx, lz, ly, ry, name, loot, o) as this
  }
  terminal(lx: number, lz: number, ry: number, term: string, ly = 0) {
    return siteTerminal.call(this, lx, lz, ry, term, ly) as this
  }
  door(lx: number, lz: number, w: number, h: number, ry: number, o: any = {}) {
    return siteDoor.call(this, lx, lz, w, h, ry, o) as this
  }
  device(lx: number, lz: number, dev: string, ry = 0, o: any = {}) {
    return siteDevice.call(this, lx, lz, dev, ry, o) as this
  }
  npc(npc: string, lx = 0, lz = 0) {
    return siteNpc.call(this, npc, lx, lz) as this
  }
  enemy(type: string, lx: number, lz: number, o: any = {}) {
    return siteEnemy.call(this, type, lx, lz, o) as this
  }
  pickup(item: string, n: number, lx: number, lz: number, ly = 0.3) {
    return sitePickup.call(this, item, n, lx, lz, ly) as this
  }
  secret(lx: number, lz: number, ly: number, w: number, h: number, ry: number, o: any = {}) {
    return siteSecret.call(this, lx, lz, ly, w, h, ry, o) as this
  }
  rock(lx: number, lz: number, r: number) {
    return siteRock.call(this, lx, lz, r) as this
  }
  tent(lx: number, lz: number, ry: number) {
    return siteTent.call(this, lx, lz, ry)
  }
}
