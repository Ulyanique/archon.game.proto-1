import type { Actor } from '../actor'
export function ActorRollLoot(this: Actor): [string, number][] {
  const out: [string, number][] = []
  if (this.def)
    for (const [id, a, b] of this.def.loot) {
      const n = a + Math.floor(Math.random() * (b - a + 1))
      if (n > 0 && (a > 0 || Math.random() < 0.5)) out.push([id, n])
    }
  if (this.npc?.loot) for (const [id, n] of this.npc.loot) out.push([id, n])
  return out
}
