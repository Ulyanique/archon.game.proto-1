import { buildRoads } from '../../roads/render'
import { buildSubsurface } from '../../subsurface/render'
import { CHUNK } from '../../terrain'
import { Chunk } from '../chunk'
import { buildTerrain, prepareTerrain } from '../chunk-build/terrain'
import type { World } from '../streaming'
import { COLLIDER_ACTIVATION_SOFT_BUDGET_MS, WorldActivatePhys } from './activate-phys'

/** Prepare only data required by terrain/road/mine collision. Rendering is deferred
 * to the ordinary update budget, so emergency continuity does not also build meshes. */
export function WorldBuildPhysicsData(
  this: World,
  c: Chunk,
  terrainRowBudget = Infinity,
  colliderBudget = Infinity,
  roadWorkBudget = terrainRowBudget === Infinity ? Infinity : 1,
  activationTimeBudget = terrainRowBudget === Infinity ? Infinity : COLLIDER_ACTIVATION_SOFT_BUDGET_MS,
) {
  const ox = c.cx * CHUNK,
    oz = c.cz * CHUNK,
    measure = <T>(phase: string, build: () => T): T => {
      const observer = this.physicsBuildObserver
      if (!observer) return build()
      const started = performance.now()
      try {
        return build()
      } finally {
        observer(c, phase, performance.now() - started)
      }
    },
    terrainObserver = this.physicsBuildObserver
      ? (phase: string, elapsedMs: number) => this.physicsBuildObserver?.(c, `terrain-${phase}`, elapsedMs)
      : undefined,
    roadStepObserver = this.physicsBuildObserver
      ? (phase: string, elapsedMs: number, detail?: string) => {
          if (elapsedMs >= 1) this.physicsBuildObserver?.(c, `road-step-${phase}${detail ? `:${detail}` : ''}`, elapsedMs)
        }
      : undefined
  const terrainReady = measure('terrain-data', () =>
    terrainRowBudget === Infinity
      ? (buildTerrain(c, ox, oz, false), true)
      : prepareTerrain(c, ox, oz, terrainRowBudget, terrainObserver),
  )
  // Road geometry uses only the procedural network and natural heights, so it can
  // advance alongside terrain without publishing either phase as collision-ready.
  const roadReady = measure('road-data', () => buildRoads(c, false, roadWorkBudget, roadStepObserver))
  if (!terrainReady || !roadReady) return false
  measure('subsurface-data', () => buildSubsurface(c, false))
  return c.phys || measure('activate-colliders', () => WorldActivatePhys.call(this, c, colliderBudget, activationTimeBudget))
}
