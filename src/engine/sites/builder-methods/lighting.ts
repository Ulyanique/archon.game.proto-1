import type { B } from '../builder'

export function siteLamp(this: B, lx: number, lz: number, kind: 'hub' | 'amber' | 'red' | 'green' | 'white' = 'amber', h = 4.4) {
  this.box(lx, h / 2, lz, 0.18, h, 0.18, 'dark')
  this.box(lx + 0.0, h + 0.1, lz, 0.9, 0.12, 0.4, 'dark')
  return this.add({
    k: 'lamp',
    x: this.s.x + lx,
    y: this.s.y0 + h - 0.1,
    z: this.s.z + lz,
    kind,
  })
}

export function siteCeilLamp(this: B, lx: number, lz: number, ly: number, kind: 'hub' | 'amber' | 'red' | 'green' | 'white' = 'amber', circuit?: string, room = false) {
  return this.add({
    k: 'lamp',
    x: this.s.x + lx,
    y: this.s.y0 + ly,
    z: this.s.z + lz,
    kind,
    ceil: true,
    circuit,
    ...(room ? { room } : {}),
  })
}
