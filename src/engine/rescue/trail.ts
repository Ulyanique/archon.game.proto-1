export interface Crumb { x: number; y: number; z: number; yaw: number }

/** Следы пройденного пути: только места, где игрок действительно стоял. */
export class Trail {
  private readonly crumbs: Crumb[] = []
  constructor(private readonly step = 3, private readonly size = 24) {}

  add(crumb: Crumb) {
    const last = this.crumbs.at(-1)
    if (last && distance(last, crumb) < this.step) return
    this.crumbs.push(crumb)
    if (this.crumbs.length > this.size) this.crumbs.shift()
  }
  /** Последняя точка не ближе `away` метров, прошедшая проверку. Всё, что новее, забывается: оно и завело в ловушку. */
  back(from: { x: number; y: number; z: number }, away: number, fits: (crumb: Crumb) => boolean): Crumb | null {
    while (this.crumbs.length) {
      const crumb = this.crumbs.at(-1)!
      if (distance(crumb, from) >= away && fits(crumb)) return crumb
      this.crumbs.pop()
    }
    return null
  }
  clear() { this.crumbs.length = 0 }
  get length() { return this.crumbs.length }
}

const distance = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
