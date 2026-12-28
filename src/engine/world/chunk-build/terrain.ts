import { createMineTerrainCut, type MineTerrainCut } from '../../subsurface/terrain-cut'
import { cutShaftFromTerrain } from '../../home/bunker/shaft-terrain'
import * as THREE from 'three'
import { createTunnelTerrainClip } from '../../roads/terrain-cut'
import { hubGroundMaterial } from '../../ground-surfaces'
import { landSurface, landSurfaceFor } from '../../lands'
import { mat } from '../../materials'
import { groundColor, heightAt } from '../../terrain'
import { Chunk } from '../chunk'
import { RES, STEP } from '../streaming-resources'
import { chunkEntrances } from '../../volume/entrance-world'
import { filterEntranceTriangles } from '../../volume/entrances'

export type TerrainPhaseObserver = (phase: string, elapsedMs: number) => void

type TerrainBuildState = {
  hs: Float32Array
  colors: Float32Array
  uv: Float32Array
  land: Float32Array
  vertices: Float32Array
  normals: Float32Array
  nextHeightRow: number
  nextVertexRow: number
  terrainIndices?: Uint32Array
  tunnelClipTask?: ReturnType<typeof createTunnelTerrainClip>
  tunnelClipInitialized: boolean
  cutTask?: ReturnType<typeof createMineTerrainCut>
  cutInitialized: boolean
}
const builds = new WeakMap<Chunk, TerrainBuildState>()

function measureTerrainPhase<T>(observer: TerrainPhaseObserver | undefined, phase: string, work: () => T): T {
  if (!observer) return work()
  const started = performance.now()
  try {
    return work()
  } finally {
    observer(phase, performance.now() - started)
  }
}

function createState(): TerrainBuildState {
  const n1 = RES + 1
  return {
    hs: new Float32Array((n1 + 2) * (n1 + 2)),
    colors: new Float32Array(n1 * n1 * 3),
    uv: new Float32Array(n1 * n1 * 2),
    land: new Float32Array(n1 * n1 * 4),
    vertices: new Float32Array(n1 * n1 * 3),
    normals: new Float32Array(n1 * n1 * 3),
    nextHeightRow: -1,
    nextVertexRow: 0,
    tunnelClipInitialized: false,
    cutInitialized: false,
  }
}

function sampleHeightRow(state: TerrainBuildState, row: number, ox: number, oz: number) {
  const n1 = RES + 1,
    width = n1 + 2
  for (let i = -1; i <= n1; i++) state.hs[(row + 1) * width + i + 1] = heightAt(ox + i * STEP, oz + row * STEP)
}

function buildVertexRow(state: TerrainBuildState, row: number, ox: number, oz: number) {
  const n1 = RES + 1,
    width = n1 + 2,
    H = (i: number, j: number) => state.hs[(j + 1) * width + i + 1],
    rgb: [number, number, number] = [0, 0, 0]
  for (let i = 0; i < n1; i++) {
    const v = row * n1 + i,
      h = H(i, row),
      wx = ox + i * STEP,
      wz = oz + row * STEP,
      dx = H(i + 1, row) - H(i - 1, row),
      dz = H(i, row + 1) - H(i, row - 1),
      sl = Math.hypot(dx, dz) / (2 * STEP * 2),
      length = Math.hypot(dx, 2 * STEP, dz)
    // Нормаль по высоте соседей, а не по треугольникам чанка: на его границе нет светлой полосы.
    state.normals[v * 3] = -dx / length
    state.normals[v * 3 + 1] = (2 * STEP) / length
    state.normals[v * 3 + 2] = -dz / length
    state.vertices[v * 3] = wx
    state.vertices[v * 3 + 1] = h
    state.vertices[v * 3 + 2] = wz
    groundColor(wx, wz, h, sl, rgb)
    state.colors[v * 3] = rgb[0]
    state.colors[v * 3 + 1] = rgb[1]
    state.colors[v * 3 + 2] = rgb[2]
    landSurface(wx, wz, state.land, v * 4)
    state.uv[v * 2] = wx / 9
    state.uv[v * 2 + 1] = wz / 9
  }
}

function createTerrainIndices() {
  const indices = new Uint32Array(RES * RES * 6)
  let next = 0
  for (let j = 0; j < RES; j++)
    for (let i = 0; i < RES; i++) {
      const a = j * (RES + 1) + i,
        b = a + 1,
        c = a + RES + 1,
        d = c + 1
      indices[next++] = a
      indices[next++] = c
      indices[next++] = b
      indices[next++] = b
      indices[next++] = c
      indices[next++] = d
    }
  return indices
}

