import { cutMineTerrain } from '../../subsurface/terrain-cut'
import * as THREE from 'three'
import { clipTunnelTerrain } from '../../roads/terrain-cut'
import { hubGroundMaterial } from '../../ground-surfaces'
import { mat } from '../../materials'
import { groundColor, heightAt } from '../../terrain'
import { Chunk } from '../chunk'
import { RES, STEP } from '../streaming-resources'

type TerrainBuildState = {
  hs: Float32Array
  colors: Float32Array
  uv: Float32Array
  vertices: Float32Array
  nextHeightRow: number
  nextVertexRow: number
}
const builds = new WeakMap<Chunk, TerrainBuildState>()

function createState(): TerrainBuildState {
  const n1 = RES + 1
  return {
    hs: new Float32Array((n1 + 2) * (n1 + 2)),
    colors: new Float32Array(n1 * n1 * 3),
    uv: new Float32Array(n1 * n1 * 2),
    vertices: new Float32Array(n1 * n1 * 3),
    nextHeightRow: -1,
    nextVertexRow: 0,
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
      sl = Math.hypot(H(i + 1, row) - H(i - 1, row), H(i, row + 1) - H(i, row - 1)) / (2 * STEP * 2)
    state.vertices[v * 3] = wx
    state.vertices[v * 3 + 1] = h
    state.vertices[v * 3 + 2] = wz
    groundColor(wx, wz, h, sl, rgb)
    state.colors[v * 3] = rgb[0]
    state.colors[v * 3 + 1] = rgb[1]
    state.colors[v * 3 + 2] = rgb[2]
    state.uv[v * 2] = wx / 9
    state.uv[v * 2 + 1] = wz / 9
  }
}

function finishTerrain(c: Chunk, state: TerrainBuildState) {
  const idx = new Uint32Array(RES * RES * 6)
  let k = 0
  for (let j = 0; j < RES; j++)
    for (let i = 0; i < RES; i++) {
      const a = j * (RES + 1) + i,
        b = a + 1,
        cc = a + RES + 1,
        d = cc + 1
      idx[k++] = a
      idx[k++] = cc
      idx[k++] = b
      idx[k++] = b
      idx[k++] = cc
      idx[k++] = d
    }
  // Tunnel portals and mines are holes in BOTH visible and physical terrain.
  let vertices = state.vertices,
    terrainIndex = clipTunnelTerrain(vertices, idx)
  const cut = cutMineTerrain(vertices, terrainIndex, state.colors, state.uv)
  let colors = state.colors,
    uv = state.uv
  if (cut) {
    vertices = cut.vertices
    terrainIndex = cut.indices
    colors = cut.colors
    uv = cut.uv
  }
  c.verts = vertices
  c.idx = terrainIndex
  c.terrainColors = colors
  c.terrainUv = uv
  builds.delete(c)
}

/** Advance deterministic terrain/collision data generation by at most `rowBudget`
 * row units. Returns true once authoritative terrain arrays are ready. */
export function prepareTerrain(c: Chunk, ox: number, oz: number, rowBudget = 8): boolean {
  if (c.verts && c.idx && c.terrainColors && c.terrainUv) return true
  const state = builds.get(c) ?? createState()
  builds.set(c, state)
  const n1 = RES + 1
  let work = Math.max(1, Math.floor(rowBudget))
  while (work > 0 && state.nextVertexRow < n1) {
    if (state.nextHeightRow <= state.nextVertexRow + 1 && state.nextHeightRow <= n1) {
      sampleHeightRow(state, state.nextHeightRow++, ox, oz)
    } else {
      buildVertexRow(state, state.nextVertexRow++, ox, oz)
    }
    work--
  }
  if (state.nextVertexRow === n1) finishTerrain(c, state)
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
  geometry.setIndex(new THREE.BufferAttribute(c.idx!, 1))
  geometry.computeVertexNormals()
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
