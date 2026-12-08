import { X } from '../../ctx'
import type { Actor } from '../actor'
import { _a, _b } from '../actor-resources'
export function ActorGroundHint(this: Actor): number {
  if (X.now - this.runtime.ghT > 0.4) {
    this.runtime.ghT = X.now
    const h = X.phys.raycast(_a.set(this.pos.x, this.pos.y + 20, this.pos.z), _b.set(0, -1, 0), 60, undefined, (c) => {
      const o = X.phys.owners.get(c.handle)
      return !!o && (o.kind === 'terrain' || o.kind === 'static')
    })
    this.runtime.gh = h ? h.point.y : this.pos.y - this.hover
  }
  return this.runtime.gh
}
