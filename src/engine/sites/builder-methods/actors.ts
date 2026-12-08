import type { B } from '../builder'
import { NPCS } from '../../../game/story'

export function siteNpc(this: B, npc: string, lx = 0, lz = 0) {
  const n = NPCS[npc]
  return this.add({
    id: 'npc:' + npc,
    k: 'npc',
    npc,
    x: n ? n.post[0] : this.s.x + lx,
    y: this.s.y0 + (n?.post[2] ?? 0),
    z: n ? n.post[1] : this.s.z + lz,
  })
}

export function siteEnemy(this: B, type: string, lx: number, lz: number, o: any = {}) {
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
