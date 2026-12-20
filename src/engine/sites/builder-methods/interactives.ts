import type { B } from '../builder'

export function siteContainer(this: B, lx: number, lz: number, ly: number, ry: number, name: string, loot: [string, number][], o: any = {}) {
  return this.add({
    k: 'container',
    x: this.s.x + lx,
    y: this.s.y0 + ly,
    z: this.s.z + lz,
    ry,
    name,
    loot,
    ...o,
  })
}

export function siteTerminal(this: B, lx: number, lz: number, ry: number, term: string, ly = 0) {
  return this.add({
    k: 'terminal',
    x: this.s.x + lx,
    y: this.s.y0 + ly,
    z: this.s.z + lz,
    ry,
    term,
  })
}

export function siteDoor(this: B, lx: number, lz: number, w: number, h: number, ry: number, o: any = {}) {
  return this.add({
    k: 'door',
    x: this.s.x + lx,
    y: this.s.y0,
    z: this.s.z + lz,
    w,
    h,
    ry,
    ...o,
  })
}

export function siteDevice(this: B, lx: number, lz: number, dev: string, ry = 0, o: any = {}) {
  return this.add({
    k: 'device',
    dev,
    x: this.s.x + lx,
    y: this.s.y0 + (o.ly ?? 0),
    z: this.s.z + lz,
    ry,
    ...o,
  })
}

export function sitePickup(this: B, item: string, n: number, lx: number, lz: number, ly = 0.3) {
  return this.add({
    k: 'pickup',
    item,
    n,
    x: this.s.x + lx,
    y: this.s.y0 + ly,
    z: this.s.z + lz,
  })
}

export function siteSecret(this: B, lx: number, lz: number, ly: number, w: number, h: number, ry: number, o: any = {}) {
  return this.add({
    k: 'secret',
    x: this.s.x + lx,
    y: this.s.y0 + ly,
    z: this.s.z + lz,
    w,
    h,
    ry,
    ...o,
  })
}
