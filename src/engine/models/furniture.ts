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
import { fabric, painted, timber } from './finish'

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
  const wood = timber('#7a5c3e')
  const woodDark = timber('#54402d')
  const steel = painted('#5c636a', 0.6, 0.35)
  const dark = painted('#26282b', 0.8, 0.2)
  const cloth = fabric('#6b6350')
  const rust = painted('#66544a', 0.85, 0.1)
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
