import { cutMineTerrain } from '../../subsurface/terrain-cut'
import * as THREE from 'three'
import { clipTunnelTerrain } from '../../roads/terrain-cut'
import { hubGroundMaterial } from '../../ground-surfaces'
import { mat } from '../../materials'
import { groundColor, heightAt } from '../../terrain'
import { Chunk } from '../chunk'
import { RES, STEP } from '../streaming-resources'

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

/** Generate authoritative terrain collision arrays. Visual BufferGeometry creation
 * is separable so an active vehicle can recover collision data without also building
 * and uploading a render mesh in the same fixed step. */
export function buildTerrain(c: Chunk, ox: number, oz: number, render = true): void {
  if (c.verts && c.idx && c.terrainColors && c.terrainUv) {
    if (render) addTerrainMesh(c, ox, oz)
    return
  }

  const n1 = RES + 1
  const col = new Float32Array(n1 * n1 * 3),
    uv = new Float32Array(n1 * n1 * 2)
  let wv = new Float32Array(n1 * n1 * 3)
  const hs = new Float32Array((n1 + 2) * (n1 + 2))
  for (let j = -1; j <= n1; j++) for (let i = -1; i <= n1; i++) hs[(j + 1) * (n1 + 2) + i + 1] = heightAt(ox + i * STEP, oz + j * STEP)
  const H = (i: number, j: number) => hs[(j + 1) * (n1 + 2) + i + 1]
  const rgb: [number, number, number] = [0, 0, 0]
  for (let j = 0; j < n1; j++)
    for (let i = 0; i < n1; i++) {
      const v = j * n1 + i,
        h = H(i, j)
      const wx = ox + i * STEP,
        wz = oz + j * STEP
      wv[v * 3] = wx
      wv[v * 3 + 1] = h
      wv[v * 3 + 2] = wz
      const sl = Math.hypot(H(i + 1, j) - H(i - 1, j), H(i, j + 1) - H(i, j - 1)) / (2 * STEP * 2)
      groundColor(wx, wz, h, sl, rgb)
      col[v * 3] = rgb[0]
      col[v * 3 + 1] = rgb[1]
      col[v * 3 + 2] = rgb[2]
      uv[v * 2] = wx / 9
      uv[v * 2 + 1] = wz / 9
    }
  const idx = new Uint32Array(RES * RES * 6)
  let k = 0
  for (let j = 0; j < RES; j++)
    for (let i = 0; i < RES; i++) {
      const a = j * n1 + i,
        b = a + 1,
        cc = a + n1,
        d = cc + 1
      idx[k++] = a
      idx[k++] = cc
      idx[k++] = b
      idx[k++] = b
      idx[k++] = cc
      idx[k++] = d
    }
  // A tunnel portal is a real hole in BOTH visual and physical terrain.
  let terrainIndex = clipTunnelTerrain(wv, idx)
  const cut = cutMineTerrain(wv, terrainIndex, col, uv)
  let colorData = col,
    textureData = uv
  if (cut) {
    wv = cut.vertices
    terrainIndex = cut.indices
    colorData = cut.colors
    textureData = cut.uv
  }
  c.verts = wv
  c.idx = terrainIndex
  c.terrainColors = colorData
  c.terrainUv = textureData
  if (render) addTerrainMesh(c, ox, oz)
}