function publishTerrain(c: Chunk, state: TerrainBuildState, mineCut: MineTerrainCut | null) {
  // Проём служебной шахты бункера: применяется поверх вырезки штольни (если она есть).
  const base = mineCut ?? { vertices: state.vertices, indices: state.terrainIndices!, colors: state.colors, uv: state.uv }
  const cut = cutShaftFromTerrain(base.vertices, base.indices, base.colors, base.uv) ?? mineCut
  c.verts = cut?.vertices ?? state.vertices
  // Входы в пещеры (провалы и трубки в скалах) вырезают треугольники рельефа; без флага входов нет.
  c.idx = filterEntranceTriangles(c.verts, cut?.indices ?? state.terrainIndices!, chunkEntrances(c.cx, c.cz))
  c.terrainColors = cut?.colors ?? state.colors
  c.terrainUv = cut?.uv ?? state.uv
  // Вырезка шахты добавляет свои грани: их нормали считаются по треугольникам.
  c.terrainNormals = cut ? null : state.normals
  c.terrainLand = cut ? null : state.land
  builds.delete(c)
}

/** Tunnel clipping and mine subtraction both yield between bounded source-triangle batches. */
function finishTerrain(c: Chunk, state: TerrainBuildState, triangleBudget: number, observer?: TerrainPhaseObserver) {
  if (!state.tunnelClipInitialized) {
    const indices = measureTerrainPhase(observer, 'index-create', createTerrainIndices)
    state.tunnelClipTask = measureTerrainPhase(
      observer,
      'tunnel-clip-init',
      () => createTunnelTerrainClip(state.vertices, indices),
    ) ?? undefined
    if (!state.tunnelClipTask) state.terrainIndices = indices
    state.tunnelClipInitialized = true
  }
  if (state.tunnelClipTask) {
    if (!measureTerrainPhase(observer, 'tunnel-clip-work', () => state.tunnelClipTask!.process(triangleBudget))) return false
    state.terrainIndices = state.tunnelClipTask.result!
    state.tunnelClipTask = undefined
  }
  if (!state.cutInitialized) {
    state.cutTask = measureTerrainPhase(
      observer,
      'mine-cut-init',
      () => createMineTerrainCut(state.vertices, state.terrainIndices!, state.colors, state.uv),
    ) ?? undefined
    state.cutInitialized = true
    if (!state.cutTask) {
      publishTerrain(c, state, null)
      return true
    }
  }
  if (measureTerrainPhase(observer, 'mine-cut-work', () => state.cutTask!.process(triangleBudget))) {
    publishTerrain(c, state, state.cutTask!.result)
    return true
  }
  return false
}

/** Advance deterministic terrain/collision data generation by at most `rowBudget`
 * row units. Returns true once authoritative terrain arrays are ready. */
export function prepareTerrain(c: Chunk, ox: number, oz: number, rowBudget = 8, observer?: TerrainPhaseObserver): boolean {
  if (c.verts && c.idx && c.terrainColors && c.terrainUv) return true
  const state = builds.get(c) ?? createState()
  builds.set(c, state)
  const n1 = RES + 1
  measureTerrainPhase(observer, 'row-generation', () => {
    let work = Math.max(1, Math.floor(rowBudget))
    while (work > 0 && state.nextVertexRow < n1) {
      if (state.nextHeightRow <= state.nextVertexRow + 1 && state.nextHeightRow <= n1) {
        sampleHeightRow(state, state.nextHeightRow++, ox, oz)
      } else {
        buildVertexRow(state, state.nextVertexRow++, ox, oz)
      }
      work--
    }
  })
  if (state.nextVertexRow === n1) finishTerrain(c, state, Math.max(64, Math.floor(rowBudget) * 8), observer)
  return !!c.verts && !!c.idx && !!c.terrainColors && !!c.terrainUv
}

function addTerrainMesh(c: Chunk, ox: number, oz: number) {
  const positions = c.verts!.slice()
  for (let i = 0; i < positions.length; i += 3) {
    positions[i] -= ox
    positions[i + 2] -= oz
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.BufferAttribute(c.terrainColors!, 3))
  geometry.setAttribute('uv', new THREE.BufferAttribute(c.terrainUv!, 2))
  geometry.setAttribute('land', new THREE.BufferAttribute(c.terrainLand ?? landSurfaceFor(c.verts!), 4))
  geometry.setIndex(new THREE.BufferAttribute(c.idx!, 1))
  if (c.terrainNormals) geometry.setAttribute('normal', new THREE.BufferAttribute(c.terrainNormals, 3))
  else geometry.computeVertexNormals()
  const ground = mat('ground') as THREE.MeshStandardMaterial
  const mesh = new THREE.Mesh(geometry, c.cx >= -1 && c.cx <= 0 && c.cz >= -1 && c.cz <= 0 ? hubGroundMaterial(ground) : ground)
  mesh.receiveShadow = true
  c.group.add(mesh)
  c.geos.push(geometry)
}

/** Generate full terrain synchronously for explicit warm/emergency callers; normal
 * World.update advances the same pure data task a few rows per budget phase. */
export function buildTerrain(c: Chunk, ox: number, oz: number, render = true): void {
  while (!prepareTerrain(c, ox, oz, RES * 4)) {}
  if (render) addTerrainMesh(c, ox, oz)
}
