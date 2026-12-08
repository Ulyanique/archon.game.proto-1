import type { B } from '../builder'
import { heightAt } from '../../terrain'

export function siteFurn(this: B, kind: string, lx: number, lz: number, ly = 0, ry = 0) {
  return this.add({
    k: 'furn',
    kind,
    x: this.s.x + lx,
    y: this.s.y0 + ly,
    z: this.s.z + lz,
    ry,
  })
}

export function siteCrate(this: B, lx: number, lz: number, ly = 0.5, size = 1) {
  return this.add({
    k: 'prop',
    type: 'crate',
    x: this.s.x + lx,
    y: this.s.y0 + ly,
    z: this.s.z + lz,
    size,
  })
}

export function siteBarrel(this: B, lx: number, lz: number, ly = 0.5, kind = 'rust') {
  return this.add({
    k: 'prop',
    type: 'barrel',
    x: this.s.x + lx,
    y: this.s.y0 + ly,
    z: this.s.z + lz,
    kind,
  })
}

export function siteRock(this: B, lx: number, lz: number, r: number) {
  const x = this.s.x + lx,
    z = this.s.z + lz
  return this.add({
    k: 'rock',
    x,
    y: heightAt(x, z) + r * 0.25,
    z,
    r,
    sq: 0.6 + this.r() * 0.5,
    seed: this.r(),
  })
}

export function siteTent(this: B, lx: number, lz: number, ry: number) {
  this.box(lx, 1.0, lz, 3.2, 0.12, 3.6, 'cloth', { ry, solid: false })
  this.box(lx, 0.55, lz - 1.9, 3.0, 1.0, 0.1, 'cloth', { ry: 0, solid: true })
  this.box(lx - 1.5, 0.5, lz, 0.1, 1.0, 3.4, 'cloth')
  this.box(lx + 1.5, 0.5, lz, 0.1, 1.0, 3.4, 'cloth')
}
