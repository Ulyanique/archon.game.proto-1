import { Chunk } from '../chunk'
import type { World } from '../streaming'
export function WorldDeactivatePhys(this: World, c: Chunk): void {
  if (c.phys) this.onDeactivate(c)
  for (const col of c.cols) this.phys.removeCollider(col)
  c.cols = []
  c.phys = false
  c.physBuild = { terrain: false, road: 0, mine: 0, spec: 0 }
}
