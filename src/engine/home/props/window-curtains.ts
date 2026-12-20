import * as THREE from 'three'
import { Parts, batchStaticAssembly } from '../../assemblies'
import { geo, metal } from '../../assemblies/resources'
import { mat } from '../../materials'

function drapedFabric(width: number, height: number, depth: number, folds: number, cacheKey: string) {
  return geo(cacheKey, () => {
    const columns = 16, rows = 12
    const positions: number[] = [], uvs: number[] = [], indices: number[] = []
    for (let row = 0; row <= rows; row++) {
      const v = row / rows
      for (let col = 0; col <= columns; col++) {
        const u = col / columns
        const x = (u - 0.5) * width * (1 - 0.025 * Math.sin(v * Math.PI))
        const y = (v - 0.5) * height
        const z = Math.cos(u * Math.PI * 2 * folds) * depth * 0.42 + Math.sin(v * Math.PI) * depth * 0.16
        positions.push(x, y, z)
        uvs.push(u, v)
      }
    }
    for (let row = 0; row < rows; row++) for (let col = 0; col < columns; col++) {
      const a = row * (columns + 1) + col, b = a + 1, c = a + columns + 1, d = c + 1
      indices.push(a, b, d, a, d, c)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
    g.setIndex(indices)
    g.computeVertexNormals()
    return g
  })
}

/** Домашние карниз с кольцами и собранные по бокам тканевые портьеры с тюлем для окна квартиры. */
export function buildWindowCurtains(winWidth = 1.5) {
  const p = new Parts()
  const cloth = mat('cloth')
  const tie = mat('rust')

  const rodW = winWidth + 0.42
  p.box('curtain-rod', metal, [rodW, 0.022, 0.022], [0, 2.44, 0.075])
  for (const sx of [-rodW / 2, rodW / 2]) {
    p.cylinder('rod-finial', metal, 0.026, 0.036, [sx, 2.44, 0.075], [0, 0, Math.PI / 2])
    p.box('rod-bracket', metal, [0.02, 0.032, 0.075], [sx * 0.86, 2.44, 0.038])
  }
  for (const side of [-1, 1]) {
    const cx = side * (winWidth / 2 + 0.04)
    for (let r = -1; r <= 1; r++) {
      p.ring('drape-ring', metal, 0.018, [cx + r * 0.07, 2.44, 0.075], [0, Math.PI / 2, 0])
    }
    p.add('drape-upper-pleated', drapedFabric(0.29, 0.82, 0.05, 5, 'home:window-drape-upper'), cloth, [1, 1, 1], [cx, 2.01, 0.07])
    p.add('drape-lower-pleated', drapedFabric(0.25, 0.7, 0.05, 5, 'home:window-drape-lower'), cloth, [1, 1, 1], [cx + side * 0.02, 1.28, 0.07])
    p.box('drape-tieback', tie, [0.27, 0.036, 0.058], [cx + side * 0.01, 1.62, 0.074])
  }

  batchStaticAssembly(p.g)
  return p.g
}
