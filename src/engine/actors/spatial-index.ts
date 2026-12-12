import type { Actor } from './actor'

const CELL_SIZE = 32
// The linear scan is cheaper for the small actor groups this game usually has.
const INDEX_THRESHOLD = 64
const keyOf = (x: number, z: number) => `${Math.floor(x / CELL_SIZE)},${Math.floor(z / CELL_SIZE)}`

/** Reusable broad-phase for local actor queries; exact range checks stay in world space. */
class ActorSpatialIndex {
  private readonly cells = new Map<string, Actor[]>()
  private readonly cellOf = new Map<Actor, string>()
  private actors: Actor[] | null = null
  private valid = false

  rebuild(actors: Actor[]) {
    if (actors.length < INDEX_THRESHOLD) {
      if (this.cellOf.size > 0) {
        this.cells.clear()
        this.cellOf.clear()
      }
      this.actors = actors
      this.valid = true
      return
    }
    this.cells.clear()
    this.cellOf.clear()
    this.actors = actors
    for (const actor of actors) this.insert(actor)
    this.valid = true
  }

  invalidate() {
    this.valid = false
  }

  clear() {
    this.cells.clear()
    this.cellOf.clear()
    this.actors = null
    this.valid = false
  }

  update(actor: Actor) {
    if (!this.valid || !this.cellOf.has(actor)) return
    const next = keyOf(actor.pos.x, actor.pos.z)
    const previous = this.cellOf.get(actor)!
    if (next === previous) return
    this.removeFromCell(actor, previous)
    this.insert(actor)
  }

  query(actors: Actor[], x: number, z: number, radius: number, out: Actor[]) {
    out.length = 0
    const radiusSquared = radius * radius
    if (actors.length < INDEX_THRESHOLD) {
      for (const actor of actors) {
        const dx = actor.pos.x - x
        const dz = actor.pos.z - z
        if (dx * dx + dz * dz <= radiusSquared) out.push(actor)
      }
      return out
    }
    if (!this.valid || this.actors !== actors || this.cellOf.size !== actors.length) this.rebuild(actors)
    const minX = Math.floor((x - radius) / CELL_SIZE)
    const maxX = Math.floor((x + radius) / CELL_SIZE)
    const minZ = Math.floor((z - radius) / CELL_SIZE)
    const maxZ = Math.floor((z + radius) / CELL_SIZE)
    for (let cellX = minX; cellX <= maxX; cellX++) {
      for (let cellZ = minZ; cellZ <= maxZ; cellZ++) {
        const bucket = this.cells.get(`${cellX},${cellZ}`)
        if (!bucket) continue
        for (const actor of bucket) {
          const dx = actor.pos.x - x
          const dz = actor.pos.z - z
          if (dx * dx + dz * dz <= radiusSquared) out.push(actor)
        }
      }
    }
    return out
  }

  private insert(actor: Actor) {
    const key = keyOf(actor.pos.x, actor.pos.z)
    let bucket = this.cells.get(key)
    if (!bucket) this.cells.set(key, (bucket = []))
    bucket.push(actor)
    this.cellOf.set(actor, key)
  }

  private removeFromCell(actor: Actor, key: string) {
    const bucket = this.cells.get(key)
    if (!bucket) return
    const index = bucket.indexOf(actor)
    if (index >= 0) {
      bucket[index] = bucket[bucket.length - 1]
      bucket.pop()
    }
    if (bucket.length === 0) this.cells.delete(key)
  }
}

const index = new ActorSpatialIndex()

/** Rebuild once per simulation step so all local AI queries share the same broad-phase. */
export const rebuildActorSpatialIndex = (actors: Actor[]) => index.rebuild(actors)
export const invalidateActorSpatialIndex = () => index.invalidate()
export const clearActorSpatialIndex = () => index.clear()
export const updateActorSpatialIndex = (actor: Actor) => index.update(actor)

/** Returns an exact XZ-radius result in the supplied reusable output array. */
export const queryActorsNear = (actors: Actor[], x: number, z: number, radius: number, out: Actor[]) =>
  index.query(actors, x, z, radius, out)
