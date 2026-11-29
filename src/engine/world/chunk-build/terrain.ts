import { cutMineTerrain } from '../../subsurface/terrain-cut'
import * as THREE from 'three'
import { clipTunnelTerrain } from '../../roads/terrain-cut'
import { hubGroundMaterial } from '../../ground-surfaces'
import { mat } from '../../materials'
import { groundColor, heightAt } from '../../terrain'
import { Chunk } from '../chunk'
import { RES, STEP } from '../streaming-resources'
export function buildTerrain(c: Chunk, ox: number, oz: number): void {
  const n1 = RES + 1
  const pos = new Float32Array(n1 * n1 * 3),
    col = new Float32Array(n1 * n1 * 3),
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
      pos[v * 3] = i * STEP
      pos[v * 3 + 1] = h
      pos[v * 3 + 2] = j * STEP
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
  let localPos = pos,
    colorData = col,
    textureData = uv
  if (cut) {
    wv = cut.vertices
    terrainIndex = cut.indices
    colorData = cut.colors
    textureData = cut.uv
    localPos = wv.slice()
    for (let i = 0; i < localPos.length; i += 3) {
      localPos[i] -= ox
      localPos[i + 2] -= oz
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(localPos, 3))
  g.setAttribute('color', new THREE.BufferAttribute(colorData, 3))
  g.setAttribute('uv', new THREE.BufferAttribute(textureData, 2))
  g.setIndex(new THREE.BufferAttribute(terrainIndex, 1))
  g.computeVertexNormals()
  const ground = mat('ground') as THREE.MeshStandardMaterial
  const tm = new THREE.Mesh(g, c.cx >= -1 && c.cx <= 0 && c.cz >= -1 && c.cz <= 0 ? hubGroundMaterial(ground) : ground)
  tm.receiveShadow = true
  c.group.add(tm)
  c.geos.push(g)
  c.verts = wv
  c.idx = terrainIndex
}
