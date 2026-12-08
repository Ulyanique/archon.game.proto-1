import { buildBarrelfire } from './furniture-parts/barrelfire'
import { buildBed } from './furniture-parts/bed'
import { buildChair } from './furniture-parts/chair'
import { buildCratebox } from './furniture-parts/cratebox'
import { buildDesk } from './furniture-parts/desk'
import { buildLockerbank } from './furniture-parts/lockerbank'
import { buildShelf } from './furniture-parts/shelf'
import { buildStove } from './furniture-parts/stove'
import { buildTable } from './furniture-parts/table'
import * as THREE from 'three'
import { std } from './primitives'

/** Интерьерная мебель. Статичная геометрия, сливается в чанк — без коллайдеров
 *  у мелочи, крупные предметы получают коробку отдельно (см. world.ts). */
export function furnitureMesh(kind: string): THREE.Group | null {
  const g = new THREE.Group()
  // Источник света мебели помечается: world.ts выносит его в пул ламп (сцена не должна
  // создавать отдельный источник на каждый предмет в обход ограниченного пула).
  const markLight = (l: THREE.PointLight, kind: string) => {
    l.userData.lampKind = kind
    g.add(l)
  }
  const wood = std('#5a4632', { r: 0.92 })
  const woodDark = std('#3d3024', { r: 0.95 })
  const steel = std('#5c636a', { r: 0.6, m: 0.35 })
  const dark = std('#26282b', { r: 0.85, m: 0.2 })
  const cloth = std('#6b6350', { r: 0.98 })
  const rust = std('#7a5340', { r: 0.9, m: 0.1 })
  switch (kind) {
    case 'table':
      buildTable({ g, wood, woodDark, steel, dark, cloth, rust, markLight })
      break
    case 'chair':
      buildChair({ g, wood, woodDark, steel, dark, cloth, rust, markLight })
      break
    case 'shelf':
      buildShelf({ g, wood, woodDark, steel, dark, cloth, rust, markLight })
      break
    case 'bed':
      buildBed({ g, wood, woodDark, steel, dark, cloth, rust, markLight })
      break
    case 'lockerbank':
      buildLockerbank({ g, wood, woodDark, steel, dark, cloth, rust, markLight })
      break
    case 'desk':
      buildDesk({ g, wood, woodDark, steel, dark, cloth, rust, markLight })
      break
    case 'cratebox':
      buildCratebox({ g, wood, woodDark, steel, dark, cloth, rust, markLight })
      break
    case 'stove':
      buildStove({ g, wood, woodDark, steel, dark, cloth, rust, markLight })
      break
    case 'barrelfire':
      buildBarrelfire({ g, wood, woodDark, steel, dark, cloth, rust, markLight })
      break
    default:
      return null
  }
  g.traverse((o) => {
    const m = o as THREE.Mesh
    if (m.isMesh) {
      m.castShadow = true
      m.receiveShadow = true
    }
  })
  return g
}
