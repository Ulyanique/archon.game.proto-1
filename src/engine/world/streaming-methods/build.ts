import { buildSubsurface } from '../../subsurface/render'
import { buildWater } from '../../water/render'
import { buildRoads } from '../../roads/render'
import { Chunk } from '../chunk'
import { chunkGateOpen } from '../chunk-gate'
import { setupCsmOnScene } from '../../shadow-csm'
import { buildFire } from '../chunk-build/fire'
import { buildTerrain, prepareTerrain } from '../chunk-build/terrain'
import { type LampKind } from '../lighting'
import type { World } from '../streaming'
import { type BuildState, buildSpecBatch, createBuildState, mergeOneLamp, mergeOneMaterial } from './build-specs'

const states = new WeakMap<Chunk, BuildState>()

function ensureBuildState(self: World, c: Chunk): BuildState | null {
  let state = states.get(c)
  if (state) return state
  // Шлюз закрыт (участки эрозии не готовы): возвращаем управление, а не крутим цикл с бесконечным бюджетом.
  if (!chunkGateOpen(c.cx, c.cz)) return null
  state = createBuildState(c)
  states.set(c, state)
  c.group.position.set(state.ox, 0, state.oz)
  self.scene.add(c.group)
  // Недостроенный чанк не виден: иначе пропсы и меши появляются посреди постройки
  // (висящие обломки зданий). Показываем после террейна — дыру до этого закрывает дальний рельеф.
  c.group.visible = false
  return state
}

/** Синхронно достраивает только террейн чанка (спавн/телепорт): физике и глазу
 * земля нужна сразу, пропсы/слияния/лампы дождутся стриминга следующих кадров. */
export function WorldBuildTerrainStage(this: World, c: Chunk): boolean {
  const state = ensureBuildState(this, c)
  if (!state) return false
  if (state.stage !== 'terrain') return true
  if (!prepareTerrain(c, state.ox, state.oz, Infinity)) return false
  buildTerrain(c, state.ox, state.oz)
  c.group.visible = true
  state.stage = 'roads'
  return true
}

/** One call advances at most `operationBudget` bounded build phases. Passing Infinity
 * preserves synchronous construction at explicit startup/load boundaries. */
export function WorldBuild(this: World, c: Chunk, operationBudget = Infinity): boolean {
  const state = ensureBuildState(this, c)
  if (!state) return false
  let remaining = operationBudget
  while (remaining > 0) {
    remaining--
    const phase = state.stage,
      observer = this.buildPhaseObserver,
      started = observer ? performance.now() : 0
    try {
      switch (state.stage) {
        case 'terrain':
          if (!prepareTerrain(c, state.ox, state.oz, 8)) break
          buildTerrain(c, state.ox, state.oz)
          c.group.visible = true
          state.stage = 'roads'
          break
        case 'roads':
          if (!buildRoads(c, true, 1)) break
          state.stage = 'water'
          break
        case 'water':
          buildWater(c)
          state.stage = 'subsurface'
          break
        case 'subsurface':
          if (!buildSubsurface(c, true, 1)) break
          state.stage = 'specs'
          break
        case 'specs':
          buildSpecBatch(c, state)
          if (state.nextSpec >= c.specs.length) {
            state.materials = [...state.byMat]
            state.stage = 'merge'
          }
          break
        case 'merge':
          if (state.nextMaterial < state.materials!.length) mergeOneMaterial(c, state, this.castsShadows)
          else {
            state.lampKinds = Object.keys(state.lampGeos) as (LampKind | 'indoorHub')[]
            state.stage = 'lamps'
          }
          break
        case 'lamps':
          if (state.nextLamp < state.lampKinds!.length) mergeOneLamp(c, state)
          else state.stage = 'fire'
          break
        case 'fire': {
          // Fire is separate/animated; instantiate in bounded batches after static geometry.
          const end = Math.min(state.fireSpots.length, state.nextFire + 8)
          for (; state.nextFire < end; state.nextFire++) buildFire(c, state.fireSpots[state.nextFire], state.ox, state.oz)
          if (state.nextFire >= state.fireSpots.length) {
            states.delete(c)
            // Страховочный CSM-свип по готовому чанку: материалы, созданные после
            // общего обхода сцены (клоны фабрик теряют onBeforeCompile), иначе
            // при включённом CSM светятся всеми каскадами сразу. Без CSM — no-op.
            setupCsmOnScene(c.group)
            return true
          }
          break
        }
      }
    } finally {
      if (observer) observer(c, phase, performance.now() - started)
    }
  }
  return false
}
