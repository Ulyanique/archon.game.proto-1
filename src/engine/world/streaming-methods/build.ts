import { buildSubsurface } from '../../subsurface/render'
import { buildWater } from '../../water/render'
import * as THREE from 'three'
import { buildRoads } from '../../roads/render'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { mat } from '../../materials'
import { CHUNK } from '../../terrain'
import { Chunk } from '../chunk'
import { buildBox } from '../chunk-build/box'
import { buildBush } from '../chunk-build/bush'
import { buildFire } from '../chunk-build/fire'
import { buildFurn } from '../chunk-build/furn'
import { buildGable } from '../chunk-build/gable'
import { buildLamp } from '../chunk-build/lamp'
import { buildPaving } from '../chunk-build/paving'
import { buildPole } from '../chunk-build/pole'
import { buildRock } from '../chunk-build/rock'
import { buildTerrain, prepareTerrain } from '../chunk-build/terrain'
import { buildTurretpad } from '../chunk-build/turretpad'
import { buildWear } from '../chunk-build/wear'
import { buildWire } from '../chunk-build/wire'
import { indoorHubMat, lampMats, type LampKind } from '../lighting'
import type { World } from '../streaming'

type BuildState = {
  ox: number
  oz: number
  byMat: Map<string, THREE.BufferGeometry[]>
  furnMats: Map<string, THREE.Material>
  fireSpots: { x: number; y: number; z: number }[]
  lampGeos: Record<LampKind | 'indoorHub', THREE.BufferGeometry[]>
  stage: 'terrain' | 'roads' | 'water' | 'subsurface' | 'specs' | 'merge' | 'lamps' | 'fire'
  nextSpec: number
  materials?: [string, THREE.BufferGeometry[]][]
  nextMaterial: number
  materialOffset: number
  nextFire: number
  lampKinds?: (LampKind | 'indoorHub')[]
  nextLamp: number
}
const states = new WeakMap<Chunk, BuildState>()
const SPEC_BATCH = 12
const SPEC_PHASE_BUDGET_MS = 3

function createState(c: Chunk): BuildState {
  return {
    ox: c.cx * CHUNK,
    oz: c.cz * CHUNK,
    byMat: new Map(),
    furnMats: new Map(),
    fireSpots: [],
    lampGeos: { hub: [], amber: [], red: [], green: [], white: [], indoorHub: [] },
    stage: 'terrain',
    nextSpec: 0,
    nextMaterial: 0,
    materialOffset: 0,
    nextFire: 0,
    nextLamp: 0,
  }
}

function buildSpecBatch(c: Chunk, state: BuildState) {
  const { ox, oz, byMat, furnMats, fireSpots, lampGeos } = state
  const push = (m: string, geo: THREE.BufferGeometry) => {
    ;(byMat.get(m) ?? byMat.set(m, []).get(m)!).push(geo)
  }
  const end = Math.min(c.specs.length, state.nextSpec + SPEC_BATCH),
    started = performance.now()
  let processed = 0
  while (state.nextSpec < end && (processed === 0 || performance.now() - started < SPEC_PHASE_BUDGET_MS)) {
    const s = c.specs[state.nextSpec],
      lx = s.x - ox,
      lz = s.z - oz,
      args = { s, c, lx, lz, ox, oz, furnMats, fireSpots, push, lampGeos }
    switch (s.k) {
      case 'paving':
        buildPaving(args)
        break
      case 'box':
        buildBox(args)
        break
      case 'wear':
        buildWear(args)
        break
      case 'gable':
        buildGable(args)
        break
      case 'turretpad':
        buildTurretpad(args)
        break
      case 'rock':
        buildRock(args)
        break
      case 'kit':
      case 'furn':
        buildFurn(args)
        break
      case 'bush':
        buildBush(args)
        break
      case 'pole':
        buildPole(args)
        break
      case 'wire':
        buildWire(args)
        break
      case 'lamp':
        buildLamp(args)
        break
    }
    state.nextSpec++
    processed++
  }
}

const MERGE_BATCH = 32
function mergeOneMaterial(c: Chunk, state: BuildState, castsShadows: boolean) {
  const [key, geos] = state.materials![state.nextMaterial],
    batch = geos.slice(state.materialOffset, state.materialOffset + MERGE_BATCH)
  state.materialOffset += batch.length
  if (state.materialOffset >= geos.length) {
    state.nextMaterial++
    state.materialOffset = 0
  }
  const merged = mergeGeometries(
    batch.map((geometry) => (geometry.index ? geometry.toNonIndexed() : geometry)),
    false,
  )
  batch.forEach((geometry) => geometry.dispose())
  if (!merged) return
  const mesh = new THREE.Mesh(merged, key.startsWith('furn:') ? (state.furnMats.get(key.slice(5)) ?? mat('wood')) : mat(key))
  mesh.userData.cast = !(
    (mesh.material as THREE.Material).userData.surfaceOverlay || (mesh.material as THREE.Material).userData.groundDetail
  )
  mesh.castShadow = castsShadows && mesh.userData.cast
  mesh.receiveShadow = true
  if ((mesh.material as THREE.Material).userData.surfaceOverlay) mesh.renderOrder = 1
  c.group.add(mesh)
  c.geos.push(merged)
}

function mergeOneLamp(c: Chunk, state: BuildState) {
  const kind = state.lampKinds![state.nextLamp++],
    geos = state.lampGeos[kind]
  if (!geos.length) return
  // Lamp panels use a texture: retaining their UVs is essential.
  for (const geometry of geos) if (!geometry.attributes.uv) geometry.deleteAttribute('uv')
  const merged = mergeGeometries(
    geos.map((geometry) => geometry.toNonIndexed()),
    false,
  )
  if (merged) {
    c.group.add(new THREE.Mesh(merged, kind === 'indoorHub' ? indoorHubMat : lampMats[kind]))
    c.geos.push(merged)
  }
}

/** One call advances at most `operationBudget` bounded build phases. Passing Infinity
 * preserves synchronous construction at explicit startup/load boundaries. */
export function WorldBuild(this: World, c: Chunk, operationBudget = Infinity): boolean {
  let state = states.get(c)
  if (!state) {
    state = createState(c)
    states.set(c, state)
    c.group.position.set(state.ox, 0, state.oz)
    this.scene.add(c.group)
  }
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
